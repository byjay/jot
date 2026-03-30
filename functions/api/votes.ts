import { verifyAdmin, unauthorizedResponse, errorResponse, successResponse, Env } from "./_utils";

// GET: 활성 투표 목록 조회
export const onRequestGet: PagesFunction<Env> = async (context) => {
    try {
        const { env } = context;
        // 활성 투표 조회
        const { results: votes } = await env.DB.prepare(
            "SELECT * FROM votes WHERE active = 1 ORDER BY createdAt DESC"
        ).all();

        // 각 투표의 옵션 조회
        const votesWithOptions = await Promise.all(
            votes.map(async (vote: any) => {
                const { results: options } = await env.DB.prepare(
                    "SELECT * FROM vote_options WHERE voteId = ?"
                ).bind(vote.id).all();

                // 각 옵션의 투표자 조회
                const optionsWithVoters = await Promise.all(
                    options.map(async (opt: any) => {
                        const { results: voters } = await env.DB.prepare(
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

        return successResponse(votesWithOptions);
    } catch (e: any) {
        return errorResponse(e.message);
    }
};

// POST: 새 투표 생성 또는 투표 참여
export const onRequestPost: PagesFunction<Env> = async (context) => {
    try {
        const { env, request } = context;
        const body = await request.json() as any;

        // 투표 참여인 경우 (참여는 누구나 가능)
        if (body.voteId && body.optionId && body.voter) {
            // 기존 투표 취소 (한 사람당 한 투표에 하나만)
            await env.DB.prepare(
                "DELETE FROM vote_records WHERE voteId = ? AND voter = ?"
            ).bind(body.voteId, body.voter).run();

            // 새 투표 기록
            await env.DB.prepare(
                "INSERT INTO vote_records (voteId, optionId, voter, timestamp) VALUES (?, ?, ?, ?)"
            ).bind(body.voteId, body.optionId, body.voter, Date.now()).run();

            return successResponse();
        }

        // 새 투표 생성 (관리자 권한 필요)
        if (!(await verifyAdmin(request, env))) {
            return unauthorizedResponse();
        }

        const { title, options, createdBy, isMeetingVote, meetingLocation } = body;
        const timestamp = Date.now();

        // 투표 생성
        const result = await env.DB.prepare(
            "INSERT INTO votes (title, createdBy, createdAt, active, isMeetingVote, meetingLocation) VALUES (?, ?, ?, 1, ?, ?)"
        ).bind(title, createdBy, timestamp, isMeetingVote ? 1 : 0, meetingLocation || null).run();

        const voteId = result.meta?.last_row_id;

        // 옵션 생성
        for (const opt of options) {
            await env.DB.prepare(
                "INSERT INTO vote_options (voteId, label) VALUES (?, ?)"
            ).bind(voteId, opt).run();
        }

        return successResponse({ success: true, voteId });
    } catch (e: any) {
        return errorResponse(e.message);
    }
};

// PUT: 투표 상태 변경 (종료 등)
export const onRequestPut: PagesFunction<Env> = async (context) => {
    try {
        const { env, request } = context;

        // 투표 상태 변경은 관리자 권한 필요
        if (!(await verifyAdmin(request, env))) {
            return unauthorizedResponse();
        }

        const url = new URL(request.url);
        const id = url.searchParams.get("id");
        const body = await request.json() as any;

        if (!id) {
            return errorResponse("ID required", 400);
        }

        const existingVote = await env.DB.prepare(
            "SELECT * FROM votes WHERE id = ?"
        ).bind(id).first() as any;

        if (!existingVote) {
            return errorResponse("Vote not found", 404);
        }

        const nextTitle = typeof body.title === 'string' && body.title.trim()
            ? body.title.trim()
            : existingVote.title;
        const nextCreatedBy = typeof body.createdBy === 'string' && body.createdBy.trim()
            ? body.createdBy.trim()
            : existingVote.createdBy;
        const nextActive = body.active !== undefined ? (body.active ? 1 : 0) : existingVote.active;
        const nextIsMeetingVote = body.isMeetingVote !== undefined ? (body.isMeetingVote ? 1 : 0) : existingVote.isMeetingVote;
        const nextMeetingLocation = body.meetingLocation !== undefined
            ? (body.meetingLocation ? String(body.meetingLocation).trim() : null)
            : existingVote.meetingLocation;

        await env.DB.prepare(
            "UPDATE votes SET title = ?, createdBy = ?, active = ?, isMeetingVote = ?, meetingLocation = ? WHERE id = ?"
        ).bind(nextTitle, nextCreatedBy, nextActive, nextIsMeetingVote, nextMeetingLocation, id).run();

        if (Array.isArray(body.options)) {
            const optionLabels = body.options
                .map((option: any) => String(option ?? '').trim())
                .filter(Boolean);

            if (optionLabels.length < 2) {
                return errorResponse("At least 2 options required", 400);
            }

            const { results: existingOptions } = await env.DB.prepare(
                "SELECT id FROM vote_options WHERE voteId = ? ORDER BY id ASC"
            ).bind(id).all();

            for (let index = 0; index < optionLabels.length; index += 1) {
                const existingOption = existingOptions[index] as { id: number } | undefined;
                if (existingOption) {
                    await env.DB.prepare(
                        "UPDATE vote_options SET label = ? WHERE id = ?"
                    ).bind(optionLabels[index], existingOption.id).run();
                } else {
                    await env.DB.prepare(
                        "INSERT INTO vote_options (voteId, label) VALUES (?, ?)"
                    ).bind(id, optionLabels[index]).run();
                }
            }

            for (let index = optionLabels.length; index < existingOptions.length; index += 1) {
                const optionToDelete = existingOptions[index] as { id: number };
                await env.DB.prepare(
                    "DELETE FROM vote_records WHERE optionId = ?"
                ).bind(optionToDelete.id).run();
                await env.DB.prepare(
                    "DELETE FROM vote_options WHERE id = ?"
                ).bind(optionToDelete.id).run();
            }
        }

        return successResponse();
    } catch (e: any) {
        return errorResponse(e.message);
    }
};

// DELETE: 투표 기록 삭제 (투표 취소) 또는 관리자용 투표 전체 삭제
export const onRequestDelete: PagesFunction<Env> = async (context) => {
    try {
        const { env, request } = context;
        const url = new URL(request.url);
        const id = url.searchParams.get("id");
        const admin = url.searchParams.get("admin") === "true";

        // 관리자용: 전체 투표 삭제
        if (id && admin) {
            if (!(await verifyAdmin(request, env))) {
                return unauthorizedResponse();
            }

            // 관련된 투표 기록 먼저 삭제
            await env.DB.prepare(
                "DELETE FROM vote_records WHERE voteId = ?"
            ).bind(id).run();

            // 투표 옵션 삭제
            await env.DB.prepare(
                "DELETE FROM vote_options WHERE voteId = ?"
            ).bind(id).run();

            // 투표 자체 삭제
            await env.DB.prepare(
                "DELETE FROM votes WHERE id = ?"
            ).bind(id).run();

            return successResponse();
        }

        // 일반 사용자: 자신의 투표 취소 (본인 확인 등의 추가 로직이 필요할 수 있으나 현재는 body의 voter로 식별)
        const body = await request.json() as any;
        const { voteId, voter } = body;

        if (!voteId || !voter) {
            return errorResponse("voteId and voter required", 400);
        }

        await env.DB.prepare(
            "DELETE FROM vote_records WHERE voteId = ? AND voter = ?"
        ).bind(voteId, voter).run();

        return successResponse();
    } catch (e: any) {
        return errorResponse(e.message);
    }
};
