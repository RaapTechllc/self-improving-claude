# Memory Layer Specification

**Version**: 1.0.0
**Status**: Implementation
**Created**: 2026-01-20
**Depends On**: P1 Layer 3 (Checkpoint System)

---

## Purpose

The memory layer enables **persistent learning across sessions**:

1. **Learnings** - Corrections, discoveries, and rules extracted via `/reflect`
2. **Patterns** - Reusable code patterns and their success rates
3. **Sessions** - Historical session summaries for context
4. **Corrections** - Raw correction events for analysis

---

## Architecture

```
.claude/state/memory/
├── learnings.json       # Extracted learnings from /reflect
├── patterns.json        # Skill/pattern usage tracking
├── sessions.json        # Session history summaries
└── corrections.log      # Raw correction events (append-only)

~/.claude/logs/
├── session-YYYY-MM-DD-N.log   # Individual session logs
└── corrections.log            # Global corrections across projects
```

---

## Schema Definitions

### learnings.json

Stores abstracted learnings from `/reflect` sessions.

```json
{
  "version": "1.0.0",
  "last_updated": "2026-01-20T15:00:00Z",
  "learnings": [
    {
      "id": "learn_001",
      "created_at": "2026-01-20T12:00:00Z",
      "type": "correction|discovery|rule|pattern",
      "source": {
        "session_id": "sess_abc123",
        "trigger": "user_correction|test_failure|reflection",
        "original_text": "no, use zod for validation"
      },
      "learning": {
        "title": "Use Zod for Form Validation",
        "description": "Always use zod schemas for form validation instead of manual checks",
        "category": "forms|auth|api|testing|git|general",
        "confidence": 0.9
      },
      "application": {
        "rule_added": "CLAUDE.md:PART10",
        "skill_updated": "shadcn-forms",
        "hook_created": null
      },
      "tags": ["forms", "validation", "zod", "typescript"],
      "times_applied": 5,
      "last_applied": "2026-01-20T14:00:00Z"
    }
  ]
}
```

### patterns.json

Tracks skill and pattern usage for optimization.

```json
{
  "version": "1.0.0",
  "last_updated": "2026-01-20T15:00:00Z",
  "patterns": [
    {
      "id": "pattern_001",
      "name": "convex-crud",
      "type": "skill|snippet|workflow",
      "description": "CRUD operations with Convex database",
      "usage": {
        "total_uses": 12,
        "successful": 11,
        "failed": 1,
        "success_rate": 0.917
      },
      "last_used": "2026-01-20T14:00:00Z",
      "avg_duration_ms": 45000,
      "common_contexts": ["database", "api", "backend"],
      "improvements": [
        {
          "date": "2026-01-19",
          "change": "Added soft delete support",
          "impact": "reduced errors by 20%"
        }
      ]
    }
  ]
}
```

### sessions.json

Stores session summaries for historical context.

```json
{
  "version": "1.0.0",
  "sessions": [
    {
      "id": "sess_abc123",
      "project": "self-improving-claude",
      "started_at": "2026-01-20T10:00:00Z",
      "ended_at": "2026-01-20T12:30:00Z",
      "duration_ms": 9000000,
      "summary": {
        "goal": "Implement P1 Layer 3 checkpoint system",
        "outcome": "success|partial|failed|abandoned",
        "tasks_completed": 4,
        "tasks_total": 4,
        "files_changed": 14,
        "commits": 1
      },
      "metrics": {
        "exchanges": 15,
        "tool_calls": 42,
        "errors_encountered": 2,
        "errors_resolved": 2
      },
      "learnings_generated": ["learn_001", "learn_002"],
      "corrections_received": 1,
      "handoff_generated": true,
      "reflection_run": true
    }
  ]
}
```

### corrections.log

Append-only log of raw correction events (for analysis).

```
# Format: ISO_TIMESTAMP|SESSION_ID|PATTERN_MATCHED|RAW_TEXT
2026-01-20T12:15:00Z|sess_abc123|no_use_x|no, use zod for validation
2026-01-20T14:30:00Z|sess_abc123|thats_wrong|that's wrong, the file is in src/
2026-01-20T15:00:00Z|sess_def456|dont_do|don't do that, it breaks the build
```

---

## Operations

### Write Learning

Called by `/reflect` when extracting learnings.

```bash
# Input: JSON learning object via stdin
# Output: Learning ID

echo '{"type":"correction","learning":{"title":"..."}}' | \
  bash .claude/hooks/memory-write.sh learning
```

**Process**:
1. Read existing learnings.json
2. Generate unique ID: `learn_$(date +%s)`
3. Add timestamps
4. Append to learnings array
5. Write back to file
6. Return learning ID

### Query Learnings

Search learnings by category, tag, or text.

```bash
# By category
/memory search --category=forms

# By tag
/memory search --tag=validation

# By text
/memory search "zod validation"

# Recent
/memory recent --limit=10
```

### Record Pattern Usage

Called when a skill is invoked.

```bash
# Record successful use
bash .claude/hooks/memory-write.sh pattern convex-crud success 45000

# Record failure
bash .claude/hooks/memory-write.sh pattern convex-crud failure 0
```

### Log Correction

Called by `detect-correction.sh` hook.

```bash
# Append to corrections.log
echo "2026-01-20T12:15:00Z|sess_abc|no_use_x|raw text" >> \
  .claude/state/memory/corrections.log
```

### Aggregate Session

Called at session end to summarize.

```bash
bash .claude/hooks/session-log-aggregate.sh
```

---

## /memory Command

### Usage

```
/memory                      # Show memory stats overview
/memory search <query>       # Search learnings
/memory recent [--limit=N]   # Show recent learnings
/memory patterns             # Show pattern usage stats
/memory sessions [--limit=N] # Show session history
/memory export               # Export all memory as JSON
/memory prune [--before=DATE] # Remove old entries
```

### Output Examples

#### /memory (Overview)

```markdown
## 🧠 Memory Overview

### Learnings
- **Total**: 24 learnings stored
- **By Type**: 12 corrections, 8 discoveries, 4 rules
- **Top Categories**: forms (8), api (6), testing (5)

### Patterns
- **Total**: 8 patterns tracked
- **Most Used**: convex-crud (12 uses, 92% success)
- **Recently Added**: checkpoint-save (2 uses)

### Sessions
- **Total**: 15 sessions recorded
- **This Week**: 5 sessions, 18 learnings generated
- **Avg Duration**: 1.5 hours

### Quick Actions
- `/memory search <query>` - Find specific learnings
- `/memory recent` - Show latest learnings
- `/memory patterns` - View pattern statistics
```

#### /memory search "validation"

```markdown
## 🔍 Search Results: "validation"

Found 3 learnings:

### 1. Use Zod for Form Validation
**ID**: learn_001 | **Type**: correction | **Confidence**: 90%
**Created**: 2026-01-20 | **Applied**: 5 times

> Always use zod schemas for form validation instead of manual checks

**Tags**: forms, validation, zod, typescript
**Rule Added**: CLAUDE.md:PART10

---

### 2. Validate API Inputs at Boundary
**ID**: learn_008 | **Type**: discovery | **Confidence**: 85%
...
```

#### /memory patterns

```markdown
## 📊 Pattern Statistics

| Pattern | Uses | Success | Avg Time | Last Used |
|---------|------|---------|----------|-----------|
| convex-crud | 12 | 92% | 45s | 2h ago |
| shadcn-forms | 8 | 88% | 60s | 1d ago |
| clerk-auth | 5 | 100% | 30s | 3d ago |
| checkpoint-save | 2 | 100% | 5s | 10m ago |

### Recommendations
- **convex-crud**: 1 failure on 2026-01-18, consider reviewing
- **shadcn-forms**: Success rate dropped 5% this week
```

---

## Integration Points

### With /reflect

When `/reflect` extracts a learning:
1. Generate learning object
2. Call memory-write to store
3. Update patterns.json if skill improved
4. Log to session summary

### With detect-correction.sh

When correction detected:
1. Append to corrections.log
2. Flag session for reflection
3. Increment session correction count

### With Session Hooks

**SessionStart**:
- Create new session entry in sessions.json
- Initialize session metrics

**SessionEnd / PreCompact**:
- Run session-log-aggregate.sh
- Calculate session summary
- Update sessions.json

### With Skills

When a skill is used:
1. Record pattern usage start
2. On completion, record success/failure + duration
3. Update patterns.json

---

## File Locations

```
Project-specific memory:
.claude/state/memory/
├── learnings.json    # Project learnings
├── patterns.json     # Pattern usage
├── sessions.json     # Session history
└── corrections.log   # Raw corrections

Global memory (cross-project):
~/.claude/memory/
├── global-learnings.json   # Universal learnings
├── global-patterns.json    # Cross-project patterns
└── diary/                  # Session diaries
    └── YYYY-MM-DD-session-N.md
```

---

## Initialization

Create memory structure:

```bash
mkdir -p .claude/state/memory
mkdir -p ~/.claude/memory/diary

# Initialize empty files
echo '{"version":"1.0.0","last_updated":null,"learnings":[]}' > \
  .claude/state/memory/learnings.json

echo '{"version":"1.0.0","last_updated":null,"patterns":[]}' > \
  .claude/state/memory/patterns.json

echo '{"version":"1.0.0","sessions":[]}' > \
  .claude/state/memory/sessions.json

touch .claude/state/memory/corrections.log
```

---

## Retention Policy

| Data Type | Project Retention | Global Retention |
|-----------|-------------------|------------------|
| Learnings | Forever | Forever |
| Patterns | Forever | Forever |
| Sessions | 90 days | 30 days |
| Corrections | 30 days | 7 days |

**Pruning**: Run `/memory prune` to clean old entries.

---

## Privacy & Security

- Memory files are **gitignored** by default
- No secrets or credentials stored
- Corrections may contain user text - treat as sensitive
- Export sanitizes personal identifiers

---

## Future Enhancements (P2+)

1. **SQLite Backend** - Replace JSON with SQLite for scale
2. **Embeddings** - Vector similarity search for learnings
3. **Cross-Project Sync** - Share learnings between projects
4. **Analytics Dashboard** - Visualize learning trends
5. **Auto-Suggestions** - Proactively suggest relevant learnings

---

*Specification for AMP Guardian P1 Layer 4*
