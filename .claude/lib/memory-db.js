/**
 * Memory DB - JSON-based memory store with CRUD operations
 *
 * Part of AMP Guardian P2.3 RLM Integration
 * Uses Node.js built-ins only (no npm packages)
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Constants
const COLLECTIONS = ['learnings', 'sessions', 'patterns', 'costs'];
const ID_PREFIXES = {
  learnings: 'lrn_',
  sessions: 'sess_',
  patterns: 'pat_',
  costs: 'cost_'
};

// Security constants
const DANGEROUS_KEYS = ['__proto__', 'constructor', 'prototype'];
const MAX_COLLECTION_SIZE = 10000;
const MAX_ITEM_SIZE_BYTES = 1024 * 1024; // 1MB
const ID_RANDOM_BYTES = 8; // 16 hex chars = 128 bits of entropy

// Module state
let initialized = false;
let dataDir = null;
let data = {};
let indexes = {
  tags: {},      // { tag: [id1, id2, ...] }
  dates: {}      // { collection: [{ id, date }, ...] sorted by date }
};

/**
 * Generate a unique ID with collection prefix
 */
function generateId(collection) {
  const prefix = ID_PREFIXES[collection] || '';
  const random = crypto.randomBytes(8).toString('hex');
  return `${prefix}${random}`;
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

/**
 * Validate path is within allowed directories
 * @security Prevents path traversal attacks
 */
function validateDataDir(dirPath) {
  const os = require('os');
  const resolved = path.resolve(dirPath);
  const allowedBases = [
    path.resolve(process.cwd(), '.claude'),
    path.resolve(os.homedir(), '.claude')
  ];

  if (!allowedBases.some(base => resolved.startsWith(base + path.sep) || resolved === base)) {
    throw new Error('dataDir must be within .claude directory');
  }
  return resolved;
}

/**
 * Get collection key name in JSON file
 */
function getCollectionKey(collection) {
  return collection;
}

/**
 * Load a collection from disk
 */
function loadCollection(collection) {
  const filePath = path.join(dataDir, `${collection}.json`);

  if (fs.existsSync(filePath)) {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(content);
      return parsed[getCollectionKey(collection)] || [];
    } catch (err) {
      // Corrupted file, return empty
      return [];
    }
  }

  return [];
}

/**
 * Save a collection to disk
 */
function saveCollection(collection) {
  const filePath = path.join(dataDir, `${collection}.json`);
  const fileData = {
    version: '1.0.0',
    last_updated: getTimestamp(),
    [getCollectionKey(collection)]: data[collection]
  };

  ensureDir(dataDir);
  fs.writeFileSync(filePath, JSON.stringify(fileData, null, 2), 'utf8');
}

/**
 * Build tag index for a collection
 */
function buildTagIndex(collection) {
  const items = data[collection] || [];
  items.forEach(item => {
    if (item.tags && Array.isArray(item.tags)) {
      item.tags.forEach(tag => {
        if (!indexes.tags[tag]) {
          indexes.tags[tag] = [];
        }
        if (!indexes.tags[tag].includes(item.id)) {
          indexes.tags[tag].push(item.id);
        }
      });
    }
  });
}

/**
 * Build date index for a collection
 */
function buildDateIndex(collection) {
  const items = data[collection] || [];
  indexes.dates[collection] = items
    .map(item => ({
      id: item.id,
      date: item.created_at || item.ended_at || getTimestamp()
    }))
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}

/**
 * Update tag index after item change
 */
function updateTagIndex(item, oldTags = []) {
  // Remove old tags
  oldTags.forEach(tag => {
    if (indexes.tags[tag]) {
      indexes.tags[tag] = indexes.tags[tag].filter(id => id !== item.id);
    }
  });

  // Add new tags
  if (item.tags && Array.isArray(item.tags)) {
    item.tags.forEach(tag => {
      if (!indexes.tags[tag]) {
        indexes.tags[tag] = [];
      }
      if (!indexes.tags[tag].includes(item.id)) {
        indexes.tags[tag].push(item.id);
      }
    });
  }
}

/**
 * Remove item from tag index
 */
function removeFromTagIndex(item) {
  if (item.tags && Array.isArray(item.tags)) {
    item.tags.forEach(tag => {
      if (indexes.tags[tag]) {
        indexes.tags[tag] = indexes.tags[tag].filter(id => id !== item.id);
      }
    });
  }
}

// ============================================================
// PUBLIC API
// ============================================================

/**
 * Initialize the database
 * @param {object} options - { dataDir: string }
 */
async function init(options = {}) {
  const requestedDir = options.dataDir || path.join(process.cwd(), '.claude', 'state', 'memory');
  dataDir = validateDataDir(requestedDir);
  ensureDir(dataDir);

  // Load all collections
  COLLECTIONS.forEach(collection => {
    data[collection] = loadCollection(collection);
    // Ensure file exists
    if (!fs.existsSync(path.join(dataDir, `${collection}.json`))) {
      saveCollection(collection);
    }
  });

  // Rebuild indexes
  indexes = { tags: {}, dates: {} };
  COLLECTIONS.forEach(collection => {
    buildTagIndex(collection);
    buildDateIndex(collection);
  });

  initialized = true;
}

/**
 * Check if database is initialized
 */
function isInitialized() {
  return initialized;
}

/**
 * Get list of all collections
 */
function getCollections() {
  return [...COLLECTIONS];
}

/**
 * Validate collection name
 */
function validateCollection(collection) {
  if (!COLLECTIONS.includes(collection)) {
    throw new Error(`Invalid collection: ${collection}. Valid: ${COLLECTIONS.join(', ')}`);
  }
}

/**
 * Validate initialization
 */
function validateInit() {
  if (!initialized) {
    throw new Error('Database not initialized. Call init() first.');
  }
}

/**
 * Create a new item in a collection
 * @param {string} collection - Collection name
 * @param {object} item - Item data
 * @returns {object} Created item with ID
 * @security Sanitizes input to prevent prototype pollution
 */
async function create(collection, item) {
  validateInit();
  validateCollection(collection);

  if (typeof item !== 'object' || item === null || Array.isArray(item)) {
    throw new Error('Item must be a plain object');
  }

  // Security: Check collection size limit
  if (data[collection].length >= MAX_COLLECTION_SIZE) {
    throw new Error(`Collection ${collection} at capacity (${MAX_COLLECTION_SIZE} items)`);
  }

  // Security: Sanitize item to prevent prototype pollution
  const sanitizedItem = sanitizeObject(item);

  // Security: Check item size limit
  const itemSize = JSON.stringify(sanitizedItem).length;
  if (itemSize > MAX_ITEM_SIZE_BYTES) {
    throw new Error(`Item exceeds size limit (${MAX_ITEM_SIZE_BYTES} bytes)`);
  }

  const newItem = {
    ...sanitizedItem,
    id: generateId(collection),
    created_at: getTimestamp()
  };

  data[collection].push(newItem);
  saveCollection(collection);

  // Update indexes
  updateTagIndex(newItem, []);
  indexes.dates[collection].unshift({ id: newItem.id, date: newItem.created_at });

  return newItem;
}

/**
 * Read an item by ID
 * @param {string} collection - Collection name
 * @param {string} id - Item ID
 * @returns {object|null} Item or null if not found
 */
async function read(collection, id) {
  validateInit();
  validateCollection(collection);

  if (typeof id !== 'string') {
    throw new Error('ID must be a string');
  }

  const item = data[collection].find(i => i.id === id);
  return item || null;
}

/**
 * Update an existing item
 * @param {string} collection - Collection name
 * @param {string} id - Item ID
 * @param {object} updates - Fields to update
 * @returns {object|null} Updated item or null if not found
 * @security Sanitizes updates to prevent prototype pollution
 */
async function update(collection, id, updates) {
  validateInit();
  validateCollection(collection);

  const index = data[collection].findIndex(i => i.id === id);
  if (index === -1) {
    return null;
  }

  const oldItem = data[collection][index];
  const oldTags = oldItem.tags || [];

  // Security: Sanitize updates to prevent prototype pollution
  const sanitizedUpdates = sanitizeObject(updates);

  // Merge updates, but preserve ID and created_at
  const updatedItem = {
    ...oldItem,
    ...sanitizedUpdates,
    id: oldItem.id,
    created_at: oldItem.created_at,
    updated_at: getTimestamp()
  };

  data[collection][index] = updatedItem;
  saveCollection(collection);

  // Update indexes
  updateTagIndex(updatedItem, oldTags);

  return updatedItem;
}

/**
 * Delete an item by ID
 * @param {string} collection - Collection name
 * @param {string} id - Item ID
 * @returns {boolean} True if deleted, false if not found
 */
async function deleteItem(collection, id) {
  validateInit();
  validateCollection(collection);

  const index = data[collection].findIndex(i => i.id === id);
  if (index === -1) {
    return false;
  }

  const item = data[collection][index];
  removeFromTagIndex(item);

  data[collection].splice(index, 1);
  saveCollection(collection);

  // Update date index
  indexes.dates[collection] = indexes.dates[collection].filter(d => d.id !== id);

  return true;
}

/**
 * List items in a collection with optional filters
 * @param {string} collection - Collection name
 * @param {object} filter - Optional filters { tags, after, before, limit }
 * @returns {array} Matching items
 */
async function list(collection, filter = {}) {
  validateInit();
  validateCollection(collection);

  let results = [...data[collection]];

  // Filter by tags
  if (filter.tags && Array.isArray(filter.tags) && filter.tags.length > 0) {
    results = results.filter(item => {
      if (!item.tags || !Array.isArray(item.tags)) return false;
      return filter.tags.some(tag => item.tags.includes(tag));
    });
  }

  // Filter by after date
  if (filter.after) {
    const afterDate = new Date(filter.after);
    results = results.filter(item => {
      const itemDate = new Date(item.created_at || item.ended_at);
      return itemDate >= afterDate;
    });
  }

  // Filter by before date
  if (filter.before) {
    const beforeDate = new Date(filter.before);
    results = results.filter(item => {
      const itemDate = new Date(item.created_at || item.ended_at);
      return itemDate <= beforeDate;
    });
  }

  // Sort by date (newest first)
  results.sort((a, b) => {
    const dateA = new Date(a.created_at || a.ended_at || 0);
    const dateB = new Date(b.created_at || b.ended_at || 0);
    return dateB - dateA;
  });

  // Apply limit
  if (filter.limit && typeof filter.limit === 'number') {
    results = results.slice(0, filter.limit);
  }

  return results;
}

/**
 * Get items by tag
 * @param {string} collection - Collection name
 * @param {string} tag - Tag to search for
 * @returns {array} Items with the tag
 */
async function getByTag(collection, tag) {
  validateInit();
  validateCollection(collection);

  const ids = indexes.tags[tag] || [];
  return data[collection].filter(item => ids.includes(item.id));
}

/**
 * Get most recent items
 * @param {string} collection - Collection name
 * @param {number} count - Number of items to return
 * @returns {array} Most recent items
 */
async function getRecent(collection, count = 10) {
  validateInit();
  validateCollection(collection);

  const dateIndex = indexes.dates[collection] || [];
  const recentIds = dateIndex.slice(0, count).map(d => d.id);

  return recentIds
    .map(id => data[collection].find(item => item.id === id))
    .filter(Boolean);
}

/**
 * Rebuild all indexes
 */
async function rebuildIndexes() {
  validateInit();

  indexes = { tags: {}, dates: {} };
  COLLECTIONS.forEach(collection => {
    buildTagIndex(collection);
    buildDateIndex(collection);
  });
}

/**
 * Get statistics for all collections
 * @returns {object} Counts for each collection
 */
async function stats() {
  validateInit();

  const result = {};
  COLLECTIONS.forEach(collection => {
    result[collection] = data[collection].length;
  });
  return result;
}

/**
 * Get count for a single collection
 * @param {string} collection - Collection name
 * @returns {number} Number of items
 */
async function count(collection) {
  validateInit();
  validateCollection(collection);

  return data[collection].length;
}

module.exports = {
  // Initialization
  init,
  isInitialized,
  getCollections,

  // CRUD
  create,
  read,
  update,
  delete: deleteItem,
  list,

  // Indexing
  getByTag,
  getRecent,
  rebuildIndexes,

  // Statistics
  stats,
  count
};
