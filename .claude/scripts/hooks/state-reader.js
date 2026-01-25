#!/usr/bin/env node
/**
 * State Reader - Session Context Injector
 *
 * SessionStart hook that reads STATE.md and outputs context for injection.
 * Provides compact session resumption info.
 */

const fs = require('fs');
const path = require('path');

const PROJECT_DIR = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const STATE_PATH = path.join(PROJECT_DIR, '.claude/state/STATE.md');
const PROFILE_PATH = path.join(PROJECT_DIR, '.claude/state/active-profile.txt');

// Colors
const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m'
};

function getActiveProfile() {
  try {
    if (fs.existsSync(PROFILE_PATH)) {
      return fs.readFileSync(PROFILE_PATH, 'utf8').trim();
    }
  } catch (err) {
    // Silent fail
  }
  return null;
}

function extractKeyInfo(stateContent) {
  // Extract key fields from STATE.md using regex
  const extractField = (label) => {
    const regex = new RegExp(`## ${label}\\n+([^#]+)`, 'i');
    const match = stateContent.match(regex);
    return match ? match[1].trim() : null;
  };

  return {
    activeGoal: extractField('Active Goal'),
    nextStep: extractField('Next Atomic Step'),
    progress: extractField('Progress')
  };
}

function injectSessionContext() {
  console.log('');
  console.log(`${colors.cyan}${colors.bold}--- SESSION START ---${colors.reset}`);

  // Show active profile if set
  const profile = getActiveProfile();
  if (profile) {
    console.log(`${colors.dim}Profile: ${profile}${colors.reset}`);
  }

  // Check for STATE.md
  if (!fs.existsSync(STATE_PATH)) {
    console.log(`${colors.dim}No previous session state found.${colors.reset}`);
    console.log(`${colors.cyan}${colors.bold}--- END SESSION START ---${colors.reset}`);
    console.log('');
    return;
  }

  const stateContent = fs.readFileSync(STATE_PATH, 'utf8');
  const info = extractKeyInfo(stateContent);

  console.log('');
  console.log(`${colors.yellow}${colors.bold}Previous Session State:${colors.reset}`);
  console.log('');

  if (info.activeGoal && info.activeGoal !== '_No active goal set_') {
    console.log(`${colors.bold}Goal:${colors.reset} ${info.activeGoal}`);
  }

  if (info.nextStep && info.nextStep !== '_Awaiting user input_') {
    console.log(`${colors.bold}Next Step:${colors.reset} ${info.nextStep}`);
  }

  // Show progress summary
  if (info.progress && info.progress !== '_No tasks tracked_') {
    const tasks = info.progress.split('\n').filter(l => l.trim());
    const done = tasks.filter(t => t.includes('[x]')).length;
    const total = tasks.length;
    console.log(`${colors.bold}Progress:${colors.reset} ${done}/${total} tasks complete`);
  }

  console.log('');
  console.log(`${colors.dim}Full state: .claude/state/STATE.md${colors.reset}`);
  console.log(`${colors.dim}Resume: Read STATE.md for full context${colors.reset}`);
  console.log('');
  console.log(`${colors.cyan}${colors.bold}--- END SESSION START ---${colors.reset}`);
  console.log('');
}

// Main execution
try {
  injectSessionContext();
} catch (err) {
  console.error(`[State Reader] Error: ${err.message}`);
}

process.exit(0);
