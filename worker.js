
const SESSION_COOKIE = "__Host-gar_admin";
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const NONCE_TTL_SECONDS = 5 * 60;
const GOOGLE_DISCOVERY_URL = "https://accounts.google.com/.well-known/openid-configuration";

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "Pragma": "no-cache",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders
    }
  });
}

function redirectResponse(location, extraHeaders = {}) {
  return new Response(null, {
    status: 302,
    headers: {
      Location: location,
      "Cache-Control": "no-store, max-age=0",
      "Referrer-Policy": "no-referrer",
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
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecode(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function getCookie(request, name) {
  const cookieHeader = request.headers.get("Cookie") || "";
  for (const part of cookieHeader.split(";")) {
    const [key, ...valueParts] = part.trim().split("=");
    if (key === name) return valueParts.join("=");
  }
  return null;
}

function hasSameOrigin(request, url) {
  return request.headers.get("Origin") === url.origin;
}

async function verifyGoogleIdToken(idToken, expectedClientId) {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Token Google non valido.");

  const header = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[0])));
  const claims = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[1])));

  if (header.alg !== "RS256" || typeof header.kid !== "string") {
    throw new Error("Firma Google non supportata.");
  }

  const discoveryResponse = await fetch(GOOGLE_DISCOVERY_URL, {
    headers: { Accept: "application/json" }
  });
  if (!discoveryResponse.ok) throw new Error("Impossibile leggere i metadati Google.");
  const discovery = await discoveryResponse.json();
  if (typeof discovery.jwks_uri !== "string") throw new Error("Indirizzo delle chiavi Google non disponibile.");

  const jwksResponse = await fetch(discovery.jwks_uri, {
    headers: { Accept: "application/json" }
  });
  if (!jwksResponse.ok) throw new Error("Impossibile verificare le chiavi Google.");

  const jwks = await jwksResponse.json();
  const jwk = (jwks.keys || []).find((key) => key.kid === header.kid && key.kty === "RSA");
  if (!jwk) throw new Error("Chiave di firma Google non trovata.");

  const publicKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );

  const signedData = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const signature = base64UrlDecode(parts[2]);
  const signatureIsValid = await crypto.subtle.verify(
    { name: "RSASSA-PKCS1-v1_5" },
    publicKey,
    signature,
    signedData
  );
  if (!signatureIsValid) throw new Error("Firma del token Google non valida.");

  const now = Math.floor(Date.now() / 1000);
  const audienceMatches = Array.isArray(claims.aud)
    ? claims.aud.includes(expectedClientId)
    : claims.aud === expectedClientId;

  if (claims.iss !== "https://accounts.google.com" && claims.iss !== "accounts.google.com") {
    throw new Error("Emittente Google non valido.");
  }
  if (!audienceMatches || (claims.azp && claims.azp !== expectedClientId)) {
    throw new Error("Il token non è destinato a GAR APP.");
  }
  if (!Number.isFinite(claims.exp) || claims.exp <= now) {
    throw new Error("Token Google scaduto.");
  }
  if (!Number.isFinite(claims.iat) || claims.iat > now + 60) {
    throw new Error("Data del token Google non valida.");
  }
  if (!(claims.email_verified === true || claims.email_verified === "true") || typeof claims.email !== "string" || !claims.sub) {
    throw new Error("Account Google non verificato.");
  }

  return claims;
}

async function createNonce(request, env) {
  const now = Math.floor(Date.now() / 1000);
  const nonce = base64UrlEncode(randomBytes(32));
  const state = base64UrlEncode(randomBytes(24));

  await env.DB.prepare(
    "DELETE FROM gar_auth_states WHERE expires_at < ?1"
  ).bind(now).run();

  await env.DB.prepare(
    "INSERT INTO gar_auth_states (state, expires_at, nonce) VALUES (?1, ?2, ?3)"
  ).bind(state, now + NONCE_TTL_SECONDS, nonce).run();

  return jsonResponse({ nonce });
}

async function completeGoogleSignIn(request, env, url) {
  if (!hasSameOrigin(request, url)) {
    return jsonResponse({ error: "Richiesta non autorizzata." }, 403);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Richiesta non valida." }, 400);
  }

  const credential = body?.credential;
  if (typeof credential !== "string" || credential.length > 12000) {
    return jsonResponse({ error: "Credenziale Google mancante o non valida." }, 400);
  }
  if (!env.GOOGLE_CLIENT_ID || !env.ADMIN_EMAIL) {
    return jsonResponse({ error: "Configurazione di accesso incompleta." }, 500);
  }

  try {
    const claims = await verifyGoogleIdToken(credential, env.GOOGLE_CLIENT_ID);
    const now = Math.floor(Date.now() / 1000);
    const nonce = claims.nonce;

    if (typeof nonce !== "string") {
      return jsonResponse({ error: "Verifica di sicurezza non valida. Riprova." }, 401);
    }

    const nonceRow = await env.DB.prepare(
      "SELECT state, expires_at FROM gar_auth_states WHERE nonce = ?1 LIMIT 1"
    ).bind(nonce).first();

    if (!nonceRow || nonceRow.expires_at <= now) {
      return jsonResponse({ error: "Richiesta di accesso scaduta. Riprova." }, 401);
    }

    await env.DB.prepare(
      "DELETE FROM gar_auth_states WHERE state = ?1"
    ).bind(nonceRow.state).run();

    const email = claims.email.trim().toLowerCase();
    const allowedEmail = String(env.ADMIN_EMAIL).trim().toLowerCase();
    if (email !== allowedEmail) {
      return jsonResponse({ error: "Questo account Google non è autorizzato a gestire GAR APP." }, 403);
    }

    const sessionToken = base64UrlEncode(randomBytes(32));
    const sessionHash = await sha256Hex(sessionToken);
    const expiresAt = now + SESSION_TTL_SECONDS;

    await env.DB.prepare(
      "INSERT INTO gar_admin_sessions (session_hash, email, expires_at) VALUES (?1, ?2, ?3)"
    ).bind(sessionHash, email, expiresAt).run();

    const cookie = `${SESSION_COOKIE}=${sessionToken}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}`;
    return jsonResponse(
      { ok: true, email },
      200,
      { "Set-Cookie": cookie }
    );
  } catch {
    return jsonResponse({ error: "Accesso Google non riuscito. Riprova." }, 401);
  }
}

async function getAdminSession(request, env) {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;

  const sessionHash = await sha256Hex(token);
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(
    "SELECT email, expires_at FROM gar_admin_sessions WHERE session_hash = ?1 LIMIT 1"
  ).bind(sessionHash).first();

  if (!row || row.expires_at <= now) {
    if (row) {
      await env.DB.prepare("DELETE FROM gar_admin_sessions WHERE session_hash = ?1")
        .bind(sessionHash).run();
    }
    return null;
  }

  return { email: row.email };
}

async function logout(request, env, url) {
  if (!hasSameOrigin(request, url)) {
    return jsonResponse({ error: "Richiesta non autorizzata." }, 403);
  }

  const token = getCookie(request, SESSION_COOKIE);
  if (token) {
    const sessionHash = await sha256Hex(token);
    await env.DB.prepare("DELETE FROM gar_admin_sessions WHERE session_hash = ?1")
      .bind(sessionHash).run();
  }

  return jsonResponse(
    { ok: true },
    200,
    { "Set-Cookie": `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0` }
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health" && request.method === "GET") {
      try {
        const result = await env.DB.prepare("SELECT 1 AS ok").first();
        return jsonResponse({
          ok: true,
          database: result?.ok === 1 ? "connesso" : "da verificare"
        });
      } catch {
        return jsonResponse({ ok: false, database: "non connesso" }, 500);
      }
    }

    if (url.pathname === "/api/auth/config" && request.method === "GET") {
      if (!env.GOOGLE_CLIENT_ID) {
        return jsonResponse({ error: "Configurazione Google incompleta." }, 500);
      }
      return jsonResponse({ clientId: env.GOOGLE_CLIENT_ID });
    }

    if (url.pathname === "/api/auth/nonce" && request.method === "GET") {
      try {
        return await createNonce(request, env);
      } catch {
        return jsonResponse({ error: "Impossibile avviare l'accesso. Riprova." }, 500);
      }
    }

    if (url.pathname === "/api/auth/google" && request.method === "POST") {
      return completeGoogleSignIn(request, env, url);
    }

    if (url.pathname === "/api/auth/me" && request.method === "GET") {
      try {
        const session = await getAdminSession(request, env);
        return jsonResponse(session
          ? { authenticated: true, email: session.email }
          : { authenticated: false }
        );
      } catch {
        return jsonResponse({ authenticated: false }, 500);
      }
    }

    if (url.pathname === "/api/auth/logout" && request.method === "POST") {
      try {
        return await logout(request, env, url);
      } catch {
        return jsonResponse({ error: "Non è stato possibile terminare la sessione." }, 500);
      }
    }

    if (url.pathname.startsWith("/api/admin/")) {
      try {
        const session = await getAdminSession(request, env);
        if (!session) return jsonResponse({ error: "Accesso richiesto." }, 401);
        return jsonResponse({ error: "Funzione gestionale non ancora attivata." }, 404);
      } catch {
        return jsonResponse({ error: "Errore durante la verifica dell'accesso." }, 500);
      }
    }

    if (url.pathname.startsWith("/api/")) {
      return jsonResponse({ error: "Endpoint non trovato." }, 404);
    }

    return env.ASSETS.fetch(request);
  }
};
