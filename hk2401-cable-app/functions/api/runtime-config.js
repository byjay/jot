function json(data, init = {}) {
  return new Response(JSON.stringify(data), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...(init.headers || {}),
    },
    status: init.status || 200,
  });
}

export async function onRequestGet(context) {
  const { env } = context;
  const users = [env.USER1, env.USER2].filter(Boolean);
  return json({
    ok: true,
    source: "cloudflare",
    users,
    adminIdHint: env.ADMIN_ID || env.ADMIN_EMAIL || "admin@secms.tech",
  });
}
