---
name: setup-profile
description: Switch between MCP profiles (Learner, Web Dev, Backend) to optimize context budget
user-invocable: true
allowed-tools: Bash
argument-hint: "[profile-name]"
---

# MCP Profile Switcher

Switch between pre-configured MCP profiles to optimize your context budget.

## Available Profiles

| Profile | Context Budget | Best For |
|---------|---------------|----------|
| **learner** | 200k (max) | Learning, simple scripts, getting started |
| **web-dev** | 120k | React, Next.js, frontend, Playwright |
| **backend** | 100k | APIs, databases, Docker, server-side |

## Usage

If no argument provided, run interactive menu:
```bash
node "$CLAUDE_PROJECT_DIR/.claude/scripts/profile-switcher.js"
```

If profile name provided, apply directly:
```bash
node "$CLAUDE_PROJECT_DIR/.claude/scripts/profile-switcher.js" --profile "$ARGUMENTS"
```

## Examples

- `/setup-profile` - Open interactive menu
- `/setup-profile learner` - Maximum context, no MCPs
- `/setup-profile web-dev` - Enable Playwright, disable database tools
- `/setup-profile backend` - Enable database tools, disable browser tools

## What This Does

1. Updates `.claude/.mcp.json` with the profile's MCP configuration
2. Saves the active profile to `.claude/state/active-profile.txt`
3. Informs you to restart Claude Code for changes to take effect

## When to Use

- **Starting a learning project**: Use `learner` for maximum reasoning context
- **Building a React app**: Use `web-dev` for E2E testing with Playwright
- **Working on APIs**: Use `backend` for database and server tools
- **Context running low**: Switch to `learner` to free up context
