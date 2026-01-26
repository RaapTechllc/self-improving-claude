---
name: vercel-deploy
description: |
  Deploy applications and websites to Vercel instantly with framework auto-detection.
  USE WHEN: Deploying to Vercel, getting preview URLs, shipping to production.
  TRIGGERS: "deploy to vercel", "get preview url", "ship it", "deploy this", "vercel deploy"
allowed-tools: Bash, Read, Glob
user-invocable: true
source: vercel-labs/agent-skills
---

# Vercel Deploy

Deploy applications to Vercel instantly without authentication. Returns a live preview URL and a claimable URL for account transfer.

## When to Use

- Deploying a project to get a preview URL
- Shipping a feature for review
- Creating a shareable demo
- Quick deployment without Vercel CLI setup

## Prerequisites

- Project with `package.json` (for framework detection)
- Or static files (HTML, CSS, JS)
- Network access to `*.vercel.com`

## Deployment Process

### Step 1: Prepare Project

Ensure your project is ready:
```bash
# Check for package.json
ls package.json

# Ensure dependencies are listed
cat package.json | grep -A 20 '"dependencies"'

# Build locally first to catch errors
npm run build
```

### Step 2: Deploy

**Option A: Using Vercel CLI (Recommended)**
```bash
# Install Vercel CLI if needed
npm i -g vercel

# Deploy (will prompt for login first time)
vercel

# Deploy to production
vercel --prod
```

**Option B: Using Git Integration**
1. Push to GitHub/GitLab/Bitbucket
2. Connect repo in Vercel dashboard
3. Auto-deploys on every push

**Option C: Manual Upload**
```bash
# Create deployment package
tar -czf deploy.tgz --exclude=node_modules --exclude=.git .

# Upload via Vercel API or dashboard
```

## Framework Detection

Vercel automatically detects 40+ frameworks from `package.json`:

| Category | Frameworks |
|----------|------------|
| React | Next.js, Gatsby, Create React App, Remix |
| Vue | Nuxt, VitePress, Vue CLI |
| Svelte | SvelteKit, Svelte |
| Backend | Express, Hono, Fastify |
| Static | Astro, Hugo, Jekyll, Eleventy |
| Other | Angular, Ember, Preact |

## Output

After deployment, you receive:

```json
{
  "previewUrl": "https://my-app-abc123.vercel.app",
  "claimUrl": "https://vercel.com/claim/...",
  "deploymentId": "dpl_abc123",
  "projectId": "prj_xyz789"
}
```

- **previewUrl**: Live site for viewing/testing
- **claimUrl**: Transfer ownership to your account
- **deploymentId**: Unique deployment identifier
- **projectId**: Project identifier for future deploys

## Static Site Handling

For projects without `package.json`:
- Framework is set to `null`
- Single HTML files not named `index.html` are auto-renamed
- Files served from root

## Environment Variables

Set environment variables for deployment:

```bash
# Via CLI
vercel env add NEXT_PUBLIC_API_URL

# Or in vercel.json
{
  "env": {
    "NEXT_PUBLIC_API_URL": "@api-url"
  }
}
```

## vercel.json Configuration

Optional configuration file:

```json
{
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "framework": "nextjs",
  "regions": ["iad1"],
  "env": {
    "NODE_ENV": "production"
  }
}
```

## Common Issues

| Issue | Cause | Solution |
|-------|-------|----------|
| Build fails | Missing dependencies | Check `package.json` includes all deps |
| 404 on routes | SPA routing not configured | Add `rewrites` in `vercel.json` |
| Env vars missing | Not set in Vercel | Add via dashboard or CLI |
| Large bundle | No code splitting | Use dynamic imports |
| Slow cold starts | Large serverless functions | Optimize bundle size |

## Post-Deploy Checklist

- [ ] Preview URL loads correctly
- [ ] All routes work (including dynamic routes)
- [ ] Environment variables are set
- [ ] API endpoints respond
- [ ] Images and assets load
- [ ] Forms submit correctly
- [ ] Analytics tracking works

## Integration with Workflow

Typical deployment flow:

```
1. /validate        # Run tests and checks
2. /commit-push-pr  # Commit and push
3. vercel deploy    # Deploy preview
4. Review preview URL
5. vercel --prod    # Deploy to production
```

## Presentation to User

When deployment completes, present:

```
Deployment successful!

Preview URL: https://my-app-abc123.vercel.app
(Use this to view and test your changes)

Claim URL: https://vercel.com/claim/...
(Use this to transfer the project to your Vercel account)

Deployment ID: dpl_abc123
```

## Troubleshooting

**Network errors:**
- Ensure `*.vercel.com` is accessible
- Check firewall/proxy settings

**Build errors:**
- Run `npm run build` locally first
- Check Node.js version compatibility
- Verify all dependencies are installed

**Function timeouts:**
- Reduce function complexity
- Use edge functions for simple operations
- Add caching where possible
