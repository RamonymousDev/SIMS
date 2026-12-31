import { CATEGORIES, type User } from '../types/domain';

export const FULL_ACCESS_ROLES: readonly string[] = ['SuperAdmin', 'Manager'];

/**
 * Akses operasi per kategori.
 * - SuperAdmin/Manager: semua kategori.
 * - Staff: wajib 1–2 kategori, hanya kategori itu.
 * - Leader: wajib minimal 1 kategori (tidak ada lagi "kosong = semua"), hanya kategori itu.
 */
export const allowed = (u: Pick<User, 'role' | 'categories'>, category: string) => {
  if (!(CATEGORIES as readonly string[]).includes(category)) return false;
  const cats = u.categories.split(',').filter(Boolean);
  if (u.role === 'Staff') return cats.length >= 1 && cats.length <= 2 && cats.includes(category);
  if (u.role === 'Leader') return cats.length >= 1 && cats.includes(category);
  return FULL_ACCESS_ROLES.includes(u.role);
};

export const canOperateCategory = (user: User | null | undefined, category: string) => Boolean(user && allowed(user, category));
