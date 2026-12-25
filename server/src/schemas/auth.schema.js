import { z } from 'zod';

// bcrypt reads only the first 72 bytes, so anything longer is refused instead of cut off.
const MAX_PASSWORD_BYTES = 72;

const fitsBcrypt = (value) => Buffer.byteLength(value, 'utf8') <= MAX_PASSWORD_BYTES;
const TOO_LONG = 'Password is too long (72 bytes at most)';

const name = z
  .string({ error: 'Name is required' })
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(60, 'Name must be at most 60 characters');

const email = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address').max(254, 'Email is too long'));

const newPassword = z
  .string({ error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .refine(fitsBcrypt, TOO_LONG)
  .regex(/\p{L}/u, 'Password needs at least one letter')
  .regex(/\d/, 'Password needs at least one number');

// A password being checked is not held to the rules for choosing one.
const existingPassword = z
  .string({ error: 'Password is required' })
  .min(1, 'Password is required')
  .refine(fitsBcrypt, TOO_LONG);

// strictObject rejects unknown keys, so a client cannot smuggle extra fields into a write.
export const registerSchema = z.strictObject({ name, email, password: newPassword });
export const loginSchema = z.strictObject({ email, password: existingPassword });
export const updateMeSchema = z.strictObject({ name });
export const changePasswordSchema = z.strictObject({
  currentPassword: existingPassword,
  newPassword,
});
export const deleteAccountSchema = z.strictObject({ password: existingPassword });
