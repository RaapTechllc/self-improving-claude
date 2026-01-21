#!/usr/bin/env bash
# session-log-aggregate.sh - Aggregate session data into memory layer
# Called at session end or PreCompact to summarize the session
# Usage: session-log-aggregate.sh [session_id]

set -euo pipefail

# Arguments
SESSION_ID="${1:-sess_$(date +%s)}"

# Directories
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="${CLAUDE_PROJECT_DIR:-$(dirname "$(dirname "$SCRIPT_DIR")")}"
MEMORY_DIR="$PROJECT_DIR/.claude/state/memory"
WORKFLOW_FILE="$PROJECT_DIR/.claude/state/workflow.json"

# Ensure memory directory exists
mkdir -p "$MEMORY_DIR"

# Timestamps
ISO_TIMESTAMP=$(date -u +"%Y-%m-%dT%H:%M:%SZ" 2>/dev/null || date +"%Y-%m-%dT%H:%M:%SZ")

# Git detection with fallback
GIT_CMD=""
if command -v git &>/dev/null; then
    GIT_CMD="git"
elif [ -x "/mingw64/bin/git" ]; then
    GIT_CMD="/mingw64/bin/git"
elif [ -x "/usr/bin/git" ]; then
    GIT_CMD="/usr/bin/git"
fi

# Get project name from directory
PROJECT_NAME=$(basename "$PROJECT_DIR")

# Read workflow state for session info
ACTIVE_GOAL=""
PHASE=""
EXCHANGE_COUNT=0
ERROR_COUNT=0

if [ -f "$WORKFLOW_FILE" ]; then
    ACTIVE_GOAL=$(grep -o '"active_goal"[[:space:]]*:[[:space:]]*"[^"]*"' "$WORKFLOW_FILE" 2>/dev/null | head -1 | sed 's/.*"\([^"]*\)"$/\1/' || echo "")
    # Sanitize goal for JSON (escape quotes and backslashes)
    ACTIVE_GOAL=$(echo "$ACTIVE_GOAL" | sed 's/\\/\\\\/g; s/"/\\"/g')
    PHASE=$(grep -o '"phase"[[:space:]]*:[[:space:]]*"[^"]*"' "$WORKFLOW_FILE" 2>/dev/null | head -1 | sed 's/.*"\([^"]*\)"$/\1/' || echo "unknown")
    EXCHANGE_COUNT=$(grep -o '"exchange_count"[[:space:]]*:[[:space:]]*[0-9]*' "$WORKFLOW_FILE" 2>/dev/null | head -1 | sed 's/.*:[[:space:]]*//' || echo "0")
    ERROR_COUNT=$(grep -o '"count"[[:space:]]*:[[:space:]]*[0-9]*' "$WORKFLOW_FILE" 2>/dev/null | head -1 | sed 's/.*:[[:space:]]*//' || echo "0")
fi

# Count files changed (from git)
FILES_CHANGED=0
COMMITS_TODAY=0
if [ -n "$GIT_CMD" ]; then
    cd "$PROJECT_DIR" 2>/dev/null || true
    FILES_CHANGED=$("$GIT_CMD" status --porcelain 2>/dev/null | wc -l | tr -d ' ' || echo "0")
    COMMITS_TODAY=$("$GIT_CMD" log --oneline --since="midnight" 2>/dev/null | wc -l | tr -d ' ' || echo "0")
fi

# Count corrections in this session
CORRECTIONS_COUNT=0
CORRECTIONS_FILE="$MEMORY_DIR/corrections.log"
if [ -f "$CORRECTIONS_FILE" ]; then
    # Count lines from today
    TODAY=$(date +%Y-%m-%d)
    CORRECTIONS_COUNT=$(grep -c "^$TODAY" "$CORRECTIONS_FILE" 2>/dev/null || echo "0")
fi

# Determine outcome based on phase and errors
OUTCOME="partial"
if [ "$PHASE" = "idle" ] || [ "$PHASE" = "complete" ]; then
    OUTCOME="success"
elif [ "$ERROR_COUNT" -gt 0 ]; then
    OUTCOME="failed"
fi

# Create session summary
SESSIONS_FILE="$MEMORY_DIR/sessions.json"

# Initialize if doesn't exist
if [ ! -f "$SESSIONS_FILE" ]; then
    echo '{"version":"1.0.0","sessions":[]}' > "$SESSIONS_FILE"
fi

# Build session entry - write directly to file to avoid sed issues
# Read existing sessions array
EXISTING_SESSIONS=""
if [ -f "$SESSIONS_FILE" ] && grep -q '"sessions":\[.\+\]' "$SESSIONS_FILE" 2>/dev/null; then
    # Extract existing sessions (everything between [ and ])
    EXISTING_SESSIONS=$(grep -o '"sessions":\[.*\]' "$SESSIONS_FILE" 2>/dev/null | sed 's/"sessions":\[//; s/\]$//' || echo "")
fi

# Write new file with session prepended
cat > "$SESSIONS_FILE" << SESSIONS_EOF
{
  "version": "1.0.0",
  "sessions": [
    {
      "id": "$SESSION_ID",
      "project": "$PROJECT_NAME",
      "ended_at": "$ISO_TIMESTAMP",
      "summary": {
        "goal": "$ACTIVE_GOAL",
        "outcome": "$OUTCOME",
        "files_changed": $FILES_CHANGED,
        "commits": $COMMITS_TODAY
      },
      "metrics": {
        "exchanges": $EXCHANGE_COUNT,
        "errors": $ERROR_COUNT,
        "corrections": $CORRECTIONS_COUNT
      }
    }$([ -n "$EXISTING_SESSIONS" ] && echo ",$EXISTING_SESSIONS")
  ]
}
SESSIONS_EOF

# Output summary
cat <<EOF
Session Aggregated: $SESSION_ID
  Project: $PROJECT_NAME
  Goal: $ACTIVE_GOAL
  Outcome: $OUTCOME
  Exchanges: $EXCHANGE_COUNT
  Files Changed: $FILES_CHANGED
  Commits Today: $COMMITS_TODAY
  Corrections: $CORRECTIONS_COUNT
  Errors: $ERROR_COUNT
EOF

exit 0
