import { z } from 'zod';
import { COMMON_PASSWORDS } from './common-passwords.js';

const PASSWORD_MIN = 10;
const PASSWORD_MAX = 128;
export const DISPLAY_NAME_MAX = 100;

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

/** The policy for new passwords: length and a common-password list, no composition rules. */
const newPassword = z
  .string()
  .min(PASSWORD_MIN)
  .max(PASSWORD_MAX)
  .refine((value) => !COMMON_PASSWORDS.has(value.toLowerCase()), 'is too common');

export const registerSchema = z.strictObject({
  email,
  password: newPassword,
  displayName: z.string().trim().min(1).max(DISPLAY_NAME_MAX),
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
