/**
 * SFS (Cloudflare Workers-style) entrypoint for LEDS Insights.
 * Proxies GitHub App Device Flow endpoints (public client_id only, no client_secret)
 * so the static dashboard can authenticate users via GitHub and list their orgs/repos/devs.
 */

const GITHUB_HEADERS = {
  Accept: "application/json",
  "Content-Type": "application/json",
  "User-Agent": "leds-insights-sfs"
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

async function readJsonBody(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/github/config" && request.method === "GET") {
      const configuredClientId = String(env.GITHUB_CLIENT_ID || "").trim();
      return jsonResponse({
        deviceFlowSupported: true,
        hasDefaultClientId: Boolean(configuredClientId),
        defaultIsOAuthApp: /^Ov/i.test(configuredClientId)
      });
    }

    if (url.pathname === "/api/github/device/code" && request.method === "POST") {
      const body = await readJsonBody(request);
      const clientId = String(body.client_id || env.GITHUB_CLIENT_ID || "").trim();
      if (!clientId) {
        return jsonResponse(
          { error: "missing_client_id", error_description: "Configure GITHUB_CLIENT_ID no SFS ou informe o Client ID do GitHub App." },
          400
        );
      }

      const payload = { client_id: clientId };
      if (body.scope) {
        payload.scope = String(body.scope);
      } else if (/^Ov/i.test(clientId)) {
        payload.scope = "read:org repo read:user";
      }

      const ghRes = await fetch("https://github.com/login/device/code", {
        method: "POST",
        headers: GITHUB_HEADERS,
        body: JSON.stringify(payload)
      });
      const text = await ghRes.text();
      return new Response(text, {
        status: ghRes.status,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
      });
    }

    if (url.pathname === "/api/github/device/token" && request.method === "POST") {
      const body = await readJsonBody(request);
      const clientId = String(body.client_id || env.GITHUB_CLIENT_ID || "").trim();
      const deviceCode = String(body.device_code || "").trim();
      if (!clientId || !deviceCode) {
        return jsonResponse(
          { error: "invalid_request", error_description: "client_id e device_code são obrigatórios." },
          400
        );
      }

      const ghRes = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: GITHUB_HEADERS,
        body: JSON.stringify({
          client_id: clientId,
          device_code: deviceCode,
          grant_type: "urn:ietf:params:oauth:grant-type:device_code"
        })
      });
      const text = await ghRes.text();
      return new Response(text, {
        status: ghRes.status,
        headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
      });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not found", { status: 404 });
  }
};
