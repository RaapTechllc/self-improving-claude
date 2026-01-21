#!/bin/bash
# Claude CLI Launcher with Rendering Fix
# Disables streaming mode to prevent double-text artifacts

echo "🚀 Starting Claude CLI with rendering fix..."
echo "   Using: --output-format text (disables streaming)"

# Launch with text output format (non-streaming)
claude --dangerously-skip-permissions --output-format text

# Alternative: If you want JSON output instead
# claude --dangerously-skip-permissions --output-format json

# Add to your ~/.bashrc for easy access:
# alias c='bash /e/claude\ code\ projects/self-improving-claude/scripts/start-claude.sh'
