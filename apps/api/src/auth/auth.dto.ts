import { z } from 'zod';
import { displayNameSchema } from '../users/users.dto.js';
import { COMMON_PASSWORDS } from './common-passwords.js';

const PASSWORD_MIN = 10;
const PASSWORD_MAX = 128;

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

/** The policy for new passwords: length and a common-password list, no composition rules. */
const newPassword = z
  .string()
  .min(PASSWORD_MIN)
  .max(PASSWORD_MAX)
  .refine((value) => !COMMON_PASSWORDS.has(value.toLowerCase()), 'This password is too common');

export const registerSchema = z.strictObject({
  email,
  password: newPassword,
  displayName: displayNameSchema,
});
export type RegisterDto = z.infer<typeof registerSchema>;

export const loginSchema = z.strictObject({
  email,
  // Only bounds the hashing work. The policy applies when a password is set, not when it is used.
  password: z.string().min(1).max(PASSWORD_MAX),
});
export type LoginDto = z.infer<typeof loginSchema>;

/** Resend-verification, forgot-password, and the address a login provider reports. */
export const emailSchema = z.strictObject({ email });
export type EmailDto = z.infer<typeof emailSchema>;

const token = z.string().min(1).max(100);

export const verifyEmailSchema = z.strictObject({ token });
export type VerifyEmailDto = z.infer<typeof verifyEmailSchema>;

export const resetPasswordSchema = z.strictObject({ token, password: newPassword });
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(PASSWORD_MAX),
  newPassword,
});
export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;

export interface MessageResponse {
  message: string;
}

export interface UserResponse {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}

/** What the web app needs to decide which parts to show. It is no protection: the guards are. */
export interface MeResponse extends UserResponse {
  hasPassword: boolean;
  /** Providers the account is linked to, also those that are turned off now. */
  linkedProviders: string[];
  permissions: string[];
}

export interface ProvidersResponse {
  /** The names of the login providers that have keys. */
  providers: string[];
}
