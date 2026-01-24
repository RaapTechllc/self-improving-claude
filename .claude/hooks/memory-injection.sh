#!/usr/bin/env bash
# memory-injection.sh - SessionStart hook
# Purpose: Inject relevant learnings and patterns into session context
# Non-blocking: always exits 0

# Get project directory (fallback to current dir)
PROJECT_DIR="${CLAUDE_PROJECT_DIR:-.}"

# Memory files
LEARNINGS_FILE="$PROJECT_DIR/.claude/state/memory/learnings.json"
PATTERNS_FILE="$PROJECT_DIR/.claude/state/memory/patterns.json"
SESSIONS_FILE="$PROJECT_DIR/.claude/state/memory/sessions.json"

# Check if any memory files exist
HAS_MEMORY=0
if [ -f "$LEARNINGS_FILE" ] || [ -f "$PATTERNS_FILE" ] || [ -f "$SESSIONS_FILE" ]; then
    HAS_MEMORY=1
fi

# If no memory files, exit silently
if [ "$HAS_MEMORY" -eq 0 ]; then
    exit 0
fi

# Build output for memory injection
OUTPUT=""

# Read and format learnings (last 5)
if [ -f "$LEARNINGS_FILE" ]; then
    # Check if jq is available for proper JSON parsing
    if command -v jq &>/dev/null; then
        LEARNING_COUNT=$(jq '.learnings | length' "$LEARNINGS_FILE" 2>/dev/null)
        if [ "$LEARNING_COUNT" != "null" ] && [ "$LEARNING_COUNT" -gt 0 ]; then
            RECENT_LEARNINGS=$(jq -r '.learnings | sort_by(.created_at) | reverse | .[0:5] | .[] | "  - \(.learning // .context // "No description")"' "$LEARNINGS_FILE" 2>/dev/null)
            if [ -n "$RECENT_LEARNINGS" ]; then
                OUTPUT="${OUTPUT}Recent Learnings:\n${RECENT_LEARNINGS}\n\n"
            fi
        fi
    else
        # Fallback: check if file has content beyond empty array
        if grep -q '"learning"' "$LEARNINGS_FILE" 2>/dev/null; then
            OUTPUT="${OUTPUT}Recent Learnings: [Memory file present - install jq for details]\n\n"
        fi
    fi
fi

# Read and format top patterns
if [ -f "$PATTERNS_FILE" ]; then
    if command -v jq &>/dev/null; then
        PATTERN_COUNT=$(jq '.patterns | length' "$PATTERNS_FILE" 2>/dev/null)
        if [ "$PATTERN_COUNT" != "null" ] && [ "$PATTERN_COUNT" -gt 0 ]; then
            TOP_PATTERNS=$(jq -r '.patterns | sort_by(.usage.total_uses // 0) | reverse | .[0:3] | .[] | "  - \(.name): \(.usage.total_uses // 0) uses"' "$PATTERNS_FILE" 2>/dev/null)
            if [ -n "$TOP_PATTERNS" ]; then
                OUTPUT="${OUTPUT}Top Patterns:\n${TOP_PATTERNS}\n\n"
            fi
        fi
    else
        if grep -q '"name"' "$PATTERNS_FILE" 2>/dev/null; then
            OUTPUT="${OUTPUT}Top Patterns: [Memory file present - install jq for details]\n\n"
        fi
    fi
fi

# Read last session summary
if [ -f "$SESSIONS_FILE" ]; then
    if command -v jq &>/dev/null; then
        SESSION_COUNT=$(jq '.sessions | length' "$SESSIONS_FILE" 2>/dev/null)
        if [ "$SESSION_COUNT" != "null" ] && [ "$SESSION_COUNT" -gt 0 ]; then
            LAST_SESSION=$(jq -r '.sessions | sort_by(.ended_at) | reverse | .[0] | "  - Last session: \(.session_id // "unknown") (\(.summary.tasks_completed // 0) tasks completed)"' "$SESSIONS_FILE" 2>/dev/null)
            if [ -n "$LAST_SESSION" ] && [ "$LAST_SESSION" != "null" ]; then
                OUTPUT="${OUTPUT}Previous Session:\n${LAST_SESSION}\n"
            fi
        fi
    fi
fi

# If we have memory to inject, output it via hookSpecificOutput
if [ -n "$OUTPUT" ]; then
    # Format for Claude's hook output
    FORMATTED_OUTPUT="=== Memory Context ===\n${OUTPUT}======================"

    # Escape for JSON
    JSON_OUTPUT=$(echo -e "$FORMATTED_OUTPUT" | sed 's/"/\\"/g' | tr '\n' ' ' | sed 's/  */ /g')

    echo "{\"hookSpecificOutput\":{\"additionalContext\":\"$JSON_OUTPUT\"}}"
fi

# Always exit success (non-blocking)
exit 0
