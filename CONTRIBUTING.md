# Contributing to Self-Improving Claude Code Boilerplate

Thank you for your interest in contributing! This document provides guidelines for contributing to the project.

## How to Contribute

### Reporting Issues

1. Check existing issues to avoid duplicates
2. Use the issue templates when available
3. Include:
   - Clear description of the problem
   - Steps to reproduce
   - Expected vs actual behavior
   - Environment details (OS, Claude Code version)

### Suggesting Features

1. Open an issue with the "feature request" label
2. Describe the use case and expected benefit
3. Consider how it fits with the self-improving philosophy

### Submitting Pull Requests

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Follow the coding standards below
4. Write tests for new functionality
5. Update documentation as needed
6. Submit a PR with a clear description

## Coding Standards

### File Organization

- Agents go in `.claude/agents/`
- Commands go in `.claude/commands/`
- Hooks go in `.claude/hooks/`
- Skills go in `skills/[skill-name]/`
- Library modules go in `.claude/lib/`

### Agent Format

```markdown
---
name: agent-name
description: |
  Brief description of what this agent does.
  USE WHEN: Trigger conditions
  TRIGGERS: "keyword1", "keyword2"
allowed-tools: Read, Write, Edit, Bash, Grep, Glob
model: sonnet  # or haiku, opus
---

# Agent Name

[Full agent instructions...]
```

### Command Format

```markdown
---
name: command-name
description: Brief description
user-invocable: true
---

# Command Name

[Full command instructions...]
```

### Skill Format

```markdown
---
name: skill-name
description: |
  Description with USE WHEN and TRIGGERS
allowed-tools: Read, Write, Edit, Bash, Grep, Glob
user-invocable: true
---

# Skill Name

## When to Use
[Conditions...]

## Step-by-Step Process
[Instructions...]

## Validation Checklist
[Checklist...]
```

### Hook Scripts

- Use portable bash (no hardcoded paths)
- Always `exit 0` explicitly
- Never use `|| true`
- Use `$CLAUDE_PROJECT_DIR` for paths

```bash
#!/usr/bin/env bash
# Hook: hook-name
# Purpose: Brief description

# Your logic here

exit 0
```

### Library Modules

- Pure Node.js (no npm dependencies)
- Include comprehensive tests
- Add security protections (prototype pollution, path traversal)
- Export clear public API

## Testing

### Library Modules

Each library module should have a corresponding `.test.js` file:

```bash
# Run all tests
node .claude/lib/memory-db.test.js
node .claude/lib/memory-search.test.js
# etc.
```

### Manual Testing

1. Test new agents with sample prompts
2. Verify hooks trigger correctly
3. Test skills end-to-end
4. Check cross-platform compatibility (Windows, macOS, Linux)

## Documentation

### When to Update

- Adding new agents/commands/hooks/skills
- Changing existing behavior
- Adding new rules or patterns
- Fixing bugs that affect usage

### What to Update

1. `CLAUDE.md` - Main instructions
2. `README.md` - User-facing documentation
3. `codemaps/` - Architecture documentation
4. Skill/agent inline documentation

## Self-Improvement Contributions

This project follows the self-improvement philosophy. Contributions that add learning capabilities are especially welcome:

- New reflection patterns
- Memory layer enhancements
- Automatic rule extraction
- Cross-session learning

## Code of Conduct

- Be respectful and constructive
- Focus on the technical merits
- Help others learn and improve
- Keep discussions on-topic

## Questions?

Open an issue with the "question" label or start a discussion.

Thank you for contributing!
