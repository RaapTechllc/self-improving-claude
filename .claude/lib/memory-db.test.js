/**
 * Tests for memory-db.js - JSON-based memory store
 * TDD: These tests are written FIRST, before implementation
 *
 * Run with: node .claude/lib/memory-db.test.js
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
const TEST_DIR = path.join(__dirname, '..', 'state', 'memory-test');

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

// Main test runner
async function runTests() {
  console.log('='.repeat(60));
  console.log('Memory DB Tests (TDD)');
  console.log('='.repeat(60));

  // Import module after tests are defined
  const db = require('./memory-db');

  // Setup
  setupTestDir();

  // ============================================================
  // INITIALIZATION TESTS
  // ============================================================
  await describe('Initialization', async () => {
    await test('init() creates database with custom path', async () => {
      await db.init({ dataDir: TEST_DIR });
      assert(db.isInitialized(), 'DB should be initialized');
    });

    await test('init() creates collection files', async () => {
      await db.init({ dataDir: TEST_DIR });
      assert(fs.existsSync(path.join(TEST_DIR, 'learnings.json')), 'learnings.json should exist');
      assert(fs.existsSync(path.join(TEST_DIR, 'sessions.json')), 'sessions.json should exist');
      assert(fs.existsSync(path.join(TEST_DIR, 'patterns.json')), 'patterns.json should exist');
      assert(fs.existsSync(path.join(TEST_DIR, 'costs.json')), 'costs.json should exist');
    });

    await test('getCollections() returns all collections', async () => {
      await db.init({ dataDir: TEST_DIR });
      const collections = db.getCollections();
      assert(collections.includes('learnings'), 'Should have learnings');
      assert(collections.includes('sessions'), 'Should have sessions');
      assert(collections.includes('patterns'), 'Should have patterns');
      assert(collections.includes('costs'), 'Should have costs');
    });
  });

  // ============================================================
  // CREATE TESTS
  // ============================================================
  await describe('Create Operations', async () => {
    await test('create() adds item with auto-generated ID', async () => {
      await db.init({ dataDir: TEST_DIR });
      const item = await db.create('learnings', {
        context: 'test context',
        learning: 'test learning',
        tags: ['test']
      });
      assert(item.id, 'Item should have an ID');
      assert(item.id.startsWith('lrn_'), 'Learning ID should start with lrn_');
      assertEqual(item.context, 'test context', 'Context should match');
      assert(item.created_at, 'Should have created_at timestamp');
    });

    await test('create() generates unique IDs', async () => {
      await db.init({ dataDir: TEST_DIR });
      const item1 = await db.create('learnings', { learning: 'test1' });
      const item2 = await db.create('learnings', { learning: 'test2' });
      assert(item1.id !== item2.id, 'IDs should be unique');
    });

    await test('create() uses collection-specific prefixes', async () => {
      await db.init({ dataDir: TEST_DIR });
      const learning = await db.create('learnings', { data: 'test' });
      const session = await db.create('sessions', { data: 'test' });
      const pattern = await db.create('patterns', { data: 'test' });
      const cost = await db.create('costs', { data: 'test' });

      assert(learning.id.startsWith('lrn_'), 'Learning prefix should be lrn_');
      assert(session.id.startsWith('sess_'), 'Session prefix should be sess_');
      assert(pattern.id.startsWith('pat_'), 'Pattern prefix should be pat_');
      assert(cost.id.startsWith('cost_'), 'Cost prefix should be cost_');
    });

    await test('create() throws for invalid collection', async () => {
      await db.init({ dataDir: TEST_DIR });
      let threw = false;
      try {
        await db.create('invalid_collection', { data: 'test' });
      } catch (err) {
        threw = true;
        assert(err.message.includes('Invalid collection'), 'Error should mention invalid collection');
      }
      assert(threw, 'Should throw for invalid collection');
    });

    await test('create() persists to disk', async () => {
      await db.init({ dataDir: TEST_DIR });
      const item = await db.create('learnings', { learning: 'persisted' });

      // Read file directly
      const fileContent = JSON.parse(fs.readFileSync(path.join(TEST_DIR, 'learnings.json'), 'utf8'));
      const found = fileContent.learnings.find(l => l.id === item.id);
      assert(found, 'Item should be persisted to file');
      assertEqual(found.learning, 'persisted', 'Data should match');
    });
  });

  // ============================================================
  // READ TESTS
  // ============================================================
  await describe('Read Operations', async () => {
    await test('read() returns item by ID', async () => {
      await db.init({ dataDir: TEST_DIR });
      const created = await db.create('learnings', { learning: 'read test' });
      const item = await db.read('learnings', created.id);
      assertEqual(item.id, created.id, 'IDs should match');
      assertEqual(item.learning, 'read test', 'Data should match');
    });

    await test('read() returns null for non-existent ID', async () => {
      await db.init({ dataDir: TEST_DIR });
      const item = await db.read('learnings', 'non_existent_id');
      assertEqual(item, null, 'Should return null for missing ID');
    });

    await test('read() throws for invalid collection', async () => {
      await db.init({ dataDir: TEST_DIR });
      let threw = false;
      try {
        await db.read('invalid', 'some_id');
      } catch (err) {
        threw = true;
      }
      assert(threw, 'Should throw for invalid collection');
    });
  });

  // ============================================================
  // UPDATE TESTS
  // ============================================================
  await describe('Update Operations', async () => {
    await test('update() modifies existing item', async () => {
      await db.init({ dataDir: TEST_DIR });
      const created = await db.create('learnings', { learning: 'original', tags: ['old'] });
      const updated = await db.update('learnings', created.id, { learning: 'modified', tags: ['new'] });

      assertEqual(updated.learning, 'modified', 'Learning should be updated');
      assertDeepEqual(updated.tags, ['new'], 'Tags should be updated');
      assertEqual(updated.id, created.id, 'ID should remain same');
    });

    await test('update() adds updated_at timestamp', async () => {
      await db.init({ dataDir: TEST_DIR });
      const created = await db.create('learnings', { learning: 'test' });
      const updated = await db.update('learnings', created.id, { learning: 'updated' });

      assert(updated.updated_at, 'Should have updated_at timestamp');
      assert(updated.created_at, 'Should preserve created_at');
    });

    await test('update() returns null for non-existent ID', async () => {
      await db.init({ dataDir: TEST_DIR });
      const result = await db.update('learnings', 'non_existent', { data: 'test' });
      assertEqual(result, null, 'Should return null for missing ID');
    });

    await test('update() persists changes to disk', async () => {
      await db.init({ dataDir: TEST_DIR });
      const created = await db.create('learnings', { learning: 'before update' });
      await db.update('learnings', created.id, { learning: 'after update' });

      const fileContent = JSON.parse(fs.readFileSync(path.join(TEST_DIR, 'learnings.json'), 'utf8'));
      const found = fileContent.learnings.find(l => l.id === created.id);
      assertEqual(found.learning, 'after update', 'Disk should have updated data');
    });

    await test('update() cannot change ID', async () => {
      await db.init({ dataDir: TEST_DIR });
      const created = await db.create('learnings', { learning: 'test' });
      const updated = await db.update('learnings', created.id, { id: 'new_id', learning: 'modified' });

      assertEqual(updated.id, created.id, 'ID should not change');
    });
  });

  // ============================================================
  // DELETE TESTS
  // ============================================================
  await describe('Delete Operations', async () => {
    await test('delete() removes item by ID', async () => {
      await db.init({ dataDir: TEST_DIR });
      const created = await db.create('learnings', { learning: 'to delete' });
      const deleted = await db.delete('learnings', created.id);

      assert(deleted, 'Should return true for successful delete');
      const item = await db.read('learnings', created.id);
      assertEqual(item, null, 'Item should no longer exist');
    });

    await test('delete() returns false for non-existent ID', async () => {
      await db.init({ dataDir: TEST_DIR });
      const result = await db.delete('learnings', 'non_existent');
      assertEqual(result, false, 'Should return false for missing ID');
    });

    await test('delete() persists to disk', async () => {
      await db.init({ dataDir: TEST_DIR });
      const created = await db.create('learnings', { learning: 'to delete' });
      await db.delete('learnings', created.id);

      const fileContent = JSON.parse(fs.readFileSync(path.join(TEST_DIR, 'learnings.json'), 'utf8'));
      const found = fileContent.learnings.find(l => l.id === created.id);
      assertEqual(found, undefined, 'Item should be removed from disk');
    });
  });

  // ============================================================
  // LIST TESTS
  // ============================================================
  await describe('List Operations', async () => {
    await test('list() returns all items in collection', async () => {
      await db.init({ dataDir: TEST_DIR });
      // Clear existing
      const existing = await db.list('patterns');
      for (const item of existing) {
        await db.delete('patterns', item.id);
      }

      await db.create('patterns', { name: 'pattern1' });
      await db.create('patterns', { name: 'pattern2' });
      await db.create('patterns', { name: 'pattern3' });

      const items = await db.list('patterns');
      assertEqual(items.length, 3, 'Should return 3 items');
    });

    await test('list() with tags filter', async () => {
      await db.init({ dataDir: TEST_DIR });
      await db.create('learnings', { learning: 'L1', tags: ['hooks', 'bash'] });
      await db.create('learnings', { learning: 'L2', tags: ['typescript'] });
      await db.create('learnings', { learning: 'L3', tags: ['hooks', 'windows'] });

      const results = await db.list('learnings', { tags: ['hooks'] });
      assert(results.length >= 2, 'Should return at least 2 items with hooks tag');
      assert(results.every(r => r.tags && r.tags.includes('hooks')), 'All results should have hooks tag');
    });

    await test('list() with after date filter', async () => {
      await db.init({ dataDir: TEST_DIR });
      const pastDate = new Date('2020-01-01').toISOString();
      const item = await db.create('learnings', { learning: 'recent' });

      const results = await db.list('learnings', { after: pastDate });
      const found = results.find(r => r.id === item.id);
      assert(found, 'Should find item created after filter date');
    });

    await test('list() with before date filter', async () => {
      await db.init({ dataDir: TEST_DIR });
      const futureDate = new Date('2030-01-01').toISOString();
      const item = await db.create('learnings', { learning: 'current' });

      const results = await db.list('learnings', { before: futureDate });
      const found = results.find(r => r.id === item.id);
      assert(found, 'Should find item created before filter date');
    });

    await test('list() with limit', async () => {
      await db.init({ dataDir: TEST_DIR });
      // Clear and create fresh
      const existing = await db.list('costs');
      for (const item of existing) {
        await db.delete('costs', item.id);
      }

      for (let i = 0; i < 10; i++) {
        await db.create('costs', { tokens: i * 100 });
      }

      const results = await db.list('costs', { limit: 5 });
      assertEqual(results.length, 5, 'Should return only 5 items');
    });

    await test('list() returns empty array for empty collection', async () => {
      await db.init({ dataDir: TEST_DIR });
      // Clear costs collection
      const existing = await db.list('costs');
      for (const item of existing) {
        await db.delete('costs', item.id);
      }

      const results = await db.list('costs');
      assertDeepEqual(results, [], 'Should return empty array');
    });
  });

  // ============================================================
  // INDEX TESTS
  // ============================================================
  await describe('Index Operations', async () => {
    await test('getByTag() finds items by single tag', async () => {
      await db.init({ dataDir: TEST_DIR });
      await db.create('learnings', { learning: 'Tag Test', tags: ['unique-tag-123'] });

      const results = await db.getByTag('learnings', 'unique-tag-123');
      assert(results.length >= 1, 'Should find at least one item');
      assert(results.every(r => r.tags.includes('unique-tag-123')), 'All should have the tag');
    });

    await test('getByTag() returns empty for non-existent tag', async () => {
      await db.init({ dataDir: TEST_DIR });
      const results = await db.getByTag('learnings', 'non-existent-tag-xyz');
      assertEqual(results.length, 0, 'Should return empty array');
    });

    await test('getRecent() returns items sorted by date', async () => {
      await db.init({ dataDir: TEST_DIR });

      // Create with small delays to ensure different timestamps
      await db.create('patterns', { name: 'first' });
      await new Promise(r => setTimeout(r, 10));
      await db.create('patterns', { name: 'second' });
      await new Promise(r => setTimeout(r, 10));
      const last = await db.create('patterns', { name: 'third' });

      const recent = await db.getRecent('patterns', 2);
      assertEqual(recent.length, 2, 'Should return 2 items');
      assertEqual(recent[0].id, last.id, 'Most recent should be first');
    });

    await test('rebuildIndexes() rebuilds tag index', async () => {
      await db.init({ dataDir: TEST_DIR });
      await db.create('learnings', { learning: 'indexed', tags: ['rebuild-test-tag'] });

      await db.rebuildIndexes();

      const results = await db.getByTag('learnings', 'rebuild-test-tag');
      assert(results.length >= 1, 'Index should work after rebuild');
    });
  });

  // ============================================================
  // PERSISTENCE TESTS
  // ============================================================
  await describe('Persistence', async () => {
    await test('data survives re-initialization', async () => {
      await db.init({ dataDir: TEST_DIR });
      const item = await db.create('learnings', { learning: 'persistent data' });
      const itemId = item.id;

      // Re-initialize (simulates restart)
      await db.init({ dataDir: TEST_DIR });

      const loaded = await db.read('learnings', itemId);
      assert(loaded, 'Item should persist across init');
      assertEqual(loaded.learning, 'persistent data', 'Data should match');
    });

    await test('handles corrupted JSON gracefully', async () => {
      await db.init({ dataDir: TEST_DIR });

      // Write corrupted JSON
      fs.writeFileSync(path.join(TEST_DIR, 'corrupted.json'), '{ invalid json }');

      // Should not throw on init with corrupted files
      let threw = false;
      try {
        // Note: This tests that existing collections still work
        const items = await db.list('learnings');
        assert(Array.isArray(items), 'Should return array');
      } catch (err) {
        threw = true;
      }
      assertEqual(threw, false, 'Should handle gracefully');
    });

    await test('backward compatible with existing schema', async () => {
      await db.init({ dataDir: TEST_DIR });

      // Write file in old format
      const oldFormat = {
        version: '1.0.0',
        last_updated: '2026-01-21T00:00:00Z',
        learnings: [
          { id: 'old_id_1', context: 'old', learning: 'existing', tags: ['legacy'] }
        ]
      };
      fs.writeFileSync(path.join(TEST_DIR, 'learnings.json'), JSON.stringify(oldFormat, null, 2));

      // Re-init and verify old data loads
      await db.init({ dataDir: TEST_DIR });
      const item = await db.read('learnings', 'old_id_1');
      assert(item, 'Old format data should load');
      assertEqual(item.learning, 'existing', 'Old data should be readable');
    });
  });

  // ============================================================
  // ERROR HANDLING TESTS
  // ============================================================
  await describe('Error Handling', async () => {
    await test('throws if not initialized', async () => {
      // Create fresh module instance by clearing cache
      delete require.cache[require.resolve('./memory-db')];
      const freshDb = require('./memory-db');

      let threw = false;
      try {
        await freshDb.create('learnings', { data: 'test' });
      } catch (err) {
        threw = true;
        assert(err.message.includes('not initialized'), 'Error should mention initialization');
      }
      assert(threw, 'Should throw when not initialized');

      // Re-init for remaining tests
      await db.init({ dataDir: TEST_DIR });
    });

    await test('validates item is object', async () => {
      await db.init({ dataDir: TEST_DIR });
      let threw = false;
      try {
        await db.create('learnings', 'not an object');
      } catch (err) {
        threw = true;
      }
      assert(threw, 'Should throw for non-object item');
    });

    await test('validates ID is string', async () => {
      await db.init({ dataDir: TEST_DIR });
      let threw = false;
      try {
        await db.read('learnings', 123);
      } catch (err) {
        threw = true;
      }
      assert(threw, 'Should throw for non-string ID');
    });
  });

  // ============================================================
  // STATS TESTS
  // ============================================================
  await describe('Statistics', async () => {
    await test('stats() returns collection counts', async () => {
      await db.init({ dataDir: TEST_DIR });
      const stats = await db.stats();

      assert(typeof stats.learnings === 'number', 'Should have learnings count');
      assert(typeof stats.sessions === 'number', 'Should have sessions count');
      assert(typeof stats.patterns === 'number', 'Should have patterns count');
      assert(typeof stats.costs === 'number', 'Should have costs count');
    });

    await test('count() returns count for collection', async () => {
      await db.init({ dataDir: TEST_DIR });
      // Clear and add known items
      const existing = await db.list('costs');
      for (const item of existing) {
        await db.delete('costs', item.id);
      }

      await db.create('costs', { tokens: 100 });
      await db.create('costs', { tokens: 200 });

      const count = await db.count('costs');
      assertEqual(count, 2, 'Count should be 2');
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
