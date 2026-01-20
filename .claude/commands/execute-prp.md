---
name: execute-prp
description: Execute a PRP to implement a feature following PIV loop. Input is path to PRP file.
allowed-tools: Read, Write, Edit, Bash, Grep, Glob, TodoWrite, TodoRead
user-invocable: true
model: opus
---

# PRP Executor

Implement features by executing a Product Requirements Prompt.

## Input
Path to a PRP file (e.g., `PRPs/user-auth.md`)

## Process Overview

```
Read PRP → Create Todos → Execute Tasks → Validate → Complete
    │           │              │             │
    │           │              │             └── Run all validation
    │           │              └── Quick check after each task
    │           └── Track progress
    └── Load full context
```

## Step 1: Load PRP

Read the PRP file completely. Extract:
- All tasks in order
- Dependencies between tasks
- Success criteria
- Validation commands
- Error patterns and fixes

## Step 2: Create Implementation Plan

Use TodoWrite to create tracked tasks:
```
[  ] Task 1: [description]
[  ] Task 2: [description]
[  ] Task 3: [description]
...
```

## Step 3: Execute Each Task

For EACH task in order:

### 3.1 Research
- Re-read relevant PRP section
- Check referenced files
- Review patterns to follow

### 3.2 Implement
- Write the code
- Follow patterns from PRP
- Use types from PRP

### 3.3 Quick Validate
```bash
npm run typecheck
```
If errors:
- Fix immediately
- Re-run validation
- Max 3 attempts per error

### 3.4 Update Progress
Mark task complete in todos:
```
[x] Task 1: [description]
[  ] Task 2: [description]
```

### 3.5 Move to Next Task
Only proceed when:
- Current task validates
- No TypeScript errors
- Code matches PRP spec

## Step 4: Full Validation

After ALL tasks complete:

```bash
# Lint check
npm run lint

# Type check
npm run typecheck

# Run tests
npm run test

# E2E tests (if applicable)
npm run test:e2e
```

### Handle Failures

**Lint failures**:
1. Read the error
2. Fix the issue
3. Re-run lint
4. Max 3 attempts

**Type failures**:
1. Read the error
2. Check if type exists
3. Fix or create type
4. Re-run typecheck
5. Max 3 attempts

**Test failures**:
1. Read test error
2. Check if test is correct
3. Fix code OR test
4. Re-run tests
5. Max 3 attempts

### 3-Attempt Rule

If same error persists after 3 attempts:
1. **STOP** trying to fix
2. **DOCUMENT** what you tried
3. **ASK** user for guidance
4. **UPDATE** error patterns in PRP

## Step 5: Completion Report

```markdown
## Implementation Complete

### Tasks Completed
- [x] Task 1: [brief description]
- [x] Task 2: [brief description]
- [x] Task 3: [brief description]

### Validation Status
- ✅ Lint: Passing
- ✅ TypeScript: Passing
- ✅ Tests: Passing (X/X)
- ✅ E2E: Passing (if applicable)

### Files Created
- `src/path/to/new.ts`
- `src/path/to/new.tsx`

### Files Modified
- `src/path/to/existing.ts` (added X function)

### Success Criteria Met
- [x] Criterion 1
- [x] Criterion 2
- [x] Criterion 3

### Ready for Review
Run `/commit-push-pr` to create PR.
```

## Error Recovery

### Unknown Error
If you encounter an error not in the PRP:
1. Try to fix using standard patterns
2. If fix works → Add to PRP error patterns
3. If fix fails → Document and ask user

### Missing Context
If PRP lacks needed information:
1. Research codebase (Grep, Glob)
2. Check external docs (WebFetch)
3. Document finding
4. Continue implementation
5. Update PRP for future reference

### Dependency Issues
If a task depends on something missing:
1. Check if it's in an earlier task
2. If yes → Complete that task first
3. If no → Document gap and ask user

## Self-Improvement

After execution, consider:
- Did the PRP have enough context?
- Were there repeated errors?
- Should error patterns be updated?
- Are there new patterns to document?

If learnings exist, run `/reflect` to capture them.

## Checkpoints

Create git checkpoints at key moments:
```bash
# After major task groups
git add -A
git commit -m "checkpoint: [phase] complete"
```

Checkpoints allow rollback if something breaks.

## Output

Final output should be:
1. All code implemented
2. All validation passing
3. Completion report
4. Ready for `/commit-push-pr`
