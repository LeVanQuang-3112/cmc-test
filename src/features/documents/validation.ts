import { z } from 'zod';
import { CATEGORIES, STATUSES } from '@/types/document';

const codeSchema = z
  .string()
  .trim()
  .min(3, 'Code must be at least 3 characters')
  .max(20, 'Code must be at most 20 characters')
  .regex(/^[A-Z0-9-]+$/, 'Only uppercase letters, digits and dashes');

const titleSchema = z
  .string()
  .trim()
  .min(3, 'Title must be at least 3 characters')
  .max(200, 'Title must be at most 200 characters');

const categorySchema = z.enum(CATEGORIES, {
  message: `Category must be one of: ${CATEGORIES.join(', ')}`,
});

const statusSchema = z.enum(STATUSES, {
  message: `Status must be one of: ${STATUSES.join(', ')}`,
});

/** Modal create/edit form. */
export const documentFormSchema = z.object({
  code: codeSchema,
  title: titleSchema,
  category: categorySchema,
  status: statusSchema,
});

export type DocumentFormValues = z.infer<typeof documentFormSchema>;

/** Per-cell schemas for inline editing. */
export const fieldSchemas = {
  code: codeSchema,
  title: titleSchema,
  category: categorySchema,
  status: statusSchema,
} as const;

export type EditableField = keyof typeof fieldSchemas;

export function validateField(
  field: EditableField,
  value: string,
): string | null {
  const result = fieldSchemas[field].safeParse(value);
  return result.success ? null : (result.error.issues[0]?.message ?? 'Invalid');
}

/** One CSV row of the bulk import file. createdBy falls back to the importer. */
export const importRowSchema = z.object({
  code: codeSchema,
  title: titleSchema,
  category: categorySchema,
  status: statusSchema,
  // Empty CSV cell → undefined (falls back to the importing user).
  createdBy: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().trim().min(1).optional(),
  ),
});
