#!/usr/bin/env node
/**
 * Style Injector - Output Style Loader
 *
 * SessionStart hook that loads the active output style and displays it.
 * Used to configure Claude's response verbosity for the session.
 */

const fs = require('fs');
const path = require('path');

const PROJECT_DIR = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const STYLE_FILE = path.join(PROJECT_DIR, '.claude/state/active-style.txt');
const STYLES_DIR = path.join(PROJECT_DIR, '.claude/output-styles');

// Colors
const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
  bgMagenta: '\x1b[45m',
  white: '\x1b[37m'
};

function getActiveStyle() {
  try {
    if (fs.existsSync(STYLE_FILE)) {
      return fs.readFileSync(STYLE_FILE, 'utf8').trim();
    }
  } catch (err) {
    // Silent fail
  }
  return null;
}

function loadStyleContent(styleName) {
  const stylePath = path.join(STYLES_DIR, `${styleName}.md`);

  try {
    if (fs.existsSync(stylePath)) {
      return fs.readFileSync(stylePath, 'utf8');
    }
  } catch (err) {
    // Silent fail
  }
  return null;
}

function injectStyle() {
  const styleName = getActiveStyle();

  if (!styleName) {
    // No style set, use default (no output)
    return;
  }

  const styleContent = loadStyleContent(styleName);

  if (!styleContent) {
    console.log(`${colors.yellow}[Style] Warning: Style "${styleName}" not found${colors.reset}`);
    return;
  }

  // Extract description from frontmatter
  const descMatch = styleContent.match(/description:\s*(.+)/);
  const description = descMatch ? descMatch[1].trim() : '';

  console.log('');
  console.log(`${colors.bgMagenta}${colors.white}${colors.bold} OUTPUT STYLE: ${styleName.toUpperCase()} ${colors.reset}`);
  if (description) {
    console.log(`${colors.dim}${description}${colors.reset}`);
  }
  console.log('');

  // For beginner mode, show reminder
  if (styleName === 'beginner') {
    console.log(`${colors.cyan}Remember: Explain before every change.${colors.reset}`);
    console.log(`${colors.dim}Change style with: /set-style [beginner|verbose|concise]${colors.reset}`);
    console.log('');
  }

  // Output the full style content for Claude to follow
  console.log(`${colors.dim}--- ACTIVE OUTPUT STYLE ---${colors.reset}`);
  console.log(styleContent);
  console.log(`${colors.dim}--- END OUTPUT STYLE ---${colors.reset}`);
  console.log('');
}

// Main execution
try {
  injectStyle();
} catch (err) {
  console.error(`[Style Injector] Error: ${err.message}`);
}

process.exit(0);
