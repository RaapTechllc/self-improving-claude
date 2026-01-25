/**
 * Agent Logger - Event logging for agent observability
 *
 * Part of AMP Guardian P2.3 RLM Integration
 * Uses Node.js built-ins only (no npm packages)
 *
 * Events are stored in JSONL format (one JSON object per line)
 * Auto-rotates at configurable file size (default 1MB)
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

// Security constants
const DANGEROUS_KEYS = ['__proto__', 'constructor', 'prototype'];

/**
 * Remove dangerous prototype pollution keys from object
 * @security Prevents prototype pollution attacks
 */
function sanitizeObject(obj) {
  if (typeof obj !== 'object' || obj === null) return obj;
  const sanitized = {};
  for (const key of Object.keys(obj)) {
    if (!DANGEROUS_KEYS.includes(key)) {
      sanitized[key] = obj[key];
    }
  }
  return sanitized;
}

// Constants
const DEFAULT_MAX_FILE_SIZE = 1024 * 1024; // 1MB
const LOG_FILE_NAME = 'agent-events.jsonl';
const ID_PREFIX = 'agent_';
const ID_RANDOM_BYTES = 8;

// Event types
const EVENT_TYPES = {
  AGENT_START: 'agent_start',
  AGENT_END: 'agent_end',
  AGENT_ERROR: 'agent_error',
  TOOL_USE: 'tool_use'
};

// Module state
let initialized = false;
let logDir = null;
let logFilePath = null;
let maxFileSize = DEFAULT_MAX_FILE_SIZE;
let agentStartTimes = {}; // Track start times for duration calculation

/**
 * Generate a unique agent ID
 */
function generateAgentId() {
  const random = crypto.randomBytes(ID_RANDOM_BYTES).toString('hex');
  return `${ID_PREFIX}${random}`;
}

/**
 * Get ISO timestamp
 */
function getTimestamp() {
  return new Date().toISOString();
}

/**
 * Ensure directory exists
 */
function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

/**
 * Validate path is within allowed directories
 * @security Prevents path traversal attacks
 */
function validateLogDir(dirPath) {
  const resolved = path.resolve(dirPath);
  const allowedBases = [
    path.resolve(process.cwd(), '.claude'),
    path.resolve(os.homedir(), '.claude')
  ];

  if (!allowedBases.some(base => resolved.startsWith(base + path.sep) || resolved === base)) {
    throw new Error('logDir must be within .claude directory');
  }
  return resolved;
}

/**
 * Check if log file needs rotation
 */
function needsRotation() {
  if (!fs.existsSync(logFilePath)) {
    return false;
  }
  const stats = fs.statSync(logFilePath);
  return stats.size >= maxFileSize;
}

/**
 * Rotate the log file
 */
function rotateLogFile() {
  if (!fs.existsSync(logFilePath)) {
    return;
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupName = `agent-events.${timestamp}.backup.jsonl`;
  const backupPath = path.join(logDir, backupName);

  fs.renameSync(logFilePath, backupPath);
}

/**
 * Append an event to the log file
 */
function appendEvent(event) {
  if (needsRotation()) {
    rotateLogFile();
  }

  const line = JSON.stringify(event) + '\n';
  fs.appendFileSync(logFilePath, line, 'utf8');
}

/**
 * Read all events from log file
 */
function readEvents() {
  if (!fs.existsSync(logFilePath)) {
    return [];
  }

  const content = fs.readFileSync(logFilePath, 'utf8').trim();
  if (!content) {
    return [];
  }

  const events = [];
  const lines = content.split('\n');

  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      events.push(JSON.parse(line));
    } catch (err) {
      // Skip corrupted lines
    }
  }

  return events;
}

/**
 * Validate initialization
 */
function validateInit() {
  if (!initialized) {
    throw new Error('Logger not initialized. Call init() first.');
  }
}

// ============================================================
// PUBLIC API
// ============================================================

/**
 * Initialize the logger
 * @param {object} options - { logDir: string, maxFileSize: number }
 */
async function init(options = {}) {
  const requestedDir = options.logDir || path.join(process.cwd(), '.claude', 'state');
  logDir = validateLogDir(requestedDir);
  logFilePath = path.join(logDir, LOG_FILE_NAME);
  maxFileSize = options.maxFileSize || DEFAULT_MAX_FILE_SIZE;

  ensureDir(logDir);

  // Reset start times on init
  agentStartTimes = {};

  // Load existing start times from log file for recovery
  const events = readEvents();
  for (const event of events) {
    if (event.event_type === EVENT_TYPES.AGENT_START) {
      agentStartTimes[event.agent_id] = new Date(event.timestamp).getTime();
    } else if (event.event_type === EVENT_TYPES.AGENT_END || event.event_type === EVENT_TYPES.AGENT_ERROR) {
      delete agentStartTimes[event.agent_id];
    }
  }

  initialized = true;
}

/**
 * Check if logger is initialized
 */
function isInitialized() {
  return initialized;
}

/**
 * Log agent start event
 * @param {string} agentName - Name of the agent
 * @param {string} task - Description of the task
 * @param {object} options - Optional metadata
 * @returns {string} Agent ID for tracking
 * @security Sanitizes options to prevent prototype pollution
 */
async function logAgentStart(agentName, task, options = {}) {
  validateInit();

  if (!agentName || typeof agentName !== 'string') {
    throw new Error('agentName is required and must be a string');
  }

  if (!task || typeof task !== 'string') {
    throw new Error('task is required and must be a string');
  }

  const agentId = generateAgentId();
  const timestamp = getTimestamp();

  agentStartTimes[agentId] = new Date(timestamp).getTime();

  const event = {
    event_type: EVENT_TYPES.AGENT_START,
    agent_id: agentId,
    agent_name: agentName,
    task: task,
    timestamp: timestamp
  };

  // Security: Sanitize options to prevent prototype pollution
  if (options && Object.keys(options).length > 0) {
    event.options = sanitizeObject(options);
  }

  appendEvent(event);

  return agentId;
}

/**
 * Log agent end event
 * @param {string} agentId - Agent ID from logAgentStart
 * @param {object} result - Result data
 * @param {object} metrics - Optional metrics
 * @security Sanitizes input to prevent prototype pollution
 */
async function logAgentEnd(agentId, result, metrics = null) {
  validateInit();

  // Input validation
  if (!agentId || typeof agentId !== 'string') {
    throw new Error('agentId is required and must be a string');
  }
  if (metrics !== null && typeof metrics !== 'object') {
    throw new Error('metrics must be a plain object or null');
  }

  const timestamp = getTimestamp();
  const startTime = agentStartTimes[agentId];
  const duration = startTime ? new Date(timestamp).getTime() - startTime : 0;

  // Security: Sanitize result and metrics
  const sanitizedResult = result ? sanitizeObject(result) : null;
  const sanitizedMetrics = metrics ? sanitizeObject(metrics) : null;

  const event = {
    event_type: EVENT_TYPES.AGENT_END,
    agent_id: agentId,
    result: sanitizedResult,
    duration_ms: duration,
    timestamp: timestamp
  };

  if (sanitizedMetrics) {
    event.metrics = sanitizedMetrics;
  }

  appendEvent(event);

  delete agentStartTimes[agentId];
}

/**
 * Log agent error event
 * @param {string} agentId - Agent ID from logAgentStart
 * @param {Error|string} error - Error object or message
 * @security Validates input to prevent corrupted log entries
 */
async function logAgentError(agentId, error) {
  validateInit();

  // Input validation
  if (!agentId || typeof agentId !== 'string') {
    throw new Error('agentId is required and must be a string');
  }

  const timestamp = getTimestamp();
  const startTime = agentStartTimes[agentId];
  const duration = startTime ? new Date(timestamp).getTime() - startTime : 0;

  const errorMessage = error instanceof Error ? error.message : String(error);

  const event = {
    event_type: EVENT_TYPES.AGENT_ERROR,
    agent_id: agentId,
    error: errorMessage,
    duration_ms: duration,
    timestamp: timestamp
  };

  appendEvent(event);

  delete agentStartTimes[agentId];
}

/**
 * Log tool use event
 * @param {string} agentId - Agent ID from logAgentStart
 * @param {string} tool - Tool name
 * @param {object} params - Tool parameters
 * @param {object} result - Optional result
 * @security Sanitizes params and result to prevent prototype pollution
 */
async function logToolUse(agentId, tool, params, result = null) {
  validateInit();

  // Input validation
  if (!agentId || typeof agentId !== 'string') {
    throw new Error('agentId is required and must be a string');
  }
  if (!tool || typeof tool !== 'string') {
    throw new Error('tool is required and must be a string');
  }

  // Security: Sanitize params and result
  const sanitizedParams = params ? sanitizeObject(params) : {};
  const sanitizedResult = result ? sanitizeObject(result) : null;

  const event = {
    event_type: EVENT_TYPES.TOOL_USE,
    agent_id: agentId,
    tool: tool,
    params: sanitizedParams,
    timestamp: getTimestamp()
  };

  if (sanitizedResult !== null) {
    event.result = sanitizedResult;
  }

  appendEvent(event);
}

/**
 * Get timeline of events for a specific agent
 * @param {string} agentId - Agent ID
 * @returns {array} Events in chronological order
 */
async function getAgentTimeline(agentId) {
  validateInit();

  const events = readEvents();
  const agentEvents = events.filter(e => e.agent_id === agentId);

  // Sort by timestamp
  agentEvents.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

  return agentEvents;
}

/**
 * Get recent agent runs with metadata
 * @param {number} limit - Maximum number of agents to return
 * @returns {array} Recent agent runs with metadata
 */
async function getRecentAgents(limit = 10) {
  validateInit();

  const events = readEvents();

  // Group events by agent_id
  const agentGroups = {};
  for (const event of events) {
    if (!agentGroups[event.agent_id]) {
      agentGroups[event.agent_id] = [];
    }
    agentGroups[event.agent_id].push(event);
  }

  // Build agent summaries
  const agents = [];
  for (const [agentId, agentEvents] of Object.entries(agentGroups)) {
    const startEvent = agentEvents.find(e => e.event_type === EVENT_TYPES.AGENT_START);
    const endEvent = agentEvents.find(e => e.event_type === EVENT_TYPES.AGENT_END);
    const errorEvent = agentEvents.find(e => e.event_type === EVENT_TYPES.AGENT_ERROR);
    const toolEvents = agentEvents.filter(e => e.event_type === EVENT_TYPES.TOOL_USE);

    if (!startEvent) continue;

    const summary = {
      agent_id: agentId,
      agent_name: startEvent.agent_name,
      task: startEvent.task,
      started_at: startEvent.timestamp,
      tool_count: toolEvents.length
    };

    if (endEvent) {
      summary.status = endEvent.result?.status || 'completed';
      summary.duration_ms = endEvent.duration_ms;
      summary.ended_at = endEvent.timestamp;
    } else if (errorEvent) {
      summary.status = 'failed';
      summary.duration_ms = errorEvent.duration_ms;
      summary.error = errorEvent.error;
      summary.ended_at = errorEvent.timestamp;
    } else {
      summary.status = 'running';
      summary.duration_ms = Date.now() - new Date(startEvent.timestamp).getTime();
    }

    agents.push(summary);
  }

  // Sort by start time (most recent first)
  agents.sort((a, b) => new Date(b.started_at) - new Date(a.started_at));

  return agents.slice(0, limit);
}

/**
 * Get aggregate statistics
 * @param {object} dateRange - Optional { after: ISO string, before: ISO string }
 * @returns {object} Statistics
 */
async function getAgentStats(dateRange = {}) {
  validateInit();

  const events = readEvents();

  // Filter by date range
  let filteredEvents = events;
  if (dateRange.after) {
    const afterDate = new Date(dateRange.after);
    filteredEvents = filteredEvents.filter(e => new Date(e.timestamp) >= afterDate);
  }
  if (dateRange.before) {
    const beforeDate = new Date(dateRange.before);
    filteredEvents = filteredEvents.filter(e => new Date(e.timestamp) <= beforeDate);
  }

  // Group by agent_id
  const agentGroups = {};
  for (const event of filteredEvents) {
    if (!agentGroups[event.agent_id]) {
      agentGroups[event.agent_id] = [];
    }
    agentGroups[event.agent_id].push(event);
  }

  // Calculate stats
  let total = 0;
  let successful = 0;
  let failed = 0;
  let totalDuration = 0;
  let completedCount = 0;
  const agentCounts = {};

  for (const [agentId, agentEvents] of Object.entries(agentGroups)) {
    const startEvent = agentEvents.find(e => e.event_type === EVENT_TYPES.AGENT_START);
    const endEvent = agentEvents.find(e => e.event_type === EVENT_TYPES.AGENT_END);
    const errorEvent = agentEvents.find(e => e.event_type === EVENT_TYPES.AGENT_ERROR);

    if (!startEvent) continue;

    total++;

    // Count by agent name
    const agentName = startEvent.agent_name;
    agentCounts[agentName] = (agentCounts[agentName] || 0) + 1;

    if (endEvent) {
      successful++;
      totalDuration += endEvent.duration_ms || 0;
      completedCount++;
    } else if (errorEvent) {
      failed++;
      totalDuration += errorEvent.duration_ms || 0;
      completedCount++;
    }
  }

  // Build top agents
  const topAgents = Object.entries(agentCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    total,
    successful,
    failed,
    avgDuration: completedCount > 0 ? totalDuration / completedCount : 0,
    topAgents
  };
}

module.exports = {
  // Initialization
  init,
  isInitialized,

  // Logging
  logAgentStart,
  logAgentEnd,
  logAgentError,
  logToolUse,

  // Querying
  getAgentTimeline,
  getRecentAgents,
  getAgentStats,

  // Constants (for testing)
  EVENT_TYPES
};
