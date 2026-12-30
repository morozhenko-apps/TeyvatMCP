import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import type { ProtocolHandler } from "./http";
import type { ReadService } from "../service";
import { callTool, tools } from "./tools";

export const statelessMcp: ProtocolHandler = async (request, createService) => {
  if (request.method !== "POST") {
    return new Response(null, { status: 405, headers: { Allow: "POST" } });
  }
  const server = new Server({ name: "TeyvatMCP", version: "0.1.0" }, {
    capabilities: { tools: {} },
  });
  server.onerror = () => {}; // Keep caller data out of SDK diagnostics.
  server.setRequestHandler(ListToolsRequestSchema, () => ({ tools }));
  let service: ReadService | undefined;
  server.setRequestHandler(CallToolRequestSchema, ({ params }) => {
    try {
      service ??= createService();
    } catch {
      return {
        isError: true,
        content: [{ type: "text", text: "SERVICE_NOT_CONFIGURED" }],
      };
    }
    return callTool(service, params.name, params.arguments);
  });

  const transport = new WebStandardStreamableHTTPServerTransport({
    enableJsonResponse: true,
    maxRequestBodySize: 64 * 1024,
  });
  try {
    await server.connect(transport);
    return await transport.handleRequest(request);
  } finally {
    await server.close();
  }
};
