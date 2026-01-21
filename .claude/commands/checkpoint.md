---
name: checkpoint
description: Save, list, or restore checkpoints for task state preservation and recovery
allowed-tools: Read, Bash, Grep, Glob, Write
user-invocable: true
---

# Checkpoint Command

Manage checkpoints for task state preservation, enabling recovery from interruptions and context resumption.

## Usage

```
/checkpoint                     # Show latest checkpoint status
/checkpoint save [description]  # Create manual checkpoint
/checkpoint list                # List all available checkpoints
/checkpoint restore [id]        # Restore from checkpoint
/checkpoint clean               # Remove old archived checkpoints
```

## Operations

### /checkpoint (Default: Status)

Display the current checkpoint status:

```markdown
## 📍 Checkpoint Status

**Latest**: cp_20260120_143022
**Created**: 2h ago (2026-01-20 14:30:22)
**Type**: team

### Task
Implement user authentication with tests

### Progress
- Phase: 2 of 3
- Subtasks: 3/4 completed
- Current: T3 (testing-agent) running

### Git State
- Branch: feature/auth
- SHA: def5678
- Uncommitted: 4 files

### Actions
- `/checkpoint restore` - Resume from this checkpoint
- `/checkpoint list` - See all checkpoints
- `/checkpoint save` - Create new checkpoint
```

### /checkpoint save [description]

Create a manual checkpoint:

**Process**:
1. Read current workflow state
2. Capture git status (branch, sha, uncommitted files)
3. Generate checkpoint ID
4. Write checkpoint JSON
5. Update latest.json reference
6. Report success

**Execution**:
```bash
CHECKPOINT_ID=$(bash "$CLAUDE_PROJECT_DIR/.claude/hooks/checkpoint-save.sh" manual "${description}")
echo "Created checkpoint: $CHECKPOINT_ID"
```

**Output**:
```markdown
## ✅ Checkpoint Created

**ID**: cp_20260120_150000
**Type**: manual
**Description**: ${description}

### Captured State
- Phase: implementing
- Branch: feature/auth
- Uncommitted: 3 files

Use `/checkpoint restore cp_20260120_150000` to return to this state.
```

### /checkpoint list

Show all available checkpoints:

**Process**:
1. Scan `.claude/state/checkpoints/` directory
2. Parse each checkpoint JSON
3. Sort by creation time (newest first)
4. Format as table

**Read checkpoints**:
```bash
ls -1t .claude/state/checkpoints/cp_*.json
```

**Output**:
```markdown
## 📋 Available Checkpoints

| ID | Type | Task | Phase | Age | Git |
|----|------|------|-------|-----|-----|
| cp_20260120_150000 | manual | Auth feature | implementing | 30m | feature/auth |
| cp_20260120_143022 | team | User auth | executing | 2h | feature/auth |
| cp_20260120_102511 | auto | Profile page | complete | 6h | main |

**Total**: 3 checkpoints (+ 2 archived)

### Commands
- `/checkpoint restore [ID]` - Restore specific checkpoint
- `/checkpoint restore` - Restore from latest
- `/checkpoint clean` - Remove archived checkpoints
```

### /checkpoint restore [id]

Restore task state from a checkpoint:

**Process**:
1. Locate checkpoint file (use `latest.json` if no ID provided)
2. Validate checkpoint exists and is parseable
3. Check git state compatibility
4. Display checkpoint contents
5. Confirm with user
6. Update workflow.json with restored state
7. Report ready status

**Read checkpoint**:
```bash
# If ID provided
CHECKPOINT_FILE=".claude/state/checkpoints/${id}.json"

# If no ID (latest)
CHECKPOINT_FILE=".claude/state/checkpoints/latest.json"

# Parse key fields
jq '.' "$CHECKPOINT_FILE"
```

**Git verification**:
```bash
CURRENT_BRANCH=$(git rev-parse --abbrev-ref HEAD 2>/dev/null)
CHECKPOINT_BRANCH=$(jq -r '.git_state.branch' "$CHECKPOINT_FILE")

# Check branch match
if [ "$CURRENT_BRANCH" != "$CHECKPOINT_BRANCH" ]; then
  # Warn user
fi

# Check for uncommitted changes
if [ -n "$(git status --porcelain)" ]; then
  # Warn user - may lose current work
fi
```

**Output - Pre-Confirmation**:
```markdown
## 🔄 Restore Checkpoint

**ID**: cp_20260120_143022
**Created**: 2026-01-20 14:30:22 (2h ago)
**Type**: team

### Task State
- **Original**: Implement user authentication with tests
- **Phase**: executing (2/3)
- **Subtasks**: 3/4 (T1 ✅, T2 ✅, T3 🔄, T4 ⏳)

### Git State
- **Branch**: feature/auth
- **SHA**: def5678
- **Files captured**: 4

### Current Environment
- **Branch**: feature/auth ✅ (matches)
- **Uncommitted**: 2 files ⚠️

### ⚠️ Warning
You have 2 uncommitted files that weren't part of this checkpoint.
Restoring will NOT affect your files, but the task state will reset.

**Proceed with restore?** [Yes/No]
```

**Output - Post-Restore**:
```markdown
## ✅ Checkpoint Restored

**ID**: cp_20260120_143022

### Restored State
- Active goal: Implement user authentication with tests
- Phase: executing
- Next subtask: T3 (Generate tests) with testing-agent

### Resume
The task state has been restored. To continue execution:

1. Review the plan: 4 subtasks, 2 completed
2. Continue from T3: `/team --resume`
3. Or restart: `/team "Implement user authentication with tests"`

### Note
Your git working tree was NOT modified. Only the workflow state was restored.
```

### /checkpoint clean

Remove old archived checkpoints:

**Process**:
1. Count checkpoints in archive
2. Show what will be deleted
3. Confirm with user
4. Delete archived files

**Output**:
```markdown
## 🧹 Checkpoint Cleanup

### Archive Contents
- 5 archived checkpoints
- Oldest: cp_20260115_091200 (5 days old)
- Newest: cp_20260118_162300 (2 days old)

**Delete all archived checkpoints?** [Yes/No]
```

**After confirmation**:
```bash
rm -f .claude/state/checkpoints/archive/*.json
```

## Checkpoint Schema Reference

Key fields for display:

```json
{
  "checkpoint_id": "cp_YYYYMMDD_HHMMSS",
  "type": "team|manual|auto",
  "created_at": "ISO8601",
  "task": {
    "description": "Task description",
    "phase": "initialized|planning|executing|validating|complete|failed"
  },
  "plan": {
    "total_subtasks": 6,
    "subtasks": [/* subtask objects */]
  },
  "git_state": {
    "branch": "feature/x",
    "current_sha": "abc1234",
    "uncommitted_files": 3
  }
}
```

## Integration Points

### With /team
- `/team` automatically creates checkpoints at key points
- `/team --resume` reads latest checkpoint
- `/checkpoint restore` + `/team --resume` for full recovery

### With workflow.json
- Restore updates `workflow.json` with checkpoint's phase
- Active checkpoint ID stored in workflow state

### With /handoff
- HANDOFF.md includes checkpoint reference
- New session can restore from HANDOFF-referenced checkpoint

## Error Handling

| Scenario | Response |
|----------|----------|
| Checkpoint not found | List available checkpoints |
| Invalid JSON | Try previous checkpoint, warn user |
| Branch mismatch | Warn, offer to continue or switch |
| Uncommitted changes | Warn about potential state mismatch |
| No checkpoints exist | Guide to create first checkpoint |

## Examples

### Save before risky operation
```
User: I'm about to refactor the entire auth system
Claude: Let me create a checkpoint first

/checkpoint save "Before auth refactor"

✅ Checkpoint created: cp_20260120_160000
```

### Recover from interruption
```
User: My session crashed, what was I working on?
Claude: Let me check the latest checkpoint

/checkpoint

📍 Latest: cp_20260120_143022
Task: Implement user authentication
Phase: 2/3 (executing)

Would you like me to restore and continue?
```

### Resume team execution
```
/checkpoint restore cp_20260120_143022
✅ Restored to: executing phase, T3 pending

/team --resume
🔄 Resuming from Phase 2, subtask T3...
```
