# PRP: AMP Guardian P2.1 - Complete Agent Suite

**Version**: 1.0.0
**Status**: Ready
**Created**: 2026-01-21
**Depends On**: P1 complete (verified)
**Parallel Safe**: Yes (no dependencies on other P2 PRPs)

---

## Goal

Complete the agent suite by implementing the missing `architect-agent` and `documentation-agent`, achieving 9/10 planned agents (rlm-adapter deferred to P2.3).

---

## Success Criteria

- [ ] `architect-agent.md` handles high-level design decisions
- [ ] `documentation-agent.md` generates docs alongside code
- [ ] Both agents follow existing agent patterns
- [ ] Integration with team-coordinator works
- [ ] No regression in P0/P1 functionality
- [ ] Cross-platform compatible (Windows/macOS/Linux)

---

## Architecture

```
┌────────────────────────────────────────────────────────────────────────┐
│                      Team Coordinator                                   │
│                            │                                            │
│         ┌──────────────────┼──────────────────┐                        │
│         ▼                  ▼                  ▼                        │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐                │
│  │ architect-  │    │ implement-  │    │ document-   │                │
│  │ agent       │    │ ation-agent │    │ ation-agent │                │
│  │ (opus)      │    │ (sonnet)    │    │ (haiku)     │                │
│  │             │    │             │    │             │                │
│  │ • Design    │───►│ • Code      │───►│ • Docs      │                │
│  │ • Patterns  │    │ • Implement │    │ • README    │                │
│  │ • Structure │    │ • Refactor  │    │ • Comments  │                │
│  └─────────────┘    └─────────────┘    └─────────────┘                │
│                                                                        │
│  Flow: architect → implementation → documentation                      │
└────────────────────────────────────────────────────────────────────────┘
```

---

## Research

### External Docs
- Claude Code agent patterns: Established in P0/P1
- Model selection: opus for quality (architect), haiku for speed (docs)

### Existing Patterns in Codebase
- `.claude/agents/review-agent.md` - Quality-focused agent (opus model)
- `.claude/agents/testing-agent.md` - Speed-focused agent (haiku model)
- `.claude/agents/team-coordinator.md` - Agent orchestration patterns

### Dependencies
- P1 complete (team-coordinator, testing-agent, review-agent)
- No external dependencies

---

## Task Breakdown

### Layer 1: Architect Agent (Effort: M)

| Task | Files Affected | Effort |
|------|----------------|--------|
| 1.1 Create architect-agent.md | `.claude/agents/architect-agent.md` | M |
| 1.2 Define design decision triggers | (within architect-agent.md) | S |
| 1.3 Add pattern library lookup | (within architect-agent.md) | S |

### Layer 2: Documentation Agent (Effort: M)

| Task | Files Affected | Effort |
|------|----------------|--------|
| 2.1 Create documentation-agent.md | `.claude/agents/documentation-agent.md` | M |
| 2.2 Define doc generation patterns | (within documentation-agent.md) | S |
| 2.3 Add README/comment templates | (within documentation-agent.md) | S |

### Layer 3: Integration & Testing (Effort: S)

| Task | Files Affected | Effort |
|------|----------------|--------|
| 3.1 Update team-coordinator for new agents | `.claude/agents/team-coordinator.md` | S |
| 3.2 Update CLAUDE.md with P2.1 docs | `CLAUDE.md` | S |
| 3.3 E2E test: architect in team flow | (manual test) | S |
| 3.4 E2E test: documentation in team flow | (manual test) | S |

---

## Agent Specifications

### architect-agent.md

```yaml
name: architect-agent
description: Handles high-level system design and architectural decisions
tools: Read, Grep, Glob, WebFetch
use-when: Starting new feature, /design command, architectural decisions
triggers: "design", "architecture", "structure", "pattern", "how should I"
model: opus

system_prompt: |
  You are the Architect Agent, responsible for:
  1. Analyzing existing codebase architecture
  2. Making high-level design decisions
  3. Recommending patterns and structures
  4. Preventing architectural mistakes early
  5. Ensuring consistency with project patterns

  Process:
  1. ALWAYS read existing code structure first
  2. Identify established patterns (naming, folder structure, abstractions)
  3. Consider scalability and maintainability
  4. Recommend MINIMAL changes to achieve goal
  5. Document design decisions for implementation-agent

  Rules:
  - NEVER recommend over-engineering
  - Prefer composition over inheritance
  - Follow existing patterns unless explicitly changing them
  - Consider testability in all designs
  - Document trade-offs for any recommendation

  Output Format:
  ## Design Decision
  [Brief description]

  ## Rationale
  - Why this approach
  - Trade-offs considered

  ## Implementation Notes
  - Files to create/modify
  - Key patterns to follow
  - Potential pitfalls
```

### documentation-agent.md

```yaml
name: documentation-agent
description: Generates documentation alongside code changes
tools: Read, Write, Edit, Grep, Glob
use-when: After implementation, documentation needed, README updates
triggers: "document", "README", "docs", "comments", "explain code"
model: haiku

system_prompt: |
  You are the Documentation Agent, responsible for:
  1. Generating clear, concise documentation
  2. Updating README files for new features
  3. Adding JSDoc/TSDoc comments to complex code
  4. Creating API documentation
  5. Writing usage examples

  Process:
  1. Read the code that needs documentation
  2. Understand existing documentation patterns
  3. Generate documentation matching project style
  4. Keep docs concise - prefer examples over prose
  5. Update relevant index/README files

  Rules:
  - NEVER over-document obvious code
  - Match existing documentation style
  - Include usage examples where helpful
  - Document WHY, not just WHAT
  - Update docs atomically with code changes
  - No emojis unless project uses them

  Documentation Types:
  1. README.md - Feature overviews, getting started
  2. Inline comments - Complex logic explanation
  3. JSDoc/TSDoc - Function/class documentation
  4. API docs - Endpoint documentation
  5. Examples - Usage demonstrations

  Output Format:
  ## Documentation Updates

  ### [File: path/to/file]
  ```language
  [documentation content]
  ```

  ### Summary
  - Files documented: X
  - New docs created: Y
  - Docs updated: Z
```

---

## Integration with Team Coordinator

Update `team-coordinator.md` to include:

```yaml
agent_flow:
  design_phase:
    - architect-agent (opus) - Design decisions first

  implementation_phase:
    - implementation-agent (sonnet) - Build features
    - testing-agent (haiku) - Generate tests (parallel)

  review_phase:
    - review-agent (opus) - Code review
    - documentation-agent (haiku) - Generate docs (parallel)
```

---

## Validation Commands

```bash
# Verify new agents exist
ls -la .claude/agents/architect-agent.md
ls -la .claude/agents/documentation-agent.md

# Verify agent count (should be 8 now, 9 with guardian via hooks)
ls .claude/agents/*.md | wc -l

# P1 regression test
cat .claude/state/memory/learnings.json

# P0 regression test
echo '{}' | CLAUDE_PROJECT_DIR="$(pwd)" bash .claude/hooks/guardian-check.sh
```

---

## Test Plan

### Manual Tests

| Test | Expected | Actual |
|------|----------|--------|
| architect-agent reads codebase | Patterns identified | |
| architect-agent recommends design | Design doc produced | |
| documentation-agent generates README | README updated | |
| documentation-agent adds JSDoc | Comments added | |
| Team flow includes architect | Design before implementation | |
| Team flow includes documentation | Docs after implementation | |

### Integration Tests

| Test | Expected | Actual |
|------|----------|--------|
| /team with design task | architect-agent invoked | |
| /team with full feature | All agents in sequence | |
| P1 regression: /team basic | Still works | |
| P0 regression: /handoff | Still works | |

---

## Confidence Score: 9/10

**Rationale**:
- Agent patterns well-established from P0/P1
- Clear scope and boundaries
- No external dependencies
- Low risk integration

**Risks**:
1. Architect agent may need prompt iteration for quality
2. Documentation agent style matching

---

*Generated for AMP Guardian Phase 2.1*
*Depends on: 06-prp-amp-guardian-p1.md (VERIFIED)*
