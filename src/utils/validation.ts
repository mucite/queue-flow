/**
 * Form validation utilities using shared Zod schemas
 * Ensures consistent validation between frontend and backend
 */
import { z } from 'zod';
import {
  userRegistrationSchema,
  userLoginSchema,
  businessUserRegistrationSchema,
  businessLoginSchema,
  type UserRegistration,
  type UserLogin,
  type BusinessUserRegistration,
  type BusinessLogin
} from 'queue-validation-shared';

/**
 * Validates registration form data (for customers)
 * Returns validation errors or null if valid
 */
export const validateRegistration = (data: unknown): { errors: Record<string, string> } | null => {
  const result = userRegistrationSchema.safeParse(data);

  if (result.success) {
    return null;
  }

  const errors: Record<string, string> = {};
  result.error.issues.forEach((issue: z.ZodIssue) => {
    const field = issue.path[0] as string;
    if (field) {
      errors[field] = issue.message;
    }
  });

  return { errors };
};

/**
 * Validates business user registration form data (for staff/admin/provider)
 * Returns validation errors or null if valid
 */
export const validateBusinessRegistration = (data: unknown): { errors: Record<string, string> } | null => {
  const result = businessUserRegistrationSchema.safeParse(data);

  if (result.success) {
    return null;
  }

  const errors: Record<string, string> = {};
  result.error.issues.forEach((issue: z.ZodIssue) => {
    const field = issue.path[0] as string;
    if (field) {
      errors[field] = issue.message;
    }
  });

  return { errors };
};

/**
 * Validates login form data (for customers)
 * Returns validation errors or null if valid
 */
export const validateLogin = (data: unknown): { errors: Record<string, string> } | null => {
  const result = userLoginSchema.safeParse(data);

  if (result.success) {
    return null;
  }

  const errors: Record<string, string> = {};
  result.error.issues.forEach((issue: z.ZodIssue) => {
    const field = issue.path[0] as string;
    if (field) {
      errors[field] = issue.message;
    }
  });

  return { errors };
};

/**
 * Validates business login form data (for staff/admin/provider)
 * Returns validation errors or null if valid
 */
export const validateBusinessLogin = (data: unknown): { errors: Record<string, string> } | null => {
  const result = businessLoginSchema.safeParse(data);

  if (result.success) {
    return null;
  }

  const errors: Record<string, string> = {};
  result.error.issues.forEach((issue: z.ZodIssue) => {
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
export type { UserRegistration, UserLogin, BusinessUserRegistration, BusinessLogin };
