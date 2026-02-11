
interface Env {
    ADMIN_PASSWORD?: string;
}

export const onRequestPost = async (context: any) => {
    const { request, env } = context;

    try {
        const { password } = await request.json();
        const CORRECT_PASSWORD = env.ADMIN_PASSWORD;

        if (!CORRECT_PASSWORD) {
            return new Response(JSON.stringify({ success: false, error: "Server Configuration Error: Password not set" }), {
                status: 500,
                headers: { "Content-Type": "application/json" }
            });
        }

        if (password === CORRECT_PASSWORD) {
            return new Response(JSON.stringify({ success: true }), {
                headers: { "Content-Type": "application/json" }
            });
        } else {
            return new Response(JSON.stringify({ success: false, error: "Invalid Password" }), {
                status: 401,
                headers: { "Content-Type": "application/json" }
            });
        }
    } catch (e: any) {
        return new Response(JSON.stringify({ success: false, error: e.message }), {
            status: 400,
            headers: { "Content-Type": "application/json" }
        });
    }
};
