// 구(舊) 비밀번호 인증 엔드포인트.
// 하드코딩 비밀번호("2239")와 Authorization 헤더 방식은 폐기되었다.
// 관리자 인증은 POST /api/auth/admin (서버 환경변수 + 서명 세션 쿠키)만 사용한다.
export const onRequestPost: PagesFunction = async () =>
  new Response(JSON.stringify({ success: false, error: 'Deprecated: use POST /api/auth/admin' }), {
    status: 410,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

export const onRequestGet: PagesFunction = async () =>
  new Response(JSON.stringify({ error: 'Deprecated' }), {
    status: 410,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
