import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\//, replacement: `${resolve('src')}/` },
      { find: /^@test\//, replacement: `${resolve('tests')}/` },
      { find: /^obsidian$/, replacement: resolve('tests/obsidian/mock.ts') },
      { find: /^virtual:grind-pdf-reader$/, replacement: resolve('tests/stubs/virtualPdfReader.ts') },
    ],
  },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    clearMocks: true,
    restoreMocks: true,
    testTimeout: 15_000,
    hookTimeout: 15_000,
  },
});
