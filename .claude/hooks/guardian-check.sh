#!/bin/bash
# guardian-check.sh - UserPromptSubmit hook
# Guardian Agent: Evaluates nudge conditions and outputs one nudge max

# Get project directory (fallback to current dir)
PROJECT_DIR="${CLAUDE_PROJECT_DIR:-.}"
STATE_FILE="$PROJECT_DIR/.claude/state/workflow.json"

# Ensure state directory exists
mkdir -p "$PROJECT_DIR/.claude/state"

# Read state file (create defaults if missing)
if [ ! -f "$STATE_FILE" ]; then
    echo '{"version":"1.0.0","phase":"idle","nudges":{"recent":[],"ignored":[],"prompt_count":0}}' > "$STATE_FILE"
fi

# Read current state (best effort - grep-based parsing for portability)
STATE=$(cat "$STATE_FILE" 2>/dev/null)

# Extract nudge data
PROMPT_COUNT=$(echo "$STATE" | grep -o '"prompt_count"[[:space:]]*:[[:space:]]*[0-9]*' | grep -o '[0-9]*' | tail -1)
PROMPT_COUNT=${PROMPT_COUNT:-0}

# Increment prompt count
NEW_PROMPT_COUNT=$((PROMPT_COUNT + 1))

# Check ignored nudges
IGNORED=$(echo "$STATE" | grep -o '"ignored"[[:space:]]*:[[:space:]]*\[[^]]*\]' | grep -o '\[[^]]*\]')

# Find git (check common locations)
GIT_CMD=""
if command -v git &>/dev/null; then
    GIT_CMD="git"
elif [ -x "/mingw64/bin/git" ]; then
    GIT_CMD="/mingw64/bin/git"
elif [ -x "/usr/bin/git" ]; then
    GIT_CMD="/usr/bin/git"
fi

# Get git status for file count
FILES_CHANGED=0
if [ -n "$GIT_CMD" ] && [ -d "$PROJECT_DIR/.git" ]; then
    FILES_CHANGED=$($GIT_CMD -C "$PROJECT_DIR" status --porcelain 2>/dev/null | wc -l | tr -d ' ')
fi
FILES_CHANGED=${FILES_CHANGED:-0}

# Get time since last commit (in minutes)
MINUTES_SINCE_COMMIT=0
if [ -n "$GIT_CMD" ] && [ -d "$PROJECT_DIR/.git" ]; then
    LAST_COMMIT_TS=$($GIT_CMD -C "$PROJECT_DIR" log -1 --format=%ct 2>/dev/null)
    if [ -n "$LAST_COMMIT_TS" ]; then
        NOW_TS=$(date +%s)
        DIFF_SECONDS=$((NOW_TS - LAST_COMMIT_TS))
        MINUTES_SINCE_COMMIT=$((DIFF_SECONDS / 60))
    fi
fi

# Extract recent nudges to check cooldown
RECENT_NUDGES=$(echo "$STATE" | grep -o '"recent"[[:space:]]*:[[:space:]]*\[[^]]*\]')

# Check phase
PHASE=$(echo "$STATE" | grep -o '"phase"[[:space:]]*:[[:space:]]*"[^"]*"' | sed 's/.*: *"//' | sed 's/"$//')
PHASE=${PHASE:-idle}

# Get test status
TEST_STATUS=$(echo "$STATE" | grep -o '"status"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 | sed 's/.*: *"//' | sed 's/"$//')
TEST_STATUS=${TEST_STATUS:-not_run}

# Get error count
ERROR_COUNT=$(echo "$STATE" | grep -o '"count"[[:space:]]*:[[:space:]]*[0-9]*' | head -1 | grep -o '[0-9]*')
ERROR_COUNT=${ERROR_COUNT:-0}

# Function to check cooldown (simple: check if prompt_count difference >= threshold)
check_cooldown() {
    local nudge_type=$1
    local cooldown=$2
    # For simplicity, check if nudge_type appears in recent array
    if echo "$RECENT_NUDGES" | grep -q "$nudge_type"; then
        # Nudge was shown recently - check if cooldown passed
        # Extract the prompt_count when it was shown
        local last_shown=$(echo "$RECENT_NUDGES" | grep -o "\"$nudge_type\"[^}]*\"prompt_count\"[[:space:]]*:[[:space:]]*[0-9]*" | grep -o '[0-9]*$')
        if [ -n "$last_shown" ]; then
            local diff=$((NEW_PROMPT_COUNT - last_shown))
            if [ "$diff" -lt "$cooldown" ]; then
                return 1  # Still in cooldown
            fi
        fi
    fi
    return 0  # Not in cooldown
}

# Function to check if nudge is ignored
is_ignored() {
    local nudge_type=$1
    if echo "$IGNORED" | grep -q "$nudge_type"; then
        return 0  # Is ignored
    fi
    return 1  # Not ignored
}

# Evaluate nudges in priority order and output ONE max
NUDGE=""

# Priority 1: ERROR_NUDGE
if [ "$ERROR_COUNT" -gt 0 ] && ! is_ignored "ERROR_NUDGE" && check_cooldown "ERROR_NUDGE" 3; then
    NUDGE="💡 $ERROR_COUNT unresolved error(s). Fix before continuing?"
    NUDGE_TYPE="ERROR_NUDGE"
fi

# Priority 2: TEST_NUDGE (if no nudge yet)
if [ -z "$NUDGE" ] && [ "$FILES_CHANGED" -gt 0 ] && [ "$TEST_STATUS" = "not_run" ] && [ "$PHASE" = "implementing" ]; then
    if ! is_ignored "TEST_NUDGE" && check_cooldown "TEST_NUDGE" 5; then
        NUDGE="💡 New code added but tests not run. Run tests?"
        NUDGE_TYPE="TEST_NUDGE"
    fi
fi

# Priority 3: COMMIT_NUDGE (if no nudge yet)
if [ -z "$NUDGE" ] && [ "$FILES_CHANGED" -ge 5 ] && [ "$MINUTES_SINCE_COMMIT" -ge 15 ]; then
    if ! is_ignored "COMMIT_NUDGE" && check_cooldown "COMMIT_NUDGE" 5; then
        NUDGE="💡 $FILES_CHANGED files changed, no commit in ${MINUTES_SINCE_COMMIT}min. Commit now?"
        NUDGE_TYPE="COMMIT_NUDGE"
    fi
fi

# Priority 4: CONTEXT_NUDGE (long session)
if [ -z "$NUDGE" ] && [ "$NEW_PROMPT_COUNT" -gt 50 ]; then
    if ! is_ignored "CONTEXT_NUDGE" && check_cooldown "CONTEXT_NUDGE" 10; then
        NUDGE="💡 Long session ($NEW_PROMPT_COUNT exchanges). Consider /handoff to preserve state."
        NUDGE_TYPE="CONTEXT_NUDGE"
    fi
fi

# Update state with new prompt count (simple sed replacement)
TEMP_FILE="$STATE_FILE.tmp"
sed "s/\"prompt_count\"[[:space:]]*:[[:space:]]*[0-9]*/\"prompt_count\": $NEW_PROMPT_COUNT/" "$STATE_FILE" > "$TEMP_FILE" 2>/dev/null && mv "$TEMP_FILE" "$STATE_FILE"

# If we have a nudge, add to recent and output
if [ -n "$NUDGE" ]; then
    # Output the nudge via hookSpecificOutput
    echo "{\"hookSpecificOutput\":{\"additionalContext\":\"$NUDGE\"}}"
else
    # Suppress all output to prevent terminal rendering conflicts
    echo "{}" 2>/dev/null
fi

# Always exit 0 (non-blocking)
exit 0
