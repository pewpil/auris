import { defineConfig } from 'oxlint';
import solidV2 from 'eslint-plugin-solid/configs/v2';

// Lint rules for the Auris dashboard.
//
// - `eslint-plugin-solid` v2 config runs as an oxlint JS plugin (Solid 2 aware).
// - The three TypeScript rules below are required by the dashboard web GUI
//   guidelines. `allowExpressions` keeps inline callbacks contextually typed
//   while named functions and function-valued variables still need written
//   parameter and return types.
export default defineConfig({
  jsPlugins: ['eslint-plugin-solid'],
  ignorePatterns: [
    'dist',
    'coverage',
    'node_modules',
    'playwright-report',
    'test-results',
    'src/generated/**',
    '**/*.gen.*',
    'file-routes.d.ts',
    'prisma/migrations/**',
  ],
  settings: solidV2.settings,
  rules: {
    ...solidV2.rules,
    'typescript/explicit-module-boundary-types': 'error',
    'typescript/explicit-function-return-type': [
      'error',
      { allowExpressions: true, allowTypedFunctionExpressions: true },
    ],
    'typescript/no-explicit-any': 'error',
  },
});
