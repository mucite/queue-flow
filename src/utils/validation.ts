/**
 * Form validation utilities using shared Zod schemas
 * Ensures consistent validation between frontend and backend
 */
import { z } from 'zod';
import {
  userRegistrationSchema,
  userLoginSchema,
  type UserRegistration,
  type UserLogin
} from 'queue-validation-shared';

/**
 * Validates registration form data
 * Returns validation errors or null if valid
 */
export const validateRegistration = (data: unknown): { errors: Record<string, string> } | null => {
  const result = userRegistrationSchema.safeParse(data);

  if (result.success) {
    return null;
  }

  const errors: Record<string, string> = {};
  result.error.issues.forEach((issue) => {
    const field = issue.path[0] as string;
    if (field) {
      errors[field] = issue.message;
    }
  });

  return { errors };
};

/**
 * Validates login form data
 * Returns validation errors or null if valid
 */
export const validateLogin = (data: unknown): { errors: Record<string, string> } | null => {
  const result = userLoginSchema.safeParse(data);

  if (result.success) {
    return null;
  }

  const errors: Record<string, string> = {};
  result.error.issues.forEach((issue) => {
    const field = issue.path[0] as string;
    if (field) {
      errors[field] = issue.message;
    }
  });

  return { errors };
};

/**
 * Validates a single field using a Zod schema
 */
export const validateField = <T>(schema: z.ZodSchema<T>, value: unknown): string | null => {
  const result = schema.safeParse(value);

  if (result.success) {
    return null;
  }

  return result.error.issues[0]?.message || 'Validation failed';
};

// Export types for use in components
export type { UserRegistration, UserLogin };
