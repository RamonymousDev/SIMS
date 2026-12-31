import type { Component } from 'solid-js';
import type { Category, User } from '../types/domain';
import { FgModule } from './fg/FgModule';

export type ModuleProps = {
  me: User | null;
  canOperate: boolean;
};

export type AppModule = {
  slug: string;
  category: Category;
  label: string;
  short: string;
  description: string;
  icon: string;
  enabled: boolean;
  component: Component<ModuleProps>;
};

/**
 * Registry modul per kategori. Isi/fungsi tiap modul bebas berbeda;
 * yang dibagi adalah shell, route, dan guard akses (lihat ModuleHost).
 */
export const MODULES: AppModule[] = [
  {
    slug: 'fg',
    category: 'FG',
    label: 'Modul FG',
    short: 'FG',
    description: 'Modul khusus kategori FG.',
    icon: 'archive',
    enabled: true,
    component: FgModule,
  },
];

export const getModuleBySlug = (slug: string) => MODULES.find((module) => module.enabled && module.slug === slug) ?? null;
