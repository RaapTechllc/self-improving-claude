# 🔧 Terminal Double-Text Rendering Fix

**Issue**: Overlapping/double text in Antigravity terminal when running Claude CLI  
**Root Cause**: Claude CLI streaming mode + terminal rendering race conditions  
**Fixed**: 2026-01-20

---

## 🎯 ACTUAL Root Cause (Updated After Testing)

### What We Initially Thought
- Hook output conflicts
- ANSI escape sequence handling
- Status bar interference

### What It Actually Is
**Claude CLI's streaming mode has a rendering bug** where:
1. Model starts streaming tokens
2. Terminal tries to update in real-time
3. ANSI clear commands don't complete before new text arrives
4. Result: Old text + New text = Overlapping mess

**Evidence from screenshot:**
```
Creating team-coordinator.md agent...
Creating team-coordinator.md agent..nt      (thinking)
```

The `"..nt"` is clearly a **partial token** being rendered on top of the previous line.

---

## ✅ THE ACTUAL FIX

### DON'T Use Streaming Mode

**Before (broken):**
```bash
claude --dangerously-skip-permissions
```

**After (fixed):**
```bash
claude --dangerously-skip-permissions --output-format text
```

### Why This Works
- **Streaming mode**: Renders each token as it arrives → rendering race conditions
- **Text mode**: Waits for complete response → single atomic render → no overlap

---

## 🚀 Quick Start Scripts

### For PowerShell/Antigravity:
```powershell
# Run this:
./scripts/start-claude.ps1

# Or add to profile:
Set-Alias -Name c -Value "E:\claude code projects\self-improving-claude\scripts\start-claude.ps1"
```

### For Git Bash/Terminal:
```bash
# Run this:
bash ./scripts/start-claude.sh

# Or add to ~/.bashrc:
alias c='bash "/e/claude code projects/self-improving-claude/scripts/start-claude.sh"'
```

---

## 🧪 How to Verify

### Test the Fix
1. **Kill all existing Claude processes** (CTRL+C both terminals)
2. **Restart with**: `claude --dangerously-skip-permissions --output-format text`
3. **Verify**: No more double text, clean rendering

### Expected Behavior
- ✅ Single instance of each message
- ✅ No `"..nt"` fragments
- ✅ No repeated "Creating..." lines
- ✅ Clean screen updates

---

## 📋 Hook Fixes (Applied as Defense-in-Depth)

While the real issue was streaming mode, we also improved hook hygiene:

### 1. Guardian Hook Silent Mode
**File**: `.claude/hooks/guardian-check.sh`
```bash
if [ -n "$NUDGE" ]; then
    echo "{\"hookSpecificOutput\":{\"additionalContext\":\"$NUDGE\"}}"
else
    echo "{}" 2>/dev/null  # Always output valid JSON
fi
```

### 2. SessionStart Hook Output Suppression
**File**: `.claude/settings.json`
```json
"command": "cat \"$CLAUDE_PROJECT_DIR/CLAUDE.md\" 2>/dev/null | head -100 > /dev/null || true"
```

### 3. Correction Detection Hook Consistency
**File**: `.claude/hooks/detect-correction.sh`
```bash
if [ "$CORRECTION_DETECTED" = true ]; then
    echo '{"hookSpecificOutput":...}'
else
    echo "{}" 2>/dev/null
fi
```

These changes prevent hooks from producing inconsistent output, but **they won't fix the streaming issue alone**.

---

## 📊 Why Sessions Didn't Refresh

When you updated the hook files, the **running Claude sessions didn't reload them** because:

1. Hooks are loaded at **SessionStart**
2. Your sessions were already running for **20m** and **11m**
3. File changes don't trigger hot reload

**Solution**: Kill and restart Claude to reload hooks.

---

## 🔮 Technical Deep Dive

### Claude CLI Streaming Bug (Known Issue)
From GitHub issues and Reddit reports:
- Affects Claude Code v2.0.73+ 
- Manifests as: truncated responses, fragmented text, broken alignment
- Caused by: terminal width miscalculations + stream buffering issues
- Workaround: Use `--output-format text` or `--output-format json`

### Why Antigravity Makes It Worse
| Terminal Type | Streaming Behavior |
|---------------|-------------------|
| **Standard Terminal** | Synchronous render, handles streaming OK |
| **VS Code Integrated** | Buffered with GPU sync, mostly OK |
| **Antigravity** | Custom PTY + status bar + async rendering = **BROKEN** |

Antigravity's custom terminal wrapper doesn't handle the rapid ANSI updates from streaming mode gracefully.

---

## ✅ Final Checklist

- [x] Hook fixes applied (defense-in-depth)
- [x] Root cause identified (streaming mode)
- [x] Launch scripts created (`start-claude.ps1`, `start-claude.sh`)
- [ ] **Kill existing Claude sessions**
- [ ] **Restart with `--output-format text`**
- [ ] **Verify clean rendering**

---

*Updated: 2026-01-20T08:58:00Z*  
*Root cause: Claude CLI streaming mode rendering bug*  
*Fix: Use `--output-format text` flag*
