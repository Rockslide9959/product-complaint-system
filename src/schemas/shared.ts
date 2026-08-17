import { z } from 'zod'

// Deliberately plain `.optional()` schemas with no z.preprocess/transform
// anywhere in this file. Preprocess/transform make Zod's "input" type
// (what the form can hold before validation) differ from its "output" type
// (what validation produces), which then fights react-hook-form's single
// FieldValues generic. Keeping input === output for every field lets
// useForm<T>/useFormContext<T>() stay simple everywhere in the app. Blank
// optional strings are left as '' here and stripped when building the
// Firestore write payload (see lib/firestore/removeUndefined.ts) instead of
// being converted to undefined at the schema layer.
export const optionalTrimmed = (max: number) => z.string().trim().max(max).optional()

const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/

export const requiredDateString = (label: string) =>
  z
    .string()
    .trim()
    .regex(isoDatePattern, `${label} must be a valid date`)
    .refine((value) => !Number.isNaN(new Date(value).getTime()), {
      message: `${label} must be a valid date`,
    })
    .refine((value) => new Date(value).getTime() <= Date.now(), {
      message: `${label} cannot be in the future`,
    })

export const optionalDateString = z
  .string()
  .trim()
  .refine((value) => value === '' || isoDatePattern.test(value), {
    message: 'Enter a valid date',
  })
  .refine((value) => value === '' || !Number.isNaN(new Date(value).getTime()), {
    message: 'Enter a valid date',
  })
  .optional()

export const evidenceLinkSchema = z
  .string()
  .trim()
  .url('Enter a valid link')
  .refine((value) => /^https?:\/\//i.test(value), {
    message: 'Links must start with http:// or https://',
  })
  .max(2000)
