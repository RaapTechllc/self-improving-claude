---
name: memory
description: Query and manage the persistent memory layer (learnings, patterns, sessions)
allowed-tools: Read, Bash, Grep, Glob
user-invocable: true
---

# Memory Command

Access and manage the persistent memory layer for learnings, patterns, and session history.

## Usage

```
/memory                       # Show memory overview
/memory search <query>        # Search learnings by text
/memory recent [--limit=N]    # Show recent learnings (default: 10)
/memory patterns              # Show pattern usage statistics
/memory sessions [--limit=N]  # Show session history (default: 5)
/memory add <learning>        # Manually add a learning
/memory export                # Export all memory as JSON
/memory stats                 # Detailed statistics
```

## Operations

### /memory (Overview)

Display a summary of all memory contents.

**Read files**:
```bash
cat .claude/state/memory/learnings.json
cat .claude/state/memory/patterns.json
cat .claude/state/memory/sessions.json
wc -l .claude/state/memory/corrections.log
```

**Output format**:
```markdown
## 🧠 Memory Overview

### Learnings
- **Total**: {count} learnings stored
- **By Type**: {corrections} corrections, {discoveries} discoveries, {rules} rules
- **Categories**: {top_categories}
- **Last Added**: {last_learning_date}

### Patterns
- **Total**: {count} patterns tracked
- **Most Used**: {top_pattern} ({uses} uses, {success_rate}% success)
- **Recently Active**: {recent_patterns}

### Sessions
- **Total**: {count} sessions recorded
- **This Week**: {week_count} sessions
- **Success Rate**: {success_rate}%

### Corrections Log
- **Total Entries**: {correction_count}
- **Recent**: {recent_correction_count} in last 7 days

### Quick Actions
- `/memory search <query>` - Find specific learnings
- `/memory recent` - View latest learnings
- `/memory patterns` - Pattern usage stats
- `/memory sessions` - Session history
```

### /memory search <query>

Search learnings by text content.

**Process**:
1. Read learnings.json
2. Search title, description, and tags
3. Rank by relevance
4. Display matching learnings

**Search locations**:
- `learning.title`
- `learning.description`
- `tags[]`
- `source.original_text`

**Output format**:
```markdown
## 🔍 Search Results: "{query}"

Found {count} learnings:

### 1. {learning.title}
**ID**: {id} | **Type**: {type} | **Confidence**: {confidence}%
**Created**: {date} | **Applied**: {times_applied} times

> {learning.description}

**Tags**: {tags}
**Rule Added**: {application.rule_added}

---

### 2. {learning.title}
...
```

### /memory recent [--limit=N]

Show most recent learnings.

**Process**:
1. Read learnings.json
2. Sort by created_at descending
3. Take first N entries (default: 10)
4. Display formatted list

**Output format**:
```markdown
## 📝 Recent Learnings

| # | Date | Type | Title | Applied |
|---|------|------|-------|---------|
| 1 | 2026-01-20 | correction | Use Zod for validation | 5x |
| 2 | 2026-01-19 | discovery | Prefer named exports | 3x |
| 3 | 2026-01-19 | rule | Never use any type | 8x |
...

**Total**: {total_count} learnings | Showing: {limit}

View details: `/memory search "{title}"`
```

### /memory patterns

Show pattern/skill usage statistics.

**Process**:
1. Read patterns.json
2. Calculate success rates
3. Sort by usage count
4. Display statistics table

**Output format**:
```markdown
## 📊 Pattern Statistics

| Pattern | Uses | Success | Failures | Rate | Avg Time | Last Used |
|---------|------|---------|----------|------|----------|-----------|
| convex-crud | 12 | 11 | 1 | 92% | 45s | 2h ago |
| shadcn-forms | 8 | 7 | 1 | 88% | 60s | 1d ago |
| clerk-auth | 5 | 5 | 0 | 100% | 30s | 3d ago |
| checkpoint-save | 2 | 2 | 0 | 100% | 5s | 10m ago |

### Insights
- **Most Reliable**: clerk-auth (100% success)
- **Most Used**: convex-crud (12 uses)
- **Needs Review**: shadcn-forms (dropped 5% this week)

### Pattern Details
Use `/memory pattern <name>` for detailed history
```

### /memory sessions [--limit=N]

Show session history.

**Process**:
1. Read sessions.json
2. Sort by ended_at descending
3. Take first N entries (default: 5)
4. Display summary table

**Output format**:
```markdown
## 📅 Session History

| Date | Goal | Outcome | Exchanges | Files | Commits |
|------|------|---------|-----------|-------|---------|
| 2026-01-20 | P1 Layer 4 Memory | success | 15 | 8 | 1 |
| 2026-01-20 | P1 Layer 3 Checkpoint | success | 12 | 14 | 1 |
| 2026-01-19 | P1 Layer 2 /team | success | 20 | 6 | 1 |
| 2026-01-19 | P0 Implementation | success | 45 | 25 | 3 |
| 2026-01-18 | Initial Setup | partial | 10 | 5 | 1 |

### Summary
- **Total Sessions**: {count}
- **Success Rate**: {success_rate}%
- **Avg Exchanges**: {avg_exchanges}
- **Avg Duration**: {avg_duration}

### Corrections by Session
- 2026-01-20: 1 correction → 1 learning generated
- 2026-01-19: 3 corrections → 2 learnings generated
```

### /memory add <learning>

Manually add a learning to memory.

**Process**:
1. Parse learning description
2. Prompt for type (correction/discovery/rule)
3. Prompt for category
4. Prompt for tags
5. Write to learnings.json via memory-write.sh

**Interactive flow**:
```markdown
## ➕ Add Learning

**Description**: {user_provided_text}

### Classify this learning:

**Type**:
1. correction - Something that was wrong
2. discovery - Something new learned
3. rule - A rule to always follow

**Category**:
1. forms
2. api
3. testing
4. git
5. typescript
6. general

**Tags** (comma-separated):
>

### Confirm

```json
{
  "type": "correction",
  "learning": {
    "title": "{generated_title}",
    "description": "{user_provided_text}",
    "category": "forms"
  },
  "tags": ["validation", "zod"]
}
```

Add this learning? [Yes/No]
```

### /memory export

Export all memory as a single JSON file.

**Process**:
1. Read all memory files
2. Combine into single object
3. Output as formatted JSON

**Output**:
```json
{
  "exported_at": "2026-01-20T15:00:00Z",
  "project": "self-improving-claude",
  "learnings": [...],
  "patterns": [...],
  "sessions": [...],
  "corrections_count": 15
}
```

### /memory stats

Show detailed statistics and analytics.

**Output format**:
```markdown
## 📈 Memory Statistics

### Learnings Analytics
- **Total**: 24 learnings
- **By Type**:
  - Corrections: 12 (50%)
  - Discoveries: 8 (33%)
  - Rules: 4 (17%)
- **By Category**:
  - forms: 8 (33%)
  - api: 6 (25%)
  - testing: 5 (21%)
  - other: 5 (21%)
- **Application Rate**: 85% applied at least once
- **Avg Applications**: 3.2 per learning

### Pattern Analytics
- **Total Patterns**: 8
- **Total Invocations**: 45
- **Overall Success Rate**: 91%
- **Avg Duration**: 42s
- **Most Improved**: convex-crud (+15% this month)

### Session Analytics
- **Total Sessions**: 15
- **This Week**: 5 sessions
- **Success Rate**: 87%
- **Avg Session Length**: 1.5 hours
- **Learnings per Session**: 1.6 avg

### Correction Analytics
- **Total Corrections**: 28
- **Converted to Learnings**: 24 (86%)
- **Common Patterns**:
  - "no, use X" → 40%
  - "that's wrong" → 25%
  - "don't do" → 20%
```

## File Locations

```
.claude/state/memory/
├── learnings.json    # Extracted learnings
├── patterns.json     # Pattern usage tracking
├── sessions.json     # Session history
└── corrections.log   # Raw correction events
```

## Integration

### With /reflect
- `/reflect` generates learnings → stored via this system
- Can query existing learnings to avoid duplicates

### With Skills
- Pattern usage auto-tracked when skills invoked
- Success/failure rates inform skill improvements

### With detect-correction.sh
- Corrections logged to corrections.log
- Queryable via `/memory corrections`

## Examples

### Find validation-related learnings
```
/memory search validation
```

### Check pattern health
```
/memory patterns
# See if any patterns have dropping success rates
```

### Review session productivity
```
/memory sessions --limit=10
# See outcome trends over time
```

### Export for backup
```
/memory export > memory-backup-2026-01-20.json
```
