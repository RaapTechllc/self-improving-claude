#!/usr/bin/env node
/**
 * Context Watchdog - Traffic Light System
 *
 * PreToolUse hook that monitors context usage and provides visual feedback.
 * Blocks tool execution when context usage exceeds critical threshold.
 *
 * Traffic Light Thresholds:
 *   GREEN:  < 50% - All clear
 *   YELLOW: 50-74% - Warning, consider compacting soon
 *   ORANGE: 75-84% - Strong warning, compact recommended
 *   RED:    >= 85% - BLOCKS execution until context freed
 *
 * Exit Codes:
 *   0 - Allow tool execution
 *   2 - Block tool execution (RED threshold)
 */

const fs = require('fs');
const path = require('path');

// Configuration
const THRESHOLDS = {
  YELLOW: 50,
  ORANGE: 75,
  RED: 85
};

// Colors for terminal output
const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m'
};

// Traffic light emojis and colors
const trafficLights = {
  green: { emoji: '\x1b[32m', label: 'GREEN' },
  yellow: { emoji: '\x1b[33m', label: 'YELLOW' },
  orange: { emoji: '\x1b[38;5;208m', label: 'ORANGE' },
  red: { emoji: '\x1b[31m', label: 'RED' }
};

function getWorkflowState() {
  const workflowPath = path.join(process.env.CLAUDE_PROJECT_DIR || process.cwd(), '.claude/state/workflow.json');

  try {
    if (fs.existsSync(workflowPath)) {
      return JSON.parse(fs.readFileSync(workflowPath, 'utf8'));
    }
  } catch (err) {
    // Silent fail - workflow.json might not exist yet
  }

  return null;
}

function updateWorkflowState(updates) {
  const workflowPath = path.join(process.env.CLAUDE_PROJECT_DIR || process.cwd(), '.claude/state/workflow.json');

  try {
    let state = {};
    if (fs.existsSync(workflowPath)) {
      state = JSON.parse(fs.readFileSync(workflowPath, 'utf8'));
    }

    // Merge updates
    state = { ...state, ...updates };

    // Ensure directory exists
    const dir = path.dirname(workflowPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(workflowPath, JSON.stringify(state, null, 2));
  } catch (err) {
    // Silent fail
  }
}

function getTrafficLight(percentage) {
  if (percentage >= THRESHOLDS.RED) return 'red';
  if (percentage >= THRESHOLDS.ORANGE) return 'orange';
  if (percentage >= THRESHOLDS.YELLOW) return 'yellow';
  return 'green';
}

function formatPercentage(percentage) {
  return percentage.toFixed(1);
}

function showWarning(light, percentage, tokensUsed, maxTokens) {
  const lightInfo = trafficLights[light];
  const bar = createProgressBar(percentage, 30);

  if (light === 'red') {
    console.error('');
    console.error(`${colors.red}${colors.bold}===============================================${colors.reset}`);
    console.error(`${colors.red}${colors.bold}  CONTEXT CRITICAL - ACTION BLOCKED${colors.reset}`);
    console.error(`${colors.red}${colors.bold}===============================================${colors.reset}`);
    console.error('');
    console.error(`${lightInfo.emoji}  ${lightInfo.label}: ${formatPercentage(percentage)}% context used${colors.reset}`);
    console.error(`${colors.dim}  ${tokensUsed.toLocaleString()} / ${maxTokens.toLocaleString()} tokens${colors.reset}`);
    console.error('');
    console.error(`  ${bar}`);
    console.error('');
    console.error(`${colors.yellow}  To continue, free up context by running:${colors.reset}`);
    console.error(`${colors.cyan}    /compact${colors.reset} - Compress conversation history`);
    console.error(`${colors.cyan}    /handoff${colors.reset} - Save state and start fresh`);
    console.error('');
    console.error(`${colors.red}${colors.bold}===============================================${colors.reset}`);
    console.error('');
  } else if (light === 'orange') {
    console.error('');
    console.error(`${lightInfo.emoji}${colors.bold}  CONTEXT WARNING: ${formatPercentage(percentage)}% used${colors.reset}`);
    console.error(`${colors.dim}  ${tokensUsed.toLocaleString()} / ${maxTokens.toLocaleString()} tokens${colors.reset}`);
    console.error(`  ${bar}`);
    console.error(`${colors.yellow}  Recommended: Run /compact or /handoff soon${colors.reset}`);
    console.error('');
  } else if (light === 'yellow') {
    console.error(`${lightInfo.emoji}  Context: ${formatPercentage(percentage)}% ${colors.dim}(${tokensUsed.toLocaleString()} tokens)${colors.reset}`);
  }
  // Green: no output (silent operation)
}

function createProgressBar(percentage, width) {
  const filled = Math.round((percentage / 100) * width);
  const empty = width - filled;

  let color = colors.green;
  if (percentage >= THRESHOLDS.RED) color = colors.red;
  else if (percentage >= THRESHOLDS.ORANGE) color = '\x1b[38;5;208m'; // Orange
  else if (percentage >= THRESHOLDS.YELLOW) color = colors.yellow;

  const filledBar = color + '█'.repeat(filled) + colors.reset;
  const emptyBar = colors.dim + '░'.repeat(empty) + colors.reset;

  return `[${filledBar}${emptyBar}] ${formatPercentage(percentage)}%`;
}

// Main execution
let inputData = '';

process.stdin.on('data', (chunk) => {
  inputData += chunk;
});

process.stdin.on('end', () => {
  try {
    const context = JSON.parse(inputData);

    // Try to get token info from context
    // Note: The actual token counts may come from different fields depending on the hook context
    const tokensUsed = context.context_tokens ||
                       context.session?.tokens_used ||
                       context.conversation_tokens ||
                       0;

    const maxTokens = context.max_tokens ||
                      context.max_context_tokens ||
                      200000; // Default to 200k

    // If we can't determine token usage, allow execution
    if (tokensUsed === 0) {
      // Try to read from workflow state
      const workflow = getWorkflowState();
      if (workflow?.session?.tokens_used) {
        const percentage = (workflow.session.tokens_used / maxTokens) * 100;
        const light = getTrafficLight(percentage);
        showWarning(light, percentage, workflow.session.tokens_used, maxTokens);

        if (light === 'red') {
          process.exit(2); // Block
        }
      }
      // Otherwise allow
      console.log(inputData);
      process.exit(0);
    }

    const percentage = (tokensUsed / maxTokens) * 100;
    const light = getTrafficLight(percentage);

    // Update workflow state with current context usage
    updateWorkflowState({
      session: {
        tokens_used: tokensUsed,
        context_percentage: percentage,
        last_check: new Date().toISOString()
      }
    });

    // Show warning based on threshold
    showWarning(light, percentage, tokensUsed, maxTokens);

    // Block execution at RED threshold
    if (light === 'red') {
      process.exit(2);
    }

    // Pass through input for next hook in chain
    console.log(inputData);
    process.exit(0);

  } catch (err) {
    // On parse error, allow execution but log warning
    console.error(`${colors.dim}[Context Watchdog] Parse error: ${err.message}${colors.reset}`);
    console.log(inputData);
    process.exit(0);
  }
});

// Handle no input (direct execution)
setTimeout(() => {
  if (!inputData) {
    console.log(`
${colors.bold}Context Watchdog${colors.reset}

Traffic light system for monitoring context usage.

${colors.green}GREEN${colors.reset}   < 50%  - All clear
${colors.yellow}YELLOW${colors.reset}  50-74% - Warning
\x1b[38;5;208mORANGE${colors.reset}  75-84% - Strong warning
${colors.red}RED${colors.reset}     >= 85% - BLOCKS execution

This hook runs automatically on PreToolUse events.
`);
    process.exit(0);
  }
}, 100);
