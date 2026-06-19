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

export async function onRequestPost(context) {
  const { env, request } = context;
  try {
    const body = await request.json();
    const adminId = String(body?.adminId || "").trim();
    const password = String(body?.password || "");
    const expectedId = env.ADMIN_ID || env.ADMIN_EMAIL || "";

    if (!adminId || !password) {
      return json({ ok: false, message: "admin_id_and_password_required" }, { status: 400 });
    }

    if (!expectedId || adminId !== expectedId) {
      return json({ ok: false, message: "invalid_admin_id" }, { status: 401 });
    }

    if (!env.ADMIN_PASSWORD || password !== env.ADMIN_PASSWORD) {
      return json({ ok: false, message: "invalid_admin_password" }, { status: 401 });
    }

    return json({
      ok: true,
      user: {
        name: "Admin",
        role: "Admin",
      },
    });
  } catch (error) {
    return json({ ok: false, message: "invalid_request" }, { status: 400 });
  }
}
