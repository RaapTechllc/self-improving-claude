/**
 * Memory Search - Keyword-based search for memory store
 *
 * Part of AMP Guardian P2.3 RLM Integration
 * Uses Node.js built-ins only (no npm packages)
 */

const db = require('./memory-db');

// Constants
const DEFAULT_LIMIT = 50;
const MAX_QUERY_LENGTH = 1000;

/**
 * Escape special regex characters in a string
 * @security Prevents regex injection attacks
 */
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Sanitize and validate search query
 * @security Prevents injection and handles edge cases
 */
function sanitizeQuery(query) {
  if (query === null || query === undefined) {
    return '';
  }
  if (typeof query !== 'string') {
    return String(query);
  }
  // Trim and limit length
  return query.trim().slice(0, MAX_QUERY_LENGTH);
}

/**
 * Extract all string values from an object recursively
 */
function extractStringValues(obj, fields = null) {
  const values = [];

  function extract(value, key) {
    if (typeof value === 'string') {
      // If fields specified, only include matching keys
      if (fields === null || fields.includes(key)) {
        values.push(value);
      }
    } else if (Array.isArray(value)) {
      value.forEach((v, i) => extract(v, key));
    } else if (typeof value === 'object' && value !== null) {
      Object.entries(value).forEach(([k, v]) => extract(v, k));
    }
  }

  if (fields !== null) {
    // Only extract from specified fields
    for (const field of fields) {
      if (obj[field] !== undefined) {
        if (typeof obj[field] === 'string') {
          values.push(obj[field]);
        } else if (Array.isArray(obj[field])) {
          obj[field].forEach(v => {
            if (typeof v === 'string') values.push(v);
          });
        }
      }
    }
  } else {
    extract(obj, null);
  }

  return values;
}

/**
 * Check if text contains exact phrase (quoted search)
 */
function containsExactPhrase(text, phrase) {
  return text.toLowerCase().includes(phrase.toLowerCase());
}

/**
 * Calculate relevance score for an item
 * Higher score = more relevant
 */
function calculateScore(item, query, caseSensitive) {
  const allText = extractStringValues(item).join(' ');
  const searchText = caseSensitive ? allText : allText.toLowerCase();
  const searchQuery = caseSensitive ? query : query.toLowerCase();

  let score = 0;

  // Handle exact phrase matching (quoted queries)
  const phraseMatch = query.match(/^"(.+)"$/);
  if (phraseMatch) {
    const phrase = phraseMatch[1];
    if (containsExactPhrase(allText, phrase)) {
      score += 10; // High score for exact phrase match
    }
    return score;
  }

  // Split query into terms
  const terms = searchQuery.split(/\s+/).filter(t => t.length > 0);

  for (const term of terms) {
    // Count occurrences of each term
    const escapedTerm = escapeRegex(term);
    const regex = new RegExp(escapedTerm, caseSensitive ? 'g' : 'gi');
    const matches = allText.match(regex);
    if (matches) {
      score += matches.length;
    }
  }

  return score;
}

/**
 * Search across all collections or specified collections
 * @param {string} query - Search query
 * @param {object} options - Search options
 * @returns {Promise<Array>} Search results with score and collection
 */
async function search(query, options = {}) {
  const sanitizedQuery = sanitizeQuery(query);

  // Return empty for empty/whitespace queries
  if (!sanitizedQuery) {
    return [];
  }

  const {
    collections = db.getCollections(),
    fields = null,
    limit = DEFAULT_LIMIT,
    caseSensitive = false
  } = options;

  const results = [];

  for (const collection of collections) {
    try {
      const items = await db.list(collection);

      for (const item of items) {
        // Extract searchable text from specified fields or all fields
        const textValues = extractStringValues(item, fields);
        const searchText = textValues.join(' ');
        const textToSearch = caseSensitive ? searchText : searchText.toLowerCase();

        // Handle exact phrase matching
        const phraseMatch = sanitizedQuery.match(/^"(.+)"$/);
        if (phraseMatch) {
          const phrase = phraseMatch[1];
          const phraseToFind = caseSensitive ? phrase : phrase.toLowerCase();
          if (textToSearch.includes(phraseToFind)) {
            results.push({
              item,
              collection,
              score: calculateScore(item, sanitizedQuery, caseSensitive)
            });
          }
          continue;
        }

        // Regular term matching
        const terms = (caseSensitive ? sanitizedQuery : sanitizedQuery.toLowerCase())
          .split(/\s+/)
          .filter(t => t.length > 0);

        const hasMatch = terms.some(term => {
          const escapedTerm = escapeRegex(term);
          const regex = new RegExp(escapedTerm, caseSensitive ? '' : 'i');
          return regex.test(searchText);
        });

        if (hasMatch) {
          results.push({
            item,
            collection,
            score: calculateScore(item, sanitizedQuery, caseSensitive)
          });
        }
      }
    } catch (err) {
      // Skip invalid collections
      continue;
    }
  }

  // Sort by score descending
  results.sort((a, b) => b.score - a.score);

  // Apply limit
  return results.slice(0, limit);
}

/**
 * Search within a single collection
 * @param {string} collection - Collection name
 * @param {string} query - Search query
 * @param {object} options - Search options
 * @returns {Promise<Array>} Search results
 */
async function searchCollection(collection, query, options = {}) {
  return search(query, { ...options, collections: [collection] });
}

/**
 * Search by tags
 * @param {string[]} tags - Tags to search for (union/OR)
 * @param {object} options - Search options
 * @returns {Promise<Array>} Items with matching tags
 */
async function searchByTags(tags, options = {}) {
  if (!Array.isArray(tags) || tags.length === 0) {
    return [];
  }

  const {
    collections = db.getCollections(),
    limit = DEFAULT_LIMIT
  } = options;

  const results = [];

  for (const collection of collections) {
    try {
      const items = await db.list(collection);

      for (const item of items) {
        if (item.tags && Array.isArray(item.tags)) {
          const hasMatchingTag = tags.some(tag => item.tags.includes(tag));
          if (hasMatchingTag) {
            // Score based on number of matching tags
            const matchCount = tags.filter(tag => item.tags.includes(tag)).length;
            results.push({
              item,
              collection,
              score: matchCount
            });
          }
        }
      }
    } catch (err) {
      continue;
    }
  }

  // Sort by score descending
  results.sort((a, b) => b.score - a.score);

  return results.slice(0, limit);
}

/**
 * Search by date range
 * @param {string|null} after - ISO date string (items after this date)
 * @param {string|null} before - ISO date string (items before this date)
 * @param {object} options - Search options
 * @returns {Promise<Array>} Items within date range
 */
async function searchByDate(after, before, options = {}) {
  const {
    collections = db.getCollections(),
    limit = DEFAULT_LIMIT
  } = options;

  // Parse dates
  let afterDate = null;
  let beforeDate = null;

  if (after) {
    afterDate = new Date(after);
    if (isNaN(afterDate.getTime())) {
      afterDate = null;
    }
  }

  if (before) {
    beforeDate = new Date(before);
    if (isNaN(beforeDate.getTime())) {
      beforeDate = null;
    }
  }

  // If both dates are invalid, return empty
  if (!afterDate && !beforeDate) {
    return [];
  }

  // Check for impossible range (after > before)
  if (afterDate && beforeDate && afterDate > beforeDate) {
    return [];
  }

  const results = [];

  for (const collection of collections) {
    try {
      const items = await db.list(collection);

      for (const item of items) {
        const itemDate = new Date(item.created_at || item.ended_at);
        if (isNaN(itemDate.getTime())) {
          continue;
        }

        let inRange = true;

        if (afterDate && itemDate < afterDate) {
          inRange = false;
        }

        if (beforeDate && itemDate > beforeDate) {
          inRange = false;
        }

        if (inRange) {
          results.push({
            item,
            collection,
            score: itemDate.getTime() // Score by date for sorting
          });
        }
      }
    } catch (err) {
      continue;
    }
  }

  // Sort by date descending (most recent first)
  results.sort((a, b) => b.score - a.score);

  return results.slice(0, limit);
}

module.exports = {
  search,
  searchCollection,
  searchByTags,
  searchByDate
};
