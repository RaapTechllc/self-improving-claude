/**
 * Tests for agent-logger.js - Agent event logging for observability
 * TDD: These tests are written FIRST, before implementation
 *
 * Run with: node .claude/lib/agent-logger.test.js
 */

const fs = require('fs');
const path = require('path');

// Test helpers
let testsPassed = 0;
let testsFailed = 0;
const testResults = [];

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(
      `${message || 'Assertion failed'}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
    );
  }
}

function assertDeepEqual(actual, expected, message) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(
      `${message || 'Assertion failed'}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
    );
  }
}

function assertIncludes(str, substring, message) {
  if (!str.includes(substring)) {
    throw new Error(
      `${message || 'Assertion failed'}: "${str}" does not include "${substring}"`
    );
  }
}

function assertGreaterThan(actual, expected, message) {
  if (actual <= expected) {
    throw new Error(
      `${message || 'Assertion failed'}: ${actual} is not greater than ${expected}`
    );
  }
}

async function test(name, fn) {
  try {
    await fn();
    testsPassed++;
    testResults.push({ name, status: 'PASS' });
    console.log(`  PASS: ${name}`);
  } catch (err) {
    testsFailed++;
    testResults.push({ name, status: 'FAIL', error: err.message });
    console.log(`  FAIL: ${name}`);
    console.log(`        ${err.message}`);
  }
}

async function describe(suiteName, fn) {
  console.log(`\n${suiteName}`);
  await fn();
}

// Setup test directory
const TEST_DIR = path.join(__dirname, '..', 'state', 'agent-logger-test');
const TEST_LOG_FILE = path.join(TEST_DIR, 'agent-events.jsonl');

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

function getLogLines() {
  if (!fs.existsSync(TEST_LOG_FILE)) return [];
  const content = fs.readFileSync(TEST_LOG_FILE, 'utf8').trim();
  if (!content) return [];
  return content.split('\n').map(line => JSON.parse(line));
}

// Main test runner
async function runTests() {
  console.log('='.repeat(60));
  console.log('Agent Logger Tests (TDD)');
  console.log('='.repeat(60));

  // Import module after tests are defined
  const logger = require('./agent-logger');

  // ============================================================
  // INITIALIZATION TESTS
  // ============================================================
  await describe('Initialization', async () => {
    setupTestDir();

    await test('init() creates log file directory', async () => {
      await logger.init({ logDir: TEST_DIR });
      assert(logger.isInitialized(), 'Logger should be initialized');
      assert(fs.existsSync(TEST_DIR), 'Log directory should exist');
    });

    await test('init() can be called multiple times safely', async () => {
      await logger.init({ logDir: TEST_DIR });
      await logger.init({ logDir: TEST_DIR });
      assert(logger.isInitialized(), 'Logger should remain initialized');
    });
  });

  // ============================================================
  // AGENT START LOGGING TESTS
  // ============================================================
  await describe('Agent Start Logging', async () => {
    setupTestDir();
    await logger.init({ logDir: TEST_DIR });

    await test('logAgentStart() returns agent ID', async () => {
      const agentId = await logger.logAgentStart('code-reviewer', 'Review memory-db.js');
      assert(agentId, 'Should return an agent ID');
      assert(typeof agentId === 'string', 'Agent ID should be a string');
      assertIncludes(agentId, 'agent_', 'Agent ID should have agent_ prefix');
    });

    await test('logAgentStart() creates agent_start event', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      const agentId = await logger.logAgentStart('testing-agent', 'Generate unit tests');
      const lines = getLogLines();

      const startEvent = lines.find(e => e.agent_id === agentId && e.event_type === 'agent_start');
      assert(startEvent, 'Should create agent_start event');
      assertEqual(startEvent.agent_name, 'testing-agent', 'Agent name should match');
      assertEqual(startEvent.task, 'Generate unit tests', 'Task should match');
      assert(startEvent.timestamp, 'Should have timestamp');
    });

    await test('logAgentStart() accepts optional options', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      const agentId = await logger.logAgentStart('architect-agent', 'Design API', {
        model: 'opus',
        priority: 'high'
      });

      const lines = getLogLines();
      const startEvent = lines.find(e => e.agent_id === agentId);

      assertEqual(startEvent.options.model, 'opus', 'Options should be stored');
      assertEqual(startEvent.options.priority, 'high', 'Options should be stored');
    });

    await test('logAgentStart() generates unique IDs', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      const id1 = await logger.logAgentStart('agent1', 'task1');
      const id2 = await logger.logAgentStart('agent2', 'task2');

      assert(id1 !== id2, 'Agent IDs should be unique');
    });
  });

  // ============================================================
  // AGENT END LOGGING TESTS
  // ============================================================
  await describe('Agent End Logging', async () => {
    setupTestDir();
    await logger.init({ logDir: TEST_DIR });

    await test('logAgentEnd() creates agent_end event', async () => {
      const agentId = await logger.logAgentStart('code-reviewer', 'Review file');
      await logger.logAgentEnd(agentId, { status: 'success', issues: 0 });

      const lines = getLogLines();
      const endEvent = lines.find(e => e.agent_id === agentId && e.event_type === 'agent_end');

      assert(endEvent, 'Should create agent_end event');
      assertEqual(endEvent.result.status, 'success', 'Result should be stored');
      assertEqual(endEvent.result.issues, 0, 'Result should be stored');
    });

    await test('logAgentEnd() calculates duration', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      const agentId = await logger.logAgentStart('slow-agent', 'Slow task');
      await new Promise(r => setTimeout(r, 50)); // Wait 50ms
      await logger.logAgentEnd(agentId, { status: 'success' });

      const lines = getLogLines();
      const endEvent = lines.find(e => e.agent_id === agentId && e.event_type === 'agent_end');

      assert(endEvent.duration_ms >= 40, 'Duration should be calculated (>= 40ms)');
    });

    await test('logAgentEnd() accepts optional metrics', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      const agentId = await logger.logAgentStart('metered-agent', 'Metered task');
      await logger.logAgentEnd(agentId, { status: 'success' }, {
        tokens_input: 1000,
        tokens_output: 500
      });

      const lines = getLogLines();
      const endEvent = lines.find(e => e.agent_id === agentId && e.event_type === 'agent_end');

      assertEqual(endEvent.metrics.tokens_input, 1000, 'Metrics should be stored');
      assertEqual(endEvent.metrics.tokens_output, 500, 'Metrics should be stored');
    });
  });

  // ============================================================
  // AGENT ERROR LOGGING TESTS
  // ============================================================
  await describe('Agent Error Logging', async () => {
    setupTestDir();
    await logger.init({ logDir: TEST_DIR });

    await test('logAgentError() creates agent_error event', async () => {
      const agentId = await logger.logAgentStart('failing-agent', 'Failing task');
      await logger.logAgentError(agentId, new Error('Something went wrong'));

      const lines = getLogLines();
      const errorEvent = lines.find(e => e.agent_id === agentId && e.event_type === 'agent_error');

      assert(errorEvent, 'Should create agent_error event');
      assertIncludes(errorEvent.error, 'Something went wrong', 'Error message should be stored');
    });

    await test('logAgentError() handles string errors', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      const agentId = await logger.logAgentStart('error-agent', 'Error task');
      await logger.logAgentError(agentId, 'String error message');

      const lines = getLogLines();
      const errorEvent = lines.find(e => e.agent_id === agentId && e.event_type === 'agent_error');

      assertEqual(errorEvent.error, 'String error message', 'String error should be stored');
    });

    await test('logAgentError() calculates duration', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      const agentId = await logger.logAgentStart('timed-error-agent', 'Timed error task');
      await new Promise(r => setTimeout(r, 30));
      await logger.logAgentError(agentId, 'Timed failure');

      const lines = getLogLines();
      const errorEvent = lines.find(e => e.agent_id === agentId && e.event_type === 'agent_error');

      assert(errorEvent.duration_ms >= 20, 'Duration should be calculated');
    });
  });

  // ============================================================
  // TOOL USE LOGGING TESTS
  // ============================================================
  await describe('Tool Use Logging', async () => {
    setupTestDir();
    await logger.init({ logDir: TEST_DIR });

    await test('logToolUse() creates tool_use event', async () => {
      const agentId = await logger.logAgentStart('tool-agent', 'Tool task');
      await logger.logToolUse(agentId, 'Read', { file: 'memory-db.js' });

      const lines = getLogLines();
      const toolEvent = lines.find(e => e.agent_id === agentId && e.event_type === 'tool_use');

      assert(toolEvent, 'Should create tool_use event');
      assertEqual(toolEvent.tool, 'Read', 'Tool name should be stored');
      assertEqual(toolEvent.params.file, 'memory-db.js', 'Params should be stored');
    });

    await test('logToolUse() accepts optional result', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      const agentId = await logger.logAgentStart('result-agent', 'Result task');
      await logger.logToolUse(agentId, 'Bash', { command: 'npm test' }, { exit_code: 0 });

      const lines = getLogLines();
      const toolEvent = lines.find(e => e.agent_id === agentId && e.event_type === 'tool_use');

      assertEqual(toolEvent.result.exit_code, 0, 'Result should be stored');
    });

    await test('logToolUse() logs multiple tools for same agent', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      const agentId = await logger.logAgentStart('multi-tool-agent', 'Multi task');
      await logger.logToolUse(agentId, 'Read', { file: 'file1.js' });
      await logger.logToolUse(agentId, 'Edit', { file: 'file1.js' });
      await logger.logToolUse(agentId, 'Bash', { command: 'npm test' });

      const lines = getLogLines();
      const toolEvents = lines.filter(e => e.agent_id === agentId && e.event_type === 'tool_use');

      assertEqual(toolEvents.length, 3, 'Should log all 3 tool uses');
    });
  });

  // ============================================================
  // TIMELINE RETRIEVAL TESTS
  // ============================================================
  await describe('Timeline Retrieval', async () => {
    setupTestDir();
    await logger.init({ logDir: TEST_DIR });

    await test('getAgentTimeline() returns all events for agent', async () => {
      const agentId = await logger.logAgentStart('timeline-agent', 'Timeline task');
      await logger.logToolUse(agentId, 'Read', { file: 'test.js' });
      await logger.logToolUse(agentId, 'Write', { file: 'test.js' });
      await logger.logAgentEnd(agentId, { status: 'success' });

      const timeline = await logger.getAgentTimeline(agentId);

      assertEqual(timeline.length, 4, 'Should return 4 events');
      assertEqual(timeline[0].event_type, 'agent_start', 'First event should be start');
      assertEqual(timeline[timeline.length - 1].event_type, 'agent_end', 'Last event should be end');
    });

    await test('getAgentTimeline() returns events in chronological order', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      const agentId = await logger.logAgentStart('order-agent', 'Order task');
      await new Promise(r => setTimeout(r, 10));
      await logger.logToolUse(agentId, 'Tool1', {});
      await new Promise(r => setTimeout(r, 10));
      await logger.logToolUse(agentId, 'Tool2', {});
      await new Promise(r => setTimeout(r, 10));
      await logger.logAgentEnd(agentId, { status: 'success' });

      const timeline = await logger.getAgentTimeline(agentId);

      for (let i = 1; i < timeline.length; i++) {
        const prevTime = new Date(timeline[i - 1].timestamp).getTime();
        const currTime = new Date(timeline[i].timestamp).getTime();
        assert(currTime >= prevTime, 'Events should be in chronological order');
      }
    });

    await test('getAgentTimeline() returns empty for unknown agent', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      const timeline = await logger.getAgentTimeline('unknown_agent_id');
      assertDeepEqual(timeline, [], 'Should return empty array for unknown agent');
    });
  });

  // ============================================================
  // RECENT AGENTS TESTS
  // ============================================================
  await describe('Recent Agents', async () => {
    setupTestDir();
    await logger.init({ logDir: TEST_DIR });

    await test('getRecentAgents() returns recent agent runs', async () => {
      const id1 = await logger.logAgentStart('recent1', 'task1');
      await logger.logAgentEnd(id1, { status: 'success' });

      await new Promise(r => setTimeout(r, 10));

      const id2 = await logger.logAgentStart('recent2', 'task2');
      await logger.logAgentEnd(id2, { status: 'success' });

      const recent = await logger.getRecentAgents(10);

      assert(recent.length >= 2, 'Should return at least 2 recent agents');
      // Most recent should be first
      assertEqual(recent[0].agent_id, id2, 'Most recent should be first');
    });

    await test('getRecentAgents() respects limit', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      for (let i = 0; i < 5; i++) {
        const id = await logger.logAgentStart(`limit-agent-${i}`, `task-${i}`);
        await logger.logAgentEnd(id, { status: 'success' });
      }

      const recent = await logger.getRecentAgents(3);
      assertEqual(recent.length, 3, 'Should respect limit');
    });

    await test('getRecentAgents() includes agent metadata', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      const agentId = await logger.logAgentStart('metadata-agent', 'Metadata task');
      await logger.logToolUse(agentId, 'Read', {});
      await logger.logToolUse(agentId, 'Write', {});
      await logger.logAgentEnd(agentId, { status: 'success' });

      const recent = await logger.getRecentAgents(1);
      const agent = recent[0];

      assertEqual(agent.agent_name, 'metadata-agent', 'Should include agent name');
      assertEqual(agent.task, 'Metadata task', 'Should include task');
      assertEqual(agent.status, 'success', 'Should include status');
      assertEqual(agent.tool_count, 2, 'Should include tool count');
      assert(agent.duration_ms >= 0, 'Should include duration');
    });
  });

  // ============================================================
  // STATISTICS TESTS
  // ============================================================
  await describe('Agent Statistics', async () => {
    setupTestDir();
    await logger.init({ logDir: TEST_DIR });

    await test('getAgentStats() returns aggregate statistics', async () => {
      // Create some successful agents
      for (let i = 0; i < 3; i++) {
        const id = await logger.logAgentStart(`stat-agent-${i}`, `task-${i}`);
        await logger.logAgentEnd(id, { status: 'success' });
      }

      // Create a failed agent
      const failId = await logger.logAgentStart('fail-agent', 'fail-task');
      await logger.logAgentError(failId, 'Failed!');

      const stats = await logger.getAgentStats();

      assertEqual(stats.total, 4, 'Total should be 4');
      assertEqual(stats.successful, 3, 'Successful should be 3');
      assertEqual(stats.failed, 1, 'Failed should be 1');
      assert(typeof stats.avgDuration === 'number', 'Should have avgDuration');
      assert(Array.isArray(stats.topAgents), 'Should have topAgents array');
    });

    await test('getAgentStats() filters by date range', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      const id = await logger.logAgentStart('dated-agent', 'dated-task');
      await logger.logAgentEnd(id, { status: 'success' });

      const now = new Date();
      const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      const statsAll = await logger.getAgentStats();
      const statsFuture = await logger.getAgentStats({ after: tomorrow.toISOString() });

      assertGreaterThan(statsAll.total, 0, 'Stats without filter should have results');
      assertEqual(statsFuture.total, 0, 'Stats with future filter should be empty');
    });

    await test('getAgentStats() calculates topAgents correctly', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      // Create multiple runs of same agent types
      for (let i = 0; i < 5; i++) {
        const id = await logger.logAgentStart('popular-agent', `task-${i}`);
        await logger.logAgentEnd(id, { status: 'success' });
      }
      for (let i = 0; i < 2; i++) {
        const id = await logger.logAgentStart('rare-agent', `task-${i}`);
        await logger.logAgentEnd(id, { status: 'success' });
      }

      const stats = await logger.getAgentStats();

      assert(stats.topAgents.length >= 2, 'Should have at least 2 agent types');
      assertEqual(stats.topAgents[0].name, 'popular-agent', 'Most popular should be first');
      assertEqual(stats.topAgents[0].count, 5, 'Popular count should be 5');
    });
  });

  // ============================================================
  // FILE ROTATION TESTS
  // ============================================================
  await describe('File Rotation', async () => {
    await test('auto-rotates at 1MB', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR, maxFileSize: 1024 }); // 1KB for testing

      // Write enough data to trigger rotation
      for (let i = 0; i < 50; i++) {
        const id = await logger.logAgentStart(`rotation-agent-${i}`, 'task with lots of data '.repeat(10));
        await logger.logAgentEnd(id, { status: 'success', data: 'x'.repeat(100) });
      }

      // Check if backup file was created
      const files = fs.readdirSync(TEST_DIR);
      const backupFiles = files.filter(f => f.includes('agent-events') && f.includes('.backup'));

      assert(backupFiles.length >= 1, 'Should create backup file on rotation');
    });

    await test('continues logging after rotation', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR, maxFileSize: 512 }); // Very small for testing

      // Fill up file
      for (let i = 0; i < 20; i++) {
        const id = await logger.logAgentStart(`pre-rotate-${i}`, 'data');
        await logger.logAgentEnd(id, { status: 'success' });
      }

      // Log after rotation
      const afterId = await logger.logAgentStart('after-rotation', 'after task');
      await logger.logAgentEnd(afterId, { status: 'success' });

      // Verify new event is in current file
      const lines = getLogLines();
      const found = lines.find(e => e.agent_id === afterId);
      assert(found, 'Should find event after rotation');
    });
  });

  // ============================================================
  // ERROR HANDLING TESTS
  // ============================================================
  await describe('Error Handling', async () => {
    await test('throws if not initialized', async () => {
      // Create fresh module instance
      delete require.cache[require.resolve('./agent-logger')];
      const freshLogger = require('./agent-logger');

      let threw = false;
      try {
        await freshLogger.logAgentStart('test', 'task');
      } catch (err) {
        threw = true;
        assertIncludes(err.message, 'not initialized', 'Error should mention initialization');
      }
      assert(threw, 'Should throw when not initialized');
    });

    await test('handles missing agent gracefully in logAgentEnd', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      // Should not throw, just log warning
      let threw = false;
      try {
        await logger.logAgentEnd('nonexistent_id', { status: 'success' });
      } catch (err) {
        threw = true;
      }
      assertEqual(threw, false, 'Should not throw for missing agent');
    });

    await test('validates required parameters', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      let threw = false;
      try {
        await logger.logAgentStart('', 'task'); // Empty agent name
      } catch (err) {
        threw = true;
      }
      assert(threw, 'Should throw for empty agent name');
    });
  });

  // ============================================================
  // PERSISTENCE TESTS
  // ============================================================
  await describe('Persistence', async () => {
    await test('events persist across re-initialization', async () => {
      setupTestDir();
      await logger.init({ logDir: TEST_DIR });

      const agentId = await logger.logAgentStart('persist-agent', 'persist-task');
      await logger.logAgentEnd(agentId, { status: 'success' });

      // Re-initialize
      delete require.cache[require.resolve('./agent-logger')];
      const freshLogger = require('./agent-logger');
      await freshLogger.init({ logDir: TEST_DIR });

      const timeline = await freshLogger.getAgentTimeline(agentId);
      assertEqual(timeline.length, 2, 'Events should persist across init');
    });

    await test('handles corrupted log file gracefully', async () => {
      setupTestDir();

      // Write corrupted data
      fs.writeFileSync(TEST_LOG_FILE, '{"invalid": json}\n{"also": bad}');

      // Should not throw on init
      let threw = false;
      try {
        delete require.cache[require.resolve('./agent-logger')];
        const freshLogger = require('./agent-logger');
        await freshLogger.init({ logDir: TEST_DIR });
        await freshLogger.logAgentStart('after-corrupt', 'task');
      } catch (err) {
        threw = true;
      }
      assertEqual(threw, false, 'Should handle corrupted file gracefully');
    });
  });

  // Cleanup
  cleanupTestDir();

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log(`Results: ${testsPassed} passed, ${testsFailed} failed`);
  console.log('='.repeat(60));

  if (testsFailed > 0) {
    console.log('\nFailed tests:');
    testResults.filter(t => t.status === 'FAIL').forEach(t => {
      console.log(`  - ${t.name}: ${t.error}`);
    });
    process.exit(1);
  }

  process.exit(0);
}

// Run tests
runTests().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
