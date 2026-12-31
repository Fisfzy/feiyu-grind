import js from '@eslint/js';
import obsidianmd from 'eslint-plugin-obsidianmd';
import simpleImportSort from 'eslint-plugin-simple-import-sort';
import vitestPlugin from '@vitest/eslint-plugin';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  globalIgnores(['node_modules/**', 'reference/**', 'main.js', 'styles.css', 'coverage/**']),
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['eslint.config.mjs', 'esbuild.config.mjs', 'vitest.config.mts'],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
  {
    files: ['src/**/*.ts'],
    extends: [obsidianmd.configs.recommended],
    plugins: { 'simple-import-sort': simpleImportSort },
    languageOptions: {
      parserOptions: { project: './tsconfig.json', tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      'no-console': 'error',
      'no-eval': 'error',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports', fixStyle: 'separate-type-imports' }],
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/no-deprecated': 'error',
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
      'no-restricted-globals': ['error', { name: 'fetch', message: 'Use Obsidian requestUrl() instead of native fetch.' }],
      'no-restricted-properties': [
        'error',
        { property: 'innerHTML' },
        { property: 'outerHTML' },
        { property: 'insertAdjacentHTML' },
        { property: 'activeLeaf', message: 'Do not use deprecated workspace.activeLeaf.' },
      ],
      'obsidianmd/settings-tab/require-display': 'off',
      'obsidianmd/ui/sentence-case': 'off',
    },
  },
  {
    files: ['manifest.json'],
    languageOptions: { parser: tseslint.parser, parserOptions: { project: false } },
    plugins: { obsidianmd },
    rules: {
      'obsidianmd/validate-manifest': 'error',
      '@typescript-eslint/no-unused-expressions': 'off',
    },
  },
  {
    files: ['tests/**/*.ts'],
    ...vitestPlugin.configs.recommended,
    languageOptions: { globals: { ...globals.node } },
    plugins: {
      vitest: vitestPlugin,
      'simple-import-sort': simpleImportSort,
    },
    rules: {
      ...vitestPlugin.configs.recommended.rules,
      '@typescript-eslint/no-explicit-any': 'error',
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
    },
  },
  {
    files: ['tests/unit/model/**/*.ts'],
    rules: {
      'vitest/no-conditional-expect': 'off',
      'vitest/expect-expect': 'off',
      'vitest/valid-expect': 'off',
    },
  },
]);
