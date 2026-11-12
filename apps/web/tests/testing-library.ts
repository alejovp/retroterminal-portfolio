import { afterEach, expect, mock } from 'bun:test';
import { GlobalRegistrator } from '@happy-dom/global-registrator';
import { cleanup } from '@testing-library/react';
import * as matchers from '@testing-library/jest-dom/matchers';

if (GlobalRegistrator.isRegistered) {
  expect.extend(matchers);

  afterEach(() => {
    cleanup();
    mock.restore();
  });
}
