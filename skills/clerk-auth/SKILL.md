---
name: clerk-auth
description: |
  Implement authentication flows using Clerk with Next.js App Router.
  USE WHEN: Adding user authentication, protecting routes, managing user sessions, implementing sign-in/sign-up.
  TRIGGERS: "add auth", "clerk", "authentication", "sign in", "protect route", "user session"
allowed-tools: Read, Write, Edit, Bash, Grep, Glob
user-invocable: true
---

# Clerk Authentication

Implement production-ready authentication with Clerk for Next.js applications.

## When to Use

- Adding user authentication to an app
- Protecting routes and API endpoints
- Managing user sessions and profiles
- Implementing social login (Google, GitHub, etc.)
- Building multi-tenant applications

## Prerequisites

```bash
# Install Clerk
npm install @clerk/nextjs

# Get API keys from https://dashboard.clerk.com
# Add to .env.local:
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
```

## Step-by-Step Setup

### Step 1: Configure Middleware

Create `middleware.ts` in project root:

```typescript
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// Define public routes (accessible without auth)
const isPublicRoute = createRouteMatcher([
  "/",
  "/about",
  "/pricing",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/webhooks(.*)",
]);

export default clerkMiddleware(async (auth, request) => {
  if (!isPublicRoute(request)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
```

### Step 2: Add ClerkProvider

Update `app/layout.tsx`:

```typescript
import { ClerkProvider } from "@clerk/nextjs";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body className={inter.className}>{children}</body>
      </html>
    </ClerkProvider>
  );
}
```

### Step 3: Create Auth Pages

**Sign In Page** - `app/sign-in/[[...sign-in]]/page.tsx`:

```typescript
import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <SignIn
        appearance={{
          elements: {
            rootBox: "mx-auto",
            card: "shadow-lg",
          },
        }}
      />
    </div>
  );
}
```

**Sign Up Page** - `app/sign-up/[[...sign-up]]/page.tsx`:

```typescript
import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <SignUp
        appearance={{
          elements: {
            rootBox: "mx-auto",
            card: "shadow-lg",
          },
        }}
      />
    </div>
  );
}
```

### Step 4: Add Environment Variables

Create `.env.local`:

```bash
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...

# Redirect URLs
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/onboarding
```

## Common Patterns

### Navigation with User Menu

```typescript
import {
  SignInButton,
  SignUpButton,
  SignedIn,
  SignedOut,
  UserButton,
} from "@clerk/nextjs";

export function Navbar() {
  return (
    <nav className="flex items-center justify-between p-4">
      <Logo />

      <div className="flex items-center gap-4">
        <SignedOut>
          <SignInButton mode="modal">
            <button className="text-sm">Sign In</button>
          </SignInButton>
          <SignUpButton mode="modal">
            <button className="btn-primary">Get Started</button>
          </SignUpButton>
        </SignedOut>

        <SignedIn>
          <UserButton
            afterSignOutUrl="/"
            appearance={{
              elements: {
                avatarBox: "h-10 w-10",
              },
            }}
          />
        </SignedIn>
      </div>
    </nav>
  );
}
```

### Server Component - Get Current User

```typescript
import { currentUser, auth } from "@clerk/nextjs/server";

export default async function DashboardPage() {
  // Get full user object
  const user = await currentUser();

  // Or just get userId (faster)
  const { userId } = await auth();

  if (!user) {
    return <div>Not authenticated</div>;
  }

  return (
    <div>
      <h1>Welcome, {user.firstName}!</h1>
      <p>Email: {user.emailAddresses[0]?.emailAddress}</p>
    </div>
  );
}
```

### Client Component - Get Current User

```typescript
"use client";

import { useUser, useAuth } from "@clerk/nextjs";

export function ProfileCard() {
  const { user, isLoaded, isSignedIn } = useUser();
  const { userId, sessionId, getToken } = useAuth();

  if (!isLoaded) {
    return <div>Loading…</div>;
  }

  if (!isSignedIn) {
    return <div>Please sign in</div>;
  }

  return (
    <div className="rounded-lg border p-4">
      <img
        src={user.imageUrl}
        alt={user.fullName ?? "User"}
        className="h-16 w-16 rounded-full"
      />
      <h2>{user.fullName}</h2>
      <p>{user.primaryEmailAddress?.emailAddress}</p>
    </div>
  );
}
```

### Protect API Routes

```typescript
// app/api/projects/route.ts
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export async function GET() {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const projects = await db.project.findMany({
    where: { userId },
  });

  return NextResponse.json(projects);
}

export async function POST(request: Request) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();

  const project = await db.project.create({
    data: {
      ...body,
      userId,
    },
  });

  return NextResponse.json(project);
}
```

### Protect Server Actions

```typescript
// app/actions/projects.ts
"use server";

import { auth } from "@clerk/nextjs/server";

export async function createProject(formData: FormData) {
  const { userId } = await auth();

  if (!userId) {
    throw new Error("Unauthorized");
  }

  const name = formData.get("name") as string;

  const project = await db.project.create({
    data: {
      name,
      userId,
    },
  });

  return project;
}
```

### Role-Based Access Control

```typescript
// middleware.ts
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isAdminRoute = createRouteMatcher(["/admin(.*)"]);

export default clerkMiddleware(async (auth, request) => {
  if (isAdminRoute(request)) {
    const session = await auth();

    // Check for admin role in session claims
    if (session.sessionClaims?.metadata?.role !== "admin") {
      return Response.redirect(new URL("/", request.url));
    }
  }
});
```

### Sync User to Database

```typescript
// app/api/webhooks/clerk/route.ts
import { Webhook } from "svix";
import { headers } from "next/headers";
import { WebhookEvent } from "@clerk/nextjs/server";

export async function POST(req: Request) {
  const WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET;

  if (!WEBHOOK_SECRET) {
    throw new Error("Missing CLERK_WEBHOOK_SECRET");
  }

  const headerPayload = await headers();
  const svix_id = headerPayload.get("svix-id");
  const svix_timestamp = headerPayload.get("svix-timestamp");
  const svix_signature = headerPayload.get("svix-signature");

  const body = await req.text();

  const wh = new Webhook(WEBHOOK_SECRET);
  let evt: WebhookEvent;

  try {
    evt = wh.verify(body, {
      "svix-id": svix_id!,
      "svix-timestamp": svix_timestamp!,
      "svix-signature": svix_signature!,
    }) as WebhookEvent;
  } catch (err) {
    return new Response("Invalid signature", { status: 400 });
  }

  if (evt.type === "user.created") {
    const { id, email_addresses, first_name, last_name, image_url } = evt.data;

    await db.user.create({
      data: {
        clerkId: id,
        email: email_addresses[0]?.email_address,
        firstName: first_name,
        lastName: last_name,
        imageUrl: image_url,
      },
    });
  }

  if (evt.type === "user.updated") {
    const { id, first_name, last_name, image_url } = evt.data;

    await db.user.update({
      where: { clerkId: id },
      data: {
        firstName: first_name,
        lastName: last_name,
        imageUrl: image_url,
      },
    });
  }

  if (evt.type === "user.deleted") {
    const { id } = evt.data;

    await db.user.delete({
      where: { clerkId: id! },
    });
  }

  return new Response("OK", { status: 200 });
}
```

## Customizing Appearance

```typescript
// app/layout.tsx
<ClerkProvider
  appearance={{
    baseTheme: dark, // or undefined for light
    variables: {
      colorPrimary: "#3b82f6",
      colorBackground: "#1f2937",
      colorText: "#f9fafb",
      borderRadius: "0.5rem",
    },
    elements: {
      card: "shadow-xl",
      formButtonPrimary: "bg-blue-500 hover:bg-blue-600",
      footerActionLink: "text-blue-400 hover:text-blue-300",
    },
  }}
>
```

## Validation Checklist

- [ ] Middleware configured correctly
- [ ] ClerkProvider wraps app
- [ ] Sign-in/sign-up pages created
- [ ] Environment variables set
- [ ] Public routes defined in middleware
- [ ] API routes protected
- [ ] User synced to database (if needed)
- [ ] Webhook endpoint configured (if syncing)

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| "Clerk: Missing publishableKey" | Missing env var | Add NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY |
| Middleware not running | Wrong matcher config | Check middleware.ts matcher |
| User is null | Component not wrapped | Ensure ClerkProvider in layout |
| CORS errors | API route issues | Check headers and auth |
