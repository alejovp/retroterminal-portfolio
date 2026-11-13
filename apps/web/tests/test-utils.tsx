import React from 'react';
import { spyOn } from 'bun:test';
import { render, type RenderOptions } from '@testing-library/react';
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
import { ChatSessionProvider } from '@/components/chat/ChatSessionProvider/ChatSessionProvider';
import { ModalProvider } from '@/components/shared/ModalProvider/ModalProvider';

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
        <ModalProvider>
          <ChatSessionProvider>{children}</ChatSessionProvider>
        </ModalProvider>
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

export * from '@testing-library/react';
export { customRender as render };
