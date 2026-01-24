# Dead Code Analysis Report

**Generated**: 2026-01-24
**Project**: self-improving-claude

---

## Summary

| Category | Count | Total Size |
|----------|-------|------------|
| SAFE deletions | 3 items | ~10+ MB |
| CAUTION deletions | 35 items | ~500 KB |
| DANGER (keep) | N/A | N/A |

---

## SAFE: Recommended for Deletion

These items are clearly dead code or mistakes. Safe to delete without testing.

### 1. `$CLAUDE_PROJECT_DIR/` directory

**Type**: Accidental folder creation
**Size**: ~10+ MB (contains entire Git Bash installation)
**Cause**: Shell command with unescaped `$CLAUDE_PROJECT_DIR` variable created literal folder name, then Git Bash binaries were copied in

**Contents**:
- git-bash.exe, git-cmd.exe
- mingw64/, usr/, etc/, bin/, cmd/, dev/
- unins000.dat, unins000.exe
- LICENSE.txt, ReleaseNotes.html

**Recommendation**: DELETE IMMEDIATELY

```bash
rm -rf '$CLAUDE_PROJECT_DIR'
```

### 2. `-p/` directory

**Type**: Empty directory from mkdir error
**Size**: 0 bytes (empty)
**Cause**: Likely from malformed `mkdir -p` command

**Recommendation**: DELETE

```bash
rmdir -- '-p'
```

### 3. `PRPs/` directory

**Type**: Empty directory
**Size**: 0 bytes
**Status**: Keep folder structure (it's documented), but note it's empty

**Recommendation**: KEEP (documented in CLAUDE.md as PRP storage location)

---

## CAUTION: Potential Duplicates

These items are duplicated between `.claude/` and `everything-claude-code/`. Requires decision on which to keep.

### Option A: Keep `.claude/` (Project Config) + Delete `everything-claude-code/` (External Clone)

The `everything-claude-code/` folder is a cloned external plugin. Since the useful content has been copied to `.claude/`, the clone could be removed.

**Pros**: Cleaner structure, single source of truth
**Cons**: Lose reference to original plugin

### Option B: Keep Both (Current State)

Keep `everything-claude-code/` as a reference/upstream plugin.

**Pros**: Easy to update from upstream, clear separation
**Cons**: Duplication, confusion about which is authoritative

### Duplicated Files Analysis

#### Agents (9 duplicates)

| File | In .claude/ | In everything-claude-code/ |
|------|-------------|---------------------------|
| architect.md | Yes | Yes |
| build-error-resolver.md | Yes | Yes |
| code-reviewer.md | Yes | Yes |
| doc-updater.md | Yes | Yes |
| e2e-runner.md | Yes | Yes |
| planner.md | Yes | Yes |
| refactor-cleaner.md | Yes | Yes |
| security-reviewer.md | Yes | Yes |
| tdd-guide.md | Yes | Yes |

**Unique to .claude/** (AMP Guardian agents - DO NOT DELETE):
- architect-agent.md
- documentation-agent.md
- implementation-agent.md
- planner-agent.md
- reflection-agent.md
- review-agent.md
- team-coordinator.md
- testing-agent.md

#### Commands (15 duplicates)

| File | In .claude/ | In everything-claude-code/ |
|------|-------------|---------------------------|
| build-fix.md | Yes | Yes |
| checkpoint.md | Yes | Yes |
| code-review.md | Yes | Yes |
| e2e.md | Yes | Yes |
| eval.md | Yes | Yes |
| learn.md | Yes | Yes |
| orchestrate.md | Yes | Yes |
| plan.md | Yes | Yes |
| refactor-clean.md | Yes | Yes |
| setup-pm.md | Yes | Yes |
| tdd.md | Yes | Yes |
| test-coverage.md | Yes | Yes |
| update-codemaps.md | Yes | Yes |
| update-docs.md | Yes | Yes |
| verify.md | Yes | Yes |

**Unique to .claude/** (AMP Guardian commands - DO NOT DELETE):
- bootstrap.md
- commit-push-pr.md
- execute-prp.md
- generate-prp.md
- handoff.md
- memory.md
- reflect.md
- state.md
- stop.md
- team.md

#### Skills (12 duplicates)

All skills in `skills/` except `convex-crud/` are duplicates from `everything-claude-code/skills/`:
- backend-patterns/
- clickhouse-io/
- coding-standards/
- continuous-learning/
- eval-harness/
- frontend-patterns/
- project-guidelines-example/
- security-review/
- strategic-compact/
- tdd-workflow/
- verification-loop/

**Unique to skills/** (DO NOT DELETE):
- convex-crud/

#### Rules (5 files - likely identical)

`.claude/rules/` appears to contain files from `everything-claude-code/rules/`:
- agents.md
- coding-style.md
- git-workflow.md
- hooks.md
- patterns.md
- performance.md
- security.md
- testing.md

---

## DANGER: Do Not Delete

These are core project files that must be preserved.

| File/Directory | Reason |
|----------------|--------|
| `.claude/` | Core configuration directory |
| `.claude/settings.json` | Active hooks configuration |
| `.claude/hooks/` | Custom hook scripts (P0/P1 implementation) |
| `.claude/state/` | Workflow state and checkpoints |
| `CLAUDE.md` | Master project instructions |
| `HANDOFF.md` | Session continuity |
| `docs/amp-guardian/` | Project documentation |
| `scripts/start-claude.*` | Project startup scripts |

---

## Recommended Actions

### Immediate (SAFE)

1. Delete `$CLAUDE_PROJECT_DIR/` (accidental Git Bash copy)
2. Delete `-p/` (empty error directory)

### Decision Required (CAUTION)

Choose one approach for handling duplicates:

**Approach A: Remove everything-claude-code/**
- Delete `everything-claude-code/` folder entirely
- Delete duplicate skills from `skills/` (keep only `convex-crud/`)
- Keep all `.claude/` content

**Approach B: Keep as Reference**
- Keep `everything-claude-code/` as upstream reference
- Accept duplication as intentional

---

## Space Recovery Estimate

| Action | Space Saved |
|--------|-------------|
| Delete `$CLAUDE_PROJECT_DIR/` | ~10 MB |
| Delete `-p/` | 0 MB |
| Delete `everything-claude-code/` (Option A) | ~783 KB |
| Delete duplicate skills (Option A) | ~200 KB |
| **Total (Option A)** | **~11 MB** |

---

## Verification Commands

Before deletion, verify files are truly unused:

```bash
# Check for references to everything-claude-code in settings
grep -r "everything-claude-code" .claude/

# Check for references in CLAUDE.md
grep "everything-claude-code" CLAUDE.md

# Verify $CLAUDE_PROJECT_DIR folder is not symlinked
ls -la '$CLAUDE_PROJECT_DIR'
```

---

*Report generated by /refactor-clean command*
