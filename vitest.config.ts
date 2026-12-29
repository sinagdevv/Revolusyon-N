import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
// fileURLToPath, not URL.pathname: a path with a space (C:/Users/John Ray/...) comes back URL-encoded from .pathname and the alias breaks
export default defineConfig({ resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } }, test: { testTimeout: 120_000, include: ['tests/**/*.test.ts'] } });
