#!/usr/bin/env node
/**
 * Code Janitor - Pre-Commit Cleanup Checker
 *
 * PreToolUse hook for git commit that checks for code cruft:
 * - console.log/debug/info statements
 * - Commented-out code blocks
 * - TODOs without ticket references
 * - Debugging artifacts
 *
 * Exit Codes:
 *   0 - Clean, allow commit
 *   2 - Issues found, block commit (can be bypassed with --no-verify)
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Colors for terminal output
const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m'
};

// Patterns to check
const PATTERNS = {
  consoleLog: {
    regex: /console\.(log|debug|info)\s*\(/,
    message: 'console.log/debug/info found',
    severity: 'warning'
  },
  consoleError: {
    regex: /console\.(error|warn)\s*\(/,
    message: 'console.error/warn (intentional?)',
    severity: 'info'
  },
  commentedCode: {
    regex: /^\s*\/\/\s*(const|let|var|function|import|export|if|else|for|while|return|class|async|await)\b/,
    message: 'Commented-out code detected',
    severity: 'warning'
  },
  todoNoTicket: {
    regex: /\/\/\s*(TODO|FIXME|HACK|XXX)(?!.*#\d)(?!.*\[.*\])/i,
    message: 'TODO/FIXME without ticket reference',
    severity: 'info'
  },
  debugger: {
    regex: /^\s*debugger\s*;?\s*$/,
    message: 'debugger statement found',
    severity: 'error'
  },
  onlyComment: {
    regex: /^\s*\/\/\s*$/,
    message: 'Empty comment line',
    severity: 'info'
  }
};

// File extensions to check
const CODE_EXTENSIONS = /\.(js|ts|tsx|jsx|mjs|cjs)$/;

function getStagedFiles() {
  try {
    const output = execSync('git diff --cached --name-only', {
      encoding: 'utf8',
      cwd: process.env.CLAUDE_PROJECT_DIR || process.cwd()
    });

    return output
      .split('\n')
      .filter(f => f.trim() && CODE_EXTENSIONS.test(f));
  } catch (err) {
    return [];
  }
}

function checkFile(filePath) {
  const issues = [];
  const fullPath = path.join(process.env.CLAUDE_PROJECT_DIR || process.cwd(), filePath);

  if (!fs.existsSync(fullPath)) {
    return issues;
  }

  const content = fs.readFileSync(fullPath, 'utf8');
  const lines = content.split('\n');

  lines.forEach((line, index) => {
    const lineNum = index + 1;

    // Skip lines that are clearly in test files
    if (filePath.includes('.test.') || filePath.includes('.spec.') || filePath.includes('__tests__')) {
      // Allow console.log in tests
      if (PATTERNS.consoleLog.regex.test(line) || PATTERNS.consoleError.regex.test(line)) {
        return;
      }
    }

    for (const [patternName, pattern] of Object.entries(PATTERNS)) {
      if (pattern.regex.test(line)) {
        // Skip consoleError as info-only
        if (patternName === 'consoleError' || patternName === 'onlyComment') {
          continue;
        }

        issues.push({
          file: filePath,
          line: lineNum,
          pattern: patternName,
          message: pattern.message,
          severity: pattern.severity,
          code: line.trim().substring(0, 60) + (line.trim().length > 60 ? '...' : '')
        });
      }
    }
  });

  return issues;
}

function formatIssues(issues) {
  const grouped = {};

  issues.forEach(issue => {
    if (!grouped[issue.file]) {
      grouped[issue.file] = [];
    }
    grouped[issue.file].push(issue);
  });

  console.error('');
  console.error(`${colors.yellow}${colors.bold}===============================================${colors.reset}`);
  console.error(`${colors.yellow}${colors.bold}  CODE JANITOR - Issues Found${colors.reset}`);
  console.error(`${colors.yellow}${colors.bold}===============================================${colors.reset}`);
  console.error('');

  let errorCount = 0;
  let warningCount = 0;

  for (const [file, fileIssues] of Object.entries(grouped)) {
    console.error(`${colors.cyan}${file}${colors.reset}`);

    fileIssues.forEach(issue => {
      let icon, color;
      if (issue.severity === 'error') {
        icon = '';
        color = colors.red;
        errorCount++;
      } else if (issue.severity === 'warning') {
        icon = '';
        color = colors.yellow;
        warningCount++;
      } else {
        icon = 'i';
        color = colors.dim;
      }

      console.error(`  ${color}${icon} Line ${issue.line}: ${issue.message}${colors.reset}`);
      console.error(`    ${colors.dim}${issue.code}${colors.reset}`);
    });

    console.error('');
  }

  console.error(`${colors.bold}Summary:${colors.reset} ${errorCount} errors, ${warningCount} warnings`);
  console.error('');

  return { errorCount, warningCount };
}

// Main execution
let inputData = '';

process.stdin.on('data', (chunk) => {
  inputData += chunk;
});

process.stdin.on('end', () => {
  try {
    const context = JSON.parse(inputData);
    const command = context.tool_input?.command || '';

    // Only run for git commit commands
    if (!command.includes('git commit')) {
      console.log(inputData);
      process.exit(0);
    }

    // Skip if --no-verify is present
    if (command.includes('--no-verify')) {
      console.log(inputData);
      process.exit(0);
    }

    // Get staged files
    const stagedFiles = getStagedFiles();

    if (stagedFiles.length === 0) {
      console.log(inputData);
      process.exit(0);
    }

    // Check each file
    const allIssues = [];
    stagedFiles.forEach(file => {
      const issues = checkFile(file);
      allIssues.push(...issues);
    });

    // Filter to only warnings and errors (not info)
    const significantIssues = allIssues.filter(i => i.severity !== 'info');

    if (significantIssues.length === 0) {
      console.error(`${colors.green}  Code Janitor: All clear${colors.reset}`);
      console.log(inputData);
      process.exit(0);
    }

    // Show issues
    const { errorCount, warningCount } = formatIssues(significantIssues);

    // Only block on errors, warn on warnings
    if (errorCount > 0) {
      console.error(`${colors.red}${colors.bold}Commit blocked.${colors.reset} Fix errors before committing.`);
      console.error(`${colors.dim}Use --no-verify to bypass (not recommended)${colors.reset}`);
      console.error('');
      process.exit(2);
    }

    // Warnings don't block, just inform
    console.error(`${colors.yellow}Proceeding with ${warningCount} warnings.${colors.reset}`);
    console.error('');
    console.log(inputData);
    process.exit(0);

  } catch (err) {
    // On parse error, allow execution
    console.error(`${colors.dim}[Code Janitor] Parse error: ${err.message}${colors.reset}`);
    console.log(inputData);
    process.exit(0);
  }
});

// Handle no input (direct execution)
setTimeout(() => {
  if (!inputData) {
    console.log(`
${colors.bold}Code Janitor${colors.reset}

Pre-commit hook that checks for code cruft:

${colors.red}Errors (block commit):${colors.reset}
  - debugger statements

${colors.yellow}Warnings (allow with notice):${colors.reset}
  - console.log/debug/info statements
  - Commented-out code
  - TODOs without ticket references

Usage: This hook runs automatically before git commit.
Bypass: git commit --no-verify (not recommended)
`);
    process.exit(0);
  }
}, 100);
