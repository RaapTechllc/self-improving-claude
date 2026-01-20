# Workflow State Specification

**Version**: 1.0.0
**Status**: Specification
**Location**: `.claude/state/workflow.json`

---

## Overview

The workflow state is a JSON file that persists session context for Guardian, Handoff, and Ralph Loop. It tracks:
- Current work objective and phase
- Repository status (dirty files, commits)
- Test execution status
- Error conditions
- Nudge history (for rate limiting)
- Ralph iteration count

---

## State Machine

```
                    ┌─────────────┐
                    │    IDLE     │
                    │  (default)  │
                    └──────┬──────┘
                           │ Start work / set goal
                           ▼
                    ┌─────────────┐
         ┌─────────►│  PLANNING   │◄─────────┐
         │          └──────┬──────┘          │
         │                 │ Plan complete   │
         │                 ▼                 │
         │          ┌─────────────┐          │
         │          │IMPLEMENTING │──────────┤ Need more planning
         │          └──────┬──────┘          │
         │                 │ Code complete   │
         │                 ▼                 │
         │          ┌─────────────┐          │
         │          │  VERIFYING  │──────────┘
         │          └──────┬──────┘   Tests fail
         │                 │ Tests pass
         │                 ▼
         │          ┌─────────────────┐
         │          │ READY_TO_COMMIT │
         │          └──────┬──────────┘
         │                 │ Commit made
         │                 ▼
         │          ┌─────────────┐
         │          │  PR_READY   │
         │          └──────┬──────┘
         │                 │ PR merged / new goal
         │                 ▼
         │          ┌─────────────┐
         └──────────│    IDLE     │
                    └─────────────┘

                    ┌─────────────┐
        /stop ─────►│   PARKED    │  (manual override, disables Ralph)
                    └─────────────┘
```

---

## Schema Definition

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "required": ["version", "phase"],
  "properties": {
    "version": {
      "type": "string",
      "const": "1.0.0"
    },
    "active_goal": {
      "type": ["string", "null"],
      "description": "Current work objective in plain language"
    },
    "active_prp_path": {
      "type": ["string", "null"],
      "description": "Path to active PRP file if following a plan"
    },
    "phase": {
      "type": "string",
      "enum": ["idle", "planning", "implementing", "verifying", "ready_to_commit", "pr_ready", "parked"],
      "default": "idle"
    },
    "dirty_tree": {
      "type": "object",
      "properties": {
        "files_changed": {
          "type": "integer",
          "minimum": 0,
          "default": 0
        },
        "last_change_time": {
          "type": ["string", "null"],
          "format": "date-time"
        }
      }
    },
    "tests": {
      "type": "object",
      "properties": {
        "last_run": {
          "type": ["string", "null"],
          "format": "date-time"
        },
        "status": {
          "type": "string",
          "enum": ["passed", "failed", "not_run"],
          "default": "not_run"
        },
        "command": {
          "type": "string",
          "default": "npm test"
        }
      }
    },
    "last_commit": {
      "type": "object",
      "properties": {
        "sha": {
          "type": ["string", "null"]
        },
        "time": {
          "type": ["string", "null"],
          "format": "date-time"
        },
        "message": {
          "type": ["string", "null"]
        }
      }
    },
    "pr": {
      "type": "object",
      "properties": {
        "url": {
          "type": ["string", "null"]
        },
        "number": {
          "type": ["integer", "null"]
        },
        "status": {
          "type": "string",
          "enum": ["draft", "open", "merged", "closed", "none"],
          "default": "none"
        }
      }
    },
    "errors": {
      "type": "object",
      "properties": {
        "count": {
          "type": "integer",
          "minimum": 0,
          "default": 0
        },
        "last_error": {
          "type": ["string", "null"]
        },
        "files_with_errors": {
          "type": "array",
          "items": { "type": "string" },
          "default": []
        }
      }
    },
    "nudges": {
      "type": "object",
      "properties": {
        "recent": {
          "type": "array",
          "items": {
            "type": "object",
            "properties": {
              "type": { "type": "string" },
              "time": { "type": "string", "format": "date-time" },
              "prompt_count": { "type": "integer" }
            }
          },
          "default": []
        },
        "ignored": {
          "type": "array",
          "items": { "type": "string" },
          "default": [],
          "description": "Nudge types temporarily suppressed by user"
        },
        "prompt_count": {
          "type": "integer",
          "minimum": 0,
          "default": 0,
          "description": "Count of prompts since session start (for cooldown)"
        }
      }
    },
    "ralph": {
      "type": "object",
      "properties": {
        "iteration": {
          "type": "integer",
          "minimum": 0,
          "default": 0
        },
        "max_iterations": {
          "type": "integer",
          "minimum": 1,
          "default": 10
        },
        "blocked_reason": {
          "type": ["string", "null"]
        },
        "disabled": {
          "type": "boolean",
          "default": false,
          "description": "Set by /stop command"
        }
      }
    },
    "session": {
      "type": "object",
      "properties": {
        "start_time": {
          "type": ["string", "null"],
          "format": "date-time"
        },
        "exchange_count": {
          "type": "integer",
          "minimum": 0,
          "default": 0
        }
      }
    }
  }
}
```

---

## Default State

When no state file exists or state is corrupted, initialize with:

```json
{
  "version": "1.0.0",
  "active_goal": null,
  "active_prp_path": null,
  "phase": "idle",
  "dirty_tree": {
    "files_changed": 0,
    "last_change_time": null
  },
  "tests": {
    "last_run": null,
    "status": "not_run",
    "command": "npm test"
  },
  "last_commit": {
    "sha": null,
    "time": null,
    "message": null
  },
  "pr": {
    "url": null,
    "number": null,
    "status": "none"
  },
  "errors": {
    "count": 0,
    "last_error": null,
    "files_with_errors": []
  },
  "nudges": {
    "recent": [],
    "ignored": [],
    "prompt_count": 0
  },
  "ralph": {
    "iteration": 0,
    "max_iterations": 10,
    "blocked_reason": null,
    "disabled": false
  },
  "session": {
    "start_time": null,
    "exchange_count": 0
  }
}
```

---

## State Transitions

### Phase Transitions

| From | To | Trigger | Updates |
|------|------|---------|---------|
| idle | planning | User starts task / /generate-prp | `active_goal`, `active_prp_path` |
| planning | implementing | PRP complete / /execute-prp | `phase` |
| implementing | verifying | Code complete, run tests | `phase`, `tests.last_run` |
| verifying | implementing | Tests fail | `phase`, `tests.status: failed` |
| verifying | ready_to_commit | Tests pass | `phase`, `tests.status: passed` |
| ready_to_commit | pr_ready | Commit + push | `last_commit.*`, `phase` |
| pr_ready | idle | PR merged / goal complete | Reset state |
| * | parked | /stop command | `phase: parked`, `ralph.disabled: true` |

### Signal Updates

| Event | State Updates |
|-------|---------------|
| File edited/written | `dirty_tree.files_changed++`, `dirty_tree.last_change_time` |
| Git commit | `last_commit.*`, `dirty_tree.files_changed = 0` |
| Tests run | `tests.last_run`, `tests.status` |
| Error detected | `errors.count++`, `errors.last_error`, `errors.files_with_errors` |
| Nudge shown | `nudges.recent.push({type, time, prompt_count})` |
| User prompt | `nudges.prompt_count++`, `session.exchange_count++` |
| Ralph blocks | `ralph.iteration++`, `ralph.blocked_reason` |

---

## Read/Write Operations

### Read State
```bash
# Read from file, return default if missing/invalid
STATE_FILE=".claude/state/workflow.json"
if [ -f "$STATE_FILE" ]; then
    cat "$STATE_FILE"
else
    echo '{"version":"1.0.0","phase":"idle"}'  # Minimal default
fi
```

### Write State
```bash
# Atomic write with temp file
STATE_FILE=".claude/state/workflow.json"
TEMP_FILE=".claude/state/workflow.json.tmp"
echo "$NEW_STATE" > "$TEMP_FILE"
mv "$TEMP_FILE" "$STATE_FILE"
```

### Update Single Field
For prompt-based hooks, update specific fields:
```
Read workflow.json → Parse JSON → Update field → Write back
```

---

## Invariants

1. `version` must always be "1.0.0" (for forward compatibility)
2. `phase` must be one of the defined enum values
3. `nudges.recent` should be pruned to last 20 entries
4. `ralph.iteration` must not exceed `ralph.max_iterations`
5. File must be valid JSON at all times

---

## Concurrency

State file is session-scoped; no concurrent access expected. However:
- Use atomic write (temp file + rename)
- Validate JSON after read
- Reset to defaults on corruption

---

## Cleanup

### Session End
- Optionally preserve state for resume
- Or reset to defaults for fresh start

### /stop Command
- Set `phase: parked`
- Set `ralph.disabled: true`
- Preserve other state for debugging

---

## Debugging

### /state Command
Display current state in human-readable format:
```
📊 Workflow State
────────────────────
Goal:    Build user authentication
Phase:   implementing (step 3/7)
PRP:     PRPs/user-auth.md

📁 Repository
  Changed files: 8
  Last commit:   abc1234 (2h ago)

🧪 Tests
  Status: not_run
  Command: npm test

⚠️ Errors
  Count: 1
  Last: TypeScript error in auth.ts:42

💡 Nudges
  Recent: COMMIT_NUDGE (3 prompts ago)
  Ignored: none

🔄 Ralph
  Iteration: 2/10
  Status: active
```

---

## Migration

If schema changes in future versions:
1. Check `version` field on read
2. Apply migration transforms
3. Update `version` to new value
4. Write migrated state

---

*Specification complete. Ready for implementation.*
