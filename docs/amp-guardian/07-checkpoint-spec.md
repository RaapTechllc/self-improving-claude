# Checkpoint System Specification

**Version**: 1.0.0
**Status**: Implementation
**Created**: 2026-01-20
**Depends On**: P1 Layer 2 (/team command)

---

## Purpose

The checkpoint system enables:
1. **Recovery** - Resume interrupted work from last known good state
2. **Traceability** - Track multi-agent task progress
3. **Rollback** - Return to prior state if things go wrong
4. **Handoff** - Transfer context between sessions

---

## Architecture

```
.claude/state/checkpoints/
├── .gitkeep
├── latest.json          → Symlink/copy to most recent checkpoint
├── cp_20260120_143022.json
├── cp_20260120_102511.json
└── archive/             → Old checkpoints (auto-cleanup)
```

---

## Checkpoint Schema

```json
{
  "version": "1.0.0",
  "checkpoint_id": "cp_YYYYMMDD_HHMMSS",
  "created_at": "2026-01-20T14:30:22Z",
  "type": "team|manual|auto",

  "task": {
    "original_input": "User's exact command",
    "description": "Parsed task description",
    "prp_path": "PRPs/feature-name.md|null",
    "phase": "initialized|planning|executing|validating|complete|failed"
  },

  "plan": {
    "total_subtasks": 6,
    "total_phases": 4,
    "subtasks": [
      {
        "id": "T1",
        "description": "Create database schema",
        "agent": "implementation-agent",
        "effort": "M",
        "dependencies": [],
        "status": "pending|running|completed|failed|skipped",
        "started_at": null,
        "completed_at": null,
        "result": {
          "success": true,
          "files_created": ["src/db/schema.ts"],
          "files_modified": [],
          "error": null
        }
      }
    ],
    "phases": [
      {
        "id": 1,
        "subtasks": ["T1", "T2"],
        "parallel": true,
        "status": "pending|running|completed"
      }
    ]
  },

  "execution": {
    "current_phase": 0,
    "completed_subtasks": [],
    "failed_subtasks": [],
    "in_progress": [],
    "retry_counts": {}
  },

  "git_state": {
    "branch": "feature/user-auth",
    "start_sha": "abc1234",
    "current_sha": "def5678",
    "uncommitted_files": 3,
    "files_list": ["src/auth.ts", "src/types.ts"]
  },

  "validation": {
    "typecheck": { "status": "pass|fail|skipped", "errors": 0 },
    "lint": { "status": "pass|fail|skipped", "errors": 0 },
    "tests": { "status": "pass|fail|skipped", "passed": 0, "failed": 0, "coverage": null }
  },

  "metadata": {
    "session_id": "sess_abc123",
    "duration_ms": 0,
    "agent_invocations": 0
  }
}
```

---

## Checkpoint Types

### 1. Team Checkpoint (`type: "team"`)
Created automatically by `/team` command:
- Before spawning first agent
- After each phase completes
- On any failure or interruption

### 2. Manual Checkpoint (`type: "manual"`)
Created by explicit user request:
- `/checkpoint save [name]`
- Before risky operations
- At logical breakpoints

### 3. Auto Checkpoint (`type: "auto"`)
Created by system triggers:
- PreCompact hook (context pressure)
- Every N minutes of active work
- Before destructive operations

---

## Lifecycle

```
┌─────────────────────────────────────────────────────────────────┐
│                   CHECKPOINT LIFECYCLE                           │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  CREATE          ACTIVE           ARCHIVE          DELETE       │
│  ──────          ──────           ───────          ──────       │
│                                                                  │
│  /team start ─┐                                                 │
│               ├─► latest.json ───► After 24h ───► After 7d      │
│  /checkpoint ─┘   (working)        archive/        (cleanup)    │
│                                                                  │
│  Triggers:                                                      │
│  • Team spawn    Updates:         Preserves:                    │
│  • Phase done    • After each     • Last 5 per                  │
│  • Failure       • agent done       task type                   │
│  • User request  • On validate    • All with                    │
│  • Context warn  • On git ops       failures                    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Operations

### Save Checkpoint

**Hook**: `checkpoint-save.sh`
**Trigger**: Called by /team, /checkpoint, or auto-trigger

```bash
# Usage: checkpoint-save.sh [type] [task_description]
# Example: checkpoint-save.sh team "Implement user auth"

# Output: Writes checkpoint JSON to .claude/state/checkpoints/
# Returns: Checkpoint ID on success, error message on failure
```

**Process**:
1. Generate checkpoint ID: `cp_$(date +%Y%m%d_%H%M%S)`
2. Gather git state: branch, sha, uncommitted files
3. Read current workflow.json for phase/error state
4. Assemble JSON from provided task data
5. Write to checkpoints directory
6. Update `latest.json` symlink/copy
7. Log creation to session log

### Restore Checkpoint

**Command**: `/checkpoint-restore`
**Trigger**: User request or `/team --resume`

```
/checkpoint-restore                 # Restore from latest
/checkpoint-restore cp_20260120_143022  # Restore specific
/checkpoint-restore --list          # Show available checkpoints
```

**Process**:
1. Validate checkpoint exists
2. Verify git state compatibility
3. Display checkpoint contents to user
4. Confirm restoration
5. Update workflow.json with restored state
6. Report ready-to-resume status

### List Checkpoints

**Command**: `/checkpoint-restore --list`

```markdown
## Available Checkpoints

| ID | Task | Phase | Subtasks | Age |
|----|------|-------|----------|-----|
| cp_20260120_143022 | Implement auth | 2/4 | 3/6 | 2h ago |
| cp_20260120_102511 | Add profile | 4/4 | 6/6 | 6h ago |
| cp_20260119_161847 | Refactor API | 1/3 | 1/5 | 1d ago |
```

### Clean Old Checkpoints

**Automatic cleanup rules**:
- Keep latest 10 checkpoints always
- Archive after 24 hours
- Delete archived after 7 days
- Never delete failed checkpoints (for debugging)

---

## Git State Verification

Before restore, verify compatibility:

```bash
# Current branch matches checkpoint
CURRENT_BRANCH=$(git rev-parse --abbrev-ref HEAD 2>/dev/null)
CHECKPOINT_BRANCH=$(jq -r '.git_state.branch' "$CHECKPOINT_FILE")

if [ "$CURRENT_BRANCH" != "$CHECKPOINT_BRANCH" ]; then
  echo "WARNING: Branch mismatch"
  echo "Current: $CURRENT_BRANCH"
  echo "Checkpoint: $CHECKPOINT_BRANCH"
  # Prompt user: switch branch or continue anyway?
fi

# Check for uncommitted changes that would be lost
if [ -n "$(git status --porcelain)" ]; then
  echo "WARNING: Uncommitted changes exist"
  # Prompt user: stash, commit, or abort?
fi
```

---

## Integration Points

### With /team Command
```markdown
1. /team starts → Create checkpoint (type: team)
2. Each phase completes → Update checkpoint
3. Agent fails → Save checkpoint + error state
4. /team --resume → Read latest checkpoint, continue
```

### With Workflow State
```json
// workflow.json includes checkpoint reference
{
  "checkpoint": {
    "active_id": "cp_20260120_143022",
    "last_save": "2026-01-20T14:30:22Z"
  }
}
```

### With Guardian
- Guardian can trigger auto-checkpoint on context pressure
- Nudge to save checkpoint before risky operations

### With Handoff
- `/handoff` includes checkpoint info in HANDOFF.md
- New session can restore from referenced checkpoint

---

## Error Handling

| Scenario | Response |
|----------|----------|
| Checkpoint file corrupted | Try previous checkpoint, warn user |
| Git state diverged | Warn user, offer: stash, reset, or abort |
| Checkpoint too old | Warn about potential staleness |
| No checkpoints exist | Guide user to start fresh |
| Disk full | Cleanup old checkpoints, retry |

---

## File Examples

### Minimal Checkpoint (Manual Save)

```json
{
  "version": "1.0.0",
  "checkpoint_id": "cp_20260120_150000",
  "created_at": "2026-01-20T15:00:00Z",
  "type": "manual",
  "task": {
    "original_input": "Working on auth feature",
    "description": "User authentication implementation",
    "phase": "executing"
  },
  "git_state": {
    "branch": "feature/auth",
    "current_sha": "abc1234",
    "uncommitted_files": 2
  }
}
```

### Full Team Checkpoint

```json
{
  "version": "1.0.0",
  "checkpoint_id": "cp_20260120_143022",
  "created_at": "2026-01-20T14:30:22Z",
  "type": "team",
  "task": {
    "original_input": "/team Implement user authentication with tests",
    "description": "Implement user authentication with tests",
    "prp_path": null,
    "phase": "executing"
  },
  "plan": {
    "total_subtasks": 4,
    "total_phases": 3,
    "subtasks": [
      {"id": "T1", "description": "Create auth schema", "agent": "implementation-agent", "status": "completed"},
      {"id": "T2", "description": "Build auth endpoints", "agent": "implementation-agent", "status": "completed"},
      {"id": "T3", "description": "Generate tests", "agent": "testing-agent", "status": "running"},
      {"id": "T4", "description": "Security review", "agent": "review-agent", "status": "pending"}
    ],
    "phases": [
      {"id": 1, "subtasks": ["T1", "T2"], "parallel": true, "status": "completed"},
      {"id": 2, "subtasks": ["T3"], "parallel": false, "status": "running"},
      {"id": 3, "subtasks": ["T4"], "parallel": false, "status": "pending"}
    ]
  },
  "execution": {
    "current_phase": 2,
    "completed_subtasks": ["T1", "T2"],
    "failed_subtasks": [],
    "in_progress": ["T3"],
    "retry_counts": {}
  },
  "git_state": {
    "branch": "feature/auth",
    "start_sha": "abc1234",
    "current_sha": "def5678",
    "uncommitted_files": 4,
    "files_list": ["src/auth/schema.ts", "src/auth/routes.ts", "src/auth/middleware.ts", "src/auth/types.ts"]
  },
  "validation": {
    "typecheck": {"status": "pass", "errors": 0},
    "lint": {"status": "pass", "errors": 0},
    "tests": {"status": "skipped"}
  },
  "metadata": {
    "session_id": "sess_abc123",
    "duration_ms": 45000,
    "agent_invocations": 3
  }
}
```

---

## Validation Commands

```bash
# Test checkpoint save
echo '{"description":"test"}' | bash .claude/hooks/checkpoint-save.sh manual "Test checkpoint"

# Verify checkpoint structure
jq '.' .claude/state/checkpoints/latest.json

# List all checkpoints
ls -la .claude/state/checkpoints/*.json

# Validate schema
jq 'has("version") and has("checkpoint_id") and has("task")' .claude/state/checkpoints/*.json
```

---

*Specification for AMP Guardian P1 Layer 3*
