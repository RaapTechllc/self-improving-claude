---
name: api-generator
description: |
  Generate REST API endpoints with Next.js App Router, including validation, error handling, and OpenAPI docs.
  USE WHEN: Creating API routes, building REST endpoints, adding CRUD operations, generating API documentation.
  TRIGGERS: "create api", "rest endpoint", "api route", "backend api", "add endpoint"
allowed-tools: Read, Write, Edit, Bash, Grep, Glob
user-invocable: true
---

# API Generator

Generate production-ready REST API endpoints for Next.js App Router with validation, error handling, authentication, and documentation.

## When to Use

- Creating new API endpoints
- Building CRUD operations for resources
- Adding authenticated routes
- Generating API documentation
- Implementing rate limiting

## API Route Structure

```
app/
└── api/
    ├── health/
    │   └── route.ts           # GET /api/health
    ├── users/
    │   ├── route.ts           # GET, POST /api/users
    │   └── [id]/
    │       └── route.ts       # GET, PUT, DELETE /api/users/:id
    └── projects/
        ├── route.ts           # GET, POST /api/projects
        └── [projectId]/
            ├── route.ts       # GET, PUT, DELETE /api/projects/:id
            └── tasks/
                └── route.ts   # GET, POST /api/projects/:id/tasks
```

## Step-by-Step Process

### Step 1: Create Response Helpers

Create `lib/api/response.ts`:

```typescript
import { NextResponse } from "next/server";

export type ApiResponse<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
  };
};

export function successResponse<T>(data: T, meta?: ApiResponse["meta"]) {
  return NextResponse.json<ApiResponse<T>>({
    success: true,
    data,
    meta,
  });
}

export function errorResponse(
  message: string,
  status: number = 400
) {
  return NextResponse.json<ApiResponse>(
    { success: false, error: message },
    { status }
  );
}

export function notFound(resource: string = "Resource") {
  return errorResponse(`${resource} not found`, 404);
}

export function unauthorized(message: string = "Unauthorized") {
  return errorResponse(message, 401);
}

export function forbidden(message: string = "Forbidden") {
  return errorResponse(message, 403);
}

export function validationError(message: string) {
  return errorResponse(message, 422);
}
```

### Step 2: Create Validation Middleware

Create `lib/api/validate.ts`:

```typescript
import { z } from "zod";
import { NextRequest } from "next/server";
import { validationError } from "./response";

export async function validateBody<T extends z.ZodSchema>(
  request: NextRequest,
  schema: T
): Promise<z.infer<T> | Response> {
  try {
    const body = await request.json();
    return schema.parse(body);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const message = error.errors
        .map((e) => `${e.path.join(".")}: ${e.message}`)
        .join(", ");
      return validationError(message);
    }
    return validationError("Invalid JSON body");
  }
}

export function validateQuery<T extends z.ZodSchema>(
  request: NextRequest,
  schema: T
): z.infer<T> | Response {
  try {
    const { searchParams } = new URL(request.url);
    const params = Object.fromEntries(searchParams.entries());
    return schema.parse(params);
  } catch (error) {
    if (error instanceof z.ZodError) {
      const message = error.errors
        .map((e) => `${e.path.join(".")}: ${e.message}`)
        .join(", ");
      return validationError(message);
    }
    return validationError("Invalid query parameters");
  }
}
```

### Step 3: Create Auth Middleware

Create `lib/api/auth.ts`:

```typescript
import { auth } from "@clerk/nextjs/server";
import { unauthorized } from "./response";

export async function requireAuth() {
  const { userId } = await auth();

  if (!userId) {
    return { error: unauthorized() };
  }

  return { userId };
}

export async function requireAdmin() {
  const { userId, sessionClaims } = await auth();

  if (!userId) {
    return { error: unauthorized() };
  }

  if (sessionClaims?.metadata?.role !== "admin") {
    return { error: forbidden("Admin access required") };
  }

  return { userId };
}
```

### Step 4: Generate CRUD Routes

**Create validation schemas** - `lib/validations/project.ts`:

```typescript
import { z } from "zod";

export const createProjectSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  isPublic: z.boolean().default(false),
});

export const updateProjectSchema = createProjectSchema.partial();

export const projectQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  search: z.string().optional(),
  sort: z.enum(["name", "createdAt", "updatedAt"]).default("createdAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export type CreateProject = z.infer<typeof createProjectSchema>;
export type UpdateProject = z.infer<typeof updateProjectSchema>;
export type ProjectQuery = z.infer<typeof projectQuerySchema>;
```

**List and Create** - `app/api/projects/route.ts`:

```typescript
import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/api/auth";
import { validateBody, validateQuery } from "@/lib/api/validate";
import { successResponse, errorResponse } from "@/lib/api/response";
import {
  createProjectSchema,
  projectQuerySchema,
} from "@/lib/validations/project";

// GET /api/projects - List projects
export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if ("error" in authResult) return authResult.error;
    const { userId } = authResult;

    const query = validateQuery(request, projectQuerySchema);
    if (query instanceof Response) return query;

    const { page, limit, search, sort, order } = query;
    const skip = (page - 1) * limit;

    const where = {
      userId,
      ...(search && {
        name: { contains: search, mode: "insensitive" as const },
      }),
    };

    const [projects, total] = await Promise.all([
      db.project.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sort]: order },
      }),
      db.project.count({ where }),
    ]);

    return successResponse(projects, { page, limit, total });
  } catch (error) {
    console.error("GET /api/projects error:", error);
    return errorResponse("Failed to fetch projects", 500);
  }
}

// POST /api/projects - Create project
export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth();
    if ("error" in authResult) return authResult.error;
    const { userId } = authResult;

    const body = await validateBody(request, createProjectSchema);
    if (body instanceof Response) return body;

    const project = await db.project.create({
      data: {
        ...body,
        userId,
      },
    });

    return successResponse(project);
  } catch (error) {
    console.error("POST /api/projects error:", error);
    return errorResponse("Failed to create project", 500);
  }
}
```

**Get, Update, Delete** - `app/api/projects/[id]/route.ts`:

```typescript
import { NextRequest } from "next/server";
import { requireAuth } from "@/lib/api/auth";
import { validateBody } from "@/lib/api/validate";
import {
  successResponse,
  errorResponse,
  notFound,
  forbidden,
} from "@/lib/api/response";
import { updateProjectSchema } from "@/lib/validations/project";

type Params = { params: Promise<{ id: string }> };

// GET /api/projects/:id
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const authResult = await requireAuth();
    if ("error" in authResult) return authResult.error;
    const { userId } = authResult;

    const { id } = await params;

    const project = await db.project.findUnique({
      where: { id },
    });

    if (!project) {
      return notFound("Project");
    }

    // Check ownership or public access
    if (project.userId !== userId && !project.isPublic) {
      return forbidden();
    }

    return successResponse(project);
  } catch (error) {
    console.error("GET /api/projects/:id error:", error);
    return errorResponse("Failed to fetch project", 500);
  }
}

// PUT /api/projects/:id
export async function PUT(request: NextRequest, { params }: Params) {
  try {
    const authResult = await requireAuth();
    if ("error" in authResult) return authResult.error;
    const { userId } = authResult;

    const { id } = await params;

    const existing = await db.project.findUnique({
      where: { id },
    });

    if (!existing) {
      return notFound("Project");
    }

    if (existing.userId !== userId) {
      return forbidden();
    }

    const body = await validateBody(request, updateProjectSchema);
    if (body instanceof Response) return body;

    const project = await db.project.update({
      where: { id },
      data: body,
    });

    return successResponse(project);
  } catch (error) {
    console.error("PUT /api/projects/:id error:", error);
    return errorResponse("Failed to update project", 500);
  }
}

// DELETE /api/projects/:id
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const authResult = await requireAuth();
    if ("error" in authResult) return authResult.error;
    const { userId } = authResult;

    const { id } = await params;

    const existing = await db.project.findUnique({
      where: { id },
    });

    if (!existing) {
      return notFound("Project");
    }

    if (existing.userId !== userId) {
      return forbidden();
    }

    await db.project.delete({
      where: { id },
    });

    return successResponse({ deleted: true });
  } catch (error) {
    console.error("DELETE /api/projects/:id error:", error);
    return errorResponse("Failed to delete project", 500);
  }
}
```

## Rate Limiting

```typescript
// lib/api/rate-limit.ts
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});

export const ratelimit = new Ratelimit({
  redis,
  limiter: Ratelimit.slidingWindow(10, "10 s"), // 10 requests per 10 seconds
  analytics: true,
});

// Usage in route
export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for") ?? "127.0.0.1";
  const { success, limit, remaining, reset } = await ratelimit.limit(ip);

  if (!success) {
    return NextResponse.json(
      { error: "Rate limit exceeded" },
      {
        status: 429,
        headers: {
          "X-RateLimit-Limit": limit.toString(),
          "X-RateLimit-Remaining": remaining.toString(),
          "X-RateLimit-Reset": reset.toString(),
        },
      }
    );
  }

  // ... handle request
}
```

## Error Handling Wrapper

```typescript
// lib/api/handler.ts
import { NextRequest, NextResponse } from "next/server";
import { errorResponse } from "./response";

type Handler = (request: NextRequest, context: any) => Promise<Response>;

export function withErrorHandler(handler: Handler): Handler {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      console.error("API Error:", error);

      if (error instanceof Error) {
        return errorResponse(error.message, 500);
      }

      return errorResponse("Internal server error", 500);
    }
  };
}

// Usage
export const GET = withErrorHandler(async (request, { params }) => {
  // Your logic here - errors auto-caught
});
```

## Health Check Endpoint

```typescript
// app/api/health/route.ts
import { NextResponse } from "next/server";

export async function GET() {
  const healthcheck = {
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
  };

  try {
    // Check database connection
    await db.$queryRaw`SELECT 1`;
    healthcheck.database = "connected";
  } catch {
    healthcheck.database = "disconnected";
    healthcheck.status = "degraded";
  }

  return NextResponse.json(healthcheck);
}
```

## API Documentation (OpenAPI)

```typescript
// app/api/docs/route.ts
import { NextResponse } from "next/server";

const openApiSpec = {
  openapi: "3.0.0",
  info: {
    title: "My API",
    version: "1.0.0",
    description: "REST API documentation",
  },
  servers: [
    { url: "http://localhost:3000/api", description: "Development" },
    { url: "https://myapp.com/api", description: "Production" },
  ],
  paths: {
    "/projects": {
      get: {
        summary: "List projects",
        parameters: [
          { name: "page", in: "query", schema: { type: "integer" } },
          { name: "limit", in: "query", schema: { type: "integer" } },
        ],
        responses: {
          200: { description: "List of projects" },
          401: { description: "Unauthorized" },
        },
      },
      post: {
        summary: "Create project",
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  description: { type: "string" },
                },
                required: ["name"],
              },
            },
          },
        },
        responses: {
          200: { description: "Created project" },
          422: { description: "Validation error" },
        },
      },
    },
  },
};

export async function GET() {
  return NextResponse.json(openApiSpec);
}
```

## Validation Checklist

- [ ] All routes have error handling
- [ ] Request bodies validated with Zod
- [ ] Query parameters validated
- [ ] Authentication checked where needed
- [ ] Authorization (ownership) verified
- [ ] Consistent response format
- [ ] Proper HTTP status codes
- [ ] Rate limiting on public endpoints
- [ ] Health check endpoint exists

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| 405 Method Not Allowed | Wrong export name | Use GET, POST, PUT, DELETE |
| Body undefined | Didn't await json() | `await request.json()` |
| Params undefined | Wrong destructuring | `{ params: Promise<{ id }> }` |
| CORS errors | Missing headers | Add CORS middleware |
