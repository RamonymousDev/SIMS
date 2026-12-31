import { defineEnv } from 'void/env';
import { z } from 'zod';

const PLACEHOLDER_PASSWORDS = new Set([
  'ganti-password-ini',
  'changeme',
  'change-me',
  'password',
  'password123',
]);

export default defineEnv({
  APP_USER: z.string().trim().min(1, 'APP_USER wajib diisi.').max(64, 'APP_USER terlalu panjang.'),
  APP_PASSWORD: z
    .string()
    .min(12, 'APP_PASSWORD minimal 12 karakter.')
    .max(200, 'APP_PASSWORD terlalu panjang.')
    .refine((v) => !PLACEHOLDER_PASSWORDS.has(v.toLowerCase()), 'APP_PASSWORD tidak boleh memakai password contoh.'),
});
