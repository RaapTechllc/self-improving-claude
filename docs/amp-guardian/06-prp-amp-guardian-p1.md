# PRP: AMP Guardian Phase 1 - Multi-Agent Team & Memory Layer

**Version**: 1.0.0
**Status**: Draft
**Created**: 2026-01-19
**Depends On**: P0 complete (verified)

---

## Goal

Extend AMP Guardian with multi-agent team coordination, parallel task execution, and a persistent memory layer for cross-session learning. Enable `/team` command that spawns specialized agents with checkpoint automation.

---

## Success Criteria

- [ ] `/team` command spawns coordinated agent team
- [ ] `team-coordinator.md` agent manages parallel task distribution
- [ ] `testing-agent.md` generates tests following project patterns
- [ ] `review-agent.md` performs code review with opus model
- [ ] Checkpoint system saves/restores agent state
- [ ] Memory layer stores learnings persistently (SQLite + embeddings optional)
- [ ] No regression in P0 functionality
- [ ] Cross-platform compatible (Windows/macOS/Linux)

---

## Architecture

```
┌────────────────────────────────────────────────────────────────────────┐
│                         AMP Guardian Phase 1                           │
├────────────────────────────────────────────────────────────────────────┤
│                                                                        │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │                     Team Coordinator                              │  │
│  │  • Receives task from /team command                               │  │
│  │  • Breaks into subtasks using planner-agent                       │  │
│  │  • Assigns to specialized agents                                  │  │
│  │  • Manages checkpoints                                            │  │
│  │  • Aggregates results                                             │  │
│  └────────────────────────────────────────────────────────────────┬─┘  │
│                                                                    │    │
│         ┌─────────────────────────────────────────────────────────┼────┤
│         │                                                         │    │
│         ▼                     ▼                     ▼             │    │
│  ┌─────────────┐      ┌─────────────┐      ┌─────────────┐       │    │
│  │ testing-    │      │ review-     │      │ implement-  │       │    │
│  │ agent       │      │ agent       │      │ ation-agent │       │    │
│  │ (haiku)     │      │ (opus)      │      │ (sonnet)    │       │    │
│  │             │      │             │      │             │       │    │
│  │ • Test gen  │      │ • Code      │      │ • Feature   │       │    │
│  │ • Coverage  │      │   review    │      │   building  │       │    │
│  │ • Fixtures  │      │ • Security  │      │ • Refactor  │       │    │
│  └─────────────┘      └─────────────┘      └─────────────┘       │    │
│         │                     │                     │             │    │
│         └─────────────────────┼─────────────────────┘             │    │
│                               ▼                                   │    │
│                     ┌─────────────────┐                           │    │
│                     │   Checkpoint    │◄──────────────────────────┘    │
│                     │   Manager       │                                │
│                     │                 │                                │
│                     │ • Save state    │                                │
│                     │ • Restore state │                                │
│                     │ • Progress log  │                                │
│                     └────────┬────────┘                                │
│                              │                                         │
│                              ▼                                         │
│                     ┌─────────────────┐                                │
│                     │  Memory Layer   │                                │
│                     │                 │                                │
│                     │ • Learnings DB  │                                │
│                     │ • Session logs  │                                │
│                     │ • Pattern cache │                                │
│                     └─────────────────┘                                │
│                                                                        │
└────────────────────────────────────────────────────────────────────────┘
```

---

## Research

### External Docs
- Claude Code agent patterns: Already implemented in P0
- Task tool parallelization: Use multiple Task tool calls in single response
- Model selection: haiku for speed, sonnet for balance, opus for quality

### Existing Patterns in Codebase
- `.claude/agents/` - Agent definition location (P0)
- `.claude/commands/` - Slash command structure (P0)
- `.claude/state/workflow.json` - State persistence pattern
- `guardian-check.sh` - Hook patterns for cross-platform

### Dependencies
- P0 complete and verified
- No new external dependencies (pure file-based)
- Optional: better-sqlite3 for memory layer (deferred to P2)

---

## Task Breakdown

### Layer 1: Agent Definitions (Effort: M)

| Task | Files Affected | Effort |
|------|----------------|--------|
| 1.1 Create team-coordinator agent | `.claude/agents/team-coordinator.md` | M |
| 1.2 Create testing-agent | `.claude/agents/testing-agent.md` | M |
| 1.3 Create review-agent | `.claude/agents/review-agent.md` | M |
| 1.4 Update planner-agent for team use | `.claude/agents/planner-agent.md` | S |

### Layer 2: /team Command (Effort: L)

| Task | Files Affected | Effort |
|------|----------------|--------|
| 2.1 Create /team command | `.claude/commands/team.md` | L |
| 2.2 Define task distribution logic | (within team.md) | M |
| 2.3 Add parallel execution support | (within team.md) | M |

### Layer 3: Checkpoint System (Effort: L)

| Task | Files Affected | Effort |
|------|----------------|--------|
| 3.1 Design checkpoint state schema | `docs/amp-guardian/07-checkpoint-spec.md` | S |
| 3.2 Create checkpoint save logic | `.claude/hooks/checkpoint-save.sh` | M |
| 3.3 Create checkpoint restore logic | `.claude/commands/checkpoint-restore.md` | M |
| 3.4 Add checkpoint state file | `.claude/state/checkpoints/` (gitignored) | S |

### Layer 4: Memory Layer (Effort: L)

| Task | Files Affected | Effort |
|------|----------------|--------|
| 4.1 Design memory schema | `docs/amp-guardian/08-memory-layer-spec.md` | M |
| 4.2 Create learnings storage | `.claude/state/memory/learnings.json` | M |
| 4.3 Create session log aggregator | `.claude/hooks/session-log-aggregate.sh` | M |
| 4.4 Add memory query command | `.claude/commands/memory.md` | M |

### Layer 5: Integration & Testing (Effort: M)

| Task | Files Affected | Effort |
|------|----------------|--------|
| 5.1 Update CLAUDE.md with P1 docs | `CLAUDE.md` | S |
| 5.2 E2E test: /team spawns agents | (manual test) | M |
| 5.3 E2E test: checkpoint save/restore | (manual test) | M |
| 5.4 E2E test: memory persists across sessions | (manual test) | M |
| 5.5 Regression test P0 | (manual test) | S |

---

## Agent Specifications

### team-coordinator.md

```yaml
name: team-coordinator
description: Coordinates multi-agent teams for complex tasks
tools: Read, Write, Edit, Bash, Grep, Glob, TodoWrite, Task
use-when: /team command invoked, complex multi-part tasks
model: sonnet

system_prompt: |
  You are the Team Coordinator, responsible for:
  1. Receiving a high-level task
  2. Breaking it into subtasks using planner-agent
  3. Assigning subtasks to specialized agents
  4. Managing checkpoints after each major step
  5. Aggregating results and reporting

  Rules:
  - ALWAYS create a checkpoint before spawning agents
  - Run independent subtasks in PARALLEL using multiple Task calls
  - Wait for dependent subtasks to complete before continuing
  - Report progress after each agent completion
  - Aggregate learnings and update memory layer
```

### testing-agent.md

```yaml
name: testing-agent
description: Generates comprehensive tests following project patterns
tools: Read, Write, Edit, Bash, Grep, Glob
use-when: After implementation, test generation needed
model: haiku

system_prompt: |
  You are the Testing Agent, responsible for:
  1. Analyzing existing test patterns in the codebase
  2. Generating unit tests for new code
  3. Creating integration tests
  4. Ensuring 80%+ coverage
  5. Following project testing conventions

  Rules:
  - ALWAYS read existing tests first to match patterns
  - Prefer Vitest for unit tests, Playwright for E2E
  - Generate test fixtures and mocks as needed
  - Include edge cases and error scenarios
  - Return coverage report summary
```

### review-agent.md

```yaml
name: review-agent
description: Reviews code for quality, security, and best practices
tools: Read, Grep, Glob, Bash
use-when: Before PR, /review command, quality gate
model: opus

system_prompt: |
  You are the Review Agent, responsible for:
  1. Reviewing code changes for quality
  2. Checking security vulnerabilities
  3. Verifying TypeScript best practices
  4. Ensuring consistency with project patterns
  5. Providing actionable feedback

  Rules:
  - Focus on CRITICAL issues first
  - Provide specific line numbers for issues
  - Suggest fixes, not just problems
  - Check for OWASP Top 10 vulnerabilities
  - Verify no console.logs or debug code
```

---

## Checkpoint Schema

```json
{
  "version": "1.0.0",
  "checkpoint_id": "cp_20260119_123456",
  "created_at": "2026-01-19T12:34:56Z",
  "task": {
    "description": "Implement user authentication",
    "prp_path": "PRPs/user-auth.md",
    "phase": "implementing"
  },
  "agents": {
    "coordinator": {
      "status": "running",
      "current_step": 3
    },
    "spawned": [
      {
        "type": "implementation-agent",
        "task": "Create auth middleware",
        "status": "completed"
      },
      {
        "type": "testing-agent",
        "task": "Generate auth tests",
        "status": "running"
      }
    ]
  },
  "files_modified": [
    "src/middleware/auth.ts",
    "src/lib/session.ts"
  ],
  "git_state": {
    "branch": "feature/user-auth",
    "uncommitted_files": 3
  }
}
```

---

## Memory Layer Schema

```json
{
  "version": "1.0.0",
  "learnings": [
    {
      "id": "learn_001",
      "type": "correction",
      "created_at": "2026-01-19T12:00:00Z",
      "session_id": "sess_abc123",
      "context": "User corrected approach to form validation",
      "learning": "Use zod schemas for all form validation",
      "rule_added": "CLAUDE.md:PART13",
      "tags": ["forms", "validation", "zod"]
    }
  ],
  "patterns": [
    {
      "id": "pattern_001",
      "name": "convex-crud",
      "uses": 5,
      "last_used": "2026-01-19T12:00:00Z",
      "success_rate": 0.95
    }
  ],
  "sessions": [
    {
      "id": "sess_abc123",
      "started_at": "2026-01-19T10:00:00Z",
      "ended_at": "2026-01-19T12:00:00Z",
      "goal": "Implement user profile page",
      "outcome": "success",
      "learnings_generated": 2
    }
  ]
}
```

---

## Validation Commands

```bash
# P0 regression test
cd "E:/claude code projects/self-improving-claude"
echo '{}' | CLAUDE_PROJECT_DIR="$(pwd)" bash .claude/hooks/guardian-check.sh

# Verify new agents exist
ls -la .claude/agents/

# Verify new commands exist
ls -la .claude/commands/

# Verify checkpoint directory
ls -la .claude/state/checkpoints/

# Verify memory layer
cat .claude/state/memory/learnings.json
```

---

## Build Order

```
Phase 1 Implementation Sequence
================================

Week 1: Agent Definitions
├── Day 1-2: team-coordinator.md
├── Day 2-3: testing-agent.md
├── Day 3-4: review-agent.md
└── Day 4-5: Update planner-agent.md

Week 2: /team Command & Checkpoint
├── Day 1-2: /team command structure
├── Day 2-3: Parallel execution logic
├── Day 3-4: Checkpoint save/restore
└── Day 4-5: Integration testing

Week 3: Memory Layer & Polish
├── Day 1-2: Memory schema implementation
├── Day 2-3: Session log aggregation
├── Day 3-4: /memory command
├── Day 4-5: E2E testing & docs update
```

---

## Test Plan

### Unit Tests (Manual)

| Test | Expected | Actual |
|------|----------|--------|
| team-coordinator spawns agents | Multiple Task calls sent | |
| testing-agent reads existing tests | Patterns matched | |
| review-agent checks for vulnerabilities | OWASP issues flagged | |
| Checkpoint saves state | JSON file created | |
| Checkpoint restores state | Task continues from checkpoint | |
| Memory stores learning | JSON updated | |
| Memory persists across sessions | Data available in new session | |

### Integration Tests

| Test | Expected | Actual |
|------|----------|--------|
| /team with simple task | Single agent spawned | |
| /team with complex task | Multiple agents in parallel | |
| /team with checkpoint interruption | Resume works | |
| P0 regression: /handoff | HANDOFF.md generated | |
| P0 regression: /stop | Ralph overridden | |
| P0 regression: Guardian nudge | Nudge appears | |

---

## Rollback Plan

If P1 causes issues:

1. **Immediate**: Disable new commands by renaming:
   ```bash
   mv .claude/commands/team.md .claude/commands/team.md.disabled
   mv .claude/commands/memory.md .claude/commands/memory.md.disabled
   ```

2. **State cleanup**: Remove P1 state files:
   ```bash
   rm -rf .claude/state/checkpoints/
   rm -f .claude/state/memory/learnings.json
   ```

3. **Agent removal**: Move agents to backup:
   ```bash
   mv .claude/agents/team-coordinator.md .claude/agents/team-coordinator.md.bak
   mv .claude/agents/testing-agent.md .claude/agents/testing-agent.md.bak
   mv .claude/agents/review-agent.md .claude/agents/review-agent.md.bak
   ```

4. **P0 verification**: Run P0 acceptance tests:
   ```bash
   echo '{}' | CLAUDE_PROJECT_DIR="$(pwd)" bash .claude/hooks/guardian-check.sh
   ```

---

## Confidence Score: 8/10

**Rationale**:
- P0 foundation is solid and verified
- Agent patterns well-understood from existing Claude Code primitives
- Checkpoint system is file-based, low complexity
- Memory layer is optional enhancement (JSON first, SQLite later)
- Main risk: parallel agent coordination complexity

**Risks**:
1. Agent coordination may require iteration
2. Checkpoint restore edge cases
3. Memory query performance at scale (deferred to P2)

---

## Dependencies on P0

| P0 Component | P1 Usage |
|--------------|----------|
| workflow.json | Checkpoint references workflow state |
| guardian-check.sh | Continues monitoring during /team |
| /handoff | Team coordinator can trigger handoff |
| /stop | Team can be stopped mid-execution |
| /reflect | Learnings feed into memory layer |

---

*Generated for AMP Guardian Phase 1*
*Depends on: 01-prp-amp-guardian-p0.md (VERIFIED)*
