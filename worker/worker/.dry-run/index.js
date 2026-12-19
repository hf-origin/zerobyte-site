var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// ../src/data/content.ts
var siteContent = {
  site: {
    name: "ZeroByte_0X00"
  },
  accounts: [
    {
      handle: "zerobyte",
      name: "ZeroByte_0X00",
      avatar: "0X",
      role: {
        zh: "\u5F00\u53D1\u8005 / \u72EC\u7ACB\u521B\u4F5C\u8005",
        en: "Developer / Independent creator"
      },
      bio: {
        zh: "\u628A\u60F3\u6CD5\u5199\u6210\u80FD\u8DD1\u7684\u4E1C\u897F\u3002\u8FD9\u91CC\u653E\u4F5C\u54C1\u3001\u5199\u601D\u8003\uFF0C\u4E5F\u8BB0\u5F55\u8E29\u8FC7\u7684\u5751\u3002",
        en: "Turning ideas into things that run. Works, thoughts, and lessons learned along the way."
      },
      links: [{ label: "GitHub" }, { label: "Email" }, { label: "RSS" }]
    }
  ],
  works: [],
  discussions: []
};

// src/index.ts
function json(body, status, env) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN ?? "*"
    }
  });
}
__name(json, "json");
var index_default = {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN ?? "*",
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, Accept"
        }
      });
    }
    if (request.method !== "GET") {
      return json({ error: "method_not_allowed" }, 405, env);
    }
    const { pathname } = new URL(request.url);
    if (pathname === "/api/health") {
      const body = { ok: true };
      return json(body, 200, env);
    }
    if (pathname === "/api/site") {
      const body = { content: siteContent };
      return json(body, 200, env);
    }
    if (pathname === "/api/me") {
      const body = { account: null };
      return json(body, 200, env);
    }
    return json({ error: "not_found" }, 404, env);
  }
};
export {
  index_default as default
};
//# sourceMappingURL=index.js.map
