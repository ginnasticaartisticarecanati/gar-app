
const SESSION_COOKIE = "__Host-gar_admin";
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const NONCE_TTL_SECONDS = 5 * 60;
const GOOGLE_DISCOVERY_URL =
  "https://accounts.google.com/.well-known/openid-configuration";

const SECTIONS = [
  "bacheca",
  "moduli",
  "eventi",
  "documenti",
  "orari",
  "corsi",
  "faq",
  "staff"
];

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders
    }
  });
}

function randomBytes(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function base64UrlEncode(bytes) {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64UrlDecode(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(
    Math.ceil(normalized.length / 4) * 4,
    "="
  );
  const binary = atob(padded);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value)
  );

  return Array.from(new Uint8Array(digest))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

function getCookie(request, name) {
  const header = request.headers.get("Cookie") || "";

  for (const part of header.split(";")) {
    const [key, ...value] = part.trim().split("=");

    if (key === name) {
      return value.join("=");
    }
  }

  return null;
}

function sameOrigin(request, url) {
  return request.headers.get("Origin") === url.origin;
}

function validUrl(value) {
  if (!value) return "";

  try {
    const url = new URL(value);

    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}

function cleanText(value, maxLength) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

// ==========================================
// VERIFICA IDENTITÀ GOOGLE
// ==========================================

async function verifyGoogleIdToken(idToken, expectedClientId) {
  const parts = idToken.split(".");

  if (parts.length !== 3) {
    throw new Error("Token non valido");
  }

  const header = JSON.parse(
    new TextDecoder().decode(base64UrlDecode(parts[0]))
  );

  const claims = JSON.parse(
    new TextDecoder().decode(base64UrlDecode(parts[1]))
  );

  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Firma non valida");
  }

  const discoveryResponse = await fetch(GOOGLE_DISCOVERY_URL);

  if (!discoveryResponse.ok) {
    throw new Error("Verifica Google non disponibile");
  }

  const discovery = await discoveryResponse.json();

  const keysResponse = await fetch(discovery.jwks_uri);

  if (!keysResponse.ok) {
    throw new Error("Chiavi Google non disponibili");
  }

  const jwks = await keysResponse.json();

  const jwk = jwks.keys.find(key =>
    key.kid === header.kid && key.kty === "RSA"
  );

  if (!jwk) {
    throw new Error("Chiave Google non trovata");
  }

  const publicKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    {
      name: "RSASSA-PKCS1-v1_5",
      hash: "SHA-256"
    },
    false,
    ["verify"]
  );

  const signatureValid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    publicKey,
    base64UrlDecode(parts[2]),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`)
  );

  if (!signatureValid) {
    throw new Error("Firma Google non valida");
  }

  const now = Math.floor(Date.now() / 1000);

  const audienceValid = Array.isArray(claims.aud)
    ? claims.aud.includes(expectedClientId)
    : claims.aud === expectedClientId;

  if (
    !["https://accounts.google.com", "accounts.google.com"]
      .includes(claims.iss) ||
    !audienceValid ||
    (claims.azp && claims.azp !== expectedClientId) ||
    !claims.exp ||
    claims.exp <= now ||
    claims.iat > now + 60 ||
    !claims.sub ||
    typeof claims.email !== "string" ||
    claims.email_verified !== true ||
    typeof claims.nonce !== "string"
  ) {
    throw new Error("Identità Google non verificata");
  }

  return claims;
}

// ==========================================
// SESSIONI AMMINISTRATIVE
// ==========================================

async function getAdminSession(request, env) {
  const token = getCookie(request, SESSION_COOKIE);

  if (!token) return null;

  const hash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);

  const row = await env.DB.prepare(
    `SELECT email, expires_at
     FROM gar_admin_sessions
     WHERE session_hash = ?1 AND expires_at > ?2`
  ).bind(hash, now).first();

  if (!row) return null;

  if (
    row.email.toLowerCase() !==
    String(env.ADMIN_EMAIL || "").trim().toLowerCase()
  ) {
    return null;
  }

  return row;
}

async function createNonce(env) {
  const now = Math.floor(Date.now() / 1000);
  const nonce = base64UrlEncode(randomBytes(32));
  const state = base64UrlEncode(randomBytes(24));

  await env.DB.prepare(
    "DELETE FROM gar_auth_states WHERE expires_at < ?1"
  ).bind(now).run();

  await env.DB.prepare(
    `INSERT INTO gar_auth_states
     (state, expires_at, nonce)
     VALUES (?1, ?2, ?3)`
  ).bind(state, now + NONCE_TTL_SECONDS, nonce).run();

  return nonce;
}

// ==========================================
// COMPLETAMENTO LOGIN GOOGLE
// ==========================================

async function completeGoogleLogin(request, env, url) {
  if (!sameOrigin(request, url)) {
    return jsonResponse({ error: "Richiesta non autorizzata" }, 403);
  }

  let body;

  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Richiesta non valida" }, 400);
  }

  const credential = body?.credential;

  if (
    typeof credential !== "string" ||
    credential.length > 12000
  ) {
    return jsonResponse({ error: "Credenziale non valida" }, 400);
  }

  if (!env.GOOGLE_CLIENT_ID || !env.ADMIN_EMAIL) {
    return jsonResponse(
      { error: "Configurazione accesso incompleta" },
      500
    );
  }

  try {
    const claims = await verifyGoogleIdToken(
      credential,
      env.GOOGLE_CLIENT_ID
    );

    const now = Math.floor(Date.now() / 1000);

    const nonceRow = await env.DB.prepare(
      `SELECT state, expires_at
       FROM gar_auth_states
       WHERE nonce = ?1 AND expires_at > ?2
       LIMIT 1`
    ).bind(claims.nonce, now).first();

    if (!nonceRow) {
      return jsonResponse(
        { error: "Richiesta scaduta. Riprova ad accedere." },
        401
      );
    }

    // Il nonce può essere usato una sola volta.
    await env.DB.prepare(
      "DELETE FROM gar_auth_states WHERE state = ?1"
    ).bind(nonceRow.state).run();

    const email = claims.email.trim().toLowerCase();
    const allowedEmail = String(env.ADMIN_EMAIL).trim().toLowerCase();

    if (email !== allowedEmail) {
      return jsonResponse(
        { error: "Account Google non autorizzato per Gestione GAR" },
        403
      );
    }

    const token = base64UrlEncode(randomBytes(32));
    const hash = await sha256Hex(token);
    const expiresAt = now + SESSION_TTL_SECONDS;

    await env.DB.prepare(
      `INSERT INTO gar_admin_sessions
       (session_hash, email, expires_at)
       VALUES (?1, ?2, ?3)`
    ).bind(hash, email, expiresAt).run();

    return jsonResponse(
      { ok: true, email },
      200,
      {
        "Set-Cookie":
          `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}`
      }
    );

  } catch (error) {
    console.error("GAR authentication error:", error);

    return jsonResponse(
      { error: "Accesso Google non riuscito. Riprova." },
      401
    );
  }
}

// ==========================================
// CONTENUTI: VALIDAZIONE E SALVATAGGIO
// ==========================================

function normalizeContent(data) {
  if (!data || typeof data !== "object") {
    throw new Error("Dati non validi");
  }

  const section = cleanText(data.section, 30);
  const title = cleanText(data.title, 180);
  const category = cleanText(data.category, 80);
  const summary = cleanText(data.summary, 500);
  const body = cleanText(data.body, 20000);

  if (!SECTIONS.includes(section)) {
    throw new Error("Sezione non valida");
  }

  if (!title) {
    throw new Error("Il titolo è obbligatorio");
  }

  const linkUrl = validUrl(cleanText(data.link_url, 2048));
  const imageUrl = validUrl(cleanText(data.image_url, 2048));

  if (linkUrl === null || imageUrl === null) {
    throw new Error("Gli indirizzi devono essere URL http o https");
  }

  const status = data.status || "bozza";

  if (!["bozza", "pubblicato", "archiviato"].includes(status)) {
    throw new Error("Stato non valido");
  }

  const eventDate = cleanText(data.event_date, 40);
  const expiresAt = cleanText(data.expires_at, 40);
  const sortOrder = Number.isInteger(data.sort_order)
    ? Math.max(-10000, Math.min(10000, data.sort_order))
    : 0;

  return {
    section,
    category,
    title,
    summary,
    body,
    linkUrl,
    imageUrl,
    eventDate: eventDate || null,
    expiresAt: expiresAt || null,
    status,
    featured: data.featured ? 1 : 0,
    sortOrder
  };
}

async function listAdminContent(env, url) {
  const section = url.searchParams.get("section");

  let result;

  if (section && SECTIONS.includes(section)) {
    result = await env.DB.prepare(
      `SELECT *
       FROM gar_content
       WHERE section = ?1
       ORDER BY updated_at DESC
       LIMIT 300`
    ).bind(section).all();
  } else {
    result = await env.DB.prepare(
      `SELECT *
       FROM gar_content
       ORDER BY updated_at DESC
       LIMIT 300`
    ).all();
  }

  return jsonResponse({
    items: result.results || []
  });
}

async function createContent(request, env) {
  let data;

  try {
    data = await request.json();
  } catch {
    return jsonResponse({ error: "Dati non validi" }, 400);
  }

  try {
    const content = normalizeContent(data);
    const id = crypto.randomUUID();

    await env.DB.prepare(
      `INSERT INTO gar_content
      (
        id, section, category, title, summary, body,
        link_url, image_url, event_date, expires_at,
        status, featured, sort_order
      )
      VALUES
      (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)`
    ).bind(
      id,
      content.section,
      content.category,
      content.title,
      content.summary,
      content.body,
      content.linkUrl,
      content.imageUrl,
      content.eventDate,
      content.expiresAt,
      content.status,
      content.featured,
      content.sortOrder
    ).run();

    return jsonResponse({ ok: true, id }, 201);

  } catch (error) {
    return jsonResponse(
      { error: error.message || "Impossibile salvare il contenuto" },
      400
    );
  }
}

async function updateContent(request, env, id) {
  let data;

  try {
    data = await request.json();
  } catch {
    return jsonResponse({ error: "Dati non validi" }, 400);
  }

  try {
    const content = normalizeContent(data);

    const result = await env.DB.prepare(
      `UPDATE gar_content
       SET section = ?1,
           category = ?2,
           title = ?3,
           summary = ?4,
           body = ?5,
           link_url = ?6,
           image_url = ?7,
           event_date = ?8,
           expires_at = ?9,
           status = ?10,
           featured = ?11,
           sort_order = ?12,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?13`
    ).bind(
      content.section,
      content.category,
      content.title,
      content.summary,
      content.body,
      content.linkUrl,
      content.imageUrl,
      content.eventDate,
      content.expiresAt,
      content.status,
      content.featured,
      content.sortOrder,
      id
    ).run();

    if (!result.meta?.changes) {
      return jsonResponse({ error: "Contenuto non trovato" }, 404);
    }

    return jsonResponse({ ok: true, id });

  } catch (error) {
    return jsonResponse(
      { error: error.message || "Impossibile aggiornare il contenuto" },
      400
    );
  }
}

// ==========================================
// LETTURA PUBBLICA
// Solo contenuti pubblicati.
// ==========================================

async function listPublicContent(env, url) {
  const section = url.searchParams.get("section");

  let result;

  const sqlBase = `
    SELECT
      id, section, category, title, summary, body,
      link_url, image_url, event_date, expires_at,
      featured, sort_order, created_at, updated_at
    FROM gar_content
    WHERE status = 'pubblicato'
      AND (
        expires_at IS NULL
        OR expires_at = ''
        OR date(expires_at) >= date('now')
      )
  `;

  if (section) {
    if (!SECTIONS.includes(section)) {
      return jsonResponse({ error: "Sezione non valida" }, 400);
    }

    result = await env.DB.prepare(
      `${sqlBase}
       AND section = ?1
       ORDER BY featured DESC, sort_order ASC, created_at DESC
       LIMIT 200`
    ).bind(section).all();

  } else {
    result = await env.DB.prepare(
      `${sqlBase}
       ORDER BY featured DESC, sort_order ASC, created_at DESC
       LIMIT 200`
    ).all();
  }

  return jsonResponse({
    items: result.results || []
  });
}

// ==========================================
// WORKER PRINCIPALE
// ==========================================

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    try {

      // --------------------------------------
      // SITO PUBBLICO E PAGINA AMMINISTRATIVA
      // --------------------------------------

      if (
        method === "GET" &&
        (path === "/gestione" || path === "/gestione/")
      ) {
        const assetRequest = new Request(
          new URL("/index.html", url.origin),
          {
            method: "GET",
            headers: request.headers
          }
        );

        return env.ASSETS.fetch(assetRequest);
      }

      // --------------------------------------
      // CONTROLLO DATABASE
      // --------------------------------------

      if (path === "/api/health" && method === "GET") {
        const result = await env.DB.prepare(
          "SELECT 1 AS ok"
        ).first();

        return jsonResponse({
          ok: true,
          database: result?.ok === 1 ? "connesso" : "da verificare"
        });
      }

      // --------------------------------------
      // AUTENTICAZIONE GOOGLE
      // --------------------------------------

      if (path === "/api/auth/config" && method === "GET") {
        if (!env.GOOGLE_CLIENT_ID) {
          return jsonResponse(
            { error: "Client ID Google non configurato" },
            500
          );
        }

        return jsonResponse({
          clientId: env.GOOGLE_CLIENT_ID
        });
      }

      if (path === "/api/auth/nonce" && method === "GET") {
        const nonce = await createNonce(env);
        return jsonResponse({ nonce });
      }

      if (path === "/api/auth/google" && method === "POST") {
        return completeGoogleLogin(request, env, url);
      }

      if (path === "/api/auth/me" && method === "GET") {
        const session = await getAdminSession(request, env);

        return jsonResponse(
          session
            ? { authenticated: true, email: session.email }
            : { authenticated: false },
          session ? 200 : 401
        );
      }

      if (path === "/api/auth/logout" && method === "POST") {
        if (!sameOrigin(request, url)) {
          return jsonResponse({ error: "Richiesta non autorizzata" }, 403);
        }

        const token = getCookie(request, SESSION_COOKIE);

        if (token) {
          const hash = await sha256Hex(token);

          await env.DB.prepare(
            "DELETE FROM gar_admin_sessions WHERE session_hash = ?1"
          ).bind(hash).run();
        }

        return jsonResponse(
          { ok: true },
          200,
          {
            "Set-Cookie":
              `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`
          }
        );
      }

      // --------------------------------------
      // CONTENUTI PUBBLICI
      // --------------------------------------

      if (path === "/api/public/content" && method === "GET") {
        return listPublicContent(env, url);
      }

      // --------------------------------------
      // API AMMINISTRATIVE PROTETTE
      // --------------------------------------

      if (path.startsWith("/api/admin/")) {
        const session = await getAdminSession(request, env);

        if (!session) {
          return jsonResponse(
            { error: "Accesso amministrativo richiesto" },
            401
          );
        }

        if (path === "/api/admin/content" && method === "GET") {
          return listAdminContent(env, url);
        }

        if (
          path === "/api/admin/content" &&
          method === "POST"
        ) {
          if (!sameOrigin(request, url)) {
            return jsonResponse(
              { error: "Richiesta non autorizzata" },
              403
            );
          }

          return createContent(request, env);
        }

        const match = path.match(
          /^\/api\/admin\/content\/([a-f0-9-]+)$/i
        );

        if (match && method === "PUT") {
          if (!sameOrigin(request, url)) {
            return jsonResponse(
              { error: "Richiesta non autorizzata" },
              403
            );
          }

          return updateContent(
            request,
            env,
            match[1]
          );
        }

        return jsonResponse(
          { error: "Operazione amministrativa non disponibile" },
          404
        );
      }

      if (path.startsWith("/api/")) {
        return jsonResponse({ error: "Endpoint non trovato" }, 404);
      }

      // --------------------------------------
      // FILE STATICI GAR APP
      // --------------------------------------

      return env.ASSETS.fetch(request);

    } catch (error) {
      console.error("GAR APP Worker:", error);

      return jsonResponse(
        { error: "Errore interno del servizio GAR APP" },
        500
      );
    }
  }
};
