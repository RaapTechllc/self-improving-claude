# PRP: AMP Guardian P2.2 - Hooks Completion

**Version**: 1.0.0
**Status**: Ready
**Created**: 2026-01-21
**Depends On**: P1 complete (verified)
**Parallel Safe**: Yes (no dependencies on other P2 PRPs)

---

## Goal

Complete the hooks system by implementing the remaining 4 hooks: `auto-format`, `test-runner`, `memory-injection`, and `handoff-trigger`, achieving 12/12 planned hooks.

---

## Success Criteria

- [ ] `auto-format.sh` formats code after Write/Edit
- [ ] `test-runner.sh` runs tests after implementation
- [ ] `memory-injection.sh` injects relevant context on SessionStart
- [ ] `handoff-trigger.sh` monitors context usage and triggers handoff
- [ ] All hooks cross-platform compatible
- [ ] No regression in P0/P1 functionality
- [ ] Hooks properly registered in settings.json

---

## Architecture

```
┌────────────────────────────────────────────────────────────────────────┐
│                         Hook Event Flow                                 │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│  SessionStart ──────────────────────────────────────────────────────┐  │
│       │                                                             │  │
│       ▼                                                             │  │
│  ┌─────────────────┐                                                │  │
│  │ memory-injection│  Inject relevant learnings/patterns            │  │
│  └────────┬────────┘                                                │  │
│           │                                                         │  │
│           ▼                                                         │  │
│  UserPromptSubmit ─────► guardian-check (existing)                  │  │
│           │                                                         │  │
│           ▼                                                         │  │
│  PreToolUse ───────────► damage-control, file-protection (existing) │  │
│           │                                                         │  │
│           ▼                                                         │  │
│  PostToolUse (Write/Edit)                                           │  │
│       │       │                                                     │  │
│       ▼       ▼                                                     │  │
│  ┌─────────┐ ┌──────────┐                                           │  │
│  │auto-    │ │log-change│ (existing)                                │  │
│  │format   │ └──────────┘                                           │  │
│  └────┬────┘                                                        │  │
│       │                                                             │  │
│       ▼                                                             │  │
│  PostToolUse (Bash: test command detected)                          │  │
│       │                                                             │  │
│       ▼                                                             │  │
│  ┌─────────────┐                                                    │  │
│  │ test-runner │  Auto-run tests, report results                    │  │
│  └─────────────┘                                                    │  │
│                                                                     │  │
│  Context 80%+ ──────────────────────────────────────────────────┐   │  │
│       │                                                         │   │  │
│       ▼                                                         │   │  │
│  ┌─────────────────┐                                            │   │  │
│  │ handoff-trigger │  Warn user, prepare handoff                │   │  │
│  └─────────────────┘                                            │   │  │
│                                                                 │   │  │
└─────────────────────────────────────────────────────────────────┴───┘  │
└────────────────────────────────────────────────────────────────────────┘
```

---

## Research

### External Docs
- Claude Code hook events: PreToolUse, PostToolUse, SessionStart, UserPromptSubmit
- Hook patterns from P0/P1 implementations

### Existing Patterns in Codebase
- `.claude/hooks/guardian-check.sh` - UserPromptSubmit pattern
- `.claude/hooks/log-change.sh` - PostToolUse pattern
- `.claude/hooks/damage-control.sh` - PreToolUse pattern
- `.claude/settings.json` - Hook registration format

### Dependencies
- P1 complete (memory layer for memory-injection)
- Project must have formatters installed (prettier, eslint, etc.)

---

## Task Breakdown

### Layer 1: Auto-Format Hook (Effort: M)

| Task | Files Affected | Effort |
|------|----------------|--------|
| 1.1 Create auto-format.sh | `.claude/hooks/auto-format.sh` | M |
| 1.2 Detect formatter (prettier/eslint/biome) | (within script) | S |
| 1.3 Register in settings.json | `.claude/settings.json` | S |

### Layer 2: Test Runner Hook (Effort: M)

| Task | Files Affected | Effort |
|------|----------------|--------|
| 2.1 Create test-runner.sh | `.claude/hooks/test-runner.sh` | M |
| 2.2 Detect test framework (vitest/jest/pytest) | (within script) | S |
| 2.3 Parse and report results | (within script) | S |
| 2.4 Register in settings.json | `.claude/settings.json` | S |

### Layer 3: Memory Injection Hook (Effort: L)

| Task | Files Affected | Effort |
|------|----------------|--------|
| 3.1 Create memory-injection.sh | `.claude/hooks/memory-injection.sh` | M |
| 3.2 Query learnings.json for relevant context | (within script) | M |
| 3.3 Query patterns.json for applicable patterns | (within script) | M |
| 3.4 Format injection for prompt | (within script) | S |
| 3.5 Register in settings.json | `.claude/settings.json` | S |

### Layer 4: Handoff Trigger Hook (Effort: M)

| Task | Files Affected | Effort |
|------|----------------|--------|
| 4.1 Create handoff-trigger.sh | `.claude/hooks/handoff-trigger.sh` | M |
| 4.2 Monitor context indicators | (within script) | S |
| 4.3 Warn user and suggest /handoff | (within script) | S |
| 4.4 Register in settings.json | `.claude/settings.json` | S |

### Layer 5: Integration & Testing (Effort: M)

| Task | Files Affected | Effort |
|------|----------------|--------|
| 5.1 Update settings.json with all hooks | `.claude/settings.json` | S |
| 5.2 Update CLAUDE.md with P2.2 docs | `CLAUDE.md` | S |
| 5.3 E2E test: auto-format | (manual test) | S |
| 5.4 E2E test: test-runner | (manual test) | S |
| 5.5 E2E test: memory-injection | (manual test) | M |
| 5.6 E2E test: handoff-trigger | (manual test) | S |

---

## Hook Specifications

### auto-format.sh

```bash
#!/usr/bin/env bash
# Hook: PostToolUse (Write, Edit)
# Purpose: Auto-format code after file changes

set -euo pipefail

# Get the modified file from hook context
MODIFIED_FILE="${CLAUDE_TOOL_ARG_FILE_PATH:-}"

if [ -z "$MODIFIED_FILE" ]; then
    exit 0
fi

# Detect and run appropriate formatter
cd "${CLAUDE_PROJECT_DIR:-$(pwd)}"

# Check file extension
EXT="${MODIFIED_FILE##*.}"

case "$EXT" in
    ts|tsx|js|jsx|json|md|css|scss)
        # Try prettier first, then eslint
        if command -v npx &>/dev/null; then
            if [ -f "package.json" ] && grep -q "prettier" package.json 2>/dev/null; then
                npx prettier --write "$MODIFIED_FILE" 2>/dev/null || true
            elif [ -f "package.json" ] && grep -q "eslint" package.json 2>/dev/null; then
                npx eslint --fix "$MODIFIED_FILE" 2>/dev/null || true
            fi
        fi
        ;;
    py)
        if command -v black &>/dev/null; then
            black "$MODIFIED_FILE" 2>/dev/null || true
        elif command -v ruff &>/dev/null; then
            ruff format "$MODIFIED_FILE" 2>/dev/null || true
        fi
        ;;
    go)
        if command -v gofmt &>/dev/null; then
            gofmt -w "$MODIFIED_FILE" 2>/dev/null || true
        fi
        ;;
esac

exit 0
```

### test-runner.sh

```bash
#!/usr/bin/env bash
# Hook: PostToolUse (Bash - when test command detected)
# Purpose: Auto-run tests and report results

set -euo pipefail

cd "${CLAUDE_PROJECT_DIR:-$(pwd)}"

# Only trigger if this was a test-related command
BASH_COMMAND="${CLAUDE_TOOL_ARG_COMMAND:-}"
if [[ ! "$BASH_COMMAND" =~ (test|vitest|jest|pytest|cargo\ test) ]]; then
    exit 0
fi

# Store test results for workflow state
TEST_RESULT_FILE=".claude/state/last-test-result.json"

# Parse exit code from previous command (passed via environment)
TEST_EXIT_CODE="${CLAUDE_LAST_EXIT_CODE:-0}"

# Create result summary
cat > "$TEST_RESULT_FILE" << EOF
{
  "timestamp": "$(date -Iseconds)",
  "command": "$BASH_COMMAND",
  "exit_code": $TEST_EXIT_CODE,
  "passed": $([ "$TEST_EXIT_CODE" -eq 0 ] && echo "true" || echo "false")
}
EOF

# Update workflow state
if [ -f ".claude/state/workflow.json" ]; then
    # Use a temp file for atomic update
    TEMP_FILE=$(mktemp)
    if command -v jq &>/dev/null; then
        jq --argjson passed "$([ "$TEST_EXIT_CODE" -eq 0 ] && echo "true" || echo "false")" \
           '.tests.status = (if $passed then "passing" else "failing" end) | .tests.last_run = now' \
           ".claude/state/workflow.json" > "$TEMP_FILE" 2>/dev/null && \
        mv "$TEMP_FILE" ".claude/state/workflow.json"
    else
        rm -f "$TEMP_FILE"
    fi
fi

exit 0
```

### memory-injection.sh

```bash
#!/usr/bin/env bash
# Hook: SessionStart
# Purpose: Inject relevant learnings and patterns into session context

set -euo pipefail

cd "${CLAUDE_PROJECT_DIR:-$(pwd)}"

LEARNINGS_FILE=".claude/state/memory/learnings.json"
PATTERNS_FILE=".claude/state/memory/patterns.json"

# Check if memory files exist
if [ ! -f "$LEARNINGS_FILE" ] && [ ! -f "$PATTERNS_FILE" ]; then
    exit 0
fi

echo "=== Memory Context Injection ==="

# Inject recent learnings (last 5)
if [ -f "$LEARNINGS_FILE" ] && command -v jq &>/dev/null; then
    RECENT_LEARNINGS=$(jq -r '.learnings | sort_by(.created_at) | reverse | .[0:5] | .[] | "- \(.learning) (from: \(.context))"' "$LEARNINGS_FILE" 2>/dev/null || echo "")
    if [ -n "$RECENT_LEARNINGS" ]; then
        echo ""
        echo "Recent Learnings:"
        echo "$RECENT_LEARNINGS"
    fi
fi

# Inject frequently used patterns
if [ -f "$PATTERNS_FILE" ] && command -v jq &>/dev/null; then
    TOP_PATTERNS=$(jq -r '.patterns | sort_by(.uses) | reverse | .[0:3] | .[] | "- \(.name): \(.uses) uses, \(.success_rate * 100)% success"' "$PATTERNS_FILE" 2>/dev/null || echo "")
    if [ -n "$TOP_PATTERNS" ]; then
        echo ""
        echo "Top Patterns:"
        echo "$TOP_PATTERNS"
    fi
fi

echo ""
echo "================================"
exit 0
```

### handoff-trigger.sh

```bash
#!/usr/bin/env bash
# Hook: UserPromptSubmit (monitors context usage)
# Purpose: Warn user when context is getting full

set -euo pipefail

cd "${CLAUDE_PROJECT_DIR:-$(pwd)}"

WORKFLOW_FILE=".claude/state/workflow.json"

# Check workflow state for context indicators
if [ ! -f "$WORKFLOW_FILE" ]; then
    exit 0
fi

# Look for context fullness indicators
# Note: Actual context % not directly available, so we use proxies:
# - Long conversation (many turns)
# - Large files read
# - Accumulated state

if command -v jq &>/dev/null; then
    ITERATION=$(jq -r '.ralph.iteration // 0' "$WORKFLOW_FILE" 2>/dev/null || echo "0")

    # If we've had many iterations, context is likely getting full
    if [ "$ITERATION" -gt 20 ]; then
        echo ""
        echo "================================"
        echo "Context Usage Warning"
        echo "================================"
        echo "This session has had $ITERATION turns."
        echo "Consider running /handoff to preserve state"
        echo "before context limitations affect performance."
        echo "================================"
        echo ""
    fi
fi

exit 0
```

---

## Settings.json Updates

Add to `.claude/settings.json`:

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          {
            "type": "command",
            "command": "bash \"$CLAUDE_PROJECT_DIR/.claude/hooks/auto-format.sh\""
          }
        ]
      },
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "bash \"$CLAUDE_PROJECT_DIR/.claude/hooks/test-runner.sh\""
          }
        ]
      }
    ],
    "SessionStart": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "bash \"$CLAUDE_PROJECT_DIR/.claude/hooks/memory-injection.sh\""
          }
        ]
      }
    ],
    "UserPromptSubmit": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "bash \"$CLAUDE_PROJECT_DIR/.claude/hooks/handoff-trigger.sh\""
          }
        ]
      }
    ]
  }
}
```

---

## Validation Commands

```bash
# Verify all hooks exist
ls -la .claude/hooks/*.sh

# Hook count (should be 10 now)
ls .claude/hooks/*.sh | wc -l

# Test auto-format (create test file, verify formatted)
echo "const x={a:1,b:2}" > test-format.js
# Trigger Write hook simulation
bash .claude/hooks/auto-format.sh
cat test-format.js
rm test-format.js

# Test memory-injection
bash .claude/hooks/memory-injection.sh

# P1 regression
cat .claude/state/memory/learnings.json

# P0 regression
echo '{}' | CLAUDE_PROJECT_DIR="$(pwd)" bash .claude/hooks/guardian-check.sh
```

---

## Test Plan

### Manual Tests

| Test | Expected | Actual |
|------|----------|--------|
| auto-format on .ts file | Prettier runs | |
| auto-format on .py file | Black/ruff runs | |
| test-runner after npm test | Results logged | |
| memory-injection shows learnings | Recent learnings displayed | |
| handoff-trigger at high iterations | Warning shown | |

### Integration Tests

| Test | Expected | Actual |
|------|----------|--------|
| Write file triggers auto-format | File formatted | |
| Bash test triggers test-runner | State updated | |
| Session start injects memory | Context displayed | |
| Long session triggers handoff warning | User warned | |
| P1 regression: checkpoint | Still works | |
| P0 regression: guardian | Still works | |

---

## Confidence Score: 8/10

**Rationale**:
- Hook patterns well-established from P0/P1
- Auto-format is common pattern
- Test-runner straightforward
- Memory-injection uses existing JSON files
- Handoff-trigger is simple proxy-based

**Risks**:
1. Formatter detection may miss edge cases
2. Test framework detection complexity
3. Memory injection parsing may need iteration
4. Context estimation is indirect (no direct API)

---

*Generated for AMP Guardian Phase 2.2*
*Depends on: 06-prp-amp-guardian-p1.md (VERIFIED)*
