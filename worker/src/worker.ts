// Deployment interlock: replace only after trusted OAuth and MCP integration.
// Never expose account data from this entrypoint before acceptance.
export default {
  async fetch(_request: Request): Promise<Response> {
    return new Response("SERVICE_NOT_CONFIGURED", {
      status: 503,
      headers: { "Cache-Control": "no-store", "Content-Type": "text/plain" },
    });
  },
};
