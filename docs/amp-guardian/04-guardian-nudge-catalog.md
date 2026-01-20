# Guardian Nudge Catalog

**Version**: 1.0.0
**Status**: Specification

---

## Overview

The Guardian Agent monitors workflow state and issues **nudges**—short, non-blocking suggestions that help keep work on track. This catalog defines all nudge types, their trigger conditions, and behavior.

---

## Core Principles

### 1. Non-Blocking
Nudges NEVER prevent the user from continuing. They are suggestions only.

### 2. One At A Time
Maximum ONE nudge per user prompt. If multiple conditions trigger, prioritize by severity.

### 3. Rate Limited
Same nudge type respects cooldown (prompts or time) before repeating.

### 4. Dismissable
User can ignore nudges without consequence. "Ignore this nudge" suppresses that type.

### 5. Actionable
Every nudge suggests a specific action, not just a warning.

---

## Nudge Format

```
💡 [Short message]. [Suggested action]?
```

- Always starts with 💡 emoji
- Maximum ~80 characters
- Ends with question or suggestion
- No multi-line output

---

## Priority Order

When multiple nudges could fire, select the highest priority:

1. **ERROR_NUDGE** (Critical) - Unresolved errors
2. **TEST_NUDGE** (High) - Missing test runs
3. **COMMIT_NUDGE** (Medium) - Uncommitted work
4. **PRP_DRIFT** (Medium) - Off-plan work
5. **CONTEXT_NUDGE** (Low) - Session length
6. **PR_NUDGE** (Low) - Missing PR
7. **REVIEW_NUDGE** (Low) - Missing review

---

## Nudge Definitions

### 1. COMMIT_NUDGE

**Purpose**: Encourage regular commits to checkpoint work.

**Trigger Conditions**:
```
dirty_tree.files_changed >= 5
AND
(now - last_commit.time) > 15 minutes
AND
phase IN (implementing, verifying)
```

**Message Template**:
```
💡 {n} files changed, no commit in {m} min. Commit now?
```

**Example**:
```
💡 8 files changed, no commit in 22 min. Commit now?
```

**Cooldown**: 5 prompts OR 10 minutes

**Dismissal**: Add "COMMIT_NUDGE" to `nudges.ignored`

---

### 2. TEST_NUDGE

**Purpose**: Remind to run tests after writing code.

**Trigger Conditions**:
```
dirty_tree.files_changed > 0
AND
tests.status == "not_run" OR (now - tests.last_run) > (now - dirty_tree.last_change_time)
AND
phase == implementing
AND
file changes include .ts/.tsx/.js/.jsx files (not just .md or config)
```

**Message Template**:
```
💡 New code added but tests not run. Run tests?
```

**Example**:
```
💡 New code added but tests not run. Run tests?
```

**Cooldown**: 5 prompts OR 15 minutes

**Dismissal**: Add "TEST_NUDGE" to `nudges.ignored`

---

### 3. PRP_DRIFT

**Purpose**: Keep work aligned with the active plan.

**Trigger Conditions**:
```
active_prp_path IS NOT NULL
AND
current work appears unrelated to PRP tasks
AND
phase == implementing
```

**Detection Heuristics**:
- Files being modified don't match PRP task list
- Topic of conversation shifted from PRP goal
- Multiple prompts without PRP step progress

**Message Template**:
```
💡 On step {n}/{total} of plan. This seems unrelated—pivot or continue?
```

**Example**:
```
💡 On step 3/7 of plan. This seems unrelated—pivot or continue?
```

**Cooldown**: 3 prompts

**Dismissal**: Add "PRP_DRIFT" to `nudges.ignored`

**Note**: If user confirms pivot, clear `active_prp_path` or update goal.

---

### 4. CONTEXT_NUDGE

**Purpose**: Suggest handoff before context pressure causes issues.

**Trigger Conditions**:
```
session.exchange_count > 50
OR
(now - session.start_time) > 2 hours
AND
dirty_tree.files_changed > 0 OR phase != idle
```

**Message Template**:
```
💡 Long session ({n} exchanges). Consider /handoff to preserve state.
```

**Example**:
```
💡 Long session (58 exchanges). Consider /handoff to preserve state.
```

**Cooldown**: 10 prompts OR 30 minutes

**Dismissal**: Add "CONTEXT_NUDGE" to `nudges.ignored`

---

### 5. ERROR_NUDGE

**Purpose**: Prompt resolution of known errors before continuing.

**Trigger Conditions**:
```
errors.count > 0
AND
phase IN (implementing, verifying)
AND
current work is not addressing the error
```

**Message Template**:
```
💡 Unresolved error in {file}. Fix before continuing?
```

**Example**:
```
💡 Unresolved error in auth.ts:42. Fix before continuing?
```

**Cooldown**: 3 prompts

**Dismissal**: Add "ERROR_NUDGE" to `nudges.ignored`

**Note**: High priority - surfaces before other nudges.

---

### 6. PR_NUDGE

**Purpose**: Remind to create PR when feature is complete.

**Trigger Conditions**:
```
phase == ready_to_commit
AND
pr.status == "none"
AND
last_commit exists
```

**Message Template**:
```
💡 Changes committed. Create a PR?
```

**Example**:
```
💡 Changes committed. Create a PR?
```

**Cooldown**: 5 prompts

**Dismissal**: Add "PR_NUDGE" to `nudges.ignored`

---

### 7. REVIEW_NUDGE

**Purpose**: Remind to request review after PR creation.

**Trigger Conditions**:
```
pr.status == "open"
AND
phase == pr_ready
AND
(now - pr.created_at) > 10 minutes
```

**Message Template**:
```
💡 PR #{n} open but no review requested. Request review?
```

**Example**:
```
💡 PR #42 open but no review requested. Request review?
```

**Cooldown**: 5 prompts

**Dismissal**: Add "REVIEW_NUDGE" to `nudges.ignored`

---

## Signal Collection

### Git Status Signals
```bash
# Files changed count
git status --porcelain | wc -l

# Time since last commit
git log -1 --format=%ct  # Unix timestamp

# Check for uncommitted changes
git diff --quiet || echo "dirty"
```

### Test Signals
```bash
# Check for test file existence alongside source
# If src/foo.ts exists, check for src/foo.test.ts or tests/foo.test.ts

# Parse test output for pass/fail
# Look for "PASS", "FAIL", "Error" patterns
```

### Error Signals
```bash
# Parse TypeScript compiler output
# Parse ESLint output
# Parse test failure output
# Store in errors.* fields
```

---

## Cooldown Implementation

### Data Structure
```json
{
  "nudges": {
    "recent": [
      {"type": "COMMIT_NUDGE", "time": "2026-01-19T22:00:00Z", "prompt_count": 45}
    ],
    "ignored": ["CONTEXT_NUDGE"],
    "prompt_count": 52
  }
}
```

### Cooldown Check Algorithm
```
function shouldShowNudge(nudgeType, cooldownPrompts, cooldownMinutes):
    // Check if ignored
    if nudgeType in nudges.ignored:
        return false

    // Find last occurrence
    lastNudge = nudges.recent.find(n => n.type == nudgeType)
    if lastNudge is null:
        return true

    // Check prompt cooldown
    promptsSince = nudges.prompt_count - lastNudge.prompt_count
    if promptsSince < cooldownPrompts:
        return false

    // Check time cooldown
    minutesSince = (now - lastNudge.time) / 60000
    if minutesSince < cooldownMinutes:
        return false

    return true
```

---

## Ignoring Nudges

### User Actions to Ignore
- Say "ignore this nudge" or "don't remind me"
- The nudge type is added to `nudges.ignored`

### Ignore Behavior
- Ignored nudges don't fire for rest of session
- Resets on new session
- User can un-ignore with "remind me about [nudge topic]"

### Implementation
When user dismisses:
```json
{
  "nudges": {
    "ignored": ["COMMIT_NUDGE"]
  }
}
```

---

## Guardian Hook Implementation

### Hook Type
Prompt-based hook on `UserPromptSubmit` event.

### Hook Structure
```yaml
event: UserPromptSubmit
type: prompt
prompt: |
  You are the Guardian Agent. Evaluate if a nudge is needed.

  Current state: [inject workflow.json]
  Git status: [inject git status output]
  Recent nudges: [inject nudges.recent]
  Ignored nudges: [inject nudges.ignored]

  Rules:
  1. Maximum ONE nudge per prompt
  2. Check cooldowns before nudging
  3. Prioritize: ERROR > TEST > COMMIT > PRP_DRIFT > CONTEXT > PR > REVIEW
  4. Format: 💡 [message]. [action]?
  5. If no nudge needed, output nothing

  Evaluate and respond with either:
  - A single nudge message
  - Empty (no nudge needed)
```

### Output Handling
- If nudge output, display to user via `additionalContext`
- Update `nudges.recent` with the nudge shown
- Increment `nudges.prompt_count`

---

## Testing Nudges

### Manual Test Cases

| Test | Setup | Expected |
|------|-------|----------|
| COMMIT fires | Create 6 files, wait 16 min | Nudge appears |
| COMMIT cooldown | Nudge shown, next prompt | No nudge |
| COMMIT after cooldown | Wait 5 prompts | Nudge appears again |
| TEST fires | Edit .ts file, no test run | Nudge appears |
| ERROR fires | Leave TypeScript error | Nudge appears |
| Ignore works | Say "ignore this" | Nudge stops |
| Priority works | ERROR + COMMIT both true | ERROR shown |

---

## Configuration (Future)

For P0, nudge thresholds are hardcoded. Future versions may allow:
```json
{
  "guardian": {
    "enabled": true,
    "nudges": {
      "COMMIT_NUDGE": {
        "enabled": true,
        "files_threshold": 5,
        "time_threshold_minutes": 15,
        "cooldown_prompts": 5
      }
    }
  }
}
```

---

*Specification complete. Ready for implementation.*
