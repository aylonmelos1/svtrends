/// <reference types="@cloudflare/workers-types" />

/**
 * Cloudflare Worker para Proxy e Estáticos
 * Repassa qualquer /api/* para o seu backend oficial e serve a pasta public via "ASSETS" default.
 */

export interface Env {
  // Configurado pelo Wrangler como um binding para os static assets folder
  ASSETS: Fetcher;

  // URL Externa da API Backend. Definida no wrangler.toml, .dev.vars ou .env.production
  API_URL: string;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (
      request.method === "GET" &&
      (url.pathname === "/" || url.pathname === "" || url.pathname === "/index.html")
    ) {
      return env.ASSETS.fetch(new Request(new URL("/shopee-radar.html", url).toString(), request));
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Authorization",
        },
      });
    }

    // Roteamento: Rota de API faz o Proxy reverso Transparente
    if (url.pathname.startsWith('/api/') || url.pathname === '/api' || url.pathname.startsWith('/go/') || url.pathname === '/go') {
      const apiUrl = env.API_URL || "http://localhost:4000";

      // Reconstrói URL mantendo querystring integral (ex: ?id=1) e /api/*
      const proxyUrl = new URL(url.pathname + url.search, apiUrl);

      const proxyHeaders = new Headers(request.headers);
      proxyHeaders.set("x-forwarded-host", url.host);
      proxyHeaders.set("x-forwarded-proto", url.protocol.replace(":", ""));

      const requestInit: RequestInit = {
        method: request.method,
        headers: proxyHeaders,
        redirect: 'follow',
      };

      if (request.method !== "GET" && request.method !== "HEAD") {
        requestInit.body = request.body;
      }

      const proxyRequest = new Request(proxyUrl.toString(), requestInit);

      try {
        const response = await fetch(proxyRequest);

        // Retornamos nova resposta clareando origin handling de CORS para que o FE sempre possa consumir tranquilamente
        const finalResponse = new Response(response.body, response);
        finalResponse.headers.set('Access-Control-Allow-Origin', '*');
        finalResponse.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
        finalResponse.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');

        return finalResponse;
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Unknown proxy error";

        return new Response(JSON.stringify({ error: 'Proxy Request Failed', details: message }), {
          status: 502,
          headers: { 'Content-Type': 'application/json' }
        });
      }
    }

    // Rotas de arquivos estáticos (HTML, CSS, JS no public) e Root '/'
    // Fallback normal. Em Cloudflare Workers mais novos com 'assets = {...}', esse fetch é natural.
    return env.ASSETS.fetch(request);
  },
};
