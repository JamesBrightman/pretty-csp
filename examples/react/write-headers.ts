import { writeFile } from 'node:fs/promises';
import { policy } from './policy';

// Run after the React app's build, from its project root.
await writeFile(
  'dist/_headers',
  `/*\n  Content-Security-Policy: ${policy.toHeader()}\n`,
);
