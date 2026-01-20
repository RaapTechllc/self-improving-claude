# 🚀 Quick Start: Self-Improving Agentic Boilerplate Builder

## What You've Got

A complete self-improving development system that:
- ✅ Plans features with PRPs (one-pass implementation)
- ✅ Implements code following strict standards
- ✅ Validates with automated quality gates
- ✅ **Learns from every mistake and improves itself**
- ✅ Protects against dangerous operations
- ✅ Creates and evolves its own skills

## Core Files

```
📁 Project Root
├── CLAUDE.md                    # Main brain - global rules & self-improvement
├── INITIAL.md                   # Template for feature requests
│
├── 📁 .claude/
│   ├── settings.json            # Hooks configuration
│   │
│   ├── 📁 commands/
│   │   ├── reflect.md           # /reflect - Extract learnings
│   │   ├── generate-prp.md      # /generate-prp - Create implementation plan
│   │   ├── execute-prp.md       # /execute-prp - Build from plan
│   │   └── commit-push-pr.md    # /commit-push-pr - Git workflow
│   │
│   ├── 📁 agents/
│   │   ├── reflection-agent.md  # Self-improvement specialist
│   │   ├── planner-agent.md     # Breaks down requirements
│   │   └── implementation-agent.md  # Writes production code
│   │
│   └── 📁 hooks/
│       ├── damage-control.sh    # Blocks dangerous commands
│       ├── file-protection.sh   # Protects critical files
│       ├── detect-correction.sh # Detects user corrections
│       └── check-reflection.sh  # Reminds to reflect
│
├── 📁 skills/
│   └── convex-crud/             # Example skill
│       └── SKILL.md
│
└── 📁 PRPs/                     # Generated implementation plans
```

## First Steps

### 1. Copy to Your Project
```bash
# Clone or copy these files to your project root
cp -r /path/to/this/setup/* /your/project/
```

### 2. Start a Session
```bash
claude
```

### 3. Your First Feature

**Option A: Quick Implementation**
```
User: "Build user authentication with email/password"
```
Claude will:
1. Generate PRP automatically
2. Execute PIV loop
3. Validate quality
4. Ready for PR

**Option B: Structured Approach**
```
User: "Fill out INITIAL.md for user authentication"
Claude fills the template

User: "/generate-prp INITIAL.md"
Claude creates detailed PRP

User: "/execute-prp PRPs/user-auth.md"
Claude implements feature
```

### 4. End Every Session
```
User: "/reflect"
```
This captures learnings and improves the system.

## Key Commands

| Command | What It Does |
|---------|--------------|
| `/reflect` | Extract learnings, update CLAUDE.md |
| `/generate-prp [feature]` | Create implementation plan |
| `/execute-prp [path]` | Build from PRP |
| `/commit-push-pr` | Commit, push, create PR |

## The Learning Loop

```
You make a correction
        ↓
Hook detects it
        ↓
System flags for learning
        ↓
/reflect extracts pattern
        ↓
CLAUDE.md gets updated
        ↓
Future sessions are smarter
```

## Key Principles

### 1. PIV Loop (Plan → Implement → Validate)
- **Plan**: Generate PRP with full context
- **Implement**: Code each task, validate after each
- **Validate**: Run all quality gates

### 2. 3-Attempt Rule
Same error 3 times?
1. STOP
2. Document
3. Ask for help
4. Update rules

### 3. Self-Improvement
- Every mistake → learning
- Every pattern (3+ uses) → skill
- Every correction → rule update

## Hooks in Action

### Damage Control
```
You: "rm -rf /"
Claude: BLOCKED - Dangerous command
```

### Correction Detection
```
You: "No, use TypeScript not JavaScript"
System: ⚠️ Correction detected. Consider adding rule.
```

### End of Session
```
You: [tries to end]
System: 📝 Found corrections. Run /reflect?
```

## Customization

### Add New Skills
```bash
mkdir skills/my-skill
```
Create `SKILL.md` with:
- Name and description
- Trigger conditions
- Step-by-step process
- Code examples

### Add New Agents
Create `.claude/agents/my-agent.md` with:
- Name and description
- Tools allowed
- Use cases/triggers
- System prompt

### Update Hooks
Edit `.claude/settings.json` to:
- Add new protections
- Modify logging
- Change timeouts

## The Magic Prompt

When Claude makes a mistake:

> "Reflect on this mistake. Abstract and generalize the learning. Write it to CLAUDE.md."

This single sentence triggers:
1. Analysis of what went wrong
2. Pattern extraction
3. Rule generation
4. System improvement

## Success Metrics

After using this system:
- 🎯 Feature completion: 5-10 minutes
- ✅ One-pass success rate: 95%+
- 📊 Test coverage: 80%+
- 🔄 Mistakes repeat: Never (they become rules)

---

**Remember**: You're not just using an AI assistant.
You're **building a system that builds itself better**.

Every session makes the next one smarter. 🧠
