---
name: stop
description: Override Ralph loop and allow session to end regardless of completion criteria
allowed-tools: Read, Write, Bash
user-invocable: true
---

# Stop Override Command

Override the Ralph loop completion gatekeeper and allow the session to end.

## When to Use

- You want to end the session even though work is incomplete
- Ralph is blocking but you've decided to pause
- You're switching to a different task
- You want to do a handoff and resume later

## Process

### Step 1: Confirm Intent

Display current state:
```
⏹️ Ralph Override Requested

Current state:
- Phase: [phase]
- Uncommitted files: [count]
- Tests: [status]
- Errors: [count]

This will:
1. Set phase to 'parked'
2. Disable Ralph blocking for this session
3. Allow the session to end

Proceed? (yes/no)
```

If user doesn't confirm, cancel.

### Step 2: Update State

Read `.claude/state/workflow.json` and update:
```json
{
  "phase": "parked",
  "ralph": {
    "disabled": true,
    "blocked_reason": "User override via /stop"
  }
}
```

### Step 3: Offer Handoff

Ask if user wants to generate handoff:
```
State updated. Would you like to generate a HANDOFF.md before ending?
- Yes: Run /handoff first
- No: Proceed to end session
```

### Step 4: Confirm Completion

```
⏹️ Ralph overridden.

- Phase: parked
- Ralph: disabled for this session

You can now end the session.
To resume later, use HANDOFF.md if generated.
```

## Safety Notes

- This command does NOT delete any work
- Uncommitted changes remain in the working tree
- State is preserved for later inspection
- Running /stop is reversible by starting a new session

## State Changes

| Field | Before | After |
|-------|--------|-------|
| phase | (any) | parked |
| ralph.disabled | false | true |
| ralph.blocked_reason | (any) | "User override via /stop" |

## After /stop

The session can end normally. Next session:
- State resets (ralph.disabled goes back to false)
- If HANDOFF.md exists, user can resume from it
- If no handoff, work may need to be rediscovered
