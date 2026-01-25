/**
 * Cost Tracker Tests - TDD Test Suite
 *
 * Run with: node .claude/lib/cost-tracker.test.js
 *
 * Tests token counting, cost tracking, and budget management.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

// Test utilities
let testCount = 0;
let passCount = 0;
let failCount = 0;

function test(name, fn) {
  testCount++;
  try {
    fn();
    passCount++;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    failCount++;
    console.log(`  FAIL: ${name}`);
    console.log(`        ${err.message}`);
  }
}

async function asyncTest(name, fn) {
  testCount++;
  try {
    await fn();
    passCount++;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    failCount++;
    console.log(`  FAIL: ${name}`);
    console.log(`        ${err.message}`);
  }
}

function describe(name) {
  console.log(`\n${name}`);
}

// Setup test environment
const TEST_DIR = path.join(__dirname, 'test-data-costs');

function setupTestDir() {
  if (fs.existsSync(TEST_DIR)) {
    fs.rmSync(TEST_DIR, { recursive: true });
  }
  fs.mkdirSync(TEST_DIR, { recursive: true });
}

function cleanupTestDir() {
  if (fs.existsSync(TEST_DIR)) {
    fs.rmSync(TEST_DIR, { recursive: true });
  }
}

// Run all tests
async function runTests() {
  console.log('========================================');
  console.log('Cost Tracker Test Suite');
  console.log('========================================');

  // Setup
  setupTestDir();

  // Import modules after setup
  const db = require('./memory-db');
  const costs = require('./cost-tracker');

  // Initialize database with test directory
  await db.init({ dataDir: TEST_DIR });
  await costs.init({ db });

  // ==========================================
  // TOKEN ESTIMATION TESTS
  // ==========================================
  describe('estimateTokens');

  test('estimates tokens from text using chars/4 approximation', () => {
    const result = costs.estimateTokens('Hello');
    assert.strictEqual(typeof result, 'number');
    assert.ok(result > 0, 'Should return positive number');
  });

  test('returns 0 for empty string', () => {
    const result = costs.estimateTokens('');
    assert.strictEqual(result, 0);
  });

  test('handles long text', () => {
    const longText = 'a'.repeat(4000); // 4000 chars -> ~1000 tokens
    const result = costs.estimateTokens(longText);
    assert.ok(result >= 900 && result <= 1100, `Expected ~1000 tokens, got ${result}`);
  });

  test('handles null/undefined gracefully', () => {
    assert.strictEqual(costs.estimateTokens(null), 0);
    assert.strictEqual(costs.estimateTokens(undefined), 0);
  });

  // ==========================================
  // COUNT TOKENS TESTS
  // ==========================================
  describe('countTokens');

  test('counts tokens in message array', () => {
    const messages = [
      { role: 'user', content: 'Hello world' },
      { role: 'assistant', content: 'Hi there!' }
    ];
    const result = costs.countTokens(messages);
    assert.strictEqual(typeof result, 'number');
    assert.ok(result > 0, 'Should return positive number');
  });

  test('returns 0 for empty array', () => {
    const result = costs.countTokens([]);
    assert.strictEqual(result, 0);
  });

  test('handles messages without content', () => {
    const messages = [
      { role: 'user' },
      { role: 'assistant', content: 'Response' }
    ];
    const result = costs.countTokens(messages);
    assert.ok(result > 0);
  });

  // ==========================================
  // MODEL PRICING TESTS
  // ==========================================
  describe('getModelPricing');

  test('returns pricing for sonnet', () => {
    const pricing = costs.getModelPricing('sonnet');
    assert.strictEqual(pricing.inputPer1M, 3);
    assert.strictEqual(pricing.outputPer1M, 15);
  });

  test('returns pricing for haiku', () => {
    const pricing = costs.getModelPricing('haiku');
    assert.strictEqual(pricing.inputPer1M, 0.25);
    assert.strictEqual(pricing.outputPer1M, 1.25);
  });

  test('returns pricing for opus', () => {
    const pricing = costs.getModelPricing('opus');
    assert.strictEqual(pricing.inputPer1M, 15);
    assert.strictEqual(pricing.outputPer1M, 75);
  });

  test('returns default pricing for unknown model', () => {
    const pricing = costs.getModelPricing('unknown');
    assert.ok(pricing.inputPer1M > 0);
    assert.ok(pricing.outputPer1M > 0);
  });

  // ==========================================
  // CALCULATE COST TESTS
  // ==========================================
  describe('calculateCost');

  test('calculates cost for sonnet usage', () => {
    // 1M input tokens at $3, 500K output tokens at $15
    const cost = costs.calculateCost('sonnet', 1000000, 500000);
    // Expected: $3 + $7.50 = $10.50
    assert.ok(Math.abs(cost - 10.50) < 0.01, `Expected ~$10.50, got $${cost}`);
  });

  test('calculates cost for haiku usage', () => {
    // 1M input at $0.25, 1M output at $1.25
    const cost = costs.calculateCost('haiku', 1000000, 1000000);
    // Expected: $0.25 + $1.25 = $1.50
    assert.ok(Math.abs(cost - 1.50) < 0.01, `Expected ~$1.50, got $${cost}`);
  });

  test('calculates cost for opus usage', () => {
    // 100K input at $15/M, 50K output at $75/M
    const cost = costs.calculateCost('opus', 100000, 50000);
    // Expected: $1.50 + $3.75 = $5.25
    assert.ok(Math.abs(cost - 5.25) < 0.01, `Expected ~$5.25, got $${cost}`);
  });

  test('returns 0 for zero tokens', () => {
    const cost = costs.calculateCost('sonnet', 0, 0);
    assert.strictEqual(cost, 0);
  });

  // ==========================================
  // TRACK USAGE TESTS
  // ==========================================
  describe('trackUsage');

  await asyncTest('tracks usage with model and tokens', async () => {
    const result = await costs.trackUsage('sonnet', 1000, 500);
    assert.ok(result.id, 'Should return item with ID');
    assert.strictEqual(result.model, 'sonnet');
    assert.strictEqual(result.input_tokens, 1000);
    assert.strictEqual(result.output_tokens, 500);
    assert.ok(result.cost > 0, 'Should calculate cost');
  });

  await asyncTest('tracks usage with agent name', async () => {
    const result = await costs.trackUsage('haiku', 500, 200, 'code-reviewer');
    assert.strictEqual(result.agent, 'code-reviewer');
  });

  await asyncTest('tracks session ID', async () => {
    const result = await costs.trackUsage('opus', 100, 50);
    assert.ok(result.session_id, 'Should have session ID');
  });

  // ==========================================
  // GET SESSION COST TESTS
  // ==========================================
  describe('getSessionCost');

  await asyncTest('returns total cost for current session', async () => {
    // Reset for clean test
    costs.resetSession();

    await costs.trackUsage('sonnet', 1000, 500);
    await costs.trackUsage('haiku', 2000, 1000);

    const sessionCost = await costs.getSessionCost();
    assert.ok(sessionCost.total > 0, 'Should have positive total');
    assert.ok(sessionCost.breakdown, 'Should have breakdown');
  });

  await asyncTest('returns breakdown by model', async () => {
    costs.resetSession();

    await costs.trackUsage('sonnet', 1000, 500);
    await costs.trackUsage('sonnet', 1000, 500);
    await costs.trackUsage('haiku', 2000, 1000);

    const sessionCost = await costs.getSessionCost();
    assert.ok(sessionCost.breakdown.sonnet, 'Should have sonnet breakdown');
    assert.ok(sessionCost.breakdown.haiku, 'Should have haiku breakdown');
  });

  // ==========================================
  // GET TOTAL COST TESTS
  // ==========================================
  describe('getTotalCost');

  await asyncTest('returns all-time total cost', async () => {
    const totalCost = await costs.getTotalCost();
    assert.ok(totalCost.total >= 0, 'Total cost should be non-negative');
    assert.strictEqual(typeof totalCost.total, 'number');
  });

  await asyncTest('filters by date range', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    const futureCost = await costs.getTotalCost({
      after: tomorrow.toISOString()
    });
    assert.strictEqual(futureCost.total, 0, 'Future costs should be 0');
  });

  await asyncTest('returns breakdown by agent', async () => {
    costs.resetSession();
    await costs.trackUsage('sonnet', 1000, 500, 'agent-a');
    await costs.trackUsage('sonnet', 1000, 500, 'agent-b');

    const totalCost = await costs.getTotalCost();
    assert.ok(totalCost.byAgent, 'Should have agent breakdown');
  });

  // ==========================================
  // BUDGET MANAGEMENT TESTS
  // ==========================================
  describe('setBudget');

  test('sets daily budget', () => {
    costs.setBudget(10.00, 'daily');
    const budget = costs.getBudget();
    assert.strictEqual(budget.amount, 10.00);
    assert.strictEqual(budget.period, 'daily');
  });

  test('sets weekly budget', () => {
    costs.setBudget(50.00, 'weekly');
    const budget = costs.getBudget();
    assert.strictEqual(budget.amount, 50.00);
    assert.strictEqual(budget.period, 'weekly');
  });

  test('sets monthly budget', () => {
    costs.setBudget(200.00, 'monthly');
    const budget = costs.getBudget();
    assert.strictEqual(budget.amount, 200.00);
    assert.strictEqual(budget.period, 'monthly');
  });

  test('throws for invalid period', () => {
    assert.throws(() => {
      costs.setBudget(10.00, 'yearly');
    }, /Invalid period/);
  });

  test('throws for negative amount', () => {
    assert.throws(() => {
      costs.setBudget(-10.00, 'daily');
    }, /positive/);
  });

  // ==========================================
  // CHECK BUDGET TESTS
  // ==========================================
  describe('checkBudget');

  await asyncTest('returns budget status', async () => {
    costs.setBudget(10.00, 'daily');
    costs.resetSession();

    const status = await costs.checkBudget();
    assert.strictEqual(typeof status.remaining, 'number');
    assert.strictEqual(typeof status.used, 'number');
    assert.strictEqual(typeof status.percentage, 'number');
    assert.strictEqual(typeof status.warning, 'boolean');
  });

  await asyncTest('calculates remaining correctly', async () => {
    costs.setBudget(100.00, 'daily'); // High budget to account for accumulated costs
    costs.resetSession();

    // Track some usage
    await costs.trackUsage('haiku', 1000000, 1000000); // ~$1.50

    const status = await costs.checkBudget();
    assert.ok(status.used > 0, 'Used should be positive');
    assert.ok(status.remaining < 100.00, 'Remaining should be less than budget');
    assert.ok(status.remaining > 0, 'Remaining should be positive');
  });

  await asyncTest('sets warning at 80% usage', async () => {
    costs.setBudget(1.00, 'daily');
    costs.resetSession();

    // Use about 90% of budget
    await costs.trackUsage('sonnet', 300000, 0); // ~$0.90

    const status = await costs.checkBudget();
    assert.strictEqual(status.warning, true, 'Should warn at >80%');
  });

  await asyncTest('returns null when no budget set', async () => {
    costs.clearBudget();
    const status = await costs.checkBudget();
    assert.strictEqual(status, null);
  });

  // ==========================================
  // BUDGET WARNING CALLBACK TESTS
  // ==========================================
  describe('onBudgetWarning');

  await asyncTest('registers and calls warning callback', async () => {
    let callbackCalled = false;
    let callbackData = null;

    costs.setBudget(0.01, 'daily'); // Very low budget
    costs.resetSession();

    costs.onBudgetWarning((data) => {
      callbackCalled = true;
      callbackData = data;
    });

    // Exceed budget
    await costs.trackUsage('sonnet', 100000, 50000);

    assert.strictEqual(callbackCalled, true, 'Callback should be called');
    assert.ok(callbackData, 'Callback should receive data');
    assert.ok(callbackData.percentage >= 80, 'Should trigger at >80%');
  });

  await asyncTest('allows removing callback', async () => {
    const callback = () => {};
    costs.onBudgetWarning(callback);
    costs.offBudgetWarning(callback);
    // No assertion needed - just verify no error
  });

  // ==========================================
  // SESSION MANAGEMENT TESTS
  // ==========================================
  describe('Session Management');

  test('getSessionId returns consistent ID', () => {
    const id1 = costs.getSessionId();
    const id2 = costs.getSessionId();
    assert.strictEqual(id1, id2, 'Should return same session ID');
  });

  test('resetSession creates new session ID', () => {
    const id1 = costs.getSessionId();
    costs.resetSession();
    const id2 = costs.getSessionId();
    assert.notStrictEqual(id1, id2, 'Should have different session ID after reset');
  });

  // ==========================================
  // EDGE CASES
  // ==========================================
  describe('Edge Cases');

  await asyncTest('handles very large token counts', async () => {
    const result = await costs.trackUsage('sonnet', 10000000, 5000000);
    assert.ok(result.cost > 0);
  });

  await asyncTest('handles decimal token counts', async () => {
    // Should round or handle gracefully
    const result = await costs.trackUsage('sonnet', 100.5, 50.5);
    assert.ok(result.input_tokens >= 100);
  });

  await asyncTest('handles concurrent tracking', async () => {
    costs.resetSession();

    const promises = [];
    for (let i = 0; i < 10; i++) {
      promises.push(costs.trackUsage('haiku', 100, 50, `agent-${i}`));
    }

    const results = await Promise.all(promises);
    assert.strictEqual(results.length, 10);
    results.forEach(r => assert.ok(r.id));
  });

  // Cleanup
  cleanupTestDir();

  // Summary
  console.log('\n========================================');
  console.log(`Total: ${testCount} | Pass: ${passCount} | Fail: ${failCount}`);
  console.log('========================================');

  if (failCount > 0) {
    process.exit(1);
  }
}

// Run tests
runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
