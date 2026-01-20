---
name: state
description: Inspect, validate, and manage AMP Guardian workflow state
allowed-tools: Read, Write, Bash
user-invocable: true
---

# Workflow State Inspector

Manage the AMP Guardian workflow state stored in `.claude/state/workflow.json`.

## Usage

- `/state` - Display current state in human-readable format
- `/state validate` - Validate state against schema, repair if needed
- `/state reset` - Reset to default state
- `/state set <field> <value>` - Update a specific field

## Process

### Step 1: Read Current State

Read `.claude/state/workflow.json`. If missing or corrupted, initialize with defaults.

**Default State:**
```json
{
  "version": "1.0.0",
  "active_goal": null,
  "active_prp_path": null,
  "phase": "idle",
  "dirty_tree": { "files_changed": 0, "last_change_time": null },
  "tests": { "last_run": null, "status": "not_run", "command": "npm test" },
  "last_commit": { "sha": null, "time": null, "message": null },
  "pr": { "url": null, "number": null, "status": "none" },
  "errors": { "count": 0, "last_error": null, "files_with_errors": [] },
  "nudges": { "recent": [], "ignored": [], "prompt_count": 0 },
  "ralph": { "iteration": 0, "max_iterations": 10, "blocked_reason": null, "disabled": false },
  "session": { "start_time": null, "exchange_count": 0 }
}
```

### Step 2: Validate Schema

Check for required fields:
- `version` (must be "1.0.0")
- `phase` (must be one of: idle, planning, implementing, verifying, ready_to_commit, pr_ready, parked)

If validation fails, report issues and offer to repair.

### Step 3: Display State

Format output as human-readable summary:

```
📊 AMP Guardian Workflow State
═══════════════════════════════════════

🎯 Goal & Phase
   Goal:     {active_goal or "None"}
   Phase:    {phase}
   PRP:      {active_prp_path or "None"}

📁 Repository Status
   Changed:  {dirty_tree.files_changed} files
   Last Δ:   {dirty_tree.last_change_time or "N/A"}

📝 Last Commit
   SHA:      {last_commit.sha or "None"}
   Time:     {last_commit.time or "N/A"}
   Message:  {last_commit.message or "N/A"}

🧪 Tests
   Status:   {tests.status}
   Last Run: {tests.last_run or "Never"}
   Command:  {tests.command}

⚠️  Errors
   Count:    {errors.count}
   Last:     {errors.last_error or "None"}

🔔 Pull Request
   Status:   {pr.status}
   URL:      {pr.url or "N/A"}

💡 Nudges
   Recent:   {len(nudges.recent)} in history
   Ignored:  {nudges.ignored or "None"}
   Prompts:  {nudges.prompt_count} this session

🔄 Ralph Loop
   Iteration: {ralph.iteration}/{ralph.max_iterations}
   Disabled:  {ralph.disabled}
   Blocked:   {ralph.blocked_reason or "No"}

📅 Session
   Started:   {session.start_time or "Unknown"}
   Exchanges: {session.exchange_count}

═══════════════════════════════════════
State file: .claude/state/workflow.json
```

### Step 4: Handle Commands

**validate**: Check all fields, report issues, auto-repair missing fields with defaults.

**reset**: Confirm with user, then write default state.

**set <field> <value>**: Update specific field. Supported fields:
- `phase` - Set workflow phase
- `goal` - Set active_goal
- `prp` - Set active_prp_path
- `tests.status` - Set test status (passed/failed/not_run)
- `ralph.disabled` - Enable/disable Ralph (true/false)
- `errors.count` - Set error count

## Validation Rules

| Field | Type | Valid Values |
|-------|------|--------------|
| version | string | "1.0.0" |
| phase | string | idle, planning, implementing, verifying, ready_to_commit, pr_ready, parked |
| tests.status | string | passed, failed, not_run |
| pr.status | string | draft, open, merged, closed, none |
| ralph.disabled | boolean | true, false |

## Error Handling

- **File missing**: Create with defaults, continue
- **JSON parse error**: Backup corrupted file, create new defaults
- **Invalid field value**: Report error, don't update
- **Unknown field**: Report error, don't update

## Self-Test Checklist

When running validation, verify:
- [ ] State file exists or can be created
- [ ] JSON parses without error
- [ ] Version field is "1.0.0"
- [ ] Phase is valid enum value
- [ ] All required sections exist
- [ ] No unknown top-level keys

Report: "✅ State valid" or "⚠️ Issues found: [list]"
