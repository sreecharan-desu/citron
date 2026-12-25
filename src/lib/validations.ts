import { z } from "zod";
import { validateTipTapDocument } from "@/lib/tiptap-document";

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const registerSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80),
  email: z.string().email("Enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .refine(
      (value) => new TextEncoder().encode(value).length <= 72,
      "Password must be at most 72 bytes.",
    ),
});

export const documentTitleSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
});

export const shareSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  role: z.enum(["VIEWER", "EDITOR"]),
});

export const saveDocumentSchema = z.object({
  documentId: z.string().min(1),
  title: z.string().trim().min(1).max(200).optional(),
  content: z.record(z.string(), z.unknown()).superRefine((value, ctx) => {
    const result = validateTipTapDocument(value);
    if (!result.ok) {
      ctx.addIssue({ code: "custom", message: result.error });
    }
  }),
  expectedUpdatedAt: z
    .string()
    .refine(
      (value) => !Number.isNaN(Date.parse(value)),
      "expectedUpdatedAt must be a valid date",
    )
    .optional(),
});
