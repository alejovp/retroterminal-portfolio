import { afterEach, beforeEach, expect, mock, spyOn } from 'bun:test';
import { act, cleanup } from '@testing-library/react';
import * as matchers from '@testing-library/jest-dom/matchers';
import { closeAllModals } from '../src/components/shared/Modal/open-modal';

expect.extend(matchers);

beforeEach(() => {
  spyOn(globalThis, 'fetch').mockImplementation((async (
    input: RequestInfo | URL,
  ): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input);
    throw new Error(`Unstubbed fetch: ${url}. Use stubFetch() from tests/test-utils.`);
  }) as typeof fetch);
});

afterEach(() => {
  act(() => {
    closeAllModals();
  });
  cleanup();
  mock.restore();
});
