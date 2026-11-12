import { afterAll, afterEach, beforeAll, expect } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import * as matchers from '@testing-library/jest-dom/matchers';

const DOM_URL = 'http://localhost:3000/';

function registerDom(): void {
  if (!GlobalRegistrator.isRegistered) {
    GlobalRegistrator.register({ url: DOM_URL });
  }
}

registerDom();

const { cleanup } = await import('@testing-library/react');

expect.extend(matchers);

export function setupDom(): void {
  beforeAll(() => {
    registerDom();
  });

  afterEach(() => {
    cleanup();
  });

  afterAll(async () => {
    await GlobalRegistrator.unregister();
  });
}
