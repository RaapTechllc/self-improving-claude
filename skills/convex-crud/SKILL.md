---
name: convex-crud
description: |
  Generate Convex CRUD operations (Create, Read, Update, Delete) for a resource.
  USE WHEN: Creating new database entities, adding mutations/queries, building API layer with Convex.
  TRIGGERS: "create convex", "add crud", "database operations", "convex query", "convex mutation"
allowed-tools: Read, Write, Edit, Bash, Grep, Glob
user-invocable: true
---

# Convex CRUD Generator

Generate type-safe CRUD operations for Convex.

## When to Use
- Creating a new database entity
- Need queries and mutations for a resource
- Building real-time data layer

## Input Required
- **Resource name** (singular, e.g., "post", "user", "comment")
- **Fields** with types
- **Relationships** (optional)

## Generated Files

For resource "post":
```
convex/
├── schema.ts         # Add table definition
├── posts.ts          # Queries and mutations
└── _generated/       # Auto-generated types
```

## Step-by-Step Process

### Step 1: Define Schema

Add to `convex/schema.ts`:

```typescript
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // Existing tables...
  
  posts: defineTable({
    title: v.string(),
    content: v.string(),
    authorId: v.id("users"),
    status: v.union(v.literal("draft"), v.literal("published")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_author", ["authorId"])
    .index("by_status", ["status"]),
});
```

### Step 2: Create Operations File

Create `convex/posts.ts`:

```typescript
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

// ============ QUERIES ============

// List all posts (with pagination)
export const list = query({
  args: {
    status: v.optional(v.union(v.literal("draft"), v.literal("published"))),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let q = ctx.db.query("posts");
    
    if (args.status) {
      q = q.withIndex("by_status", (q) => q.eq("status", args.status));
    }
    
    const posts = await q
      .order("desc")
      .take(args.limit ?? 50);
    
    return posts;
  },
});

// Get single post by ID
export const get = query({
  args: { id: v.id("posts") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

// Get posts by author
export const getByAuthor = query({
  args: { authorId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("posts")
      .withIndex("by_author", (q) => q.eq("authorId", args.authorId))
      .collect();
  },
});

// ============ MUTATIONS ============

// Create new post
export const create = mutation({
  args: {
    title: v.string(),
    content: v.string(),
    authorId: v.id("users"),
    status: v.optional(v.union(v.literal("draft"), v.literal("published"))),
  },
  handler: async (ctx, args) => {
    // Validate author exists
    const author = await ctx.db.get(args.authorId);
    if (!author) {
      throw new Error("Author not found");
    }

    const now = Date.now();
    
    return await ctx.db.insert("posts", {
      title: args.title,
      content: args.content,
      authorId: args.authorId,
      status: args.status ?? "draft",
      createdAt: now,
      updatedAt: now,
    });
  },
});

// Update existing post
export const update = mutation({
  args: {
    id: v.id("posts"),
    title: v.optional(v.string()),
    content: v.optional(v.string()),
    status: v.optional(v.union(v.literal("draft"), v.literal("published"))),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.id);
    if (!existing) {
      throw new Error("Post not found");
    }

    const updates: Partial<typeof existing> = {
      updatedAt: Date.now(),
    };

    if (args.title !== undefined) updates.title = args.title;
    if (args.content !== undefined) updates.content = args.content;
    if (args.status !== undefined) updates.status = args.status;

    await ctx.db.patch(args.id, updates);
    
    return await ctx.db.get(args.id);
  },
});

// Delete post
export const remove = mutation({
  args: { id: v.id("posts") },
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.id);
    if (!existing) {
      throw new Error("Post not found");
    }

    await ctx.db.delete(args.id);
    return { success: true };
  },
});
```

### Step 3: Frontend Hooks

Create `src/hooks/usePosts.ts`:

```typescript
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";

export function usePosts(status?: "draft" | "published") {
  return useQuery(api.posts.list, { status });
}

export function usePost(id: Id<"posts">) {
  return useQuery(api.posts.get, { id });
}

export function usePostsByAuthor(authorId: Id<"users">) {
  return useQuery(api.posts.getByAuthor, { authorId });
}

export function useCreatePost() {
  return useMutation(api.posts.create);
}

export function useUpdatePost() {
  return useMutation(api.posts.update);
}

export function useDeletePost() {
  return useMutation(api.posts.remove);
}
```

## Validation Checklist

After generating:
- [ ] Schema compiles: `npx convex dev`
- [ ] Types generate correctly
- [ ] Queries return expected data
- [ ] Mutations modify data correctly
- [ ] Indexes are used for filtered queries
- [ ] Error handling is present

## Common Patterns

### Soft Delete
Instead of `db.delete()`:
```typescript
export const archive = mutation({
  args: { id: v.id("posts") },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      deletedAt: Date.now(),
    });
  },
});
```

### Optimistic Updates
In frontend:
```typescript
const createPost = useMutation(api.posts.create)
  .withOptimisticUpdate((localStore, args) => {
    const existing = localStore.getQuery(api.posts.list, {});
    if (existing) {
      localStore.setQuery(api.posts.list, {}, [
        ...existing,
        { ...args, _id: "temp", _creationTime: Date.now() }
      ]);
    }
  });
```

### Pagination
```typescript
export const listPaginated = query({
  args: {
    cursor: v.optional(v.string()),
    limit: v.number(),
  },
  handler: async (ctx, args) => {
    const results = await ctx.db
      .query("posts")
      .order("desc")
      .paginate(args);
    
    return results;
  },
});
```

## Error Patterns

| Error | Cause | Fix |
|-------|-------|-----|
| "Table not found" | Schema not deployed | Run `npx convex dev` |
| "Invalid validator" | Wrong type in args | Check v.* usage |
| "Document not found" | ID doesn't exist | Add null check |

## Self-Improvement

If you discover a better pattern:
1. Update this skill file
2. Add to "Common Patterns" section
3. Update error patterns if new issues found
