#!/bin/bash
# log-change.sh - PostToolUse hook for Edit/Write operations
# Logs file changes for audit trail (non-blocking)

# Ensure log directory exists
LOG_DIR="${HOME}/.claude"
mkdir -p "$LOG_DIR"

# Read input from stdin
INPUT=$(cat)

# Extract file path
FILE_PATH=$(echo "$INPUT" | grep -o '"file_path"[[:space:]]*:[[:space:]]*"[^"]*"' | sed 's/"file_path"[[:space:]]*:[[:space:]]*"//' | sed 's/"$//')

if [ -z "$FILE_PATH" ]; then
    FILE_PATH=$(echo "$INPUT" | grep -o '"path"[[:space:]]*:[[:space:]]*"[^"]*"' | sed 's/"path"[[:space:]]*:[[:space:]]*"//' | sed 's/"$//')
fi

# Log the change if we found a path
if [ -n "$FILE_PATH" ]; then
    TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S' 2>/dev/null || date)
    echo "[$TIMESTAMP] FILE_CHANGED: $FILE_PATH" >> "$LOG_DIR/file-changes.log"
fi

# Always exit success (non-blocking)
exit 0
