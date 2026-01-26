---
name: react-best-practices
description: |
  React and Next.js performance optimization guidelines from Vercel Engineering.
  USE WHEN: Writing React components, implementing data fetching, reviewing performance issues, optimizing bundle sizes.
  TRIGGERS: "optimize react", "next.js performance", "bundle size", "react performance", "waterfall", "re-render"
allowed-tools: Read, Write, Edit, Grep, Glob
user-invocable: true
source: vercel-labs/agent-skills
---

# React Best Practices

Performance optimization framework for React and Next.js applications containing 57 rules across 8 categories, organized by impact priority.

## When to Use

- Writing new React components
- Implementing data fetching patterns
- Reviewing code for performance issues
- Refactoring existing applications
- Optimizing bundle/load metrics

## Rule Categories (Priority Order)

### 1. Eliminating Waterfalls (CRITICAL)

Sequential data fetching is the #1 performance killer. These patterns eliminate request waterfalls.

| Rule | Description |
|------|-------------|
| `async-defer-await` | Move await statements into branches where needed |
| `async-parallel` | Use `Promise.all()` for independent operations |
| `async-dependencies` | Apply partial dependency handling |
| `async-api-routes` | Start promises early, defer await until necessary |
| `async-suspense-boundaries` | Stream content via Suspense components |

**Example - Parallel Fetching:**
```typescript
// BAD: Sequential waterfall
const user = await getUser(id);
const posts = await getPosts(id);
const comments = await getComments(id);

// GOOD: Parallel fetching
const [user, posts, comments] = await Promise.all([
  getUser(id),
  getPosts(id),
  getComments(id),
]);
```

### 2. Bundle Size Optimization (CRITICAL)

Reduce JavaScript sent to the client.

| Rule | Description |
|------|-------------|
| `bundle-barrel-imports` | Direct imports over barrel file usage |
| `bundle-dynamic-imports` | Use `next/dynamic` for code splitting |
| `bundle-defer-third-party` | Load analytics/logging post-hydration |
| `bundle-conditional` | Load modules only when feature activates |
| `bundle-preload` | Preload resources on hover/focus |

**Example - Dynamic Import:**
```typescript
// BAD: Always loads heavy component
import { HeavyChart } from '@/components/HeavyChart';

// GOOD: Code split on demand
import dynamic from 'next/dynamic';
const HeavyChart = dynamic(() => import('@/components/HeavyChart'), {
  loading: () => <ChartSkeleton />,
});
```

### 3. Server-Side Performance (HIGH)

Optimize Server Components and data flow.

| Rule | Description |
|------|-------------|
| `server-auth-actions` | Secure server actions like API routes |
| `server-cache-react` | Apply `React.cache()` for per-request dedup |
| `server-cache-lru` | Use LRU cache for cross-request caching |
| `server-dedup-props` | Eliminate duplicate serialization in RSC props |
| `server-serialization` | Minimize data passed to client components |
| `server-parallel-fetching` | Restructure components for parallel fetches |
| `server-after-nonblocking` | Use `after()` for non-blocking operations |

**Example - React.cache:**
```typescript
import { cache } from 'react';

// Deduplicates calls within same request
const getUser = cache(async (id: string) => {
  return await db.user.findUnique({ where: { id } });
});
```

### 4. Client-Side Data Fetching (MEDIUM-HIGH)

Efficient client-side data patterns.

| Rule | Description |
|------|-------------|
| `client-swr-dedup` | Use SWR for automatic request deduplication |
| `client-event-listeners` | Deduplicate global event listeners |
| `client-passive-event-listeners` | Use passive listeners for scroll events |
| `client-localstorage-schema` | Version and minimize localStorage data |

### 5. Re-render Optimization (MEDIUM)

Prevent unnecessary component re-renders.

| Rule | Description |
|------|-------------|
| `rerender-defer-reads` | Avoid subscribing to unused state |
| `rerender-memo` | Extract expensive work into memoized components |
| `rerender-memo-with-default-value` | Hoist default non-primitive props |
| `rerender-dependencies` | Use primitive dependencies in effects |
| `rerender-derived-state` | Subscribe to derived booleans, not raw values |
| `rerender-derived-state-no-effect` | Derive state during render, not effects |
| `rerender-functional-setstate` | Use functional setState for stable callbacks |
| `rerender-lazy-state-init` | Pass function to useState for expensive init |
| `rerender-simple-expression-in-memo` | Avoid memo for simple primitives |
| `rerender-move-effect-to-event` | Put interaction logic in event handlers |
| `rerender-transitions` | Use `startTransition` for non-urgent updates |
| `rerender-use-ref-transient-values` | Use refs for transient frequent values |

**Example - Derived State:**
```typescript
// BAD: Subscribes to entire items array
const items = useStore((state) => state.items);
const hasItems = items.length > 0;

// GOOD: Subscribes only to derived boolean
const hasItems = useStore((state) => state.items.length > 0);
```

### 6. Rendering Performance (MEDIUM)

DOM and rendering optimizations.

| Rule | Description |
|------|-------------|
| `rendering-animate-svg-wrapper` | Animate div wrapper, not SVG element |
| `rendering-content-visibility` | Use `content-visibility` for long lists |
| `rendering-hoist-jsx` | Extract static JSX outside components |
| `rendering-svg-precision` | Reduce SVG coordinate precision |
| `rendering-hydration-no-flicker` | Use inline script for client-only data |
| `rendering-hydration-suppress-warning` | Suppress expected mismatches |
| `rendering-activity` | Use Activity component for show/hide |
| `rendering-conditional-render` | Use ternary, not && for conditionals |
| `rendering-usetransition-loading` | Prefer useTransition for loading state |

### 7. JavaScript Performance (LOW-MEDIUM)

Micro-optimizations for hot paths.

| Rule | Description |
|------|-------------|
| `js-batch-dom-css` | Group CSS changes via classes or cssText |
| `js-index-maps` | Build Map for repeated lookups |
| `js-cache-property-access` | Cache object properties in loops |
| `js-cache-function-results` | Cache function results in module-level Map |
| `js-cache-storage` | Cache localStorage/sessionStorage reads |
| `js-combine-iterations` | Combine multiple filter/map into one loop |
| `js-length-check-first` | Check array length before expensive ops |
| `js-early-exit` | Return early from functions |
| `js-hoist-regexp` | Hoist RegExp creation outside loops |
| `js-min-max-loop` | Use loop for min/max instead of sort |
| `js-set-map-lookups` | Use Set/Map for O(1) lookups |
| `js-tosorted-immutable` | Use `toSorted()` for immutability |

### 8. Advanced Patterns (LOW)

Specialized optimization techniques.

| Rule | Description |
|------|-------------|
| `advanced-event-handler-refs` | Store event handlers in refs |
| `advanced-init-once` | Initialize app once per app load |
| `advanced-use-latest` | useLatest for stable callback refs |

## Review Checklist

When reviewing React code, check in priority order:

1. **CRITICAL**: Any sequential awaits? → Parallelize
2. **CRITICAL**: Large imports? → Code split
3. **HIGH**: Data fetched server-side efficiently? → Cache/dedup
4. **MEDIUM**: Unnecessary re-renders? → Memoize/derive
5. **LOW**: Hot path micro-optimizations? → Apply JS rules

## Integration with Other Skills

- Use with `web-design-guidelines` for UI/UX review
- Use with `vercel-deploy` for deployment
- Use with `tdd-guide` for test coverage

## Self-Improvement

If you discover a new optimization pattern:
1. Add to appropriate category
2. Include code example
3. Update this file
