import type { User } from './lib/auth';

declare module 'void' {
  interface CloudContextVariables {
    appUser: User;
  }
}

export {};
