import { defineConfig } from 'vitest/config';
export default defineConfig({ resolve: { alias: { '@': new URL('./src', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1') } }, test: { testTimeout: 30_000, include: ['tests/**/*.test.ts'] } });
