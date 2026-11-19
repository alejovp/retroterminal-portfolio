import React from 'react';
import { spyOn } from 'bun:test';
import { act, render, type RenderOptions } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router';
import {
  CHAT_STREAM_PING,
  encodeChatEvent,
  type ChatStreamEvent,
} from '@portfolio/shared/chat-stream';
import { ChatSessionProvider } from '@/components/chat/ChatSessionProvider/ChatSessionProvider';

const APP_PATHS = ['/', '/projects', '/about', '/chat', '/admin'];

export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity, gcTime: Infinity },
      mutations: { retry: false },
    },
  });
}

function createProviders(queryClient: QueryClient) {
  return function Providers({ children }: { children: React.ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <ChatSessionProvider>{children}</ChatSessionProvider>
      </QueryClientProvider>
    );
  };
}

function createTestRouter(ui: React.ReactElement, route: string) {
  const rootRoute = createRootRoute({
    component: () => (
      <>
        {ui}
        <Outlet />
      </>
    ),
  });
  const childRoutes = APP_PATHS.map((path) =>
    createRoute({ getParentRoute: () => rootRoute, path, component: () => null }),
  );
  return createRouter({
    routeTree: rootRoute.addChildren(childRoutes),
    history: createMemoryHistory({ initialEntries: [route] }),
  });
}

interface CustomRenderOptions extends Omit<RenderOptions, 'wrapper'> {
  queryClient?: QueryClient;
  route?: string;
}

function customRender(ui: React.ReactElement, options: CustomRenderOptions = {}) {
  const { queryClient = createTestQueryClient(), route, ...renderOptions } = options;
  const wrapper = createProviders(queryClient);
  const user = userEvent.setup();

  if (route === undefined) {
    return { user, queryClient, ...render(ui, { wrapper, ...renderOptions }) };
  }

  const router = createTestRouter(ui, route);
  return {
    user,
    queryClient,
    router,
    ...render(<RouterProvider router={router} />, { wrapper, ...renderOptions }),
  };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

type SseResponseOptions = { pings?: boolean; endWithoutDone?: boolean };

export function sseResponse(events: ChatStreamEvent[], options: SseResponseOptions = {}): Response {
  const encoder = new TextEncoder();
  const lastEvent = events.at(-1);
  const replyEnded = lastEvent?.type === 'done' || lastEvent?.type === 'error';
  const closesAfterEvents = replyEnded || options.endWithoutDone === true;

  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const event of events) {
        if (options.pings) {
          controller.enqueue(encoder.encode(CHAT_STREAM_PING));
        }

        controller.enqueue(encoder.encode(encodeChatEvent(event)));
      }

      if (options.pings) {
        controller.enqueue(encoder.encode(CHAT_STREAM_PING));
      }

      if (closesAfterEvents) {
        controller.close();
      }
    },
  });

  return new Response(body, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
  });
}

export type FetchCall = { url: string; method: string; body: string };

export function stubFetch(handler: (call: FetchCall) => Response | Promise<Response>) {
  const calls: FetchCall[] = [];
  spyOn(globalThis, 'fetch').mockImplementation((async (
    input: RequestInfo | URL,
    init?: RequestInit,
  ) => {
    const url = input instanceof Request ? input.url : String(input);
    const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
    const body = typeof init?.body === 'string' ? init.body : '';
    const call = { url, method, body };
    calls.push(call);
    return handler(call);
  }) as typeof fetch);
  return calls;
}

export function stubReducedMotion(reduce: boolean): void {
  spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: reduce && query === '(prefers-reduced-motion: reduce)',
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList,
  );
}

export function stubMediaQueries(matchesByQuery: Record<string, boolean>): {
  change(query: string, matches: boolean): void;
  changeListenerCount(query: string): number;
} {
  const currentMatches = { ...matchesByQuery };
  const changeListeners = new Map<string, Set<(event: MediaQueryListEvent) => void>>();

  spyOn(window, 'matchMedia').mockImplementation((query: string) => {
    return {
      get matches() {
        return currentMatches[query] ?? false;
      },
      media: query,
      onchange: null,
      addEventListener: (type: string, listener: (event: MediaQueryListEvent) => void) => {
        if (type !== 'change') {
          return;
        }

        const listeners = changeListeners.get(query) ?? new Set();

        listeners.add(listener);
        changeListeners.set(query, listeners);
      },
      removeEventListener: (type: string, listener: (event: MediaQueryListEvent) => void) => {
        if (type === 'change') {
          changeListeners.get(query)?.delete(listener);
        }
      },
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    } as unknown as MediaQueryList;
  });

  return {
    changeListenerCount(query: string) {
      return changeListeners.get(query)?.size ?? 0;
    },
    change(query: string, matches: boolean) {
      currentMatches[query] = matches;

      act(() => {
        for (const listener of changeListeners.get(query) ?? []) {
          listener({ matches, media: query } as MediaQueryListEvent);
        }
      });
    },
  };
}

const ANIMATION_FRAME_STEP_MS = 16;

export function stubAnimationFrames(): { advance(ms: number): void } {
  let clock = 0;
  let nextHandle = 1;
  let queue = new Map<number, FrameRequestCallback>();

  spyOn(window, 'requestAnimationFrame').mockImplementation((callback: FrameRequestCallback) => {
    const handle = nextHandle;
    nextHandle += 1;
    queue.set(handle, callback);

    return handle;
  });
  spyOn(window, 'cancelAnimationFrame').mockImplementation((handle: number) => {
    queue.delete(handle);
  });

  return {
    advance(ms: number) {
      const frameCount = Math.ceil(ms / ANIMATION_FRAME_STEP_MS);

      for (let frame = 0; frame < frameCount; frame += 1) {
        clock += ANIMATION_FRAME_STEP_MS;
        const dueCallbacks = [...queue.values()];
        queue = new Map();

        act(() => {
          for (const callback of dueCallbacks) {
            callback(clock);
          }
        });
      }
    },
  };
}

export * from '@testing-library/react';
export { customRender as render };
