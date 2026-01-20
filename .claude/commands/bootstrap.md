---
name: bootstrap
description: Initialize AMP Guardian on a new project - creates all required structure in one shot
allowed-tools: Read, Write, Bash, Glob
user-invocable: true
---

# Bootstrap Command

One-shot initialization of AMP Guardian on any project.

## When to Use

- Fresh project with no `.claude/` directory
- Existing project you want to add AMP Guardian to
- After cloning the boilerplate to a new location

## Process

### Step 1: Check Existing Structure

```bash
# Check if already initialized
ls -la .claude/ 2>/dev/null
```

If `.claude/settings.json` exists, ask:
```
⚠️ AMP Guardian already initialized.
- Reinitialize (overwrites settings)?
- Skip (keep existing)?
- Merge (add missing pieces only)?
```

### Step 2: Create Directory Structure

```bash
mkdir -p .claude/commands
mkdir -p .claude/agents
mkdir -p .claude/hooks
mkdir -p .claude/state
mkdir -p PRPs
mkdir -p skills
mkdir -p docs/amp-guardian
```

### Step 3: Initialize Core Files

Create these files if missing:

**`.claude/state/workflow.json`** (gitignored):
```json
{
  "version": "1.0.0",
  "phase": "idle",
  "active_goal": null,
  "active_prp_path": null,
  "dirty_tree": {"files_changed": 0, "last_change_time": null},
  "tests": {"last_run": null, "status": "not_run", "command": "npm test"},
  "last_commit": {"sha": null, "time": null, "message": null},
  "pr": {"url": null, "number": null, "status": "none"},
  "errors": {"count": 0, "last_error": null, "files_with_errors": []},
  "nudges": {"recent": [], "ignored": [], "prompt_count": 0},
  "ralph": {"iteration": 0, "max_iterations": 10, "blocked_reason": null, "disabled": false},
  "session": {"start_time": null, "exchange_count": 0}
}
```

**`.gitignore`** additions:
```
.claude/state/*.json
```

### Step 4: Copy P0 Components (Minimal Set)

**Commands** (copy if missing):
- `/state` - Workflow state inspector
- `/handoff` - Session state preservation
- `/stop` - Ralph override
- `/reflect` - Learning extraction
- `/generate-prp` - PRP creation
- `/execute-prp` - PRP execution

**Hooks** (copy if missing):
- `damage-control.sh` - Block dangerous commands (CRITICAL)
- `file-protection.sh` - Protect sensitive files
- `guardian-check.sh` - Workflow nudges
- `detect-correction.sh` - Learning triggers

**Agents** (P0 only - minimal):
- `planner-agent.md` - Task breakdown
- `implementation-agent.md` - Code writing
- `reflection-agent.md` - Self-improvement

### Step 5: Configure settings.json

Merge or create `.claude/settings.json` with:
- PreToolUse hooks (damage-control, file-protection)
- PostToolUse hooks (logging)
- Stop hook (Ralph + reflection)
- UserPromptSubmit hook (Guardian + correction detection)
- SessionStart hook (state initialization)
- PreCompact hook (auto-handoff)

### Step 6: Verify Installation

Run quick checks:
```bash
# Hooks executable
ls -la .claude/hooks/*.sh

# State readable
cat .claude/state/workflow.json

# Settings valid JSON
cat .claude/settings.json
```

### Step 7: Report Status

```
✅ AMP Guardian initialized!

📁 Structure created:
   .claude/
   ├── commands/    (6 commands)
   ├── agents/      (3 P0 agents)
   ├── hooks/       (4 hooks)
   ├── state/       (workflow.json)
   └── settings.json

🛡️ Protections active:
   ✓ Damage control (blocks rm -rf, DROP TABLE, etc.)
   ✓ File protection (guards .env, secrets/)
   ✓ Guardian nudges (commit, test, error reminders)
   ✓ Ralph loop (completion gating)

📋 Next steps:
   1. Review CLAUDE.md for project rules
   2. Start work with: /generate-prp [feature]
   3. End sessions with: /reflect

💡 Tip: Run /state to see current workflow status
```

## Deferred Components (Not Installed by Default)

These are P1/P2 - add when needed:
- `architect-agent.md` - System design
- `testing-agent.md` - Test generation
- `review-agent.md` - Code review
- `documentation-agent.md` - Docs generation
- `team-coordinator.md` - Parallel agents
- Memory layer (SQLite + embeddings)
- RLM runtime

To add later: Copy from boilerplate or create as needed.

## Error Handling

| Error | Action |
|-------|--------|
| Permission denied | Check write access to project root |
| Directory exists | Offer merge/overwrite/skip options |
| Git not available | Skip git-dependent features, warn |
| Hooks not executable | Run chmod +x on hooks |
