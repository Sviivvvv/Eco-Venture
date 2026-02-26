import { z } from 'zod';

// strips everything except digits
export const digitsOnly = (s) => String(s || '').replace(/\D+/g, '');

// basic field validators
export const emailSchema = z.string().email();
export const locationSchema = z.string().min(2).max(120);
export const seatsSchema = z.number().int().min(1);
export const paymentTypeSchema = z.enum(['pay_on_site', 'card']);

// YYYY-MM-DD date string with a real date check
export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((v) => !Number.isNaN(new Date(v).getTime()), 'Invalid date');

// checks if a date is within [start, end]
export function isWithinInclusive(dateStr, startStr, endStr) {
  const d = new Date(dateStr);
  return d >= new Date(startStr) && d <= new Date(endStr);
}

// credit card payload for saving masked details (no raw PAN stored)
export const cardInputSchema = z
  .object({
    nameOnCard: z.string().trim().min(2).max(120),

    // takes any input, keeps only digits, requires 16
    cardNumber: z
      .string()
      .transform(digitsOnly)
      .refine((v) => v.length === 16, { message: 'Card number must be exactly 16 digits' }),

    // month as 1..12
    expMonth: z.preprocess((v) => Number(String(v)), z.number().int().min(1).max(12)),

    // year as YYYY 
    expYear: z.preprocess(
      (v) => {
        const n = Number(String(v));
        return n < 100 ? 2000 + n : n;
      },
      z
        .number()
        .int()
        .min(new Date().getFullYear())
        .max(new Date().getFullYear() + 15)
    ),

    // CVC as 3–4 digits
    cvc: z
      .string()
      .transform(digitsOnly)
      .refine((v) => v.length >= 3 && v.length <= 4, { message: 'CVC must be 3-4 digits' }),
  })
  .transform((vals) => ({
    ...vals,
    brand: 'Card', // simple label for display
    last4: vals.cardNumber.slice(-4), // used in UI and notifications
  }));
