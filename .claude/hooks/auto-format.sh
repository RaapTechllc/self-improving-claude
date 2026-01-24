#!/usr/bin/env bash
# auto-format.sh - PostToolUse hook for Write/Edit operations
# Purpose: Auto-format code after file changes
# Non-blocking: always exits 0

# Get project directory (fallback to current dir)
PROJECT_DIR="${CLAUDE_PROJECT_DIR:-.}"

# Read input from stdin to get the modified file
INPUT=$(cat)

# Extract file path from tool input
MODIFIED_FILE=$(echo "$INPUT" | grep -o '"file_path"[[:space:]]*:[[:space:]]*"[^"]*"' | sed 's/"file_path"[[:space:]]*:[[:space:]]*"//' | sed 's/"$//')

# Fallback to "path" if file_path not found
if [ -z "$MODIFIED_FILE" ]; then
    MODIFIED_FILE=$(echo "$INPUT" | grep -o '"path"[[:space:]]*:[[:space:]]*"[^"]*"' | sed 's/"path"[[:space:]]*:[[:space:]]*"//' | sed 's/"$//')
fi

# If no file path found, exit silently
if [ -z "$MODIFIED_FILE" ]; then
    exit 0
fi

# Ensure we're in the project directory
cd "$PROJECT_DIR" 2>/dev/null

# Check file extension
EXT="${MODIFIED_FILE##*.}"

# Format based on file extension
case "$EXT" in
    ts|tsx|js|jsx|json|md|css|scss)
        # Try prettier first, then eslint for JS/TS files
        if command -v npx &>/dev/null; then
            if [ -f "package.json" ]; then
                # Check for prettier
                if grep -q '"prettier"' package.json 2>/dev/null; then
                    npx prettier --write "$MODIFIED_FILE" 2>/dev/null
                # Fallback to eslint for JS/TS files
                elif grep -q '"eslint"' package.json 2>/dev/null; then
                    case "$EXT" in
                        ts|tsx|js|jsx)
                            npx eslint --fix "$MODIFIED_FILE" 2>/dev/null
                            ;;
                    esac
                fi
            fi
        fi
        ;;
    py)
        # Python formatters: black or ruff
        if command -v black &>/dev/null; then
            black "$MODIFIED_FILE" 2>/dev/null
        elif command -v ruff &>/dev/null; then
            ruff format "$MODIFIED_FILE" 2>/dev/null
        fi
        ;;
    go)
        # Go formatter
        if command -v gofmt &>/dev/null; then
            gofmt -w "$MODIFIED_FILE" 2>/dev/null
        fi
        ;;
    rs)
        # Rust formatter
        if command -v rustfmt &>/dev/null; then
            rustfmt "$MODIFIED_FILE" 2>/dev/null
        fi
        ;;
esac

# Log the format attempt
LOG_DIR="${HOME}/.claude"
mkdir -p "$LOG_DIR" 2>/dev/null
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S' 2>/dev/null || date)
echo "[$TIMESTAMP] AUTO_FORMAT: $MODIFIED_FILE ($EXT)" >> "$LOG_DIR/format.log" 2>/dev/null

# Always exit success (non-blocking)
exit 0
