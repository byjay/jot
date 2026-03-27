
export interface Env {
    DB: D1Database;
    ADMIN_PASSWORD?: string;
    KAKAO_REST_API_KEY?: string;
    VITE_PERPLEXITY_API_KEY?: string;
    PERPLEXITY_API_KEY?: string;
    VITE_GROQ_API_KEY?: string;
    GROQ_API_KEY?: string;
    VITE_GROQ_API_KEY_2?: string;
    GROQ_API_KEY_2?: string;
}

/**
 * Verifies if the request has valid administrative authorization.
 * Checks the 'Authorization' header against the ADMIN_PASSWORD environment variable.
 */
export async function verifyAdmin(request: Request, env: Env): Promise<boolean> {
    const authHeader = request.headers.get("Authorization");
    const password = env.ADMIN_PASSWORD;

    if (!password) {
        console.error("ADMIN_PASSWORD not set in environment");
        return false;
    }

    // Support both 'Bearer <password>' and raw '<password>' for simplicity in this project
    const providedPassword = authHeader?.startsWith("Bearer ")
        ? authHeader.substring(7)
        : authHeader;

    return providedPassword === password;
}

/**
 * Standard unauthorized response
 */
export function unauthorizedResponse() {
    return new Response(JSON.stringify({ error: "Unauthorized: Admin access required" }), {
        status: 401,
        headers: { "Content-Type": "application/json" }
    });
}

/**
 * Standard error response
 */
export function errorResponse(message: string, status: number = 500) {
    return new Response(JSON.stringify({ error: message }), {
        status,
        headers: { "Content-Type": "application/json" }
    });
}

/**
 * Standard success response
 */
export function successResponse(data: any = { success: true }) {
    return new Response(JSON.stringify(data), {
        status: 200,
        headers: { "Content-Type": "application/json" }
    });
}
