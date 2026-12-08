
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      try {
        const result = await env.DB
          .prepare("SELECT 1 AS ok")
          .first();

        return Response.json({
          ok: true,
          database: result?.ok === 1 ? "connesso" : "da verificare"
        });
      } catch {
        return Response.json({
          ok: false,
          database: "non connesso"
        }, { status: 500 });
      }
    }

    if (url.pathname.startsWith("/api/")) {
      return Response.json(
        { error: "Endpoint non trovato" },
        { status: 404 }
      );
    }

    return env.ASSETS.fetch(request);
  }
};
