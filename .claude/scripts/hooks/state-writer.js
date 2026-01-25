#!/usr/bin/env node
/**
 * State Writer - SESSION.md Generator
 *
 * SessionEnd hook that generates a compact STATE.md file from workflow.json
 * for session continuity. Based on GSD pattern - focused on actionable context.
 *
 * Output: .claude/state/STATE.md (< 100 lines)
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const PROJECT_DIR = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const WORKFLOW_PATH = path.join(PROJECT_DIR, '.claude/state/workflow.json');
const STATE_PATH = path.join(PROJECT_DIR, '.claude/state/STATE.md');
const MEMORY_PATH = path.join(PROJECT_DIR, '.claude/state/memory');

function getWorkflowState() {
  try {
    if (fs.existsSync(WORKFLOW_PATH)) {
      return JSON.parse(fs.readFileSync(WORKFLOW_PATH, 'utf8'));
    }
  } catch (err) {
    // Return empty state on error
  }
  return {};
}

function getGitStatus() {
  try {
    const status = execSync('git status --porcelain', {
      encoding: 'utf8',
      cwd: PROJECT_DIR,
      timeout: 5000
    });
    return status.trim().split('\n').filter(l => l.trim());
  } catch (err) {
    return [];
  }
}

function getGitBranch() {
  try {
    return execSync('git branch --show-current', {
      encoding: 'utf8',
      cwd: PROJECT_DIR,
      timeout: 5000
    }).trim();
  } catch (err) {
    return 'unknown';
  }
}

function getRecentLearnings() {
  try {
    const learningsPath = path.join(MEMORY_PATH, 'learnings.json');
    if (fs.existsSync(learningsPath)) {
      const learnings = JSON.parse(fs.readFileSync(learningsPath, 'utf8'));
      // Get last 3 learnings
      return learnings.slice(-3).map(l => l.summary || l.learning);
    }
  } catch (err) {
    // Silent fail
  }
  return [];
}

function getRecentErrors() {
  try {
    const correctionsPath = path.join(MEMORY_PATH, 'corrections.log');
    if (fs.existsSync(correctionsPath)) {
      const content = fs.readFileSync(correctionsPath, 'utf8');
      const lines = content.trim().split('\n');
      // Get last 3 errors
      return lines.slice(-3);
    }
  } catch (err) {
    // Silent fail
  }
  return [];
}

function formatPhase(phase) {
  const phases = {
    idle: ' Idle',
    planning: ' Planning',
    implementing: ' Implementing',
    testing: ' Testing',
    reviewing: ' Reviewing',
    ready_to_commit: ' Ready to Commit',
    parked: ' Parked'
  };
  return phases[phase] || phase || 'idle';
}

function generateStateMd() {
  const workflow = getWorkflowState();
  const gitStatus = getGitStatus();
  const branch = getGitBranch();
  const learnings = getRecentLearnings();
  const errors = getRecentErrors();

  const tokensUsed = workflow.session?.tokens_used || 0;
  const maxTokens = 200000;
  const percentage = ((tokensUsed / maxTokens) * 100).toFixed(1);

  // Extract active files from git status
  const activeFiles = gitStatus
    .map(line => line.substring(3).trim())
    .slice(0, 10); // Limit to 10 files

  // Generate compact STATE.md
  const state = `# SESSION STATE
> Auto-generated at ${new Date().toISOString()}
> Do not edit manually - regenerated each session

## Status

| Field | Value |
|-------|-------|
| Phase | ${formatPhase(workflow.phase)} |
| Branch | \`${branch}\` |
| Context | ${percentage}% (${tokensUsed.toLocaleString()} tokens) |
| Uncommitted | ${gitStatus.length} files |

## Active Goal

${workflow.active_goal || '_No active goal set_'}

## Progress

${(workflow.tasks || []).map(t => `- [${t.done ? 'x' : ' '}] ${t.name}`).join('\n') || '_No tasks tracked_'}

## Active Files

${activeFiles.length > 0 ? activeFiles.map(f => `- \`${f}\``).join('\n') : '_No uncommitted changes_'}

## Critical Decisions

${(workflow.decisions || []).map((d, i) => `${i + 1}. ${d}`).join('\n') || '_None recorded_'}

## Next Atomic Step

${workflow.next_step || '_Awaiting user input_'}

## Recent Learnings

${learnings.length > 0 ? learnings.map(l => `- ${l}`).join('\n') : '_None this session_'}

## Recent Errors

${errors.length > 0 ? errors.map(e => `- ${e}`).join('\n') : '_None_'}

---

## Resume Prompt

\`\`\`
Continue session. Read .claude/state/STATE.md for context.
Current phase: ${workflow.phase || 'idle'}
Goal: ${workflow.active_goal || 'Not set'}
Next step: ${workflow.next_step || 'Awaiting input'}
\`\`\`
`;

  // Ensure state directory exists
  const stateDir = path.dirname(STATE_PATH);
  if (!fs.existsSync(stateDir)) {
    fs.mkdirSync(stateDir, { recursive: true });
  }

  fs.writeFileSync(STATE_PATH, state);
  console.log(`[State Writer] STATE.md updated at ${STATE_PATH}`);
}

// Main execution
try {
  generateStateMd();
} catch (err) {
  console.error(`[State Writer] Error: ${err.message}`);
}

process.exit(0);
