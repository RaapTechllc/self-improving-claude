#!/bin/bash
# damage-control.sh - PreToolUse hook for Bash commands
# Blocks dangerous commands before execution

# Read input from stdin (Claude Code passes tool input as JSON)
INPUT=$(cat)

# Extract the command from the tool input
COMMAND=$(echo "$INPUT" | grep -o '"command"[[:space:]]*:[[:space:]]*"[^"]*"' | sed 's/"command"[[:space:]]*:[[:space:]]*"//' | sed 's/"$//')

# If no command found, allow (might be different input format)
if [ -z "$COMMAND" ]; then
    exit 0
fi

# Dangerous patterns to block (exit 2)
BLOCKED_PATTERNS=(
    "rm -rf"
    "rm -r"
    "rm -f /"
    "sudo rm"
    "DROP TABLE"
    "DROP DATABASE"
    "DELETE FROM.*;"  # DELETE without WHERE
    "truncate"
    "FORMAT C:"
    "> /dev/sd"
    "dd if="
    "mkfs"
    ":(){ :|:& };:"  # Fork bomb
    "chmod -R 777"
    "chmod 777 /"
)

# Check for blocked patterns
for pattern in "${BLOCKED_PATTERNS[@]}"; do
    if echo "$COMMAND" | grep -qiE "$pattern"; then
        echo "BLOCKED: Command matches dangerous pattern '$pattern'" >&2
        echo "Command attempted: $COMMAND" >&2
        exit 2
    fi
done

# Patterns that require confirmation (we can't ask, so block for now)
CONFIRM_PATTERNS=(
    "git push --force"
    "git push -f"
    "git reset --hard"
    "npm publish"
    "DELETE FROM.*WHERE"
)

for pattern in "${CONFIRM_PATTERNS[@]}"; do
    if echo "$COMMAND" | grep -qiE "$pattern"; then
        echo "BLOCKED: Command '$pattern' requires explicit user confirmation" >&2
        exit 2
    fi
done

# Protected paths - block writes to these
PROTECTED_PATHS=(
    ".env"
    ".env.local"
    ".env.production"
    "secrets/"
    "~/.ssh/"
    "~/.aws/"
    "~/.gnupg/"
)

for path in "${PROTECTED_PATHS[@]}"; do
    if echo "$COMMAND" | grep -qE "(>|>>|cp|mv|rm).*$path"; then
        echo "BLOCKED: Cannot modify protected path '$path'" >&2
        exit 2
    fi
done

# All checks passed - allow the command
exit 0
