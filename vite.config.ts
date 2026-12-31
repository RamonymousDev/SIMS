import solid from '@solidjs/vite-plugin';
import { defineConfig } from 'vite';
import { voidPlugin } from 'void';

export default defineConfig({
  plugins: [
    voidPlugin(),
    solid({
      start: { middleware: './src/start-middleware.ts' },
      ssr: true,
      serverFunctions: true,
      env: false,
    }),
  ],
});
