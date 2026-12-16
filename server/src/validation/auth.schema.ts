import { z } from 'zod';

export const PASSWORD_COMPLEXITY_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,128}$/;

const emailSchema = z
  .string()
  .trim()
  .email()
  .transform((value) => value.toLowerCase());

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must be at most 128 characters long')
  .regex(
    PASSWORD_COMPLEXITY_REGEX,
    'Password must contain at least one uppercase letter, one lowercase letter, one digit, and one special character',
  );

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: z
    .string()
    .trim()
    .min(3, 'Display name must be at least 3 characters long')
    .max(30, 'Display name must be at most 30 characters long')
    .regex(
      /^[a-zA-Z0-9]+(?:[ _-][a-zA-Z0-9]+)*$/,
      'Display name can only contain letters, numbers, spaces, hyphens, and underscores, and cannot start or end with a separator',
    )
    .transform((value) => value.replace(/\s+/g, ' ')),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(1, 'Token is required').max(256, 'Token is too long'),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1, 'Token is required').max(256, 'Token is too long'),
  password: passwordSchema,
});
