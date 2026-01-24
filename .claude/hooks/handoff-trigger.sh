#!/usr/bin/env bash
# handoff-trigger.sh - UserPromptSubmit hook
# Purpose: Warn user when context is getting full based on session metrics
# Non-blocking: always exits 0

# Get project directory (fallback to current dir)
PROJECT_DIR="${CLAUDE_PROJECT_DIR:-.}"

WORKFLOW_FILE="$PROJECT_DIR/.claude/state/workflow.json"

# Check if workflow state exists
if [ ! -f "$WORKFLOW_FILE" ]; then
    exit 0
fi

# Read current state
STATE=$(cat "$WORKFLOW_FILE" 2>/dev/null)

if [ -z "$STATE" ]; then
    exit 0
fi

# Extract metrics for context estimation
# We use proxies since actual context % isn't directly available:
# 1. Ralph iteration count (conversation turns with complexity)
# 2. Prompt count (total exchanges)
# 3. Files changed (amount of code being tracked)

# Get Ralph iteration
RALPH_ITERATION=$(echo "$STATE" | grep -o '"iteration"[[:space:]]*:[[:space:]]*[0-9]*' | grep -o '[0-9]*' | head -1)
RALPH_ITERATION=${RALPH_ITERATION:-0}

# Get prompt count from nudges
PROMPT_COUNT=$(echo "$STATE" | grep -o '"prompt_count"[[:space:]]*:[[:space:]]*[0-9]*' | grep -o '[0-9]*' | tail -1)
PROMPT_COUNT=${PROMPT_COUNT:-0}

# Get exchange count from session
EXCHANGE_COUNT=$(echo "$STATE" | grep -o '"exchange_count"[[:space:]]*:[[:space:]]*[0-9]*' | grep -o '[0-9]*' | head -1)
EXCHANGE_COUNT=${EXCHANGE_COUNT:-0}

# Get files changed count
FILES_CHANGED=$(echo "$STATE" | grep -o '"files_changed"[[:space:]]*:[[:space:]]*[0-9]*' | grep -o '[0-9]*' | head -1)
FILES_CHANGED=${FILES_CHANGED:-0}

# Calculate a rough context score
# Weights: iteration (high complexity) > prompt_count > files_changed
CONTEXT_SCORE=$((RALPH_ITERATION * 3 + PROMPT_COUNT + FILES_CHANGED))

# Define thresholds
WARNING_THRESHOLD=50   # Yellow zone
DANGER_THRESHOLD=80    # Red zone

# Determine if we should warn
WARNING_LEVEL=""
WARNING_MESSAGE=""

if [ "$CONTEXT_SCORE" -ge "$DANGER_THRESHOLD" ]; then
    WARNING_LEVEL="CRITICAL"
    WARNING_MESSAGE="Context is likely reaching capacity (score: $CONTEXT_SCORE). Strongly recommend running /handoff now to preserve session state before context limitations cause issues."
elif [ "$CONTEXT_SCORE" -ge "$WARNING_THRESHOLD" ]; then
    WARNING_LEVEL="WARNING"
    WARNING_MESSAGE="Session has accumulated significant context (score: $CONTEXT_SCORE, ~$PROMPT_COUNT exchanges, $FILES_CHANGED files tracked). Consider /handoff if planning more complex work."
elif [ "$PROMPT_COUNT" -gt 30 ]; then
    # Also warn on pure exchange count even if score is lower
    WARNING_LEVEL="INFO"
    WARNING_MESSAGE="Long session detected ($PROMPT_COUNT exchanges). /handoff available if needed."
fi

# Output warning if applicable
if [ -n "$WARNING_LEVEL" ]; then
    # Format the warning
    FORMATTED_WARNING="Context $WARNING_LEVEL: $WARNING_MESSAGE"

    # Escape for JSON
    JSON_WARNING=$(echo "$FORMATTED_WARNING" | sed 's/"/\\"/g')

    echo "{\"hookSpecificOutput\":{\"additionalContext\":\"$JSON_WARNING\"}}"
fi

# Always exit success (non-blocking)
exit 0
