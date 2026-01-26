---
name: stripe-payments
description: |
  Implement payment processing with Stripe for subscriptions and one-time payments.
  USE WHEN: Adding payments, subscriptions, checkout flows, billing portals, webhooks.
  TRIGGERS: "stripe", "payments", "subscription", "checkout", "billing", "pricing"
allowed-tools: Read, Write, Edit, Bash, Grep, Glob
user-invocable: true
---

# Stripe Payments

Implement payment processing with Stripe for Next.js applications, including subscriptions, one-time payments, and customer portals.

## When to Use

- Adding subscription billing
- Implementing one-time purchases
- Creating checkout flows
- Building pricing pages
- Managing customer billing portal

## Prerequisites

```bash
# Install Stripe
npm install stripe @stripe/stripe-js

# Get API keys from https://dashboard.stripe.com
# Add to .env.local:
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

## Step-by-Step Setup

### Step 1: Create Stripe Client

Create `lib/stripe.ts`:

```typescript
import Stripe from "stripe";

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2024-04-10",
  typescript: true,
});
```

Create `lib/stripe-client.ts` (for client-side):

```typescript
import { loadStripe } from "@stripe/stripe-js";

export const getStripeClient = () =>
  loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!);
```

### Step 2: Create Products in Stripe Dashboard

Or via code:

```typescript
// scripts/create-products.ts
import { stripe } from "@/lib/stripe";

async function createProducts() {
  // Create product
  const product = await stripe.products.create({
    name: "Pro Plan",
    description: "Full access to all features",
  });

  // Create monthly price
  const monthlyPrice = await stripe.prices.create({
    product: product.id,
    unit_amount: 1000, // $10.00
    currency: "usd",
    recurring: { interval: "month" },
    lookup_key: "pro_monthly",
  });

  // Create yearly price
  const yearlyPrice = await stripe.prices.create({
    product: product.id,
    unit_amount: 10000, // $100.00 (save $20)
    currency: "usd",
    recurring: { interval: "year" },
    lookup_key: "pro_yearly",
  });

  console.log({ product, monthlyPrice, yearlyPrice });
}

createProducts();
```

### Step 3: Create Checkout API Route

```typescript
// app/api/checkout/route.ts
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";

export async function POST(request: Request) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { priceId } = await request.json();

  // Get or create Stripe customer
  const user = await db.user.findUnique({
    where: { clerkId: userId },
  });

  let customerId = user?.stripeCustomerId;

  if (!customerId) {
    const customer = await stripe.customers.create({
      metadata: { userId },
    });
    customerId = customer.id;

    await db.user.update({
      where: { clerkId: userId },
      data: { stripeCustomerId: customerId },
    });
  }

  // Create checkout session
  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: "subscription",
    payment_method_types: ["card"],
    line_items: [
      {
        price: priceId,
        quantity: 1,
      },
    ],
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard?success=true`,
    cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/pricing?canceled=true`,
    metadata: {
      userId,
    },
  });

  return NextResponse.json({ sessionId: session.id, url: session.url });
}
```

### Step 4: Create Pricing Page

```typescript
// app/pricing/page.tsx
import { PricingCard } from "@/components/PricingCard";
import { stripe } from "@/lib/stripe";

export default async function PricingPage() {
  const prices = await stripe.prices.list({
    active: true,
    expand: ["data.product"],
  });

  const plans = prices.data
    .filter((price) => price.type === "recurring")
    .map((price) => ({
      id: price.id,
      name: (price.product as Stripe.Product).name,
      description: (price.product as Stripe.Product).description,
      price: price.unit_amount! / 100,
      interval: price.recurring?.interval,
      features: (price.product as Stripe.Product).metadata.features?.split(",") || [],
    }));

  return (
    <div className="py-12">
      <h1 className="text-3xl font-bold text-center mb-8">Pricing</h1>
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-5xl mx-auto">
        {plans.map((plan) => (
          <PricingCard key={plan.id} plan={plan} />
        ))}
      </div>
    </div>
  );
}
```

### Step 5: Create Checkout Button

```typescript
"use client";

import { useState } from "react";
import { getStripeClient } from "@/lib/stripe-client";

interface PricingCardProps {
  plan: {
    id: string;
    name: string;
    description: string | null;
    price: number;
    interval: string;
    features: string[];
  };
}

export function PricingCard({ plan }: PricingCardProps) {
  const [loading, setLoading] = useState(false);

  async function handleCheckout() {
    setLoading(true);

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priceId: plan.id }),
      });

      const { url } = await response.json();

      // Redirect to Stripe Checkout
      window.location.href = url;
    } catch (error) {
      console.error("Checkout error:", error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-lg border p-6">
      <h2 className="text-xl font-bold">{plan.name}</h2>
      <p className="text-gray-600 mt-2">{plan.description}</p>

      <div className="mt-4">
        <span className="text-4xl font-bold">${plan.price}</span>
        <span className="text-gray-500">/{plan.interval}</span>
      </div>

      <ul className="mt-6 space-y-2">
        {plan.features.map((feature) => (
          <li key={feature} className="flex items-center gap-2">
            <CheckIcon className="h-5 w-5 text-green-500" />
            {feature}
          </li>
        ))}
      </ul>

      <button
        onClick={handleCheckout}
        disabled={loading}
        className="mt-6 w-full btn-primary"
      >
        {loading ? "Loading…" : "Subscribe"}
      </button>
    </div>
  );
}
```

### Step 6: Handle Webhooks

```typescript
// app/api/webhooks/stripe/route.ts
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import Stripe from "stripe";

export async function POST(request: Request) {
  const body = await request.text();
  const signature = (await headers()).get("stripe-signature")!;

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (error) {
    console.error("Webhook signature verification failed");
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;

      await db.user.update({
        where: { stripeCustomerId: session.customer as string },
        data: {
          subscriptionId: session.subscription as string,
          subscriptionStatus: "active",
        },
      });
      break;
    }

    case "customer.subscription.updated": {
      const subscription = event.data.object as Stripe.Subscription;

      await db.user.update({
        where: { stripeCustomerId: subscription.customer as string },
        data: {
          subscriptionStatus: subscription.status,
          currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        },
      });
      break;
    }

    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;

      await db.user.update({
        where: { stripeCustomerId: subscription.customer as string },
        data: {
          subscriptionId: null,
          subscriptionStatus: "canceled",
        },
      });
      break;
    }

    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice;

      await db.user.update({
        where: { stripeCustomerId: invoice.customer as string },
        data: {
          subscriptionStatus: "past_due",
        },
      });

      // Send email notification
      break;
    }
  }

  return NextResponse.json({ received: true });
}
```

### Step 7: Create Customer Portal

```typescript
// app/api/billing/portal/route.ts
import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";

export async function POST() {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await db.user.findUnique({
    where: { clerkId: userId },
  });

  if (!user?.stripeCustomerId) {
    return NextResponse.json({ error: "No billing account" }, { status: 400 });
  }

  const session = await stripe.billingPortal.sessions.create({
    customer: user.stripeCustomerId,
    return_url: `${process.env.NEXT_PUBLIC_APP_URL}/settings/billing`,
  });

  return NextResponse.json({ url: session.url });
}
```

## One-Time Payments

```typescript
// For one-time payments, use mode: "payment"
const session = await stripe.checkout.sessions.create({
  customer: customerId,
  mode: "payment", // Instead of "subscription"
  line_items: [
    {
      price_data: {
        currency: "usd",
        product_data: {
          name: "Premium Course",
          description: "Lifetime access to all lessons",
        },
        unit_amount: 9900, // $99.00
      },
      quantity: 1,
    },
  ],
  success_url: `${process.env.NEXT_PUBLIC_APP_URL}/purchase/success`,
  cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/purchase/canceled`,
});
```

## Check Subscription Status

```typescript
// lib/subscription.ts
import { auth } from "@clerk/nextjs/server";

export async function getUserSubscription() {
  const { userId } = await auth();

  if (!userId) return null;

  const user = await db.user.findUnique({
    where: { clerkId: userId },
    select: {
      subscriptionStatus: true,
      currentPeriodEnd: true,
    },
  });

  const isActive =
    user?.subscriptionStatus === "active" &&
    user?.currentPeriodEnd &&
    user.currentPeriodEnd > new Date();

  return {
    isActive,
    status: user?.subscriptionStatus,
    currentPeriodEnd: user?.currentPeriodEnd,
  };
}

// Usage in page
export default async function PremiumFeature() {
  const subscription = await getUserSubscription();

  if (!subscription?.isActive) {
    return <UpgradePrompt />;
  }

  return <PremiumContent />;
}
```

## Testing

```bash
# Install Stripe CLI
brew install stripe/stripe-cli/stripe

# Login
stripe login

# Forward webhooks to local server
stripe listen --forward-to localhost:3000/api/webhooks/stripe

# Test webhook
stripe trigger checkout.session.completed
```

## Validation Checklist

- [ ] API keys configured in .env.local
- [ ] Products/prices created in Stripe dashboard
- [ ] Checkout session creates correctly
- [ ] Webhook endpoint receives events
- [ ] Subscription status synced to database
- [ ] Customer portal accessible
- [ ] Error handling for failed payments
- [ ] Test mode working before going live

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| "No such price" | Invalid priceId | Check price exists in Stripe |
| Webhook 400 | Wrong secret | Check STRIPE_WEBHOOK_SECRET |
| Customer null | Not synced | Create customer before checkout |
| Portal error | No portal config | Configure in Stripe dashboard |
