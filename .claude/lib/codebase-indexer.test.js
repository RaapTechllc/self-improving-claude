/**
 * Codebase Indexer - Test Suite
 *
 * TDD tests for codebase-indexer.js
 * Run with: node --test .claude/lib/codebase-indexer.test.js
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Test setup
const TEST_DIR = path.join(process.cwd(), '.claude', 'test-fixtures', 'indexer-test-' + Date.now());
const TEST_STATE_DIR = path.join(TEST_DIR, 'state');
const TEST_PROJECT_DIR = path.join(TEST_DIR, 'project');

// Helper to create test file structure
function createTestProject() {
  // Create directories
  fs.mkdirSync(path.join(TEST_PROJECT_DIR, 'src', 'utils'), { recursive: true });
  fs.mkdirSync(path.join(TEST_PROJECT_DIR, 'src', 'components'), { recursive: true });
  fs.mkdirSync(path.join(TEST_PROJECT_DIR, 'node_modules', 'pkg'), { recursive: true });
  fs.mkdirSync(path.join(TEST_PROJECT_DIR, '.git', 'objects'), { recursive: true });
  fs.mkdirSync(TEST_STATE_DIR, { recursive: true });

  // Create test files
  fs.writeFileSync(
    path.join(TEST_PROJECT_DIR, 'src', 'index.ts'),
    'export function main() {\n  console.log("Hello");\n}\n'
  );

  fs.writeFileSync(
    path.join(TEST_PROJECT_DIR, 'src', 'utils', 'helper.ts'),
    'export function helper() {\n  return "helper";\n}\n'
  );

  fs.writeFileSync(
    path.join(TEST_PROJECT_DIR, 'src', 'utils', 'format.js'),
    'function formatDate(d) {\n  return d.toISOString();\n}\nmodule.exports = { formatDate };\n'
  );

  fs.writeFileSync(
    path.join(TEST_PROJECT_DIR, 'src', 'components', 'Button.tsx'),
    'export function Button({ label }: { label: string }) {\n  return <button>{label}</button>;\n}\n'
  );

  fs.writeFileSync(
    path.join(TEST_PROJECT_DIR, 'README.md'),
    '# Test Project\n\nThis is a test project for indexing.\n'
  );

  // Files that should be excluded
  fs.writeFileSync(
    path.join(TEST_PROJECT_DIR, 'node_modules', 'pkg', 'index.js'),
    'module.exports = {};\n'
  );

  fs.writeFileSync(
    path.join(TEST_PROJECT_DIR, '.git', 'config'),
    '[core]\n  repositoryformatversion = 0\n'
  );
}

// Helper to clean up test files
function cleanupTestProject() {
  if (fs.existsSync(TEST_DIR)) {
    fs.rmSync(TEST_DIR, { recursive: true, force: true });
  }
}

// Import indexer (will fail until implemented)
let indexer;
try {
  indexer = require('./codebase-indexer');
} catch (e) {
  // Expected to fail before implementation
  indexer = null;
}

describe('Codebase Indexer', () => {
  beforeEach(() => {
    cleanupTestProject();
    createTestProject();
  });

  afterEach(() => {
    cleanupTestProject();
  });

  describe('init()', () => {
    test('should initialize with default options', async () => {
      assert.ok(indexer, 'Indexer module should exist');
      await indexer.init({ dataDir: TEST_STATE_DIR });
      assert.strictEqual(indexer.isInitialized(), true);
    });

    test('should create state directory if not exists', async () => {
      const newStateDir = path.join(TEST_DIR, 'new-state');
      await indexer.init({ dataDir: newStateDir });
      assert.ok(fs.existsSync(newStateDir), 'State directory should be created');
    });

    test('should reject paths outside .claude directory', async () => {
      await assert.rejects(
        async () => indexer.init({ dataDir: '/tmp/unsafe' }),
        /must be within .claude directory/
      );
    });
  });

  describe('indexProject()', () => {
    test('should index files with default extensions', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      const index = await indexer.getIndex();
      assert.ok(index.files.length > 0, 'Should have indexed files');
      assert.ok(index.totalFiles > 0, 'Should have total file count');
    });

    test('should exclude node_modules by default', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      const index = await indexer.getIndex();
      const nodeModulesFiles = index.files.filter(f => f.path.includes('node_modules'));
      assert.strictEqual(nodeModulesFiles.length, 0, 'Should not index node_modules');
    });

    test('should exclude .git by default', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      const index = await indexer.getIndex();
      const gitFiles = index.files.filter(f => f.path.includes('.git'));
      assert.strictEqual(gitFiles.length, 0, 'Should not index .git');
    });

    test('should filter by extensions', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR, {
        extensions: ['.ts', '.tsx']
      });

      const index = await indexer.getIndex();
      const jsFiles = index.files.filter(f => f.path.endsWith('.js'));
      const mdFiles = index.files.filter(f => f.path.endsWith('.md'));
      assert.strictEqual(jsFiles.length, 0, 'Should not index .js files');
      assert.strictEqual(mdFiles.length, 0, 'Should not index .md files');
    });

    test('should respect custom exclude patterns', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR, {
        exclude: ['node_modules', '.git', 'utils']
      });

      const index = await indexer.getIndex();
      const utilsFiles = index.files.filter(f => f.path.includes('utils'));
      assert.strictEqual(utilsFiles.length, 0, 'Should not index utils directory');
    });

    test('should respect maxFileSize', async () => {
      // Create a large file
      const largeContent = 'x'.repeat(200 * 1024); // 200KB
      fs.writeFileSync(path.join(TEST_PROJECT_DIR, 'large.ts'), largeContent);

      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR, {
        maxFileSize: 100 * 1024 // 100KB limit
      });

      const index = await indexer.getIndex();
      const largeFile = index.files.find(f => f.path.includes('large.ts'));
      assert.ok(!largeFile, 'Should not index files larger than maxFileSize');
    });
  });

  describe('Index Entry Format', () => {
    test('should include required fields in index entry', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      const index = await indexer.getIndex();
      const entry = index.files[0];

      assert.ok(entry.path, 'Entry should have path');
      assert.ok(entry.hash, 'Entry should have hash');
      assert.ok(entry.hash.startsWith('sha256:'), 'Hash should have sha256 prefix');
      assert.ok(typeof entry.size === 'number', 'Entry should have numeric size');
      assert.ok(typeof entry.lines === 'number', 'Entry should have line count');
      assert.ok(entry.summary, 'Entry should have summary');
      assert.ok(entry.lastIndexed, 'Entry should have lastIndexed timestamp');
    });

    test('should generate correct hash for file content', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      const index = await indexer.getIndex();
      const indexEntry = index.files.find(f => f.path.includes('index.ts'));

      // Manually compute hash
      const content = fs.readFileSync(path.join(TEST_PROJECT_DIR, 'src', 'index.ts'));
      const expectedHash = 'sha256:' + crypto.createHash('sha256').update(content).digest('hex');

      assert.strictEqual(indexEntry.hash, expectedHash, 'Hash should match file content');
    });

    test('should truncate summary to 200 chars', async () => {
      // Create file with long content
      const longContent = 'a'.repeat(500) + '\nMore content';
      fs.writeFileSync(path.join(TEST_PROJECT_DIR, 'src', 'long.ts'), longContent);

      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      const index = await indexer.getIndex();
      const entry = index.files.find(f => f.path.includes('long.ts'));

      assert.ok(entry.summary.length <= 200, 'Summary should be max 200 chars');
    });
  });

  describe('getIndex()', () => {
    test('should return full index with metadata', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      const index = await indexer.getIndex();

      assert.ok(Array.isArray(index.files), 'Should have files array');
      assert.ok(typeof index.totalFiles === 'number', 'Should have totalFiles');
      assert.ok(typeof index.totalSize === 'number', 'Should have totalSize');
      assert.ok(index.lastIndexed, 'Should have lastIndexed timestamp');
    });

    test('should return empty index before indexing', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });

      const index = await indexer.getIndex();

      assert.strictEqual(index.files.length, 0, 'Should have no files');
      assert.strictEqual(index.totalFiles, 0, 'Should have zero total');
    });
  });

  describe('updateIndex()', () => {
    test('should update index for changed files', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      // Modify a file
      const filePath = path.join(TEST_PROJECT_DIR, 'src', 'index.ts');
      const newContent = 'export function updated() { return "updated"; }\n';
      fs.writeFileSync(filePath, newContent);

      // Update index for that file
      await indexer.updateIndex(['src/index.ts']);

      const index = await indexer.getIndex();
      const entry = index.files.find(f => f.path === 'src/index.ts');

      // Verify hash changed
      const expectedHash = 'sha256:' + crypto.createHash('sha256').update(newContent).digest('hex');
      assert.strictEqual(entry.hash, expectedHash, 'Hash should reflect new content');
    });

    test('should add new files to index', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      // Create new file
      const newFilePath = path.join(TEST_PROJECT_DIR, 'src', 'newfile.ts');
      fs.writeFileSync(newFilePath, 'export const NEW = true;\n');

      // Update index
      await indexer.updateIndex(['src/newfile.ts']);

      const index = await indexer.getIndex();
      const entry = index.files.find(f => f.path === 'src/newfile.ts');

      assert.ok(entry, 'New file should be in index');
    });

    test('should remove deleted files from index', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      // Delete a file
      const filePath = path.join(TEST_PROJECT_DIR, 'src', 'utils', 'helper.ts');
      fs.unlinkSync(filePath);

      // Update index
      await indexer.updateIndex(['src/utils/helper.ts']);

      const index = await indexer.getIndex();
      const entry = index.files.find(f => f.path === 'src/utils/helper.ts');

      assert.ok(!entry, 'Deleted file should be removed from index');
    });
  });

  describe('clearIndex()', () => {
    test('should clear all indexed files', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      await indexer.clearIndex();

      const index = await indexer.getIndex();
      assert.strictEqual(index.files.length, 0, 'Should have no files');
      assert.strictEqual(index.totalFiles, 0, 'Total should be zero');
    });
  });

  describe('searchFiles()', () => {
    test('should find files by path pattern', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      const matches = await indexer.searchFiles('**/utils/*.ts');

      assert.ok(matches.length > 0, 'Should find matches');
      assert.ok(matches.every(f => f.path.includes('utils')), 'All matches should be in utils');
    });

    test('should find files by extension pattern', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      const matches = await indexer.searchFiles('**/*.tsx');

      assert.ok(matches.length > 0, 'Should find .tsx files');
      assert.ok(matches.every(f => f.path.endsWith('.tsx')), 'All should end with .tsx');
    });

    test('should return empty array for no matches', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      const matches = await indexer.searchFiles('**/nonexistent/*.xyz');

      assert.strictEqual(matches.length, 0, 'Should return empty array');
    });

    test('should handle simple filename pattern', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      const matches = await indexer.searchFiles('index.ts');

      assert.ok(matches.length > 0, 'Should find index.ts');
    });
  });

  describe('searchContent()', () => {
    test('should find files containing text', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      const matches = await indexer.searchContent('console.log');

      assert.ok(matches.length > 0, 'Should find files with console.log');
    });

    test('should be case sensitive by default', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      const matches = await indexer.searchContent('CONSOLE.LOG');

      assert.strictEqual(matches.length, 0, 'Should not find uppercase');
    });

    test('should support case insensitive search', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      const matches = await indexer.searchContent('HELLO', { ignoreCase: true });

      assert.ok(matches.length > 0, 'Should find with case insensitive');
    });

    test('should return empty array for no matches', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      const matches = await indexer.searchContent('xyznonexistentstring123');

      assert.strictEqual(matches.length, 0, 'Should return empty array');
    });
  });

  describe('Persistence', () => {
    test('should save index to disk', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      const indexPath = path.join(TEST_STATE_DIR, 'codebase-index.json');
      assert.ok(fs.existsSync(indexPath), 'Index file should exist');
    });

    test('should load index on init', async () => {
      // First indexing
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);
      const firstIndex = await indexer.getIndex();

      // Simulate restart by creating new instance
      // (In real test, we'd reload the module)
      await indexer.init({ dataDir: TEST_STATE_DIR });
      const loadedIndex = await indexer.getIndex();

      assert.strictEqual(loadedIndex.totalFiles, firstIndex.totalFiles, 'Should restore file count');
    });

    test('should handle corrupted index file gracefully', async () => {
      const indexPath = path.join(TEST_STATE_DIR, 'codebase-index.json');
      fs.writeFileSync(indexPath, '{ invalid json');

      await indexer.init({ dataDir: TEST_STATE_DIR });
      const index = await indexer.getIndex();

      assert.strictEqual(index.files.length, 0, 'Should start with empty index on corruption');
    });
  });

  describe('Security', () => {
    test('should validate root directory is within project', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });

      // Attempting to index system directories should be rejected
      // Use /etc on Unix or Windows system paths
      const systemPath = process.platform === 'win32' ? 'C:\\Windows' : '/etc';

      await assert.rejects(
        async () => indexer.indexProject(systemPath),
        /Invalid|outside|not allowed|system directories/i
      );
    });

    test('should sanitize file paths to prevent path traversal', async () => {
      await indexer.init({ dataDir: TEST_STATE_DIR });
      await indexer.indexProject(TEST_PROJECT_DIR);

      const index = await indexer.getIndex();

      // No paths should contain .. or be absolute
      index.files.forEach(f => {
        assert.ok(!f.path.includes('..'), 'Paths should not contain ..');
        assert.ok(!path.isAbsolute(f.path), 'Paths should be relative');
      });
    });
  });

  describe('Error Handling', () => {
    test('should throw if not initialized', async () => {
      // Use _reset to clear module state
      indexer._reset();

      await assert.rejects(
        async () => indexer.indexProject(TEST_PROJECT_DIR),
        /not initialized/i
      );

      // Re-initialize for other tests
      await indexer.init({ dataDir: TEST_STATE_DIR });
    });
  });
});

console.log('Tests defined. Run with: node --test .claude/lib/codebase-indexer.test.js');
