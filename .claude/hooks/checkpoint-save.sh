#!/usr/bin/env bash
# checkpoint-save.sh - Create checkpoint for task state preservation
# Usage: checkpoint-save.sh [type] [description]
# Types: team, manual, auto
# Returns: Checkpoint ID on success, exits 0 always

set -euo pipefail

# Arguments
CHECKPOINT_TYPE="${1:-manual}"
TASK_DESCRIPTION="${2:-Manual checkpoint}"

# Directories
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="${CLAUDE_PROJECT_DIR:-$(dirname "$(dirname "$SCRIPT_DIR")")}"
CHECKPOINT_DIR="$PROJECT_DIR/.claude/state/checkpoints"
WORKFLOW_FILE="$PROJECT_DIR/.claude/state/workflow.json"

# Ensure checkpoint directory exists
mkdir -p "$CHECKPOINT_DIR"
mkdir -p "$CHECKPOINT_DIR/archive"

# Generate checkpoint ID
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
CHECKPOINT_ID="cp_$TIMESTAMP"
CHECKPOINT_FILE="$CHECKPOINT_DIR/${CHECKPOINT_ID}.json"
ISO_TIMESTAMP=$(date -u +"%Y-%m-%dT%H:%M:%SZ" 2>/dev/null || date +"%Y-%m-%dT%H:%M:%SZ")

# Git detection with fallback paths
GIT_CMD=""
if command -v git &>/dev/null; then
    GIT_CMD="git"
elif [ -x "/mingw64/bin/git" ]; then
    GIT_CMD="/mingw64/bin/git"
elif [ -x "/usr/bin/git" ]; then
    GIT_CMD="/usr/bin/git"
elif [ -x "C:/Program Files/Git/bin/git.exe" ]; then
    GIT_CMD="C:/Program Files/Git/bin/git.exe"
fi

# Get git state
GIT_BRANCH="unknown"
GIT_SHA="unknown"
GIT_UNCOMMITTED=0
GIT_FILES_JSON="[]"

if [ -n "$GIT_CMD" ]; then
    cd "$PROJECT_DIR" 2>/dev/null || true

    GIT_BRANCH=$("$GIT_CMD" rev-parse --abbrev-ref HEAD 2>/dev/null || echo "unknown")
    GIT_SHA=$("$GIT_CMD" rev-parse --short HEAD 2>/dev/null || echo "unknown")

    # Count uncommitted files
    UNCOMMITTED_OUTPUT=$("$GIT_CMD" status --porcelain 2>/dev/null || echo "")
    if [ -n "$UNCOMMITTED_OUTPUT" ]; then
        GIT_UNCOMMITTED=$(echo "$UNCOMMITTED_OUTPUT" | wc -l | tr -d ' ')
        # Build JSON array of files
        GIT_FILES_JSON="["
        FIRST=true
        while IFS= read -r line; do
            if [ -n "$line" ]; then
                FILE=$(echo "$line" | awk '{print $2}')
                if [ "$FIRST" = true ]; then
                    GIT_FILES_JSON="${GIT_FILES_JSON}\"$FILE\""
                    FIRST=false
                else
                    GIT_FILES_JSON="${GIT_FILES_JSON},\"$FILE\""
                fi
            fi
        done <<< "$UNCOMMITTED_OUTPUT"
        GIT_FILES_JSON="${GIT_FILES_JSON}]"
    fi
fi

# Read current workflow phase if available
WORKFLOW_PHASE="unknown"
WORKFLOW_GOAL=""
WORKFLOW_ERRORS=0

if [ -f "$WORKFLOW_FILE" ]; then
    WORKFLOW_PHASE=$(grep -o '"phase"[[:space:]]*:[[:space:]]*"[^"]*"' "$WORKFLOW_FILE" 2>/dev/null | head -1 | sed 's/.*"\([^"]*\)"$/\1/' || echo "unknown")
    WORKFLOW_GOAL=$(grep -o '"active_goal"[[:space:]]*:[[:space:]]*"[^"]*"' "$WORKFLOW_FILE" 2>/dev/null | head -1 | sed 's/.*"\([^"]*\)"$/\1/' || echo "")
    WORKFLOW_ERRORS=$(grep -o '"count"[[:space:]]*:[[:space:]]*[0-9]*' "$WORKFLOW_FILE" 2>/dev/null | head -1 | sed 's/.*:[[:space:]]*//' || echo "0")
fi

# Build checkpoint JSON
cat > "$CHECKPOINT_FILE" << CHECKPOINT_EOF
{
  "version": "1.0.0",
  "checkpoint_id": "$CHECKPOINT_ID",
  "created_at": "$ISO_TIMESTAMP",
  "type": "$CHECKPOINT_TYPE",
  "task": {
    "original_input": "$TASK_DESCRIPTION",
    "description": "${WORKFLOW_GOAL:-$TASK_DESCRIPTION}",
    "prp_path": null,
    "phase": "$WORKFLOW_PHASE"
  },
  "plan": null,
  "execution": {
    "current_phase": 0,
    "completed_subtasks": [],
    "failed_subtasks": [],
    "in_progress": []
  },
  "git_state": {
    "branch": "$GIT_BRANCH",
    "start_sha": "$GIT_SHA",
    "current_sha": "$GIT_SHA",
    "uncommitted_files": $GIT_UNCOMMITTED,
    "files_list": $GIT_FILES_JSON
  },
  "validation": {
    "typecheck": {"status": "skipped", "errors": 0},
    "lint": {"status": "skipped", "errors": 0},
    "tests": {"status": "skipped", "passed": 0, "failed": 0}
  },
  "metadata": {
    "session_id": null,
    "duration_ms": 0,
    "agent_invocations": 0,
    "workflow_errors": $WORKFLOW_ERRORS
  }
}
CHECKPOINT_EOF

# Update latest.json (copy, not symlink for Windows compatibility)
cp "$CHECKPOINT_FILE" "$CHECKPOINT_DIR/latest.json"

# Cleanup old checkpoints (keep latest 10)
CHECKPOINT_COUNT=$(find "$CHECKPOINT_DIR" -maxdepth 1 -name "cp_*.json" 2>/dev/null | wc -l | tr -d ' ')
if [ "$CHECKPOINT_COUNT" -gt 10 ]; then
    # Move oldest to archive
    find "$CHECKPOINT_DIR" -maxdepth 1 -name "cp_*.json" -type f 2>/dev/null | \
        sort | head -n $((CHECKPOINT_COUNT - 10)) | \
        while read -r old_cp; do
            mv "$old_cp" "$CHECKPOINT_DIR/archive/" 2>/dev/null || true
        done
fi

# Archive cleanup (delete files older than 7 days)
find "$CHECKPOINT_DIR/archive" -name "cp_*.json" -type f -mtime +7 -delete 2>/dev/null || true

# Log creation
LOG_DIR="$HOME/.claude/logs"
mkdir -p "$LOG_DIR" 2>/dev/null || true
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Checkpoint created: $CHECKPOINT_ID ($CHECKPOINT_TYPE) - $TASK_DESCRIPTION" >> "$LOG_DIR/checkpoint.log" 2>/dev/null || true

# Output checkpoint ID for caller
echo "$CHECKPOINT_ID"

exit 0
