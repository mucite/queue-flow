/**
 * Form validation utilities using shared Zod schemas
 * Ensures consistent validation between frontend and backend
 */
import { z } from 'zod';
import {
  userRegistrationSchema,
  userLoginSchema,
  businessUserRegistrationSchema,
  businessLoginSchema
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

// Export types for use in components
