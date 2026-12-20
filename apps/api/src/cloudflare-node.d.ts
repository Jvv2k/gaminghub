declare module 'cloudflare:node' {
  import type { Server } from 'node:http';

  export interface HttpServerHandler {
    fetch(request: Request, env?: unknown, ctx?: unknown): Promise<Response>;
  }

  export function httpServerHandler(
    serverOrOptions: Server | { port: number },
  ): HttpServerHandler;
}
