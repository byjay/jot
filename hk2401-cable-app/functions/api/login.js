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
    const name = String(body?.name || "").trim();
    const password = String(body?.password || "");
    const users = [env.USER1, env.USER2].filter(Boolean);

    if (!name || !password) {
      return json({ ok: false, message: "name_and_password_required" }, { status: 400 });
    }

    if (!users.includes(name)) {
      return json({ ok: false, message: "invalid_user" }, { status: 401 });
    }

    if (!env.USER_PASSWORD || password !== env.USER_PASSWORD) {
      return json({ ok: false, message: "invalid_password" }, { status: 401 });
    }

    return json({
      ok: true,
      user: {
        name,
        role: "Operator",
      },
    });
  } catch (error) {
    return json({ ok: false, message: "invalid_request" }, { status: 400 });
  }
}
