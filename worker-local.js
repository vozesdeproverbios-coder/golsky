import { GolskyControl, handleRequest } from "./worker.js";
import * as simulation from "./mock-data.js";

export { GolskyControl };

export default {
  async fetch(request, env, ctx) {
    // The local configuration has a different name and cannot serve fixtures
    // from a deployed hostname, including a deployed preview.
    const host = new URL(request.url).hostname;
    if (!["localhost", "127.0.0.1", "[::1]"].includes(host) || request.headers.has("CF-Ray")) {
      return new Response("Simulação disponível apenas em desenvolvimento local", { status: 404 });
    }
    const response = await handleRequest(request, env, ctx, simulation);
    return redactSimulatedHtml(response);
  },
};

export function redactSimulatedHtml(response) {
  if (!response.headers.get("Content-Type")?.includes("text/html")) return response;
  return new HTMLRewriter()
    .on("#golsky-tv iframe, #scorebat-loader", { element(element) { element.remove(); } })
    .on("#scorebat-info", {
      element(element) { element.setInnerContent("ScoreBat desativado no modo simulado."); },
    })
    .transform(response);
}
