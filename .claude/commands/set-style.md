---
name: set-style
description: Switch output verbosity (beginner, verbose, concise)
user-invocable: true
allowed-tools: Read, Write
argument-hint: "[style]"
---

# Set Output Style

Switch between output verbosity modes to match your experience level and task type.

## Available Styles

| Style | Description | Best For |
|-------|-------------|----------|
| **beginner** | Explains every change before making it | Learning, understanding code |
| **verbose** | Maximum detail and reasoning | Complex tasks, deep learning |
| **concise** | Minimal output, fast building | Experienced users, quick tasks |

## Usage

```
/set-style beginner   # Maximum explanations
/set-style verbose    # Full detail with reasoning
/set-style concise    # Minimal output
```

## Implementation

When invoked with a style argument:

1. Validate the style exists in `.claude/output-styles/`

```bash
if [ -f "$CLAUDE_PROJECT_DIR/.claude/output-styles/$ARGUMENTS.md" ]; then
  echo "Style found: $ARGUMENTS"
else
  echo "Unknown style. Available: beginner, verbose, concise"
  exit 1
fi
```

2. Save the active style:

Write the style name to `.claude/state/active-style.txt`

3. Confirm the change:

```
Output style set to: [style name]
[style description from frontmatter]

This will take effect immediately for this session.
Change again anytime with: /set-style [style]
```

## Style Behavior

### Beginner Mode
- Explains problem before solution
- Shows before/after code previews
- Asks for confirmation before changes
- Uses analogies and defines terms
- Slower, but maximum learning

### Verbose Mode
- Full context for every action
- Multiple solution options with tradeoffs
- Step-by-step implementation details
- Learning points and related concepts
- Comprehensive, for deep understanding

### Concise Mode
- One-line action summaries
- Code changes only, no explanation
- No confirmations for standard ops
- Fast execution, minimal output
- For experienced users who know what they want

## When to Switch

- **Starting a project**: Begin with `beginner` or `verbose`
- **Debugging**: Use `verbose` for full context
- **Building fast**: Switch to `concise`
- **Learning new concepts**: Stay in `beginner`
- **Reviewing code**: Use `verbose` for full reasoning

## Integration

The style is injected at session start via the `style-injector.js` hook.
Each new session will use the last set style automatically.
