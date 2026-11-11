export function createServerOptions(
  port: number,
  fetch: (request: Request) => Response | Promise<Response>,
) {
  return { port, fetch, idleTimeout: 120 };
}
