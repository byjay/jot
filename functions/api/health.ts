export const onRequestGet: PagesFunction = async () =>
  new Response(
    JSON.stringify({
      ok: true,
      service: 'jot-staging',
      version: 'fintech-v6-staging',
      time: new Date().toISOString(),
    }),
    { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } }
  );
