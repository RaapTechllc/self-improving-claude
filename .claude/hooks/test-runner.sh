#!/usr/bin/env bash
# test-runner.sh - PostToolUse hook for Bash operations
# Purpose: Detect test commands and log results to workflow state
# Non-blocking: always exits 0

# Get project directory (fallback to current dir)
PROJECT_DIR="${CLAUDE_PROJECT_DIR:-.}"

# Read input from stdin
INPUT=$(cat)

# Extract the bash command that was run
BASH_COMMAND=$(echo "$INPUT" | grep -o '"command"[[:space:]]*:[[:space:]]*"[^"]*"' | sed 's/"command"[[:space:]]*:[[:space:]]*"//' | sed 's/"$//' | head -1)

# If no command found, exit silently
if [ -z "$BASH_COMMAND" ]; then
    exit 0
fi

# Check if this was a test-related command
IS_TEST_CMD=0
case "$BASH_COMMAND" in
    *test*|*vitest*|*jest*|*pytest*|*"cargo test"*|*mocha*|*"npm run test"*|*"bun test"*)
        IS_TEST_CMD=1
        ;;
esac

# If not a test command, exit silently
if [ "$IS_TEST_CMD" -eq 0 ]; then
    exit 0
fi

# Ensure state directory exists
mkdir -p "$PROJECT_DIR/.claude/state" 2>/dev/null

# Get timestamp
ISO_TIMESTAMP=$(date -u +"%Y-%m-%dT%H:%M:%SZ" 2>/dev/null || date +"%Y-%m-%dT%H:%M:%SZ")
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S' 2>/dev/null || date)

# Store test result (note: we don't have exit code from previous command in PostToolUse)
# We'll mark that tests were run, status TBD based on actual output analysis
TEST_RESULT_FILE="$PROJECT_DIR/.claude/state/last-test-result.json"

cat > "$TEST_RESULT_FILE" << EOF
{
  "timestamp": "$ISO_TIMESTAMP",
  "command": "$BASH_COMMAND",
  "ran_at": "$TIMESTAMP"
}
EOF

# Update workflow state to mark tests as run
WORKFLOW_FILE="$PROJECT_DIR/.claude/state/workflow.json"

if [ -f "$WORKFLOW_FILE" ]; then
    # Read current state
    STATE=$(cat "$WORKFLOW_FILE")

    # Update test status to "run" (actual pass/fail determined elsewhere)
    # Using sed for portability (no jq dependency)

    # Update tests.last_run timestamp
    if echo "$STATE" | grep -q '"last_run"'; then
        STATE=$(echo "$STATE" | sed "s/\"last_run\":[^,}]*/\"last_run\":\"$ISO_TIMESTAMP\"/")
    fi

    # Update tests.status from "not_run" to "checking" (actual result needs output analysis)
    if echo "$STATE" | grep -q '"status":"not_run"'; then
        STATE=$(echo "$STATE" | sed 's/"status":"not_run"/"status":"ran"/')
    fi

    # Update tests.command with the actual command used
    if echo "$STATE" | grep -q '"command"'; then
        # Escape special characters in command for sed
        ESCAPED_CMD=$(echo "$BASH_COMMAND" | sed 's/[&/\]/\\&/g')
        STATE=$(echo "$STATE" | sed "s/\"command\":\"[^\"]*\"/\"command\":\"$ESCAPED_CMD\"/")
    fi

    # Write updated state
    echo "$STATE" > "$WORKFLOW_FILE"
fi

# Log the test run
LOG_DIR="${HOME}/.claude"
mkdir -p "$LOG_DIR" 2>/dev/null
echo "[$TIMESTAMP] TEST_RUN: $BASH_COMMAND" >> "$LOG_DIR/test-runs.log" 2>/dev/null

# Always exit success (non-blocking)
exit 0
