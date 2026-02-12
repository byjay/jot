interface Env {
    DB: D1Database;
}

// GET: 활성 투표 목록 조회
export const onRequestGet: PagesFunction<Env> = async (context) => {
    try {
        // 활성 투표 조회
        const { results: votes } = await context.env.DB.prepare(
            "SELECT * FROM votes WHERE active = 1 ORDER BY createdAt DESC"
        ).all();

        // 각 투표의 옵션 조회
        const votesWithOptions = await Promise.all(
            votes.map(async (vote: any) => {
                const { results: options } = await context.env.DB.prepare(
                    "SELECT * FROM vote_options WHERE voteId = ?"
                ).bind(vote.id).all();

                // 각 옵션의 투표자 조회
                const optionsWithVoters = await Promise.all(
                    options.map(async (opt: any) => {
                        const { results: voters } = await context.env.DB.prepare(
                            "SELECT voter FROM vote_records WHERE optionId = ?"
                        ).bind(opt.id).all();
                        return {
                            id: opt.id.toString(),
                            label: opt.label,
                            voters: voters.map((v: any) => v.voter)
                        };
                    })
                );

                return {
                    id: vote.id,
                    title: vote.title,
                    options: optionsWithVoters,
                    createdBy: vote.createdBy,
                    createdAt: vote.createdAt,
                    active: vote.active === 1,
                    isMeetingVote: vote.isMeetingVote === 1,
                    meetingLocation: vote.meetingLocation
                };
            })
        );

        return new Response(JSON.stringify(votesWithOptions), {
            headers: { "Content-Type": "application/json" }
        });
    } catch (e: any) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
};

// POST: 새 투표 생성 또는 투표 참여
export const onRequestPost: PagesFunction<Env> = async (context) => {
    try {
        const body = await context.request.json() as any;

        // 투표 참여인 경우
        if (body.voteId && body.optionId && body.voter) {
            // 기존 투표 취소 (한 사람당 한 투표에 하나만)
            await context.env.DB.prepare(
                "DELETE FROM vote_records WHERE voteId = ? AND voter = ?"
            ).bind(body.voteId, body.voter).run();

            // 새 투표 기록
            await context.env.DB.prepare(
                "INSERT INTO vote_records (voteId, optionId, voter, timestamp) VALUES (?, ?, ?, ?)"
            ).bind(body.voteId, body.optionId, body.voter, Date.now()).run();

            return new Response(JSON.stringify({ success: true }), {
                headers: { "Content-Type": "application/json" }
            });
        }

        // 새 투표 생성
        const { title, options, createdBy, isMeetingVote, meetingLocation } = body;
        const timestamp = Date.now();

        // 투표 생성
        const result = await context.env.DB.prepare(
            "INSERT INTO votes (title, createdBy, createdAt, active, isMeetingVote, meetingLocation) VALUES (?, ?, ?, 1, ?, ?)"
        ).bind(title, createdBy, timestamp, isMeetingVote ? 1 : 0, meetingLocation || null).run();

        const voteId = result.meta?.last_row_id;

        // 옵션 생성
        for (const opt of options) {
            await context.env.DB.prepare(
                "INSERT INTO vote_options (voteId, label) VALUES (?, ?)"
            ).bind(voteId, opt).run();
        }

        return new Response(JSON.stringify({ success: true, voteId }), {
            headers: { "Content-Type": "application/json" }
        });
    } catch (e: any) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
};

// PUT: 투표 상태 변경 (종료 등)
export const onRequestPut: PagesFunction<Env> = async (context) => {
    try {
        const url = new URL(context.request.url);
        const id = url.searchParams.get("id");
        const body = await context.request.json() as any;

        if (!id) {
            return new Response("ID required", { status: 400 });
        }

        if (body.active !== undefined) {
            await context.env.DB.prepare(
                "UPDATE votes SET active = ? WHERE id = ?"
            ).bind(body.active ? 1 : 0, id).run();
        }

        return new Response(JSON.stringify({ success: true }), {
            headers: { "Content-Type": "application/json" }
        });
    } catch (e: any) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
};

// DELETE: 투표 기록 삭제 (투표 취소) 또는 관리자용 투표 전체 삭제
export const onRequestDelete: PagesFunction<Env> = async (context) => {
    try {
        const url = new URL(context.request.url);
        const id = url.searchParams.get("id");
        const admin = url.searchParams.get("admin");

        // 관리자용: 전체 투표 삭제
        if (id && admin === "true") {
            // 관련된 투표 기록 먼저 삭제
            await context.env.DB.prepare(
                "DELETE FROM vote_records WHERE voteId = ?"
            ).bind(id).run();

            // 투표 옵션 삭제
            await context.env.DB.prepare(
                "DELETE FROM vote_options WHERE voteId = ?"
            ).bind(id).run();

            // 투표本身 삭제
            await context.env.DB.prepare(
                "DELETE FROM votes WHERE id = ?"
            ).bind(id).run();

            return new Response(JSON.stringify({ success: true }), {
                headers: { "Content-Type": "application/json" }
            });
        }

        // 일반 사용자: 자신의 투표 취소
        const body = await context.request.json() as any;
        const { voteId, voter } = body;

        if (!voteId || !voter) {
            return new Response("voteId and voter required", { status: 400 });
        }

        await context.env.DB.prepare(
            "DELETE FROM vote_records WHERE voteId = ? AND voter = ?"
        ).bind(voteId, voter).run();

        return new Response(JSON.stringify({ success: true }), {
            headers: { "Content-Type": "application/json" }
        });
    } catch (e: any) {
        return new Response(JSON.stringify({ error: e.message }), { status: 500 });
    }
};
