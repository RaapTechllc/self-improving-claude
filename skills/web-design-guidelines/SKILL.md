---
name: web-design-guidelines
description: |
  Review UI code for Web Interface Guidelines compliance. 100+ rules covering accessibility, performance, and UX.
  USE WHEN: Reviewing UI code, checking accessibility, auditing design, validating against best practices.
  TRIGGERS: "review my UI", "check accessibility", "audit design", "review UX", "a11y check", "UI review"
allowed-tools: Read, Grep, Glob
user-invocable: true
source: vercel-labs/agent-skills
---

# Web Design Guidelines

Comprehensive UI/UX guidelines covering accessibility, performance, and design patterns. Use this skill to review frontend code against industry best practices.

## When to Use

- Reviewing UI component code
- Checking accessibility compliance
- Auditing design implementation
- Validating against UX best practices
- Pre-launch quality checks

## Review Process

1. Identify files to review (components, pages, styles)
2. Check against each category below
3. Report findings in `file:line` format
4. Prioritize: Accessibility > Performance > UX

---

## Accessibility (CRITICAL)

| Rule | Requirement |
|------|-------------|
| Icon buttons | Must have `aria-label` |
| Form controls | Need `<label>` or `aria-label` |
| Keyboard support | Interactive elements need `onKeyDown`/`onKeyUp` |
| Semantic elements | Use `<button>` for actions, `<a>` for navigation |
| Images | Require `alt` (or `alt=""` if decorative) |
| Decorative icons | Need `aria-hidden="true"` |
| Async updates | Toast/validation needs `aria-live="polite"` |
| Semantic HTML | Prefer native elements before ARIA |
| Headings | Must be hierarchical `<h1>`–`<h6>` |
| Skip link | Include for main content navigation |
| Anchor headings | Add `scroll-margin-top` |

**Example - Icon Button:**
```tsx
// BAD: No accessible name
<button onClick={handleClose}>
  <XIcon />
</button>

// GOOD: Accessible
<button onClick={handleClose} aria-label="Close dialog">
  <XIcon aria-hidden="true" />
</button>
```

---

## Focus States (CRITICAL)

| Rule | Requirement |
|------|-------------|
| Visible focus | All interactive elements need visible focus ring |
| No outline removal | Never `outline-none` without replacement |
| Focus-visible | Prefer `:focus-visible` over `:focus` |
| Focus-within | Use for compound controls |

**Example - Focus Styling:**
```tsx
// BAD: Removes focus with no replacement
<button className="outline-none">Click me</button>

// GOOD: Custom focus-visible ring
<button className="focus-visible:ring-2 focus-visible:ring-blue-500">
  Click me
</button>
```

---

## Forms (HIGH)

| Rule | Requirement |
|------|-------------|
| Autocomplete | Inputs need `autocomplete` and meaningful `name` |
| Input types | Use correct `type` (`email`, `tel`, `url`, `number`) |
| Never block paste | No `onPaste` + `preventDefault` |
| Clickable labels | Use `htmlFor` or wrap control |
| Spellcheck | Disable on emails, codes, usernames |
| Hit targets | Label + control share single hit target |
| Submit state | Show spinner during request |
| Error display | Inline next to fields; focus first error |
| Placeholders | End with `…` and show example pattern |
| Unsaved changes | Warn before navigation |

---

## Animation (MEDIUM)

| Rule | Requirement |
|------|-------------|
| Reduced motion | Honor `prefers-reduced-motion` |
| GPU-friendly | Animate only `transform`/`opacity` |
| Explicit transitions | Never `transition: all` |
| Transform origin | Set correct `transform-origin` |
| SVG animation | Use `<g>` wrapper with `transform-box: fill-box` |
| Interruptible | Respond to user input mid-animation |

**Example - Reduced Motion:**
```css
/* Respect user preference */
@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## Typography (MEDIUM)

| Rule | Requirement |
|------|-------------|
| Ellipsis | Use `…` not `...` |
| Quotes | Use curly quotes `"` `"` not straight `"` |
| Non-breaking spaces | `10&nbsp;MB`, `⌘&nbsp;K`, brand names |
| Loading states | End with `…`: "Loading…", "Saving…" |
| Tabular numbers | Use `font-variant-numeric: tabular-nums` for columns |
| Text wrapping | Apply `text-wrap: balance` on headings |

---

## Content Handling (MEDIUM)

| Rule | Requirement |
|------|-------------|
| Long content | Handle with `truncate`, `line-clamp-*`, or `break-words` |
| Flex truncation | Flex children need `min-w-0` |
| Empty states | Handle empty strings/arrays gracefully |
| Input lengths | Anticipate short, average, and very long inputs |

---

## Images (HIGH)

| Rule | Requirement |
|------|-------------|
| Dimensions | `<img>` needs explicit `width` and `height` |
| Lazy loading | Below-fold images: `loading="lazy"` |
| Priority loading | Above-fold: `priority` or `fetchpriority="high"` |

---

## Performance (HIGH)

| Rule | Requirement |
|------|-------------|
| Large lists | Virtualize >50 items |
| Layout reads | No `getBoundingClientRect` in render |
| DOM batching | Batch reads/writes; avoid interleaving |
| Input handling | Prefer uncontrolled; controlled must be cheap |
| Preconnect | Add `<link rel="preconnect">` for CDN domains |
| Font loading | Critical fonts: `preload` with `font-display: swap` |

---

## Navigation & State (MEDIUM)

| Rule | Requirement |
|------|-------------|
| URL state | Filters, tabs, pagination in query params |
| Link elements | Use `<a>`/`<Link>` for Cmd/Ctrl+click support |
| Deep linking | Sync stateful UI to URL (use nuqs or similar) |
| Destructive actions | Require confirmation or undo window |

---

## Touch & Interaction (MEDIUM)

| Rule | Requirement |
|------|-------------|
| Touch action | Use `touch-action: manipulation` |
| Tap highlight | Set `-webkit-tap-highlight-color` intentionally |
| Overscroll | Use `overscroll-behavior: contain` in modals |
| Drag state | Disable text selection; `inert` on dragged elements |
| Autofocus | Use sparingly—desktop only, single primary input |

---

## Dark Mode & Theming (MEDIUM)

| Rule | Requirement |
|------|-------------|
| Color scheme | `color-scheme: dark` on `<html>` for dark themes |
| Theme color | `<meta name="theme-color">` matches background |
| Native selects | Explicit `background-color` and `color` |

---

## Locale & i18n (LOW)

| Rule | Requirement |
|------|-------------|
| Date/time | Use `Intl.DateTimeFormat` |
| Numbers | Use `Intl.NumberFormat` |
| Language detection | Use `Accept-Language` / `navigator.languages`, not IP |

---

## Anti-patterns to Flag

**Always flag these issues:**

```
- user-scalable=no or maximum-scale=1 (disables zoom)
- onPaste with preventDefault (blocks paste)
- transition: all (performance issue)
- outline-none without focus replacement
- <div onClick> for navigation (should be <a>)
- <div> or <span> with click handlers (should be <button>)
- Images without dimensions (causes CLS)
- Large arrays .map() without virtualization
- Form inputs without labels
- Icon buttons without aria-label
- Hardcoded date/number formats (use Intl.*)
- autoFocus without clear justification
```

---

## Review Output Format

Report findings as:
```
[SEVERITY] file:line - Issue description
  Recommendation: How to fix

Example:
[CRITICAL] src/components/Button.tsx:15 - Icon button missing aria-label
  Recommendation: Add aria-label="Close" to describe button action
```

Severity levels:
- **CRITICAL**: Accessibility violations, must fix
- **HIGH**: Performance/UX issues, should fix
- **MEDIUM**: Best practice violations, nice to fix
- **LOW**: Minor improvements

## Integration

- Use with `react-best-practices` for full React review
- Use with `security-reviewer` agent for security audit
- Use with `code-reviewer` agent for code quality
