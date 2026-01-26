---
name: shadcn-forms
description: |
  Generate accessible, validated forms using shadcn/ui, React Hook Form, and Zod.
  USE WHEN: Building forms, adding validation, creating input components, handling form submissions.
  TRIGGERS: "create form", "add validation", "form component", "input handling", "shadcn form"
allowed-tools: Read, Write, Edit, Bash, Grep, Glob
user-invocable: true
---

# shadcn/ui Forms

Generate production-ready forms with shadcn/ui components, React Hook Form for state management, and Zod for validation.

## When to Use

- Creating any user input form
- Adding client-side validation
- Building multi-step forms
- Handling file uploads
- Creating settings/profile forms

## Prerequisites

```bash
# Install dependencies
npm install react-hook-form @hookform/resolvers zod

# Install shadcn/ui form components
npx shadcn-ui@latest add form input button label select checkbox radio-group textarea switch
```

## Step-by-Step Process

### Step 1: Define Zod Schema

Create validation schema in `src/lib/validations/[form-name].ts`:

```typescript
import { z } from "zod";

export const contactFormSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters")
    .max(50, "Name must be less than 50 characters"),
  email: z
    .string()
    .email("Please enter a valid email address"),
  phone: z
    .string()
    .regex(/^\+?[1-9]\d{1,14}$/, "Please enter a valid phone number")
    .optional(),
  message: z
    .string()
    .min(10, "Message must be at least 10 characters")
    .max(1000, "Message must be less than 1000 characters"),
  subscribe: z.boolean().default(false),
});

export type ContactFormValues = z.infer<typeof contactFormSchema>;
```

### Step 2: Create Form Component

Create form in `src/components/forms/ContactForm.tsx`:

```typescript
"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { contactFormSchema, type ContactFormValues } from "@/lib/validations/contact";

interface ContactFormProps {
  onSubmit: (data: ContactFormValues) => Promise<void>;
  defaultValues?: Partial<ContactFormValues>;
}

export function ContactForm({ onSubmit, defaultValues }: ContactFormProps) {
  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      message: "",
      subscribe: false,
      ...defaultValues,
    },
  });

  const { isSubmitting } = form.formState;

  async function handleSubmit(data: ContactFormValues) {
    try {
      await onSubmit(data);
      form.reset();
    } catch (error) {
      form.setError("root", {
        message: "Something went wrong. Please try again.",
      });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input placeholder="John Doe" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  placeholder="john@example.com"
                  autoComplete="email"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Phone (optional)</FormLabel>
              <FormControl>
                <Input
                  type="tel"
                  placeholder="+1 (555) 000-0000"
                  autoComplete="tel"
                  {...field}
                />
              </FormControl>
              <FormDescription>
                We'll only use this for urgent inquiries.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="message"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Message</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Tell us about your project…"
                  className="min-h-[120px]"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="subscribe"
          render={({ field }) => (
            <FormItem className="flex flex-row items-start space-x-3 space-y-0">
              <FormControl>
                <Checkbox
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
              <div className="space-y-1 leading-none">
                <FormLabel>Subscribe to newsletter</FormLabel>
                <FormDescription>
                  Get updates about new features and tips.
                </FormDescription>
              </div>
            </FormItem>
          )}
        />

        {form.formState.errors.root && (
          <p className="text-sm text-destructive">
            {form.formState.errors.root.message}
          </p>
        )}

        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Sending…" : "Send Message"}
        </Button>
      </form>
    </Form>
  );
}
```

### Step 3: Use in Page

```typescript
import { ContactForm } from "@/components/forms/ContactForm";
import { submitContactForm } from "@/actions/contact";

export default function ContactPage() {
  return (
    <div className="max-w-md mx-auto py-12">
      <h1 className="text-2xl font-bold mb-6">Contact Us</h1>
      <ContactForm onSubmit={submitContactForm} />
    </div>
  );
}
```

## Common Field Patterns

### Select Field

```typescript
<FormField
  control={form.control}
  name="country"
  render={({ field }) => (
    <FormItem>
      <FormLabel>Country</FormLabel>
      <Select onValueChange={field.onChange} defaultValue={field.value}>
        <FormControl>
          <SelectTrigger>
            <SelectValue placeholder="Select a country" />
          </SelectTrigger>
        </FormControl>
        <SelectContent>
          <SelectItem value="us">United States</SelectItem>
          <SelectItem value="uk">United Kingdom</SelectItem>
          <SelectItem value="ca">Canada</SelectItem>
        </SelectContent>
      </Select>
      <FormMessage />
    </FormItem>
  )}
/>
```

### Radio Group

```typescript
<FormField
  control={form.control}
  name="plan"
  render={({ field }) => (
    <FormItem className="space-y-3">
      <FormLabel>Select a plan</FormLabel>
      <FormControl>
        <RadioGroup
          onValueChange={field.onChange}
          defaultValue={field.value}
          className="flex flex-col space-y-1"
        >
          <FormItem className="flex items-center space-x-3 space-y-0">
            <FormControl>
              <RadioGroupItem value="free" />
            </FormControl>
            <FormLabel className="font-normal">Free</FormLabel>
          </FormItem>
          <FormItem className="flex items-center space-x-3 space-y-0">
            <FormControl>
              <RadioGroupItem value="pro" />
            </FormControl>
            <FormLabel className="font-normal">Pro ($10/mo)</FormLabel>
          </FormItem>
        </RadioGroup>
      </FormControl>
      <FormMessage />
    </FormItem>
  )}
/>
```

### Date Picker

```typescript
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

<FormField
  control={form.control}
  name="dob"
  render={({ field }) => (
    <FormItem className="flex flex-col">
      <FormLabel>Date of birth</FormLabel>
      <Popover>
        <PopoverTrigger asChild>
          <FormControl>
            <Button
              variant="outline"
              className={cn(
                "w-[240px] pl-3 text-left font-normal",
                !field.value && "text-muted-foreground"
              )}
            >
              {field.value ? format(field.value, "PPP") : "Pick a date"}
              <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
            </Button>
          </FormControl>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={field.value}
            onSelect={field.onChange}
            disabled={(date) => date > new Date()}
            initialFocus
          />
        </PopoverContent>
      </Popover>
      <FormMessage />
    </FormItem>
  )}
/>
```

### File Upload

```typescript
<FormField
  control={form.control}
  name="avatar"
  render={({ field: { onChange, value, ...field } }) => (
    <FormItem>
      <FormLabel>Avatar</FormLabel>
      <FormControl>
        <Input
          type="file"
          accept="image/*"
          onChange={(e) => onChange(e.target.files?.[0])}
          {...field}
        />
      </FormControl>
      <FormDescription>Max file size: 5MB</FormDescription>
      <FormMessage />
    </FormItem>
  )}
/>
```

## Zod Schema Patterns

```typescript
// Password with confirmation
const passwordSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

// Conditional fields
const formSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("individual"), ssn: z.string() }),
  z.object({ type: z.literal("business"), ein: z.string() }),
]);

// Array of items
const orderSchema = z.object({
  items: z.array(
    z.object({
      productId: z.string(),
      quantity: z.number().min(1),
    })
  ).min(1, "Add at least one item"),
});

// File validation
const fileSchema = z
  .instanceof(File)
  .refine((file) => file.size <= 5 * 1024 * 1024, "Max file size is 5MB")
  .refine(
    (file) => ["image/jpeg", "image/png"].includes(file.type),
    "Only JPEG and PNG allowed"
  );
```

## Server Actions Integration

```typescript
// src/actions/contact.ts
"use server";

import { contactFormSchema, type ContactFormValues } from "@/lib/validations/contact";

export async function submitContactForm(data: ContactFormValues) {
  // Server-side validation
  const validated = contactFormSchema.parse(data);

  // Save to database
  await db.contact.create({
    data: validated,
  });

  // Send notification
  await sendEmail({
    to: "team@example.com",
    subject: `New contact from ${validated.name}`,
    body: validated.message,
  });

  return { success: true };
}
```

## Validation Checklist

- [ ] All fields have appropriate validation
- [ ] Error messages are user-friendly
- [ ] Loading state shown during submission
- [ ] Form resets on successful submission
- [ ] Errors cleared when user types
- [ ] Accessible labels and descriptions
- [ ] Keyboard navigation works
- [ ] Mobile-friendly input types

## Common Errors

| Error | Cause | Fix |
|-------|-------|-----|
| "resolver is not a function" | Missing @hookform/resolvers | `npm install @hookform/resolvers` |
| Types don't match | Schema/form mismatch | Ensure `z.infer<typeof schema>` matches |
| Validation not running | Missing zodResolver | Add `resolver: zodResolver(schema)` |
