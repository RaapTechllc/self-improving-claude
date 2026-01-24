# PRP: AMP Guardian P2.3 - RLM Integration (Infinite Context)

**Version**: 1.0.0
**Status**: Ready
**Created**: 2026-01-21
**Depends On**: P1 complete, P2.2 recommended (hooks)
**Parallel Safe**: Partially (infrastructure can parallel, rlm-adapter needs infrastructure)

---

## Goal

Implement Recursive Language Model (RLM) integration to enable "infinite context" - allowing Amp-Lite to handle entire codebases beyond the normal context window by treating large text as an external queryable environment.

---

## Success Criteria

- [ ] SQLite Memory DB stores persistent learnings/sessions
- [ ] Vector Embeddings Store enables semantic search
- [ ] RLM Runtime provides sandboxed code execution environment
- [ ] `rlm-adapter` agent manages infinite context interactions
- [ ] `rlm-context` hook syncs codebase to external store
- [ ] Observability Server tracks agent operations
- [ ] Cost Tracker monitors API usage
- [ ] Model can query/navigate codebase without context overflow
- [ ] No regression in P0/P1/P2.1/P2.2 functionality

---

## Architecture

```
┌────────────────────────────────────────────────────────────────────────────┐
│                         RLM Integration Architecture                        │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                            │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                        Main Agent (sonnet/opus)                       │  │
│  │  • Receives user query                                                │  │
│  │  • Decides what context needed                                        │  │
│  │  • Calls rlm-adapter for large context                               │  │
│  └───────────────────────────────────┬──────────────────────────────────┘  │
│                                      │                                      │
│                                      ▼                                      │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                        rlm-adapter Agent                              │  │
│  │  • Query external context store                                       │  │
│  │  • Spawn sub-agents for specific files/sections                      │  │
│  │  • Aggregate and synthesize results                                  │  │
│  │  • Never loads full context into prompt                              │  │
│  └───────────────────────────────────┬──────────────────────────────────┘  │
│                                      │                                      │
│         ┌────────────────────────────┼────────────────────────────┐        │
│         │                            │                            │        │
│         ▼                            ▼                            ▼        │
│  ┌─────────────┐            ┌─────────────────┐           ┌────────────┐  │
│  │ RLM Runtime │            │ Vector Store    │           │ SQLite DB  │  │
│  │             │            │                 │           │            │  │
│  │ • Sandboxed │            │ • Embeddings    │           │ • Sessions │  │
│  │   Python    │            │ • Semantic      │           │ • Learnings│  │
│  │ • Code exec │            │   search        │           │ • Patterns │  │
│  │ • Sub-model │            │ • Similarity    │           │ • Costs    │  │
│  │   spawning  │            │   matching      │           │            │  │
│  └──────┬──────┘            └────────┬────────┘           └─────┬──────┘  │
│         │                            │                          │          │
│         └────────────────────────────┼──────────────────────────┘          │
│                                      │                                      │
│                                      ▼                                      │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                      External Context Store                           │  │
│  │                                                                       │  │
│  │   codebase_text = {                                                   │  │
│  │     "src/index.ts": "...",                                           │  │
│  │     "src/utils/auth.ts": "...",                                      │  │
│  │     ...                                                               │  │
│  │   }                                                                   │  │
│  │                                                                       │  │
│  │   conversation_history = [...]                                        │  │
│  │                                                                       │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                            │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                      Observability Server                             │  │
│  │  • Agent timelines                                                    │  │
│  │  • Token usage                                                        │  │
│  │  • Query patterns                                                     │  │
│  │  • Cost tracking                                                      │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## Research

### External Docs
- MIT RLM Paper (2025): Recursive LM techniques for infinite context
- Prime Intellect RLM Implementation: Reference architecture
- better-sqlite3: Fast SQLite for Node.js
- hnswlib-node / chromadb: Vector embedding stores
- Claude Code Python tool: Sandboxed execution patterns

### Existing Patterns in Codebase
- `.claude/state/memory/` - JSON-based memory (to migrate to SQLite)
- `.claude/hooks/` - Event-driven patterns for rlm-context
- `.claude/agents/` - Agent definition patterns for rlm-adapter

### Dependencies
- **Required**: better-sqlite3 (npm package)
- **Required**: Python 3.9+ (for RLM runtime sandbox)
- **Optional**: hnswlib-node or chromadb (vector embeddings)
- **Optional**: Express.js (observability server)

---

## Task Breakdown

### Phase A: Infrastructure (Effort: XL) - Can Parallel

#### A1: SQLite Memory DB (Effort: L)

| Task | Files Affected | Effort |
|------|----------------|--------|
| A1.1 Design SQLite schema | `docs/amp-guardian/12-sqlite-schema.md` | M |
| A1.2 Create migration from JSON | `.claude/scripts/migrate-to-sqlite.js` | M |
| A1.3 Implement DB wrapper | `.claude/lib/memory-db.js` | L |
| A1.4 Update memory hooks to use SQLite | `.claude/hooks/memory-write.sh` | M |

#### A2: Vector Embeddings Store (Effort: L)

| Task | Files Affected | Effort |
|------|----------------|--------|
| A2.1 Design embedding schema | `docs/amp-guardian/13-vector-schema.md` | M |
| A2.2 Set up embedding generation | `.claude/lib/embeddings.js` | L |
| A2.3 Implement similarity search | `.claude/lib/vector-search.js` | M |
| A2.4 Index existing learnings | `.claude/scripts/index-learnings.js` | M |

#### A3: Observability Server (Effort: L)

| Task | Files Affected | Effort |
|------|----------------|--------|
| A3.1 Design observability schema | `docs/amp-guardian/14-observability-spec.md` | S |
| A3.2 Create Express server | `.claude/server/observability.js` | M |
| A3.3 Add agent event logging | `.claude/lib/agent-logger.js` | M |
| A3.4 Create dashboard UI (optional) | `.claude/server/public/dashboard.html` | L |

#### A4: Cost Tracker (Effort: M)

| Task | Files Affected | Effort |
|------|----------------|--------|
| A4.1 Design cost tracking schema | (within SQLite schema) | S |
| A4.2 Implement token counting | `.claude/lib/cost-tracker.js` | M |
| A4.3 Add budget warnings | `.claude/hooks/cost-warning.sh` | S |

### Phase B: RLM Core (Effort: XL) - Sequential

#### B1: RLM Runtime (Effort: XL)

| Task | Files Affected | Effort |
|------|----------------|--------|
| B1.1 Design runtime architecture | `docs/amp-guardian/15-rlm-runtime-spec.md` | L |
| B1.2 Create Python sandbox | `.claude/runtime/sandbox.py` | L |
| B1.3 Implement codebase loading | `.claude/runtime/codebase_loader.py` | M |
| B1.4 Create sub-model spawning | `.claude/runtime/sub_agent.py` | L |
| B1.5 Implement tool interface | `.claude/runtime/tools.py` | M |
| B1.6 Add security constraints | `.claude/runtime/security.py` | M |

#### B2: rlm-adapter Agent (Effort: L)

| Task | Files Affected | Effort |
|------|----------------|--------|
| B2.1 Create rlm-adapter agent | `.claude/agents/rlm-adapter.md` | L |
| B2.2 Define query patterns | (within agent) | M |
| B2.3 Implement result synthesis | (within agent) | M |
| B2.4 Add recursion controls | (within agent) | M |

#### B3: rlm-context Hook (Effort: M)

| Task | Files Affected | Effort |
|------|----------------|--------|
| B3.1 Create rlm-context hook | `.claude/hooks/rlm-context.sh` | M |
| B3.2 Implement codebase sync | (within hook) | M |
| B3.3 Add change detection | (within hook) | S |
| B3.4 Register in settings.json | `.claude/settings.json` | S |

### Phase C: Integration & Testing (Effort: L)

| Task | Files Affected | Effort |
|------|----------------|--------|
| C1 Update CLAUDE.md | `CLAUDE.md` | M |
| C2 Create usage documentation | `docs/amp-guardian/16-rlm-usage.md` | M |
| C3 E2E test: small repo query | (manual test) | M |
| C4 E2E test: large repo query | (manual test) | L |
| C5 E2E test: multi-file synthesis | (manual test) | L |
| C6 Performance benchmarking | (manual test) | M |
| C7 Regression test all P0/P1/P2.x | (manual test) | M |

---

## Component Specifications

### SQLite Schema

```sql
-- Learnings table (migrated from JSON)
CREATE TABLE learnings (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    session_id TEXT,
    context TEXT,
    learning TEXT NOT NULL,
    rule_added TEXT,
    tags TEXT, -- JSON array
    embedding BLOB -- Vector embedding for similarity search
);

-- Sessions table
CREATE TABLE sessions (
    id TEXT PRIMARY KEY,
    started_at DATETIME NOT NULL,
    ended_at DATETIME,
    goal TEXT,
    outcome TEXT,
    learnings_generated INTEGER DEFAULT 0,
    tokens_used INTEGER DEFAULT 0,
    cost_usd REAL DEFAULT 0
);

-- Patterns table
CREATE TABLE patterns (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    uses INTEGER DEFAULT 0,
    last_used DATETIME,
    success_rate REAL DEFAULT 0,
    description TEXT
);

-- Cost tracking
CREATE TABLE costs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    session_id TEXT,
    agent TEXT,
    model TEXT,
    input_tokens INTEGER,
    output_tokens INTEGER,
    cost_usd REAL,
    FOREIGN KEY (session_id) REFERENCES sessions(id)
);

-- Codebase index (for RLM)
CREATE TABLE codebase_index (
    file_path TEXT PRIMARY KEY,
    content_hash TEXT,
    last_indexed DATETIME,
    embedding BLOB,
    summary TEXT
);

-- Indexes
CREATE INDEX idx_learnings_tags ON learnings(tags);
CREATE INDEX idx_learnings_session ON learnings(session_id);
CREATE INDEX idx_costs_session ON costs(session_id);
CREATE INDEX idx_codebase_hash ON codebase_index(content_hash);
```

### rlm-adapter Agent

```yaml
name: rlm-adapter
description: Manages infinite context via RLM techniques
tools: Read, Grep, Glob, Bash, Task
use-when: Large codebase queries, cross-file analysis, context overflow
model: sonnet

system_prompt: |
  You are the RLM Adapter, responsible for:
  1. Querying the external codebase store
  2. Spawning focused sub-agents for specific files
  3. Synthesizing results from multiple sources
  4. Never loading full codebase into context

  Process:
  1. Analyze the query to determine what context is needed
  2. Use semantic search to find relevant files
  3. For each relevant file, spawn a sub-agent to analyze it
  4. Aggregate findings into coherent response
  5. Track token usage and costs

  Tools Available:
  - codebase_search(query) - Semantic search across codebase
  - file_read(path, start_line, end_line) - Read file slice
  - spawn_sub_agent(file_path, question) - Ask focused question about file
  - aggregate_results(results) - Synthesize multiple findings

  Rules:
  - NEVER read entire large files into context
  - Prefer semantic search over brute-force reading
  - Limit recursion depth to 3 levels
  - Report cost estimates before expensive operations
  - Cache frequently accessed file summaries

  Output Format:
  ## Query Analysis
  [What context is needed]

  ## Search Results
  [Relevant files found]

  ## Findings
  [Synthesized answer from sub-agents]

  ## Cost Report
  - Files analyzed: X
  - Sub-agents spawned: Y
  - Estimated tokens: Z
```

### RLM Runtime (Python Sandbox)

```python
# .claude/runtime/sandbox.py
"""
Sandboxed Python runtime for RLM operations.
Provides safe code execution with limited capabilities.
"""

import os
import json
from pathlib import Path
from typing import Dict, List, Optional

# Allowed modules (whitelist)
ALLOWED_MODULES = {
    'json', 're', 'collections', 'itertools',
    'functools', 'string', 'textwrap'
}

class CodebaseStore:
    """External store for codebase content."""

    def __init__(self, project_dir: str):
        self.project_dir = Path(project_dir)
        self.files: Dict[str, str] = {}
        self.index: Dict[str, dict] = {}

    def load(self, extensions: List[str] = None):
        """Load codebase into memory."""
        extensions = extensions or ['.ts', '.tsx', '.js', '.jsx', '.py', '.md']
        for ext in extensions:
            for file_path in self.project_dir.rglob(f'*{ext}'):
                if self._should_include(file_path):
                    rel_path = str(file_path.relative_to(self.project_dir))
                    self.files[rel_path] = file_path.read_text(errors='ignore')

    def _should_include(self, path: Path) -> bool:
        """Check if file should be indexed."""
        exclude = ['node_modules', '.git', 'dist', 'build', '__pycache__']
        return not any(ex in path.parts for ex in exclude)

    def search(self, query: str, limit: int = 10) -> List[str]:
        """Search for files matching query."""
        results = []
        for path, content in self.files.items():
            if query.lower() in content.lower() or query.lower() in path.lower():
                results.append(path)
                if len(results) >= limit:
                    break
        return results

    def read_slice(self, path: str, start: int = 0, end: int = None) -> str:
        """Read a slice of a file."""
        if path not in self.files:
            return f"File not found: {path}"
        lines = self.files[path].split('\n')
        end = end or len(lines)
        return '\n'.join(lines[start:end])


class SubAgentSpawner:
    """Spawns focused sub-agents for specific queries."""

    def __init__(self, model: str = "haiku"):
        self.model = model
        self.spawned_count = 0

    def spawn(self, file_content: str, question: str) -> str:
        """
        Spawn a sub-agent to answer a question about file content.
        Returns the sub-agent's response.
        """
        self.spawned_count += 1
        # In real implementation, this calls Claude API
        # For now, return placeholder
        return f"[Sub-agent analyzing: {question[:50]}...]"


# Main interface for RLM operations
def create_rlm_context(project_dir: str) -> dict:
    """Create RLM context for a project."""
    store = CodebaseStore(project_dir)
    store.load()

    return {
        'store': store,
        'spawner': SubAgentSpawner(),
        'stats': {
            'files_loaded': len(store.files),
            'total_chars': sum(len(c) for c in store.files.values())
        }
    }
```

---

## Validation Commands

```bash
# Check infrastructure
ls -la .claude/lib/
ls -la .claude/runtime/
ls -la .claude/server/

# Test SQLite
sqlite3 .claude/state/memory.db ".tables"
sqlite3 .claude/state/memory.db "SELECT COUNT(*) FROM learnings"

# Test RLM runtime
cd .claude/runtime && python -c "from sandbox import create_rlm_context; print(create_rlm_context('.'))"

# Test rlm-adapter
# (Invoke via /team or direct agent call)

# Performance benchmark
time python .claude/runtime/benchmark.py

# Regression tests
bash .claude/hooks/guardian-check.sh
cat .claude/state/memory/learnings.json  # JSON still works as fallback
```

---

## Test Plan

### Infrastructure Tests

| Test | Expected | Actual |
|------|----------|--------|
| SQLite migration from JSON | All data preserved | |
| Vector embedding generation | Embeddings created | |
| Similarity search | Relevant results returned | |
| Observability logging | Events recorded | |
| Cost tracking | Tokens counted correctly | |

### RLM Core Tests

| Test | Expected | Actual |
|------|----------|--------|
| Codebase loads into store | All files indexed | |
| Semantic search works | Relevant files found | |
| Sub-agent spawning | Responses returned | |
| Recursion limits enforced | Max depth respected | |
| rlm-adapter synthesizes | Coherent answer | |

### Integration Tests

| Test | Expected | Actual |
|------|----------|--------|
| Query small repo (< 100 files) | Fast, accurate | |
| Query medium repo (100-1000 files) | Reasonable time | |
| Query large repo (1000+ files) | Completes without overflow | |
| Multi-file refactor suggestion | Correct files identified | |
| Cost stays within budget | Warnings if exceeded | |

### Regression Tests

| Test | Expected | Actual |
|------|----------|--------|
| P0: Guardian nudges | Still work | |
| P0: /handoff | Still generates | |
| P1: /team | Still spawns agents | |
| P1: /checkpoint | Still saves/restores | |
| P2.1: architect-agent | Still designs | |
| P2.2: auto-format | Still formats | |

---

## Risk Mitigation

### High Risks

1. **RLM Runtime Security**
   - Mitigation: Strict sandboxing, module whitelist, no filesystem writes
   - Fallback: Disable RLM, use standard context

2. **Performance Degradation**
   - Mitigation: Caching, lazy loading, query optimization
   - Fallback: Limit to smaller repos, increase thresholds

3. **Cost Explosion**
   - Mitigation: Hard budget limits, cost warnings, efficient sub-agents
   - Fallback: Cap sub-agent spawns, use cheaper models

### Medium Risks

1. **Vector Store Complexity**
   - Mitigation: Start with simple keyword search, add vectors incrementally
   - Fallback: Use Grep-based search only

2. **Cross-Platform Issues**
   - Mitigation: Python 3.9+ only, no native dependencies
   - Fallback: Node.js-only implementation

---

## Rollback Plan

If RLM causes issues:

1. **Immediate**: Disable rlm-context hook
   ```bash
   mv .claude/hooks/rlm-context.sh .claude/hooks/rlm-context.sh.disabled
   ```

2. **Agent disable**: Rename rlm-adapter
   ```bash
   mv .claude/agents/rlm-adapter.md .claude/agents/rlm-adapter.md.disabled
   ```

3. **Full rollback**: Remove P2.3 infrastructure
   ```bash
   rm -rf .claude/runtime/
   rm -rf .claude/server/
   rm -f .claude/lib/embeddings.js
   rm -f .claude/lib/vector-search.js
   # Keep SQLite as it's useful standalone
   ```

4. **Verify P2.2 still works**:
   ```bash
   bash .claude/hooks/auto-format.sh
   bash .claude/hooks/memory-injection.sh
   ```

---

## Confidence Score: 6/10

**Rationale**:
- RLM is cutting-edge, limited production examples
- Infrastructure components are well-understood
- Python sandbox adds complexity
- Vector embeddings may need iteration
- Cost control is critical and unproven

**Risks**:
1. RLM research is evolving - may need architecture changes
2. Performance at scale is unknown
3. Cost control requires real-world tuning
4. Cross-platform Python sandboxing is tricky

**Recommendations**:
1. Start with SQLite + simple keyword search
2. Add vectors after basic RLM works
3. Extensive benchmarking before production
4. Consider phased rollout with feature flags

---

## Build Sequence

```
P2.3 Implementation Sequence
==============================

Month 1: Infrastructure (Parallel)
├── Week 1-2: SQLite Memory DB (A1)
├── Week 1-2: Observability Server (A3) [parallel]
├── Week 2-3: Vector Embeddings (A2)
└── Week 3: Cost Tracker (A4)

Month 2: RLM Core (Sequential)
├── Week 1-2: RLM Runtime design + sandbox (B1.1-B1.2)
├── Week 2-3: Codebase loading + sub-agents (B1.3-B1.4)
├── Week 3: Tool interface + security (B1.5-B1.6)
└── Week 4: rlm-adapter agent (B2)

Month 3: Integration & Polish
├── Week 1: rlm-context hook (B3)
├── Week 1-2: Integration testing (C1-C5)
├── Week 2-3: Performance benchmarking (C6)
├── Week 3-4: Regression testing + docs (C7)
└── Week 4: Production hardening
```

---

*Generated for AMP Guardian Phase 2.3*
*Depends on: 06-prp-amp-guardian-p1.md (VERIFIED), 10-prp-hooks-completion.md (RECOMMENDED)*
