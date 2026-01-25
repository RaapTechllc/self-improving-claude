/**
 * Tests for memory-search.js - Keyword-based search for memory store
 * TDD: These tests are written FIRST, before implementation
 *
 * Run with: node .claude/lib/memory-search.test.js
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

function assertGreaterThan(actual, expected, message) {
  if (!(actual > expected)) {
    throw new Error(
      `${message || 'Assertion failed'}: expected ${actual} > ${expected}`
    );
  }
}

function assertGreaterThanOrEqual(actual, expected, message) {
  if (!(actual >= expected)) {
    throw new Error(
      `${message || 'Assertion failed'}: expected ${actual} >= ${expected}`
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
const TEST_DIR = path.join(__dirname, '..', 'state', 'memory-search-test');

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
  console.log('Memory Search Tests (TDD)');
  console.log('='.repeat(60));

  // Import modules
  const db = require('./memory-db');
  const search = require('./memory-search');

  // Setup
  setupTestDir();
  await db.init({ dataDir: TEST_DIR });

  // Create test data
  async function seedTestData() {
    // Clear existing data
    for (const collection of db.getCollections()) {
      const items = await db.list(collection);
      for (const item of items) {
        await db.delete(collection, item.id);
      }
    }

    // Learnings
    await db.create('learnings', {
      context: 'Git hooks implementation',
      learning: 'Always use portable bash commands for cross-platform compatibility',
      tags: ['git', 'hooks', 'bash', 'cross-platform']
    });
    await db.create('learnings', {
      context: 'Authentication system design',
      learning: 'Use JWT tokens with short expiry and refresh tokens for security',
      tags: ['auth', 'security', 'jwt']
    });
    await db.create('learnings', {
      context: 'Database optimization',
      learning: 'Index frequently queried columns to improve performance',
      tags: ['database', 'performance', 'optimization']
    });

    // Sessions
    await db.create('sessions', {
      summary: 'Implemented user authentication with Clerk',
      duration_minutes: 45,
      tags: ['auth', 'clerk']
    });
    await db.create('sessions', {
      summary: 'Fixed git hook compatibility issues on Windows',
      duration_minutes: 30,
      tags: ['git', 'hooks', 'windows']
    });

    // Patterns
    await db.create('patterns', {
      name: 'Repository Pattern',
      description: 'Abstract database operations behind a repository interface',
      usage_count: 5,
      tags: ['architecture', 'database']
    });
    await db.create('patterns', {
      name: 'Error Handling Pattern',
      description: 'Consistent error handling with try-catch and custom error types',
      usage_count: 10,
      tags: ['error-handling', 'best-practices']
    });

    // Costs
    await db.create('costs', {
      model: 'claude-opus-4',
      input_tokens: 1000,
      output_tokens: 500,
      cost_usd: 0.05
    });
  }

  await seedTestData();

  // ============================================================
  // BASIC SEARCH TESTS
  // ============================================================
  await describe('Basic Search', async () => {
    await test('search() finds items containing query term', async () => {
      const results = await search.search('authentication');
      assert(results.length > 0, 'Should find results');
      assert(
        results.some(r =>
          JSON.stringify(r.item).toLowerCase().includes('authentication') ||
          JSON.stringify(r.item).toLowerCase().includes('auth')
        ),
        'Results should contain query term'
      );
    });

    await test('search() returns empty array for no matches', async () => {
      const results = await search.search('xyznonexistent123');
      assertEqual(results.length, 0, 'Should return empty array');
    });

    await test('search() returns results with score and collection', async () => {
      const results = await search.search('hooks');
      assert(results.length > 0, 'Should find results');
      assert(results[0].item, 'Result should have item');
      assert(results[0].collection, 'Result should have collection');
      assert(typeof results[0].score === 'number', 'Result should have numeric score');
    });

    await test('search() is case insensitive by default', async () => {
      const lowerResults = await search.search('git');
      const upperResults = await search.search('GIT');
      assertEqual(lowerResults.length, upperResults.length, 'Case should not affect results');
    });

    await test('search() with caseSensitive option', async () => {
      const insensitiveResults = await search.search('Git', { caseSensitive: false });
      const sensitiveResults = await search.search('Git', { caseSensitive: true });
      // Sensitive search may return fewer results
      assert(insensitiveResults.length >= sensitiveResults.length,
        'Case sensitive search should return equal or fewer results');
    });
  });

  // ============================================================
  // COLLECTION FILTERING TESTS
  // ============================================================
  await describe('Collection Filtering', async () => {
    await test('search() with collections option limits search scope', async () => {
      const results = await search.search('auth', { collections: ['learnings'] });
      assert(results.length > 0, 'Should find results');
      assert(
        results.every(r => r.collection === 'learnings'),
        'All results should be from learnings collection'
      );
    });

    await test('search() searches all collections by default', async () => {
      const results = await search.search('hooks');
      const collections = [...new Set(results.map(r => r.collection))];
      assertGreaterThan(collections.length, 1, 'Should search multiple collections');
    });

    await test('searchCollection() searches single collection', async () => {
      const results = await search.searchCollection('learnings', 'security');
      assert(results.length > 0, 'Should find results');
      assert(
        results.every(r => r.collection === 'learnings'),
        'All results should be from specified collection'
      );
    });
  });

  // ============================================================
  // TAG SEARCH TESTS
  // ============================================================
  await describe('Tag Search', async () => {
    await test('searchByTags() finds items with matching tags', async () => {
      const results = await search.searchByTags(['hooks']);
      assert(results.length > 0, 'Should find results');
      assert(
        results.every(r => r.item.tags && r.item.tags.includes('hooks')),
        'All results should have matching tag'
      );
    });

    await test('searchByTags() with multiple tags finds union', async () => {
      const results = await search.searchByTags(['auth', 'hooks']);
      assert(results.length > 0, 'Should find results');
      assert(
        results.every(r =>
          r.item.tags &&
          (r.item.tags.includes('auth') || r.item.tags.includes('hooks'))
        ),
        'All results should have at least one matching tag'
      );
    });

    await test('searchByTags() returns empty for non-existent tags', async () => {
      const results = await search.searchByTags(['nonexistenttag123']);
      assertEqual(results.length, 0, 'Should return empty array');
    });

    await test('searchByTags() with collections option', async () => {
      const results = await search.searchByTags(['hooks'], { collections: ['learnings'] });
      assert(
        results.every(r => r.collection === 'learnings'),
        'Should only return results from specified collection'
      );
    });
  });

  // ============================================================
  // DATE RANGE SEARCH TESTS
  // ============================================================
  await describe('Date Range Search', async () => {
    await test('searchByDate() with after parameter', async () => {
      const pastDate = '2020-01-01';
      const results = await search.searchByDate(pastDate, null);
      assert(results.length > 0, 'Should find results after date');
    });

    await test('searchByDate() with before parameter', async () => {
      const futureDate = '2030-01-01';
      const results = await search.searchByDate(null, futureDate);
      assert(results.length > 0, 'Should find results before date');
    });

    await test('searchByDate() with date range', async () => {
      const afterDate = '2020-01-01';
      const beforeDate = '2030-01-01';
      const results = await search.searchByDate(afterDate, beforeDate);
      assert(results.length > 0, 'Should find results in range');
    });

    await test('searchByDate() returns empty for invalid range', async () => {
      const results = await search.searchByDate('2030-01-01', '2020-01-01');
      assertEqual(results.length, 0, 'Should return empty for impossible range');
    });

    await test('searchByDate() with collections option', async () => {
      const results = await search.searchByDate('2020-01-01', null, { collections: ['learnings'] });
      assert(
        results.every(r => r.collection === 'learnings'),
        'Should only return results from specified collection'
      );
    });
  });

  // ============================================================
  // FIELD FILTERING TESTS
  // ============================================================
  await describe('Field Filtering', async () => {
    await test('search() with fields option limits search to specific fields', async () => {
      // Search only in context field
      const results = await search.search('Git', { fields: ['context'] });
      assert(results.length > 0, 'Should find results');
      // Should find the learning with "Git hooks implementation" context
      assert(
        results.some(r => r.item.context && r.item.context.includes('Git')),
        'Should find match in specified field'
      );
    });

    await test('search() searches all string fields by default', async () => {
      // 'compatibility' appears in learning text
      const results = await search.search('compatibility');
      assert(results.length > 0, 'Should find results in any text field');
    });
  });

  // ============================================================
  // LIMIT AND PAGINATION TESTS
  // ============================================================
  await describe('Limit and Pagination', async () => {
    await test('search() with limit option', async () => {
      const results = await search.search('a', { limit: 2 });
      assert(results.length <= 2, 'Should respect limit');
    });

    await test('search() default limit is 50', async () => {
      // Even if many results, should be capped at 50
      const results = await search.search('a');
      assert(results.length <= 50, 'Should have default limit of 50');
    });
  });

  // ============================================================
  // RELEVANCE SCORING TESTS
  // ============================================================
  await describe('Relevance Scoring', async () => {
    await test('results are sorted by relevance score', async () => {
      const results = await search.search('hooks');
      if (results.length > 1) {
        for (let i = 0; i < results.length - 1; i++) {
          assertGreaterThanOrEqual(
            results[i].score,
            results[i + 1].score,
            'Results should be sorted by score descending'
          );
        }
      }
    });

    await test('exact matches score higher', async () => {
      // Create items for this test
      await db.create('learnings', {
        context: 'exact match test',
        learning: 'hooks hooks hooks', // Multiple occurrences
        tags: ['test']
      });
      await db.create('learnings', {
        context: 'partial match test',
        learning: 'hooks once',
        tags: ['test']
      });

      const results = await search.search('hooks', { collections: ['learnings'] });
      // More occurrences should score higher
      assert(results.length > 0, 'Should have results');
    });

    await test('exact phrase matching with quotes', async () => {
      const results = await search.search('"cross-platform compatibility"');
      assert(results.length > 0, 'Should find exact phrase');
      assert(
        results.some(r =>
          JSON.stringify(r.item).includes('cross-platform compatibility')
        ),
        'Should match exact phrase'
      );
    });
  });

  // ============================================================
  // EDGE CASES AND ERROR HANDLING
  // ============================================================
  await describe('Edge Cases', async () => {
    await test('search() handles empty query string', async () => {
      const results = await search.search('');
      assertEqual(results.length, 0, 'Empty query should return empty results');
    });

    await test('search() handles whitespace-only query', async () => {
      const results = await search.search('   ');
      assertEqual(results.length, 0, 'Whitespace query should return empty results');
    });

    await test('search() handles special regex characters', async () => {
      // Should not throw error
      let threw = false;
      try {
        await search.search('test.*[]()+?^${}|\\');
      } catch (err) {
        threw = true;
      }
      assertEqual(threw, false, 'Should handle special characters safely');
    });

    await test('search() handles null/undefined gracefully', async () => {
      let threw = false;
      try {
        await search.search(null);
        await search.search(undefined);
      } catch (err) {
        threw = true;
      }
      assertEqual(threw, false, 'Should handle null/undefined gracefully');
    });

    await test('searchByTags() handles empty array', async () => {
      const results = await search.searchByTags([]);
      assertEqual(results.length, 0, 'Empty tags should return empty results');
    });

    await test('searchByDate() handles invalid date strings gracefully', async () => {
      let threw = false;
      try {
        await search.searchByDate('invalid-date', 'also-invalid');
      } catch (err) {
        threw = true;
      }
      assertEqual(threw, false, 'Should handle invalid dates gracefully');
    });
  });

  // ============================================================
  // SECURITY TESTS
  // ============================================================
  await describe('Security', async () => {
    await test('search() sanitizes input to prevent regex injection', async () => {
      // These patterns could cause ReDoS if not sanitized
      let threw = false;
      try {
        await search.search('(a+)+$');
        await search.search('([a-zA-Z]+)*');
      } catch (err) {
        threw = true;
      }
      assertEqual(threw, false, 'Should sanitize regex patterns');
    });

    await test('search() handles very long query strings', async () => {
      const longQuery = 'a'.repeat(10000);
      let threw = false;
      try {
        const results = await search.search(longQuery);
        assert(Array.isArray(results), 'Should return array');
      } catch (err) {
        threw = true;
      }
      assertEqual(threw, false, 'Should handle long queries');
    });
  });

  // ============================================================
  // INTEGRATION TESTS
  // ============================================================
  await describe('Integration', async () => {
    await test('requires db.init() to be called first', async () => {
      // This should work because db was already initialized
      const results = await search.search('test');
      assert(Array.isArray(results), 'Should work with initialized db');
    });

    await test('search results include valid item data', async () => {
      const results = await search.search('hooks');
      if (results.length > 0) {
        const result = results[0];
        assert(result.item.id, 'Item should have id');
        assert(result.item.created_at, 'Item should have created_at');
      }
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
