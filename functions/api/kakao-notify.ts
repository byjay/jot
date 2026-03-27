import { verifyAdmin, unauthorizedResponse, errorResponse, successResponse, type Env } from "./_utils";
import { resolveLoginMemberName } from "../../services/memberAccess";

async function ensureKakaoTokensTable(env: Env) {
    await env.DB.prepare(`
        CREATE TABLE IF NOT EXISTS kakao_tokens (
            member_name TEXT PRIMARY KEY,
            access_token TEXT NOT NULL,
            refresh_token TEXT NOT NULL,
            expires_at INTEGER NOT NULL,
            refresh_expires_at INTEGER NOT NULL,
            kakao_id INTEGER DEFAULT 0,
            nickname TEXT DEFAULT '',
            updated_at INTEGER NOT NULL
        )
    `).run();
}

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
    if (!(await verifyAdmin(request, env))) {
        return unauthorizedResponse();
    }

    if (!env.KAKAO_REST_API_KEY) {
        return errorResponse("KAKAO_REST_API_KEY가 설정되지 않았습니다.", 500);
    }

    try {
        const { message, excludeMember, link } = await request.json() as any;
        const excludedName = excludeMember ? resolveLoginMemberName(excludeMember) : null;

        if (!message) {
            return errorResponse("메시지 내용이 필요합니다.", 400);
        }

        await ensureKakaoTokensTable(env);

        const tokenRows = await env.DB.prepare(
            "SELECT * FROM kakao_tokens WHERE expires_at > ? OR refresh_expires_at > ? ORDER BY member_name ASC"
        ).bind(Date.now(), Date.now()).all() as any;

        const success: string[] = [];
        const failed: string[] = [];

        for (const row of tokenRows.results || []) {
            if (excludedName && row.member_name === excludedName) {
                continue;
            }

            let accessToken = row.access_token;

            if (Date.now() >= Number(row.expires_at || 0)) {
                if (Date.now() >= Number(row.refresh_expires_at || 0)) {
                    failed.push(`${row.member_name} (재로그인 필요)`);
                    continue;
                }

                const refreshResponse = await fetch("https://kauth.kakao.com/oauth/token", {
                    method: "POST",
                    headers: { "Content-Type": "application/x-www-form-urlencoded" },
                    body: new URLSearchParams({
                        grant_type: "refresh_token",
                        client_id: env.KAKAO_REST_API_KEY,
                        refresh_token: row.refresh_token
                    })
                });

                if (!refreshResponse.ok) {
                    failed.push(`${row.member_name} (토큰 갱신 실패)`);
                    continue;
                }

                const refreshData = await refreshResponse.json() as any;
                accessToken = refreshData.access_token;

                await env.DB.prepare(
                    "UPDATE kakao_tokens SET access_token = ?, refresh_token = ?, expires_at = ?, refresh_expires_at = ?, updated_at = ? WHERE member_name = ?"
                ).bind(
                    accessToken,
                    refreshData.refresh_token || row.refresh_token,
                    Date.now() + (Number(refreshData.expires_in || 0) * 1000),
                    refreshData.refresh_token_expires_in
                        ? Date.now() + (Number(refreshData.refresh_token_expires_in) * 1000)
                        : row.refresh_expires_at,
                    Date.now(),
                    row.member_name
                ).run();
            }

            const sendResponse = await fetch("https://kapi.kakao.com/v2/api/talk/memo/default/send", {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${accessToken}`,
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                body: new URLSearchParams({
                    template_object: JSON.stringify({
                        object_type: "text",
                        text: message,
                        link: link || {
                            web_url: "https://jot.blogreet.com",
                            mobile_web_url: "https://jot.blogreet.com"
                        },
                        button_title: "장부 확인하기"
                    })
                })
            });

            if (sendResponse.ok) {
                success.push(row.member_name);
            } else {
                const details = await sendResponse.text();
                failed.push(`${row.member_name} (${sendResponse.status}: ${details.slice(0, 80)})`);
            }
        }

        return successResponse({ success, failed });
    } catch (error: any) {
        return errorResponse(error.message || "Failed to send Kakao notifications");
    }
};
