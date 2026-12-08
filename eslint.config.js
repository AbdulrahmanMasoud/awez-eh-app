import js from '@eslint/js';
import next from '@next/eslint-plugin-next';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

import awez from './packages/config/src/eslint-plugin.js';

const tests = ['**/*.test.{ts,tsx}', 'apps/web/e2e/**', 'apps/web/vitest.setup.ts'];

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/.next/**',
      '**/dist/**',
      '**/coverage/**',
      '**/playwright-report/**',
      '**/test-results/**',
      '.worktrees/**',
      'docs/**',
      'apps/web/public/**',
      'apps/web/next-env.d.ts',
      'packages/api/src/schema.d.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  ...tseslint.configs.stylistic,
  {
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: {
      // CLAUDE.md, definition of done 3: no `any`, and no silenced error without its reason.
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': [
        'error',
        { 'ts-expect-error': 'allow-with-description', 'ts-ignore': true, minimumDescriptionLength: 10 },
      ],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-console': ['error', { allow: ['error', 'warn'] }],
      eqeqeq: 'error',
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    // The brand's rules, for everything that draws a screen. The tokens are where hex lives.
    files: ['apps/**/*.{ts,tsx}', 'packages/**/*.{ts,tsx}'],
    ignores: [...tests, 'packages/tokens/**', 'packages/i18n/src/{ar,en}.ts'],
    plugins: { awez },
    rules: {
      'awez/no-physical-direction': 'error',
      'awez/no-literal-text': 'error',
      'awez/no-hex-color': 'error',
    },
  },
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    plugins: { '@next/next': next },
    settings: { next: { rootDir: 'apps/web' } },
    rules: { ...next.configs.recommended.rules, ...next.configs['core-web-vitals'].rules },
  },
  {
    // Packages are shared with the mobile app: nothing of the web's runtime, nothing of an app.
    files: ['packages/**/*.{ts,tsx,js,mjs}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'next', message: 'Packages hold no Next.js code: the mobile app uses them too.' },
            { name: 'react-dom', message: 'Packages hold no React DOM code: the mobile app uses them too.' },
          ],
          patterns: [
            { group: ['next/*', 'react-dom/*'], message: 'Packages hold no Next.js or React DOM code.' },
            {
              group: ['@awez/web', '@awez/web/*', '@awez/mobile', '@awez/mobile/*', '**/apps/*', '**/apps/**'],
              message: 'Packages never import from apps.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['scripts/**', 'packages/*/scripts/**', 'apps/web/scripts/**', 'apps/web/e2e/**'],
    rules: { 'no-console': 'off' },
  },
  {
    files: tests,
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
);
