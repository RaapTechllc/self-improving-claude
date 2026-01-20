#!/bin/bash
# check-reflection.sh - Stop hook
# Reminds user to run /reflect before ending session

# Read input from stdin
INPUT=$(cat)

# Check if there are unprocessed corrections
CORRECTIONS_LOG="$HOME/.claude/corrections.log"

if [ -f "$CORRECTIONS_LOG" ]; then
    CORRECTION_COUNT=$(wc -l < "$CORRECTIONS_LOG" 2>/dev/null || echo "0")
    
    if [ "$CORRECTION_COUNT" -gt 0 ]; then
        echo "📝 Found $CORRECTION_COUNT corrections this session." >&2
        echo "Consider running /reflect to capture learnings before ending." >&2
    fi
fi

# Check session duration (if we have session start time)
SESSION_LOG="$HOME/.claude/session-log.txt"
if [ -f "$SESSION_LOG" ]; then
    # Get last session start time
    LAST_START=$(grep "Session started:" "$SESSION_LOG" | tail -1)
    if [ -n "$LAST_START" ]; then
        echo "Session active. Remember: /reflect captures learnings." >&2
    fi
fi

# Output JSON to allow stopping (we're just reminding, not blocking)
echo '{"decision": null}'

exit 0
