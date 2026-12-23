import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  email: z.string().email("Enter a valid email"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .refine(
      (value) => new TextEncoder().encode(value).length <= 72,
      "Password must be at most 72 bytes"
    ),
});

export const documentTitleSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
});

export const shareSchema = z.object({
  email: z.string().email("Enter a valid email"),
  role: z.enum(["VIEWER", "EDITOR"]),
});

export const saveDocumentSchema = z.object({
  documentId: z.string().min(1),
  title: z.string().trim().min(1).max(200).optional(),
  content: z
    .record(z.string(), z.unknown())
    .refine((value) => value.type === "doc", "Document content must be a TipTap document"),
  expectedUpdatedAt: z
    .string()
    .refine((value) => !Number.isNaN(Date.parse(value)), "expectedUpdatedAt must be a valid date")
    .optional(),
});
