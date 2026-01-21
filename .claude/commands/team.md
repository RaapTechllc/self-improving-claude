---
name: team
description: Spawn coordinated multi-agent team for complex tasks with parallel execution and checkpoints
allowed-tools: Read, Write, Edit, Bash, Grep, Glob, TodoWrite, TodoRead, Task
user-invocable: true
---

# Team Command

Orchestrate a multi-agent team to execute complex tasks through decomposition, parallel execution, and checkpoint management.

## Usage

```
/team <task description>
/team "Implement user authentication with tests and security review"
/team --resume                    # Resume from last checkpoint
/team --status                    # Show team execution status
```

## Process Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    /team EXECUTION FLOW                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  1. PARSE        → Extract task from user input                  │
│  2. DECOMPOSE    → Use planner-agent to break into subtasks      │
│  3. CHECKPOINT   → Save initial state before execution           │
│  4. EXECUTE      → Spawn agents (parallel when possible)         │
│  5. MONITOR      → Report progress after each completion         │
│  6. VALIDATE     → Run validation suite on completed work        │
│  7. REPORT       → Generate final summary                        │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

## Step 1: Parse Task

Extract the task description from user input.

**Input validation:**
- Task must be non-empty
- Task should describe a multi-step goal
- If task is too simple, suggest direct execution instead

```
✅ Valid: "Implement user profile page with avatar upload and tests"
✅ Valid: "Refactor authentication system and add security audit"
❌ Too simple: "Fix typo in README" → suggest direct fix
❌ Empty: "" → request task description
```

## Step 2: Decompose with Planner

Invoke planner-agent to analyze and break down the task:

```markdown
## Decomposition Request

Task: {user_provided_task}

Requirements:
1. Break into atomic subtasks
2. Identify parallelization opportunities
3. Assign appropriate agent for each subtask
4. Estimate effort for each subtask
5. Define dependencies between subtasks

Output Format:
- Task list with agent assignments
- Dependency graph
- Parallelization groups
- Checkpoint recommendations
```

### Expected Planner Output

```markdown
## Team Plan: [Task Name]

### Subtasks

| ID | Task | Agent | Effort | Dependencies |
|----|------|-------|--------|--------------|
| T1 | Create database schema | implementation-agent | M | None |
| T2 | Build API endpoints | implementation-agent | M | None |
| T3 | Implement business logic | implementation-agent | L | T1, T2 |
| T4 | Generate unit tests | testing-agent | M | T3 |
| T5 | Generate integration tests | testing-agent | M | T3 |
| T6 | Security review | review-agent | M | T4, T5 |

### Parallelization

**Phase 1** (parallel): T1, T2
**Phase 2** (sequential): T3
**Phase 3** (parallel): T4, T5
**Phase 4** (sequential): T6

### Checkpoints
- After Phase 1: Schema and API ready
- After Phase 3: Implementation complete
- After Phase 6: Ready for PR
```

## Step 3: Create Checkpoint

Before spawning any agents, save state:

### Checkpoint Directory

```bash
# Ensure checkpoint directory exists
mkdir -p .claude/state/checkpoints
```

### Initial Checkpoint Schema

```json
{
  "checkpoint_id": "cp_YYYYMMDD_HHMMSS",
  "created_at": "ISO8601",
  "task": {
    "original_input": "string",
    "description": "string",
    "phase": "initialized"
  },
  "plan": {
    "total_subtasks": 6,
    "total_phases": 4,
    "subtasks": [
      {
        "id": "T1",
        "description": "Create database schema",
        "agent": "implementation-agent",
        "status": "pending",
        "dependencies": [],
        "result": null
      }
    ]
  },
  "execution": {
    "current_phase": 0,
    "completed_subtasks": [],
    "failed_subtasks": [],
    "in_progress": []
  },
  "git_state": {
    "branch": "string",
    "start_sha": "string",
    "uncommitted_files": 0
  }
}
```

### Save Checkpoint

Write to: `.claude/state/checkpoints/cp_[timestamp].json`
Update symlink: `.claude/state/checkpoints/latest.json`

## Step 4: Execute Agents

### Phase Execution Loop

For each phase in the plan:

```
1. Identify subtasks in current phase
2. Check dependencies are satisfied
3. Spawn agents:
   - PARALLEL: Multiple Task calls in single message
   - SEQUENTIAL: Wait for each to complete
4. Collect results
5. Update checkpoint
6. Report progress
7. Move to next phase
```

### Parallel Execution Pattern

When spawning parallel agents, use a SINGLE message with multiple Task tool calls:

```markdown
For Phase 1 with independent tasks T1 and T2:

Use Task tool with:
- subagent_type: "implementation-agent" (or appropriate type)
- prompt: Full context for T1
- description: "T1: Create database schema"

AND in same message:

Use Task tool with:
- subagent_type: "implementation-agent"
- prompt: Full context for T2
- description: "T2: Build API endpoints"
```

### Agent Selection Map

| Agent Type | Task Tool subagent_type | Use For |
|------------|-------------------------|---------|
| planner-agent | "Plan" | Task decomposition |
| implementation-agent | "implementation-agent" | Code writing |
| testing-agent | "testing-agent" | Test generation |
| review-agent | "feature-dev:code-reviewer" | Code review |

### Task Prompt Template

```markdown
## Agent Task: {subtask.id} - {subtask.description}

### Context
You are part of a coordinated team executing: "{original_task}"

### Your Specific Task
{subtask.description}

### Files You May Need
{relevant_files_from_plan}

### Dependencies Completed
{list_completed_dependencies}

### Success Criteria
{criteria_from_plan}

### Constraints
- Stay focused on THIS specific task
- Don't modify files outside your scope
- Report completion status clearly
- Note any blockers or issues

### Expected Output
{expected_deliverable}
```

## Step 5: Monitor Progress

After EACH agent completion:

### Update Checkpoint

```json
{
  "execution": {
    "completed_subtasks": ["T1", "T2"],
    "in_progress": ["T3"],
    "current_phase": 2
  }
}
```

### Progress Report

```markdown
## 🔄 Team Progress

### Phase 2 of 4

| Status | Task | Agent | Result |
|--------|------|-------|--------|
| ✅ | T1: Create schema | implementation | 2 files created |
| ✅ | T2: Build endpoints | implementation | 3 files created |
| 🔄 | T3: Business logic | implementation | Running... |
| ⏳ | T4: Unit tests | testing | Waiting for T3 |
| ⏳ | T5: Integration tests | testing | Waiting for T3 |
| ⏳ | T6: Security review | review | Waiting for T4, T5 |

**Progress**: 2/6 subtasks (33%)
**Current**: T3 in progress
**Next**: T4, T5 (parallel) after T3 completes
```

## Step 6: Handle Failures

### Agent Failure Response

If an agent fails:

```markdown
## ⚠️ Agent Failure

**Task**: T3 - Implement business logic
**Agent**: implementation-agent
**Error**: {error_message}

### Options

1. **Retry** - Run T3 again with same agent
2. **Skip** - Continue without T3 (may affect dependents)
3. **Manual** - I'll handle T3 directly
4. **Abort** - Stop team execution, preserve checkpoint

What would you like to do? [1/2/3/4]
```

### Failure Limits

- Per-task retry limit: 2 attempts
- If both retries fail: escalate to user
- Never infinite loop

### Abort Handling

If user aborts or critical failure:
1. Save current checkpoint
2. Record failure reason
3. List completed work
4. Provide resume instructions

## Step 7: Final Validation

After all subtasks complete:

### Run Validation Suite

```bash
# TypeScript check
npm run typecheck 2>/dev/null

# Lint
npm run lint 2>/dev/null

# Tests
npm run test 2>/dev/null
```

### Validation Report

```markdown
## 🧪 Validation Results

| Check | Status | Details |
|-------|--------|---------|
| TypeScript | ✅ Pass | No errors |
| ESLint | ✅ Pass | No errors |
| Tests | ✅ Pass | 24/24 passing |
| Coverage | ⚠️ Warning | 78% (target: 80%) |

**Overall**: Ready for review
```

## Step 8: Generate Final Report

```markdown
## ✅ Team Execution Complete

### Task
{original_task}

### Summary
- **Duration**: {elapsed_time}
- **Subtasks**: 6/6 completed
- **Agents Used**: 3 (implementation, testing, review)
- **Files Changed**: 12

### Work Completed

| Phase | Tasks | Agent | Files |
|-------|-------|-------|-------|
| 1 | Schema, API | implementation | 5 |
| 2 | Business logic | implementation | 3 |
| 3 | Tests | testing | 3 |
| 4 | Review | review | 1 (fixes) |

### Validation
- TypeScript: ✅
- Lint: ✅
- Tests: ✅ (24 passing)

### Files Modified
- `src/db/schema.ts` (new)
- `src/api/users.ts` (new)
- `src/services/auth.ts` (new)
- `src/tests/auth.test.ts` (new)
- ... (8 more)

### Next Steps
1. Review changes: `git diff`
2. Run full build: `npm run build`
3. Create PR: `/commit-push-pr`

### Checkpoint
Saved to: `.claude/state/checkpoints/cp_20260120_143022.json`
```

## Resume from Checkpoint

### /team --resume

```markdown
## Resuming Team Execution

**Checkpoint**: cp_20260120_143022
**Task**: {original_task}
**Phase**: 2 of 4
**Completed**: T1, T2
**Next**: T3 (in progress when interrupted)

Continuing from Phase 2...
```

### Resume Process

1. Read latest checkpoint
2. Verify git state matches
3. Identify incomplete subtasks
4. Resume from current phase
5. Continue normal execution

## Status Check

### /team --status

If team execution is active or checkpoint exists:

```markdown
## 📊 Team Status

**Last Execution**: 2026-01-20 14:30:22
**Task**: Implement user authentication
**Status**: Completed successfully

### Checkpoint Available
- ID: cp_20260120_143022
- Subtasks: 6/6 complete
- Can resume: No (already complete)

### Recent Team Runs
1. 2026-01-20 14:30 - Auth system (complete)
2. 2026-01-19 10:15 - Profile page (complete)
```

## Integration Points

### With Guardian
- Guardian continues monitoring during team execution
- Honor nudges between phases (commit, test, etc.)
- Context pressure may trigger auto-handoff

### With Workflow State
- Update phase to "implementing" during execution
- Track files changed in dirty_tree
- Record any errors

### With Ralph
- Ralph evaluates at team completion
- All validation must pass before "done"
- /stop can abort team execution

## Constraints

1. **Maximum 5 parallel agents** - Prevent resource exhaustion
2. **Checkpoint before spawn** - Always enable recovery
3. **Progress reports required** - User must see updates
4. **Respect dependencies** - Never skip required predecessors
5. **Validation required** - Run checks before claiming complete

## Error Handling

| Scenario | Response |
|----------|----------|
| Planner fails | Retry once, then ask user for manual breakdown |
| Agent timeout | Mark as failed, offer retry |
| All retries fail | Escalate to user with options |
| Checkpoint corrupted | Start fresh, warn user |
| Git conflicts | Stop, report, require manual resolution |

## Self-Improvement

Track:
- Which task types benefit from team execution
- Common failure patterns
- Parallelization effectiveness
- Agent selection accuracy

Run `/reflect` after team executions to capture learnings.
