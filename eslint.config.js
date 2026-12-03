import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'coverage/**',
      'node_modules/**',
      '**/.astro/**',
      'website/.docusaurus/**',
      'website/build/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['website/docusaurus.config.js', 'website/sidebars.js'],
    languageOptions: { sourceType: 'commonjs' },
  },
);
