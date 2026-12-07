import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import checkFile from 'eslint-plugin-check-file';
import importX from 'eslint-plugin-import-x';
import prettier from 'eslint-config-prettier/flat';

const sharedZones = [
  './src/components',
  './src/config',
  './src/hooks',
  './src/lib',
  './src/providers',
  './src/types',
  './src/utils',
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    plugins: {
      'check-file': checkFile,
      'import-x': importX,
    },
    settings: {
      'import-x/resolver': {
        typescript: { project: './tsconfig.json' },
        node: true,
      },
    },
    rules: {
      // Pre-existing debt: surface these as warnings instead of blocking builds.
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/ban-ts-comment': 'warn',
      '@typescript-eslint/no-empty-object-type': 'warn',
      '@typescript-eslint/consistent-type-imports': [
        'warn',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      'react/no-unescaped-entities': 'warn',
      // React Compiler rules shipped with eslint-plugin-react-hooks v6.
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
      'react-hooks/purity': 'warn',

      // File and folder naming: kebab-case everywhere in src/.
      'check-file/filename-naming-convention': [
        'error',
        { '**/*.{ts,tsx}': 'KEBAB_CASE' },
        { ignoreMiddleExtensions: true },
      ],
      'check-file/folder-naming-convention': ['error', { 'src/**': 'KEBAB_CASE' }],

      // Imports must resolve, must not be duplicated, and must follow the
      // unidirectional architecture: shared -> features -> app.
      'import-x/no-unresolved': 'error',
      'import-x/no-duplicates': 'warn',
      'import-x/no-restricted-paths': [
        'error',
        {
          zones: [
            // Features are the lowest layer: they cannot import app code.
            { target: './src/features', from: './src/app' },
            // Shared modules cannot depend on features or app.
            ...sharedZones.map((target) => ({
              target,
              from: ['./src/features', './src/app'],
            })),
            // Features must stay independent of one another.
            {
              target: './src/features/admin',
              from: './src/features',
              except: ['./admin'],
            },
            {
              target: './src/features/landing',
              from: './src/features',
              except: ['./landing'],
            },
            {
              target: './src/features/profile',
              from: './src/features',
              except: ['./profile'],
            },
            {
              target: './src/features/student',
              from: './src/features',
              except: ['./student'],
            },
          ],
        },
      ],
    },
  },
  {
    // Next.js route segments may use dynamic names such as [examId]; keep the
    // folder naming rule for application code only.
    files: ['src/app/**'],
    rules: {
      'check-file/folder-naming-convention': 'off',
    },
  },
  prettier,
  globalIgnores([
    'node_modules/**',
    '.next/**',
    'out/**',
    'build/**',
    'coverage/**',
    'playwright-report/**',
    'test-results/**',
    'next-env.d.ts',
    '*.tsbuildinfo',
  ]),
]);

export default eslintConfig;
