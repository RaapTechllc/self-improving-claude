#!/bin/bash
# detect-correction.sh - UserPromptSubmit hook
# Detects when user is correcting Claude and flags for learning

# Read the user's prompt from stdin
INPUT=$(cat)

# Extract the prompt text
PROMPT=$(echo "$INPUT" | grep -o '"prompt"[[:space:]]*:[[:space:]]*"[^"]*"' | sed 's/"prompt"[[:space:]]*:[[:space:]]*"//' | sed 's/"$//' | tr '[:upper:]' '[:lower:]')

# If no prompt found, allow
if [ -z "$PROMPT" ]; then
    exit 0
fi

# Correction patterns (case-insensitive)
CORRECTION_PATTERNS=(
    "no,? (use|do|try)"
    "that'?s wrong"
    "that'?s not (right|correct)"
    "actually,?"
    "don'?t do that"
    "i told you"
    "i said"
    "not like that"
    "use .* instead"
    "why did you"
    "you should have"
    "you were supposed to"
    "that broke"
    "that doesn'?t work"
    "try again"
    "wrong (approach|way|method)"
)

# Check for correction patterns
CORRECTION_DETECTED=false
MATCHED_PATTERN=""

for pattern in "${CORRECTION_PATTERNS[@]}"; do
    if echo "$PROMPT" | grep -qiE "$pattern"; then
        CORRECTION_DETECTED=true
        MATCHED_PATTERN="$pattern"
        break
    fi
done

# If correction detected, log it for reflection
if [ "$CORRECTION_DETECTED" = true ]; then
    TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')
    LOG_FILE="$HOME/.claude/corrections.log"
    
    # Ensure log directory exists
    mkdir -p "$HOME/.claude"
    
    # Log the correction
    echo "[$TIMESTAMP] Correction detected (pattern: $MATCHED_PATTERN)" >> "$LOG_FILE"
    echo "  Prompt: ${PROMPT:0:200}..." >> "$LOG_FILE"
    echo "" >> "$LOG_FILE"
    
    # Output context for Claude to see (via additionalContext)
    echo '{"hookSpecificOutput":{"additionalContext":"⚠️ CORRECTION DETECTED: User is correcting a previous action. Pay attention to what they want done differently and consider if this should become a rule in CLAUDE.md."}}'
else
    # No correction - output empty JSON to prevent rendering issues
    echo "{}" 2>/dev/null
fi

# Always allow the prompt to continue
exit 0
