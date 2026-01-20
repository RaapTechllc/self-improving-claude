#!/bin/bash
# log-command.sh - PostToolUse hook for Bash commands
# Logs executed commands for debugging (non-blocking)

# Ensure log directory exists
LOG_DIR="${HOME}/.claude"
mkdir -p "$LOG_DIR"

# Read input from stdin
INPUT=$(cat)

# Extract command
COMMAND=$(echo "$INPUT" | grep -o '"command"[[:space:]]*:[[:space:]]*"[^"]*"' | sed 's/"command"[[:space:]]*:[[:space:]]*"//' | sed 's/"$//')

# Log the command if found
if [ -n "$COMMAND" ]; then
    TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S' 2>/dev/null || date)
    # Truncate long commands
    SHORT_CMD="${COMMAND:0:200}"
    echo "[$TIMESTAMP] COMMAND: $SHORT_CMD" >> "$LOG_DIR/commands.log"
fi

# Always exit success (non-blocking)
exit 0
