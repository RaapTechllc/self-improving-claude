/**
 * Cost Tracker - Token counting and budget management for API usage
 * Part of AMP Guardian P2.3 RLM Integration (Node.js built-ins only)
 */

const crypto = require('crypto');

// Model pricing (per 1M tokens in USD)
const MODEL_PRICING = {
  sonnet: { inputPer1M: 3, outputPer1M: 15 },
  haiku: { inputPer1M: 0.25, outputPer1M: 1.25 },
  opus: { inputPer1M: 15, outputPer1M: 75 },
  default: { inputPer1M: 3, outputPer1M: 15 }
};

const VALID_PERIODS = ['daily', 'weekly', 'monthly'];

// Security constants
const DANGEROUS_KEYS = ['__proto__', 'constructor', 'prototype'];

/**
 * Sanitize a string key to prevent prototype pollution
 * @security Prevents using dangerous keys as object properties
 */
function sanitizeKey(key) {
  if (typeof key !== 'string') return String(key);
  return DANGEROUS_KEYS.includes(key) ? `_${key}` : key;
}

// Module state
let initialized = false;
let db = null;
let sessionId = null;
let budget = null;
let warningCallbacks = [];

function generateSessionId() {
  return `sess_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

function getPeriodStart(period) {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
  switch (period) {
    case 'daily': return new Date(y, m, d).toISOString();
    case 'weekly':
      const dow = now.getDay();
      return new Date(y, m, d - dow + (dow === 0 ? -6 : 1)).toISOString();
    case 'monthly': return new Date(y, m, 1).toISOString();
    default: return new Date(y, m, d).toISOString();
  }
}

async function checkAndNotifyWarning() {
  if (!budget || warningCallbacks.length === 0) return;
  const status = await checkBudget();
  if (status && status.warning) {
    warningCallbacks.forEach(cb => { try { cb(status); } catch (e) {} });
  }
}

/**
 * Aggregate cost records into summaries
 * @security Uses sanitizeKey to prevent prototype pollution when using dynamic keys
 */
function aggregateCosts(records, includeAgents = false) {
  const breakdown = {};
  const byAgent = includeAgents ? {} : null;
  let totalCost = 0, totalInput = 0, totalOutput = 0;

  for (const r of records) {
    totalCost += r.cost || 0;
    totalInput += r.input_tokens || 0;
    totalOutput += r.output_tokens || 0;

    // Security: Sanitize model key to prevent prototype pollution
    const model = sanitizeKey(r.model || 'unknown');
    if (!breakdown[model]) breakdown[model] = { cost: 0, inputTokens: 0, outputTokens: 0 };
    breakdown[model].cost += r.cost || 0;
    breakdown[model].inputTokens += r.input_tokens || 0;
    breakdown[model].outputTokens += r.output_tokens || 0;

    if (includeAgents) {
      // Security: Sanitize agent key to prevent prototype pollution
      const agent = sanitizeKey(r.agent || 'unknown');
      if (!byAgent[agent]) byAgent[agent] = { cost: 0, inputTokens: 0, outputTokens: 0 };
      byAgent[agent].cost += r.cost || 0;
      byAgent[agent].inputTokens += r.input_tokens || 0;
      byAgent[agent].outputTokens += r.output_tokens || 0;
    }
  }
  return { totalCost, totalInput, totalOutput, breakdown, byAgent };
}

// PUBLIC API

/** Initialize the cost tracker */
async function init(options = {}) {
  if (options.db) {
    db = options.db;
  } else {
    db = require('./memory-db');
    if (!db.isInitialized()) await db.init();
  }
  if (!sessionId) sessionId = generateSessionId();
  initialized = true;
}

function isInitialized() { return initialized; }

/** Estimate token count (chars/4 approximation) */
function estimateTokens(text) {
  if (text == null || typeof text !== 'string') return 0;
  return Math.ceil(text.length / 4);
}

/** Count tokens in message array */
function countTokens(messages) {
  if (!Array.isArray(messages)) return 0;
  let total = 0;
  for (const msg of messages) {
    if (msg.content) total += estimateTokens(msg.content);
    total += 4; // message structure overhead
  }
  return total;
}

/** Get pricing for a model */
function getModelPricing(model) {
  return MODEL_PRICING[String(model).toLowerCase()] || MODEL_PRICING.default;
}

/** Calculate cost for token usage */
function calculateCost(model, inputTokens, outputTokens) {
  const p = getModelPricing(model);
  return (inputTokens / 1000000) * p.inputPer1M + (outputTokens / 1000000) * p.outputPer1M;
}

/** Track API usage */
async function trackUsage(model, inputTokens, outputTokens, agentName = null) {
  if (!initialized) throw new Error('Cost tracker not initialized. Call init() first.');

  const input = Math.round(inputTokens);
  const output = Math.round(outputTokens);
  const record = {
    model,
    input_tokens: input,
    output_tokens: output,
    cost: calculateCost(model, input, output),
    session_id: sessionId,
    timestamp: new Date().toISOString()
  };
  if (agentName) record.agent = agentName;

  const result = await db.create('costs', record);
  await checkAndNotifyWarning();
  return result;
}

/** Get cost for current session */
async function getSessionCost() {
  if (!initialized) throw new Error('Cost tracker not initialized. Call init() first.');

  const allCosts = await db.list('costs');
  const sessionCosts = allCosts.filter(c => c.session_id === sessionId);
  const { totalCost, totalInput, totalOutput, breakdown } = aggregateCosts(sessionCosts);

  return {
    total: totalCost,
    breakdown,
    inputTokens: totalInput,
    outputTokens: totalOutput,
    recordCount: sessionCosts.length
  };
}

/** Get total cost with optional date filter */
async function getTotalCost(filter = {}) {
  if (!initialized) throw new Error('Cost tracker not initialized. Call init() first.');

  const allCosts = await db.list('costs', filter);
  const { totalCost, totalInput, totalOutput, breakdown, byAgent } = aggregateCosts(allCosts, true);

  return {
    total: totalCost,
    breakdown,
    byAgent,
    inputTokens: totalInput,
    outputTokens: totalOutput,
    recordCount: allCosts.length
  };
}

/** Set budget amount and period */
function setBudget(amount, period) {
  if (typeof amount !== 'number' || amount <= 0) {
    throw new Error('Budget amount must be a positive number');
  }
  if (!VALID_PERIODS.includes(period)) {
    throw new Error(`Invalid period: ${period}. Valid: ${VALID_PERIODS.join(', ')}`);
  }
  budget = { amount, period };
}

function getBudget() { return budget ? { ...budget } : null; }
function clearBudget() { budget = null; }

/** Check budget status */
async function checkBudget() {
  if (!budget) return null;

  const costs = await getTotalCost({ after: getPeriodStart(budget.period) });
  const used = costs.total;
  const remaining = Math.max(0, budget.amount - used);
  const percentage = Math.min(100, (used / budget.amount) * 100);

  return { remaining, used, percentage, warning: percentage >= 80, budget: budget.amount, period: budget.period };
}

function onBudgetWarning(callback) {
  if (typeof callback === 'function') warningCallbacks.push(callback);
}

function offBudgetWarning(callback) {
  warningCallbacks = warningCallbacks.filter(cb => cb !== callback);
}

function getSessionId() {
  if (!sessionId) sessionId = generateSessionId();
  return sessionId;
}

function resetSession() { sessionId = generateSessionId(); }

module.exports = {
  init, isInitialized,
  estimateTokens, countTokens,
  getModelPricing, calculateCost,
  trackUsage, getSessionCost, getTotalCost,
  setBudget, getBudget, clearBudget, checkBudget,
  onBudgetWarning, offBudgetWarning,
  getSessionId, resetSession
};
