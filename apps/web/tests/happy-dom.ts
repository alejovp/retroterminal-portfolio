import { join, sep } from 'node:path';
import { GlobalRegistrator } from '@happy-dom/global-registrator';

if (process.env.npm_lifecycle_event !== 'test') {
  throw new Error(
    'Run the tests with `bun run test` (e.g. `bun run test apps/api`): it adds --isolate, which keeps the web DOM out of the other workspaces.',
  );
}

const webRoot = join(import.meta.dir, '..') + sep;

if (Bun.main.startsWith(webRoot)) {
  GlobalRegistrator.register({ url: 'http://localhost:3000/' });
}
