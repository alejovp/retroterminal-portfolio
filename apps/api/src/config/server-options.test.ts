import { expect, test } from 'bun:test';
import { createServerOptions } from './server-options';

test('server options', () => {
  const fetch = () => new Response('ok');
  const options = createServerOptions(8080, fetch);
  expect(options.idleTimeout).toBe(120);
  expect(options.port).toBe(8080);
  expect(options.fetch).toBe(fetch);
});
