# PRP: AMP Guardian P0 - Core System

**Version**: 1.0.0
**Date**: 2026-01-19
**Status**: Planning
**Confidence Score**: 8/10

---

## Overview

Build the P0 foundation for AMP Guardian: a self-improving, self-supervising agent system that extends the existing Claude Code framework with:
1. **Guardian Agent** - Always-on workflow supervisor with non-blocking nudges
2. **Handoff System** - Deterministic state preservation for context continuity
3. **Ralph Loop** - Stop-gate continuation that ensures work is truly complete

This is the "system that builds systems" - the minimum viable infrastructure that makes all future improvements self-reinforcing.

---

## Goals

- [ ] Guardian Agent provides timely, non-blocking nudges for workflow guidance
- [ ] Handoff system preserves complete state with actionable resume prompts
- [ ] Ralph Loop prevents premature stopping without blocking manual override
- [ ] All components work cross-platform (Windows Git Bash, macOS, Linux)
- [ ] No Python dependency; bash + prompt-based hooks only
- [ ] System integrates with existing PIV loop and reflection workflow

---

## Success Criteria

When complete, the following must be true:

### Guardian Agent
- [ ] Detects uncommitted work (>5 files changed, >15 min since commit) and nudges
- [ ] Detects new code without corresponding tests and nudges
- [ ] Detects PRP drift (off-plan work) and nudges
- [ ] Detects context pressure (long session) and nudges for handoff
- [ ] Detects unresolved errors and nudges to fix
- [ ] Maximum ONE nudge per user prompt
- [ ] Cooldown prevents same nudge within 5 prompts or 10 minutes
- [ ] User can dismiss/ignore nudges without side effects

### Handoff System
- [ ] `/handoff` command generates HANDOFF.md with complete state
- [ ] PreCompact hook auto-triggers handoff before context overflow
- [ ] HANDOFF.md includes: goal, phase, changes, commands, errors, next steps
- [ ] Resume Prompt is copy-paste ready for new session
- [ ] Handoff is deterministic (same state → same output)

### Ralph Loop
- [ ] Stop hook blocks when tests haven't run (unless waived)
- [ ] Stop hook blocks when repo has uncommitted changes after "done" claim
- [ ] Stop hook provides clear next-action instructions
- [ ] `/stop` command overrides Ralph (sets phase to "parked")
- [ ] Max iteration limit prevents infinite loops (default: 10)

### Cross-Platform
- [ ] All hooks work in Git Bash on Windows
- [ ] No hardcoded `/bin/bash` paths
- [ ] No Python dependency
- [ ] State files use JSON (universal parsing)

---

## Constraints

### Non-Negotiable
1. Guardian NEVER blocks execution; only nudges
2. Ralph CAN block stopping, but `/stop` must always work as override
3. No Python dependency (user has path issues)
4. Must work in Windows + POSIX environments
5. State persistence via file-based JSON in `.claude/state/`

### Design Constraints
1. Prompt-based hooks preferred over shell scripts (better cross-platform)
2. One nudge maximum per user prompt (no spam)
3. Handoff must be human-readable markdown
4. All specs must be documented before implementation

---

## Architecture

### Component Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        AMP Guardian P0                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────┐   ┌──────────────┐   ┌──────────────┐        │
│  │   Guardian   │   │   Handoff    │   │    Ralph     │        │
│  │    Agent     │   │   System     │   │    Loop      │        │
│  │              │   │              │   │              │        │
│  │ • Nudges     │   │ • /handoff   │   │ • Stop gate  │        │
│  │ • Signals    │   │ • PreCompact │   │ • /stop      │        │
│  │ • Cooldown   │   │ • HANDOFF.md │   │ • Criteria   │        │
│  └──────┬───────┘   └──────┬───────┘   └──────┬───────┘        │
│         │                  │                  │                 │
│         └──────────────────┼──────────────────┘                 │
│                            │                                    │
│                   ┌────────▼────────┐                          │
│                   │  Workflow State  │                          │
│                   │  .claude/state/  │                          │
│                   │  workflow.json   │                          │
│                   └─────────────────┘                          │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Event Model

| Event | Hook Type | Component | Action |
|-------|-----------|-----------|--------|
| User prompt submitted | UserPromptSubmit | Guardian | Evaluate nudge conditions |
| Edit/Write completed | PostToolUse | State | Update dirty_tree flag |
| Bash completed | PostToolUse | State | Check for test runs, errors |
| Agent stops | Stop | Ralph | Evaluate completion criteria |
| Context compacting | PreCompact | Handoff | Auto-generate HANDOFF.md |

### File Structure

```
.claude/
├── state/
│   ├── workflow.json        # Main workflow state (gitignored)
│   └── .gitkeep
├── hooks/
│   ├── guardian-check.md    # Prompt-based Guardian hook (NEW)
│   ├── ralph-stop.md        # Prompt-based Ralph Stop hook (NEW)
│   └── [existing hooks]
├── commands/
│   ├── handoff.md           # /handoff command (NEW)
│   ├── stop.md              # /stop override command (NEW)
│   └── [existing commands]
└── settings.json            # Updated with new hooks

docs/amp-guardian/
├── 00-compatibility.md      # ✅ Done
├── 01-prp-amp-guardian-p0.md  # This file
├── 02-workflow-state.md     # State machine spec
├── 03-handoff-spec.md       # HANDOFF.md format spec
├── 04-guardian-nudge-catalog.md  # All nudges defined
└── 05-ralph-loop-spec.md    # Stop criteria and override

HANDOFF.md                   # Generated at project root when needed
```

---

## State Schema

See: `docs/amp-guardian/02-workflow-state.md` for full specification.

### Core Fields
```json
{
  "version": "1.0.0",
  "active_goal": "string | null",
  "active_prp_path": "string | null",
  "phase": "idle | planning | implementing | verifying | ready_to_commit | pr_ready | parked",
  "dirty_tree": {
    "files_changed": 0,
    "last_change_time": "ISO8601"
  },
  "tests": {
    "last_run": "ISO8601 | null",
    "status": "passed | failed | not_run",
    "command": "string"
  },
  "last_commit": {
    "sha": "string | null",
    "time": "ISO8601 | null",
    "message": "string | null"
  },
  "errors": {
    "count": 0,
    "last_error": "string | null"
  },
  "nudges": {
    "recent": [{"type": "string", "time": "ISO8601"}],
    "ignored": ["nudge_type"]
  },
  "ralph": {
    "iteration": 0,
    "max_iterations": 10,
    "blocked_reason": "string | null"
  }
}
```

---

## Nudge Catalog (Summary)

See: `docs/amp-guardian/04-guardian-nudge-catalog.md` for full specification.

| ID | Trigger | Message Template | Cooldown |
|----|---------|------------------|----------|
| COMMIT_NUDGE | >5 files changed, >15min since commit | "💡 {n} files changed, no commit in {m} minutes. Commit now?" | 5 prompts |
| TEST_NUDGE | New code detected, no test runs | "💡 New code added but no tests run. Run tests?" | 5 prompts |
| PRP_DRIFT | Active PRP, work seems off-plan | "💡 Step {n}/{total} in plan. This seems unrelated—pivot or continue?" | 3 prompts |
| CONTEXT_NUDGE | Session >50 exchanges or state indicates pressure | "💡 Long session. Consider /handoff to preserve state." | 10 prompts |
| ERROR_NUDGE | Unresolved errors detected | "💡 Unresolved error in {file}. Fix before continuing?" | 3 prompts |
| PR_NUDGE | Feature complete, no PR created | "💡 Feature looks complete. Create PR?" | 5 prompts |
| REVIEW_NUDGE | PR created, no review requested | "💡 PR created but no review. Request review?" | 5 prompts |

---

## Ralph Loop Criteria (Summary)

See: `docs/amp-guardian/05-ralph-loop-spec.md` for full specification.

### Blocking Conditions (any one blocks stop)
1. Tests haven't run since last code change
2. Tests failed and not addressed
3. Uncommitted changes after claiming "done"
4. Known errors still present
5. Active PRP not at completion phase

### Override
- `/stop` command sets `phase: parked` and disables Ralph for session
- Max iterations (default 10) prevents infinite loops

---

## Task Breakdown

### Phase 1: Foundation (State Layer)

| # | Task | Files | Effort | Depends On |
|---|------|-------|--------|------------|
| 1.1 | Create workflow state schema | `docs/amp-guardian/02-workflow-state.md` | S | None |
| 1.2 | Implement state read/write utilities | `.claude/hooks/state-utils.sh` | M | 1.1 |
| 1.3 | Create state inspector command | `.claude/commands/state.md` | S | 1.2 |
| 1.4 | Initialize default state on session start | `settings.json` (SessionStart hook) | S | 1.2 |

### Phase 2: Handoff System

| # | Task | Files | Effort | Depends On |
|---|------|-------|--------|------------|
| 2.1 | Define HANDOFF.md spec | `docs/amp-guardian/03-handoff-spec.md` | S | None |
| 2.2 | Implement /handoff command | `.claude/commands/handoff.md` | M | 1.2, 2.1 |
| 2.3 | Implement PreCompact auto-handoff | `settings.json` (PreCompact hook) | M | 2.2 |
| 2.4 | Add context pressure nudge | Guardian integration | S | 2.2 |

### Phase 3: Guardian Agent

| # | Task | Files | Effort | Depends On |
|---|------|-------|--------|------------|
| 3.1 | Define nudge catalog | `docs/amp-guardian/04-guardian-nudge-catalog.md` | M | None |
| 3.2 | Implement Guardian prompt-based hook | `.claude/hooks/guardian-check.md` | L | 1.2, 3.1 |
| 3.3 | Add signal collectors (git status, test detection) | Guardian hook internals | M | 3.2 |
| 3.4 | Implement cooldown/rate limiting | State management | S | 3.2 |
| 3.5 | Add "ignore nudge" handling | State + Guardian | S | 3.4 |

### Phase 4: Ralph Loop

| # | Task | Files | Effort | Depends On |
|---|------|-------|--------|------------|
| 4.1 | Define Ralph loop spec | `docs/amp-guardian/05-ralph-loop-spec.md` | S | None |
| 4.2 | Implement Ralph Stop hook | `.claude/hooks/ralph-stop.md` | L | 1.2, 4.1 |
| 4.3 | Implement /stop override command | `.claude/commands/stop.md` | S | 4.2 |
| 4.4 | Add iteration tracking and max limit | State + Ralph | S | 4.2 |

### Phase 5: Integration & Validation

| # | Task | Files | Effort | Depends On |
|---|------|-------|--------|------------|
| 5.1 | Update settings.json with all new hooks | `.claude/settings.json` | S | All above |
| 5.2 | Create integration test script | `tests/amp-guardian-p0.test.md` | M | 5.1 |
| 5.3 | Validate cross-platform compatibility | Manual testing | M | 5.2 |
| 5.4 | Update CLAUDE.md with Guardian rules | `CLAUDE.md` | S | 5.3 |
| 5.5 | Update QUICK_START.md | `QUICK_START.md` | S | 5.4 |

---

## Validation Plan

### After Each Task
```bash
# Verify hooks still parse
cat .claude/settings.json | python -m json.tool 2>/dev/null || cat .claude/settings.json | node -e "JSON.parse(require('fs').readFileSync('/dev/stdin','utf8'))"

# Test individual hook execution
echo '{}' | bash .claude/hooks/[hook-name].sh
```

### After Phase Completion
- [ ] State layer: Can read/write workflow.json without errors
- [ ] Handoff: `/handoff` generates valid HANDOFF.md
- [ ] Guardian: Nudges appear in correct conditions, respect cooldown
- [ ] Ralph: Stop blocked when criteria not met, `/stop` overrides

### Final Validation
```bash
# Full system test
# 1. Start fresh session
# 2. Create some files without committing
# 3. Verify Guardian nudges about commits
# 4. Run /handoff, verify HANDOFF.md
# 5. Try to stop without tests → Ralph blocks
# 6. Run /stop → Ralph allows stop
```

---

## Error Patterns & Fixes

| Error Pattern | Cause | Fix |
|---------------|-------|-----|
| "bash: command not found" | Hook uses bash-specific syntax | Use POSIX-compatible alternatives |
| "Cannot read workflow.json" | File doesn't exist | Initialize with defaults on first read |
| "Permission denied" | Hook script not executable | Add `chmod +x` or use explicit `bash` call |
| "JSON parse error" | Malformed state file | Validate JSON before write, reset to defaults on error |

---

## Dependencies

### Internal
- Existing CLAUDE.md PIV loop
- Existing /reflect, /generate-prp, /execute-prp commands
- Existing hook infrastructure in settings.json

### External
- Git (for status/diff detection)
- Bash (via Git Bash on Windows)

### Deferred (NOT in P0)
- SQLite memory database
- Vector embeddings
- RLM runtime
- Observability dashboard
- /team parallel agents

---

## Confidence Score: 8/10

### Score Justification
- ✅ Existing codebase patterns understood
- ✅ Hook system documented and working
- ✅ Cross-platform issues identified and solved
- ✅ All file paths explicit
- ✅ Task dependencies clear
- ⚠️ Prompt-based hooks are newer; may need iteration
- ⚠️ PreCompact hook timing not fully tested

### To Reach 9/10
- Validate PreCompact hook actually fires before context overflow
- Test prompt-based hooks with complex JSON state

---

## References

- `Amp Guardian 2026.md` - Original vision document
- `CLAUDE.md` - Existing self-improvement framework
- `QUICK_START.md` - Current system overview
- `.claude/settings.json` - Hook configuration
- `docs/amp-guardian/00-compatibility.md` - Hook compatibility audit

---

*Generated by PRP process on 2026-01-19*
*Ready for implementation*
