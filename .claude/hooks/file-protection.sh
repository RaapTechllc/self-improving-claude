#!/bin/bash
# file-protection.sh - PreToolUse hook for Edit/Write operations
# Protects critical files from modification

# Read input from stdin
INPUT=$(cat)

# Extract the file path from the tool input
FILE_PATH=$(echo "$INPUT" | grep -o '"file_path"[[:space:]]*:[[:space:]]*"[^"]*"' | sed 's/"file_path"[[:space:]]*:[[:space:]]*"//' | sed 's/"$//')

# Also check for 'path' key (different tools use different names)
if [ -z "$FILE_PATH" ]; then
    FILE_PATH=$(echo "$INPUT" | grep -o '"path"[[:space:]]*:[[:space:]]*"[^"]*"' | sed 's/"path"[[:space:]]*:[[:space:]]*"//' | sed 's/"$//')
fi

# If no path found, allow
if [ -z "$FILE_PATH" ]; then
    exit 0
fi

# Files that should NEVER be modified by automation
NEVER_MODIFY=(
    ".env"
    ".env.local"
    ".env.production"
    ".env.development"
    "package-lock.json"
    "yarn.lock"
    "pnpm-lock.yaml"
    "bun.lockb"
)

for protected in "${NEVER_MODIFY[@]}"; do
    if [[ "$FILE_PATH" == *"$protected"* ]]; then
        echo "BLOCKED: Cannot modify protected file '$protected'" >&2
        echo "These files should only be modified by package managers or manually." >&2
        exit 2
    fi
done

# Paths that require extra caution (warn but allow)
CAUTION_PATHS=(
    ".claude/"
    "CLAUDE.md"
    "skills/"
)

for caution in "${CAUTION_PATHS[@]}"; do
    if [[ "$FILE_PATH" == *"$caution"* ]]; then
        # Log to session log for review
        echo "[CAUTION] Modifying system file: $FILE_PATH" >> ~/.claude/session-log.txt
    fi
done

# Check file size if editing existing file
if [ -f "$FILE_PATH" ]; then
    LINE_COUNT=$(wc -l < "$FILE_PATH" 2>/dev/null || echo "0")
    if [ "$LINE_COUNT" -gt 300 ]; then
        echo "WARNING: File $FILE_PATH has $LINE_COUNT lines (max recommended: 300)" >&2
        echo "Consider splitting into smaller files." >&2
        # Don't block, just warn
    fi
fi

# All checks passed
exit 0
