# Self-Improving Claude Code Boilerplate

A comprehensive, self-improving agentic framework for Claude Code that learns from every session and evolves its own instructions.

## Philosophy

> Build systems that build systems. Every mistake becomes permanent learning.

This boilerplate transforms Claude Code into a self-improving assistant that:
- Learns from mistakes and updates its own rules
- Orchestrates multi-agent teams for complex tasks
- Maintains memory across sessions
- Follows strict quality gates (TDD, code review, security)

## Quick Start

```bash
# Clone the repository
git clone https://github.com/RaapTechllc/self-improving-claude.git
cd self-improving-claude

# Start using with Claude Code
claude

# Or bootstrap into an existing project
claude "/bootstrap"
```

## What's Included

### Agents (18)
Specialized agents for different tasks:
- **planner** - Break down requirements into tasks
- **architect** - System design decisions
- **tdd-guide** - Test-driven development
- **code-reviewer** - Code quality review
- **security-reviewer** - Security analysis
- **team-coordinator** - Multi-agent orchestration
- [See all agents →](.claude/agents/)

### Commands (27)
Slash commands for common workflows:
- `/plan` - Create implementation plan
- `/tdd` - Test-driven development flow
- `/team` - Spawn multi-agent team
- `/reflect` - Extract session learnings
- `/checkpoint` - Save/restore state
- `/memory` - Query persistent memory
- [See all commands →](.claude/commands/)

### Skills (8)
Production-ready patterns for SaaS:
- **convex-crud** - Database operations
- **clerk-auth** - Authentication
- **stripe-payments** - Subscriptions & payments
- **shadcn-forms** - Form components
- **api-generator** - REST endpoints
- **react-best-practices** - Performance optimization (57 rules)
- **web-design-guidelines** - UI/UX/A11y (100+ rules)
- **vercel-deploy** - One-click deployment
- [See all skills →](skills/)

### Hooks (18+)
Automated behaviors:
- **damage-control** - Block dangerous commands
- **file-protection** - Protect sensitive files
- **auto-format** - Format code on save
- **memory-injection** - Load learnings at session start
- [See all hooks →](.claude/hooks/)

### Library Modules (5)
Tested utilities (173 tests):
- **memory-db** - JSON-based persistent storage
- **memory-search** - Keyword search with relevance scoring
- **cost-tracker** - Token counting & budget management
- **agent-logger** - Event logging & observability
- **codebase-indexer** - Project file indexing

## Core Concepts

### PIV Loop
The execution pattern for every task:
```
PLAN → IMPLEMENT → VALIDATE
  ↑         ↓           ↓
  └─────── ERROR? ──────┘
```

### Self-Improvement Loop
When mistakes happen:
```
MISTAKE → REFLECT → ABSTRACT → GENERALIZE → UPDATE CLAUDE.md
```

### Orchestration Workflow
For non-trivial features:
```
planner → tdd-guide → code-reviewer → security-reviewer
```

## Directory Structure

```
.claude/
├── agents/          # 18 specialized agents
├── commands/        # 27 slash commands
├── hooks/           # 18+ event hooks
├── lib/             # 5 library modules
├── rules/           # 8 coding rules
├── output-styles/   # Verbosity levels
├── profiles/        # Context profiles
├── scripts/         # Utility scripts
└── state/           # Checkpoints, memory, workflow

skills/              # 8 production skills
docs/                # Specifications & guides
codemaps/            # Architecture documentation
```

## Key Files

| File | Purpose |
|------|---------|
| `CLAUDE.md` | Main instructions (read by Claude) |
| `QUICK_START.md` | Getting started guide |
| `HANDOFF.md` | Session continuation state |
| `.claude/settings.json` | Hooks configuration |

## Usage Examples

### Start a Feature
```
User: Add user authentication
Claude: [Uses /plan to create implementation plan]
Claude: [Uses planner agent to break down tasks]
Claude: [Uses tdd-guide for test-first development]
Claude: [Uses code-reviewer + security-reviewer]
```

### Review Code
```
User: /code-review
Claude: [Launches code-reviewer agent]
Claude: [Reports CRITICAL, HIGH, MEDIUM issues]
```

### Multi-Agent Team
```
User: /team Implement the payment system
Claude: [Spawns team-coordinator]
Claude: [Parallel: tdd-guide for tests, implementation-agent for code]
Claude: [Sequential: code-reviewer → security-reviewer]
```

### Reflect on Session
```
User: /reflect
Claude: [Extracts learnings from conversation]
Claude: [Updates CLAUDE.md with new rules]
Claude: [Stores patterns in memory layer]
```

## Configuration

### Output Styles
```
/set-style beginner   # Detailed explanations
/set-style verbose    # Full context
/set-style concise    # Minimal output
```

### Profiles
```
/setup-profile learner   # Maximum guidance
/setup-profile web-dev   # Frontend focus
/setup-profile backend   # API/database focus
```

## Requirements

- [Claude Code CLI](https://docs.anthropic.com/en/docs/claude-code)
- Node.js 18+ (for library modules)
- Git

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## License

MIT - See [LICENSE](LICENSE)

## Acknowledgments

- [Vercel agent-skills](https://github.com/vercel-labs/agent-skills) for react-best-practices, web-design-guidelines, and vercel-deploy skills
- The Claude Code community for patterns and inspiration
