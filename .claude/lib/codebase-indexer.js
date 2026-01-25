/**
 * Codebase Indexer - Index project files for RLM-style querying
 * Part of AMP Guardian P2.3 RLM Integration | Node.js built-ins only
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Constants
const DEFAULT_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.py', '.md'];
const DEFAULT_EXCLUDE = ['node_modules', '.git', 'dist', 'build', '.next', '__pycache__'];
const DEFAULT_MAX_FILE_SIZE = 100 * 1024; // 100KB
const SUMMARY_LENGTH = 200;
const INDEX_FILENAME = 'codebase-index.json';

// Module state
let initialized = false, dataDir = null, projectRoot = null;
let index = { files: [], totalFiles: 0, totalSize: 0, lastIndexed: null };

// Helpers
const getTimestamp = () => new Date().toISOString();
const ensureDir = (dir) => { if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true }); };
const computeHash = (content) => 'sha256:' + crypto.createHash('sha256').update(content).digest('hex');
const countLines = (content) => content.split('\n').length;
const normalizePath = (filePath, rootDir) => path.relative(rootDir, filePath).replace(/\\/g, '/');

function generateSummary(content) {
  const trimmed = content.trim();
  return trimmed.length <= SUMMARY_LENGTH ? trimmed : trimmed.substring(0, SUMMARY_LENGTH - 3) + '...';
}

// Security: Validate dataDir is within .claude directory
function validateDataDir(dirPath) {
  const os = require('os');
  const resolved = path.resolve(dirPath);
  const allowed = [path.resolve(process.cwd(), '.claude'), path.resolve(os.homedir(), '.claude')];
  if (!allowed.some(base => resolved.startsWith(base + path.sep) || resolved === base)) {
    throw new Error('dataDir must be within .claude directory');
  }
  return resolved;
}

// Security: Validate project root is safe to index
function validateProjectRoot(rootDir) {
  const resolved = path.resolve(rootDir);
  const normalized = resolved.replace(/\\/g, '/').toLowerCase();
  const blocked = ['/etc', '/usr', '/bin', '/sbin', '/var', '/root', '/home'];
  for (const b of blocked) {
    if (normalized === b || normalized.startsWith(b + '/')) {
      throw new Error('Invalid project root: system directories not allowed');
    }
  }
  if (/^[a-z]:\\?$/i.test(resolved) || /^[a-z]:\/windows/i.test(normalized)) {
    throw new Error('Invalid project root: system directories not allowed');
  }
  return resolved;
}

function shouldExclude(filePath, excludePatterns) {
  const segments = filePath.replace(/\\/g, '/').split('/');
  return excludePatterns.some(p => segments.includes(p));
}

function hasAllowedExtension(filePath, extensions) {
  return extensions.includes(path.extname(filePath).toLowerCase());
}

function getAllFiles(dirPath, options, rootDir) {
  const { extensions, exclude, maxFileSize } = options;
  const files = [];
  let entries;
  try { entries = fs.readdirSync(dirPath, { withFileTypes: true }); }
  catch { return files; }

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    const relativePath = normalizePath(fullPath, rootDir);
    if (shouldExclude(relativePath, exclude)) continue;

    if (entry.isDirectory()) {
      files.push(...getAllFiles(fullPath, options, rootDir));
    } else if (entry.isFile() && hasAllowedExtension(entry.name, extensions)) {
      try {
        const stats = fs.statSync(fullPath);
        if (stats.size <= maxFileSize) {
          files.push({ fullPath, relativePath, size: stats.size });
        }
      } catch { /* skip */ }
    }
  }
  return files;
}

function createIndexEntry({ fullPath, relativePath, size }) {
  let content;
  try { content = fs.readFileSync(fullPath, 'utf8'); }
  catch { content = fs.readFileSync(fullPath); }
  return {
    path: relativePath,
    hash: computeHash(content),
    size,
    lines: typeof content === 'string' ? countLines(content) : 0,
    summary: typeof content === 'string' ? generateSummary(content) : '[binary file]',
    lastIndexed: getTimestamp()
  };
}

function loadIndex() {
  const indexPath = path.join(dataDir, INDEX_FILENAME);
  if (fs.existsSync(indexPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
      return {
        files: parsed.files || [],
        totalFiles: parsed.totalFiles || 0,
        totalSize: parsed.totalSize || 0,
        lastIndexed: parsed.lastIndexed || null
      };
    } catch { /* corrupted */ }
  }
  return { files: [], totalFiles: 0, totalSize: 0, lastIndexed: null };
}

function saveIndex() {
  ensureDir(dataDir);
  fs.writeFileSync(
    path.join(dataDir, INDEX_FILENAME),
    JSON.stringify({ version: '1.0.0', ...index }, null, 2),
    'utf8'
  );
}

function matchPattern(filePath, pattern) {
  const np = filePath.replace(/\\/g, '/');
  const pat = pattern.replace(/\\/g, '/');
  let regex = pat
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '{{GS}}')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '.')
    .replace(/\{\{GS\}\}/g, '.*');
  if (!pat.startsWith('**')) regex = '(^|/)' + regex;
  return new RegExp(regex + '$').test(np);
}

function validateInit() {
  if (!initialized) throw new Error('Indexer not initialized. Call init() first.');
}

// === PUBLIC API ===

async function init(options = {}) {
  dataDir = validateDataDir(options.dataDir || path.join(process.cwd(), '.claude', 'state'));
  ensureDir(dataDir);
  index = loadIndex();
  initialized = true;
}

function isInitialized() { return initialized; }

async function indexProject(rootDir, options = {}) {
  validateInit();
  projectRoot = validateProjectRoot(rootDir);
  const opts = {
    extensions: options.extensions || DEFAULT_EXTENSIONS,
    exclude: options.exclude || DEFAULT_EXCLUDE,
    maxFileSize: options.maxFileSize || DEFAULT_MAX_FILE_SIZE
  };
  const files = getAllFiles(projectRoot, opts, projectRoot);
  const entries = files.map(createIndexEntry);
  index = {
    files: entries,
    totalFiles: entries.length,
    totalSize: entries.reduce((s, f) => s + f.size, 0),
    lastIndexed: getTimestamp()
  };
  saveIndex();
}

async function getIndex() {
  validateInit();
  return { ...index };
}

async function updateIndex(changedFiles) {
  validateInit();
  if (!projectRoot) throw new Error('No project indexed. Call indexProject() first.');

  for (const rel of changedFiles) {
    const normalized = rel.replace(/\\/g, '/');
    const fullPath = path.join(projectRoot, rel);
    index.files = index.files.filter(f => f.path !== normalized);
    if (fs.existsSync(fullPath)) {
      try {
        const stats = fs.statSync(fullPath);
        if (stats.isFile()) {
          index.files.push(createIndexEntry({ fullPath, relativePath: normalized, size: stats.size }));
        }
      } catch { /* skip */ }
    }
  }
  index.totalFiles = index.files.length;
  index.totalSize = index.files.reduce((s, f) => s + f.size, 0);
  index.lastIndexed = getTimestamp();
  saveIndex();
}

async function clearIndex() {
  validateInit();
  index = { files: [], totalFiles: 0, totalSize: 0, lastIndexed: getTimestamp() };
  saveIndex();
}

async function searchFiles(pattern) {
  validateInit();
  return index.files.filter(e => matchPattern(e.path, pattern));
}

async function searchContent(query, options = {}) {
  validateInit();
  if (!projectRoot) return [];
  const q = options.ignoreCase ? query.toLowerCase() : query;
  const matches = [];
  for (const entry of index.files) {
    try {
      let content = fs.readFileSync(path.join(projectRoot, entry.path), 'utf8');
      if (options.ignoreCase) content = content.toLowerCase();
      if (content.includes(q)) matches.push(entry);
    } catch { /* skip */ }
  }
  return matches;
}

function _reset() {
  initialized = false;
  dataDir = null;
  projectRoot = null;
  index = { files: [], totalFiles: 0, totalSize: 0, lastIndexed: null };
}

module.exports = {
  init, isInitialized, indexProject, getIndex, updateIndex, clearIndex,
  searchFiles, searchContent, _reset
};
