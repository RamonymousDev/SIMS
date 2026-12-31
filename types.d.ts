import type { User } from './src/types/domain';

declare module 'void' {
  interface CloudContextVariables {
    appUser: User;
  }
}

export {};
