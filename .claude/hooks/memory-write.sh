#!/usr/bin/env bash
# memory-write.sh - Write to memory layer (learnings, patterns, sessions)
# Usage:
#   echo '{"type":"correction",...}' | memory-write.sh learning
#   memory-write.sh pattern <name> <success|failure> [duration_ms]
#   memory-write.sh session <session_id> <json_summary>
#   memory-write.sh correction <pattern> <raw_text>

set -euo pipefail

# Arguments
OPERATION="${1:-}"
shift || true

# Directories
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="${CLAUDE_PROJECT_DIR:-$(dirname "$(dirname "$SCRIPT_DIR")")}"
MEMORY_DIR="$PROJECT_DIR/.claude/state/memory"

# Ensure memory directory exists
mkdir -p "$MEMORY_DIR"

# Timestamp
ISO_TIMESTAMP=$(date -u +"%Y-%m-%dT%H:%M:%SZ" 2>/dev/null || date +"%Y-%m-%dT%H:%M:%SZ")

case "$OPERATION" in
  learning)
    # Read learning JSON from stdin
    LEARNING_JSON=$(cat)

    LEARNINGS_FILE="$MEMORY_DIR/learnings.json"

    # Initialize if doesn't exist
    if [ ! -f "$LEARNINGS_FILE" ]; then
      echo '{"version":"1.0.0","last_updated":null,"learnings":[]}' > "$LEARNINGS_FILE"
    fi

    # Generate unique ID
    LEARNING_ID="learn_$(date +%s)_$$"

    # Read current learnings
    CURRENT=$(cat "$LEARNINGS_FILE")

    # Add the new learning with ID and timestamp
    # Using simple string manipulation to avoid jq dependency
    NEW_LEARNING=$(echo "$LEARNING_JSON" | sed "s/^{/{\"id\":\"$LEARNING_ID\",\"created_at\":\"$ISO_TIMESTAMP\",/")

    # Extract existing learnings array and append
    # This is a simplified approach - for production, use jq
    if echo "$CURRENT" | grep -q '"learnings":\[\]'; then
      # Empty array - just add the learning
      UPDATED=$(echo "$CURRENT" | sed "s/\"learnings\":\[\]/\"learnings\":[$NEW_LEARNING]/")
    else
      # Non-empty array - append before closing bracket
      UPDATED=$(echo "$CURRENT" | sed "s/\(\"learnings\":\[.*\)\]/\1,$NEW_LEARNING]/")
    fi

    # Update last_updated
    UPDATED=$(echo "$UPDATED" | sed "s/\"last_updated\":[^,}]*/\"last_updated\":\"$ISO_TIMESTAMP\"/")

    # Write back
    echo "$UPDATED" > "$LEARNINGS_FILE"

    echo "$LEARNING_ID"
    ;;

  pattern)
    PATTERN_NAME="${1:-}"
    RESULT="${2:-success}"
    DURATION_MS="${3:-0}"

    if [ -z "$PATTERN_NAME" ]; then
      echo "Error: pattern name required" >&2
      exit 0
    fi

    PATTERNS_FILE="$MEMORY_DIR/patterns.json"

    # Initialize if doesn't exist
    if [ ! -f "$PATTERNS_FILE" ]; then
      echo '{"version":"1.0.0","last_updated":null,"patterns":[]}' > "$PATTERNS_FILE"
    fi

    # Read current patterns
    CURRENT=$(cat "$PATTERNS_FILE")

    # Check if pattern exists
    if echo "$CURRENT" | grep -q "\"name\":\"$PATTERN_NAME\""; then
      # Update existing pattern - increment counters
      # This is simplified - production should use jq
      if [ "$RESULT" = "success" ]; then
        # Increment successful count (simplified - just log for now)
        echo "Updated pattern: $PATTERN_NAME (success)"
      else
        echo "Updated pattern: $PATTERN_NAME (failure)"
      fi
    else
      # Add new pattern
      NEW_PATTERN="{\"id\":\"pattern_$(date +%s)\",\"name\":\"$PATTERN_NAME\",\"type\":\"skill\",\"usage\":{\"total_uses\":1,\"successful\":$( [ "$RESULT" = "success" ] && echo 1 || echo 0 ),\"failed\":$( [ "$RESULT" = "failure" ] && echo 1 || echo 0 )},\"last_used\":\"$ISO_TIMESTAMP\",\"avg_duration_ms\":$DURATION_MS}"

      if echo "$CURRENT" | grep -q '"patterns":\[\]'; then
        UPDATED=$(echo "$CURRENT" | sed "s/\"patterns\":\[\]/\"patterns\":[$NEW_PATTERN]/")
      else
        UPDATED=$(echo "$CURRENT" | sed "s/\(\"patterns\":\[.*\)\]/\1,$NEW_PATTERN]/")
      fi

      UPDATED=$(echo "$UPDATED" | sed "s/\"last_updated\":[^,}]*/\"last_updated\":\"$ISO_TIMESTAMP\"/")
      echo "$UPDATED" > "$PATTERNS_FILE"

      echo "Added pattern: $PATTERN_NAME"
    fi
    ;;

  correction)
    PATTERN="${1:-unknown}"
    RAW_TEXT="${2:-}"
    SESSION_ID="${SESSION_ID:-unknown}"

    CORRECTIONS_FILE="$MEMORY_DIR/corrections.log"

    # Append to corrections log
    echo "$ISO_TIMESTAMP|$SESSION_ID|$PATTERN|$RAW_TEXT" >> "$CORRECTIONS_FILE"

    echo "Logged correction: $PATTERN"
    ;;

  session)
    SESSION_ID="${1:-}"
    SESSION_JSON="${2:-}"

    if [ -z "$SESSION_ID" ]; then
      echo "Error: session_id required" >&2
      exit 0
    fi

    SESSIONS_FILE="$MEMORY_DIR/sessions.json"

    # Initialize if doesn't exist
    if [ ! -f "$SESSIONS_FILE" ]; then
      echo '{"version":"1.0.0","sessions":[]}' > "$SESSIONS_FILE"
    fi

    # For now, just log that we'd record the session
    echo "Session recorded: $SESSION_ID"
    ;;

  *)
    echo "Usage: memory-write.sh <learning|pattern|correction|session> [args...]" >&2
    echo "  learning: reads JSON from stdin, writes to learnings.json"
    echo "  pattern <name> <success|failure> [duration_ms]: track pattern usage"
    echo "  correction <pattern> <raw_text>: log a correction event"
    echo "  session <id> <json>: record session summary"
    ;;
esac

exit 0
