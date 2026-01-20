# Ralph Loop Specification

**Version**: 1.0.0
**Status**: Specification
**Named After**: "Ralph loop" - a continuation pattern that prevents premature task abandonment

---

## Overview

The Ralph Loop is a **Stop hook** that evaluates whether work is truly complete before allowing the session to end. Unlike the Guardian (which nudges), Ralph **can block** stopping when critical criteria aren't met.

Key behaviors:
1. Blocks stopping when "definition of done" is not satisfied
2. Provides clear next-action instructions when blocking
3. Allows manual override via `/stop` command
4. Prevents infinite loops with iteration limits

---

## Design Principles

### 1. Purposeful Blocking
Ralph blocks ONLY when stopping would leave work in a problematic state:
- Tests not run after code changes
- Uncommitted changes after claiming "done"
- Known errors unresolved

### 2. Actionable Feedback
When Ralph blocks, it MUST explain:
- WHY it's blocking
- WHAT specific action to take
- HOW to override if needed

### 3. Escapable
The `/stop` command ALWAYS works as an override. User autonomy is paramount.

### 4. Bounded
Maximum iteration count prevents infinite loops.

---

## Definition of Done

Work is considered "done" when ALL of the following are true:

### Required Criteria

| Criterion | Check | Waivable |
|-----------|-------|----------|
| Tests run | `tests.last_run > dirty_tree.last_change_time` | Yes, with explicit waiver |
| Tests pass | `tests.status == "passed"` OR no test files exist | Yes, with explanation |
| Clean tree | `dirty_tree.files_changed == 0` OR changes are intentional WIP | Yes, if acknowledged |
| No errors | `errors.count == 0` | No (must fix or document) |

### Context-Dependent Criteria

| Context | Additional Criteria |
|---------|---------------------|
| Active PRP | All PRP tasks marked complete OR explicit pause |
| Phase: implementing | Moved to verifying or later |
| Phase: ready_to_commit | Committed or acknowledged WIP |

---

## Blocking Logic

```
function shouldBlockStop():
    // Check for override
    if ralph.disabled:
        return { block: false }

    // Check iteration limit
    if ralph.iteration >= ralph.max_iterations:
        return { block: false, reason: "Max iterations reached" }

    // Evaluate criteria
    issues = []

    // Criterion 1: Tests run
    if dirty_tree.files_changed > 0:
        if tests.last_run is null OR tests.last_run < dirty_tree.last_change_time:
            issues.push({
                criterion: "TESTS_NOT_RUN",
                message: "Tests haven't run since code changed",
                action: "Run: npm test"
            })

    // Criterion 2: Tests pass
    if tests.status == "failed":
        issues.push({
            criterion: "TESTS_FAILED",
            message: "Tests are failing",
            action: "Fix failing tests or document known failures"
        })

    // Criterion 3: Clean tree (if claiming done)
    if phase in ["ready_to_commit", "pr_ready"] AND dirty_tree.files_changed > 0:
        issues.push({
            criterion: "UNCOMMITTED_CHANGES",
            message: "Uncommitted changes after claiming done",
            action: "Commit changes or acknowledge as WIP"
        })

    // Criterion 4: No errors
    if errors.count > 0:
        issues.push({
            criterion: "UNRESOLVED_ERRORS",
            message: f"${errors.count} unresolved error(s)",
            action: f"Fix error in {errors.files_with_errors[0]}"
        })

    // Criterion 5: PRP completion
    if active_prp_path AND phase == "implementing":
        // Check if current task is complete
        issues.push({
            criterion: "PRP_INCOMPLETE",
            message: "Active PRP task not marked complete",
            action: "Complete current task or /handoff to pause"
        })

    if issues.length > 0:
        return {
            block: true,
            issues: issues,
            primary: issues[0]  // Most important to fix
        }

    return { block: false }
```

---

## Stop Hook Behavior

### When Stop is Triggered

1. Ralph evaluates `shouldBlockStop()`
2. If blocking:
   - Increment `ralph.iteration`
   - Set `ralph.blocked_reason`
   - Output blocking message
   - Return `{ "decision": "block" }`
3. If not blocking:
   - Clear `ralph.blocked_reason`
   - Return `{ "decision": null }` (allow stop)

### Blocking Message Format

```
🛑 Ralph: Not ready to stop.

Issue: [Primary issue description]
Action: [Specific command or step]

Other issues:
- [Issue 2]
- [Issue 3]

To override: /stop
Iteration: {n}/{max}
```

### Example Blocking Message

```
🛑 Ralph: Not ready to stop.

Issue: Tests haven't run since code changed
Action: Run: npm test

Other issues:
- 3 files uncommitted

To override: /stop
Iteration: 1/10
```

---

## /stop Override Command

### Purpose
Allows user to bypass Ralph and stop the session regardless of criteria.

### Command Spec
```yaml
name: stop
description: Override Ralph loop and stop session
allowed-tools: Read, Write
user-invocable: true
```

### Behavior
1. Set `phase: parked`
2. Set `ralph.disabled: true`
3. Optionally run `/handoff` to preserve state
4. Allow session to end

### Output
```
⏹️ Ralph overridden.

Session state:
- Phase: parked
- Uncommitted files: 3
- Tests: not run

State preserved. Run /handoff if you want a resume packet.
```

---

## Iteration Tracking

### Purpose
Prevent infinite "can't stop" loops if criteria can't be satisfied.

### Configuration
```json
{
  "ralph": {
    "iteration": 0,
    "max_iterations": 10
  }
}
```

### Behavior
- Each block increments `ralph.iteration`
- When `iteration >= max_iterations`, Ralph stops blocking
- Warning issued: "Max iterations reached. Forcing stop."

### Reset
- `ralph.iteration` resets to 0 when:
  - User successfully addresses an issue
  - `/stop` override used
  - New session starts

---

## State Updates

### When Ralph Blocks
```json
{
  "ralph": {
    "iteration": 1,  // Incremented
    "blocked_reason": "TESTS_NOT_RUN: Tests haven't run since code changed"
  }
}
```

### When Ralph Allows
```json
{
  "ralph": {
    "iteration": 0,  // Reset on success
    "blocked_reason": null
  }
}
```

### When /stop Override
```json
{
  "phase": "parked",
  "ralph": {
    "disabled": true,
    "blocked_reason": "User override via /stop"
  }
}
```

---

## Hook Implementation

### Hook Type
Prompt-based hook on `Stop` event.

### Hook Structure
```yaml
event: Stop
type: prompt
prompt: |
  You are Ralph, the completion gatekeeper. Evaluate if the session can stop.

  Current state:
  [inject workflow.json]

  Git status:
  [inject git status --porcelain output]

  Definition of Done:
  1. Tests run after code changes: [status]
  2. Tests passing: [status]
  3. No uncommitted changes (if claiming done): [status]
  4. No unresolved errors: [status]

  Rules:
  - If ralph.disabled is true: Allow stop
  - If all criteria pass: Allow stop
  - If any criterion fails: Block and explain

  Output format when blocking:
  ```json
  {
    "decision": "block",
    "reason": "[primary issue]",
    "action": "[specific next step]",
    "other_issues": ["issue2", "issue3"],
    "message": "🛑 Ralph: Not ready to stop.\n\nIssue: ...\nAction: ...\n\nTo override: /stop"
  }
  ```

  Output when allowing:
  ```json
  {
    "decision": null
  }
  ```
```

---

## Integration with PIV Loop

Ralph reinforces the PIV (Plan → Implement → Validate) loop:

| Phase | Ralph Behavior |
|-------|----------------|
| Planning | Allows stop (planning is pausable) |
| Implementing | Blocks if tests not run |
| Verifying | Blocks if tests failing |
| Ready to Commit | Blocks if uncommitted changes |
| PR Ready | Allows stop |
| Parked | Allows stop (explicit override) |

---

## Edge Cases

### No Test Framework
If project has no tests:
- Skip "tests run" criterion
- Skip "tests pass" criterion
- Note in workflow state: `tests.command: null`

### New Project
If no git history:
- Skip "clean tree" criterion for initial setup
- Focus on error-free code

### Multiple Errors
If many errors:
- Block on first error
- List all in "other issues"
- Don't require fixing all at once

### Long-Running Task
If task is legitimately incomplete:
- User should use `/handoff` to preserve state
- Then `/stop` to exit
- Resume in new session

---

## Testing Ralph

### Test Cases

| Scenario | Setup | Expected |
|----------|-------|----------|
| Clean stop | Tests pass, clean tree | Allow |
| Dirty tree | Uncommitted files, claiming done | Block |
| Tests not run | Code changed, no test run | Block |
| Tests failed | Run tests, they fail | Block |
| Override works | Block, then /stop | Allow |
| Max iterations | Block 10 times | Allow with warning |
| Disabled | ralph.disabled = true | Allow |

### Manual Test Script
```bash
# Test 1: Should block (dirty tree)
echo "test" > temp-file.txt
# Try to stop session → Should block

# Test 2: Should allow (clean)
rm temp-file.txt
# Try to stop session → Should allow

# Test 3: Override
echo "test" > temp-file.txt
# Run /stop → Should allow despite dirty tree
```

---

## Relationship to Guardian

| Aspect | Guardian | Ralph |
|--------|----------|-------|
| Timing | UserPromptSubmit | Stop |
| Blocking | Never | When criteria unmet |
| Purpose | Proactive guidance | Completion gating |
| Override | Ignore/dismiss | /stop command |
| Frequency | Per prompt | Per stop attempt |

They work together:
- Guardian nudges "run tests" during work
- Ralph enforces "must run tests" before stopping

---

## Configuration (Future)

For P0, Ralph behavior is hardcoded. Future versions may allow:
```json
{
  "ralph": {
    "enabled": true,
    "max_iterations": 10,
    "criteria": {
      "tests_required": true,
      "clean_tree_required": false,
      "errors_required": true
    }
  }
}
```

---

## Summary

Ralph Loop ensures:
1. Work isn't abandoned prematurely
2. Quality gates are enforced
3. User always has escape hatch
4. System never gets stuck

Combined with Guardian nudges during work and Handoff for state preservation, Ralph completes the AMP Guardian P0 system.

---

*Specification complete. Ready for implementation.*
