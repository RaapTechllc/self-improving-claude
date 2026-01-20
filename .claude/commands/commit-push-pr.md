---
name: commit-push-pr
description: Full git workflow - commit all changes, push to branch, and create PR. Use after completing a feature or task.
allowed-tools: Bash
user-invocable: true
---

# Git Workflow Automation

Commit changes, push branch, and create PR in one command.

## Prerequisites
- `gh` CLI installed and authenticated
- Git repository initialized
- Changes staged or unstaged

## Process

### Step 1: Check Status
```bash
git status --porcelain
```

If no changes:
- Inform user "No changes to commit"
- Exit

### Step 2: Stage All Changes
```bash
git add -A
```

### Step 3: Generate Commit Message

Analyze the diff to generate a conventional commit message:
```bash
git diff --cached --stat
```

Format:
```
type(scope): short description

- Detail 1
- Detail 2
- Detail 3
```

**Types**:
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation only
- `style`: Formatting (no code change)
- `refactor`: Code change that neither fixes bug nor adds feature
- `test`: Adding or fixing tests
- `chore`: Maintenance tasks

**Rules**:
- Subject line max 72 characters
- Use imperative mood ("add" not "added")
- No period at end of subject
- Body explains what and why, not how

### Step 4: Commit
```bash
git commit -m "[generated message]"
```

### Step 5: Get Branch Name
```bash
BRANCH=$(git branch --show-current)
```

### Step 6: Push
```bash
git push -u origin "$BRANCH"
```

If push fails (new branch):
```bash
git push --set-upstream origin "$BRANCH"
```

### Step 7: Create PR
```bash
gh pr create --fill
```

Options:
- `--fill`: Auto-fill title and body from commits
- `--draft`: Create as draft PR (add if WIP)

### Step 8: Output

```markdown
## Git Workflow Complete

### Commit
- Hash: [commit hash]
- Message: [commit message]

### Push
- Branch: [branch name]
- Remote: origin

### Pull Request
- URL: [PR URL]
- Status: [Open/Draft]

### Next Steps
- Wait for CI checks
- Request review
- Address feedback
```

## Error Handling

### No Git Repository
```
Error: Not a git repository. Run 'git init' first.
```

### No GitHub CLI
```
Error: 'gh' not found. Install with: brew install gh
```

### Not Authenticated
```
Error: Not authenticated. Run: gh auth login
```

### Push Rejected
```
Error: Push rejected. Likely needs rebase:
  git pull --rebase origin main
  git push
```

## Safety Checks

Before committing, verify:
- No `console.log` statements (unless intended)
- No hardcoded secrets
- Tests pass (if applicable)
- TypeScript compiles

If any check fails, warn but allow user to proceed.
