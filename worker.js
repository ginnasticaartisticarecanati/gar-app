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
// PORTE APERTE GAR - API
// ==========================================

const PA_FEE_PER_ATHLETE = 10;

function paId() {
  return crypto.randomUUID();
}

function paDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function paAgeOnDate(birthDate, referenceDate) {
  if (!paDate(birthDate) || !paDate(referenceDate)) return null;
  const birth = new Date(`${birthDate}T12:00:00Z`);
  const ref = new Date(`${referenceDate}T12:00:00Z`);
  let age = ref.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday = ref.getUTCMonth() < birth.getUTCMonth() ||
    (ref.getUTCMonth() === birth.getUTCMonth() && ref.getUTCDate() < birth.getUTCDate());
  if (beforeBirthday) age--;
  return age;
}

async function paListEditions(env) {
  const result = await env.DB.prepare(
    `SELECT id, name, status, start_date, end_date, registration_open
     FROM gar_pa_editions
     WHERE status = 'attiva' AND registration_open = 1
     ORDER BY start_date ASC`
  ).all();
  return jsonResponse({ editions: result.results || [] });
}

async function paPublicSchedule(env, url) {
  const editionId = cleanText(url.searchParams.get('edition_id'), 80);
  if (!editionId) return jsonResponse({ error: 'Edizione mancante' }, 400);
  const edition = await env.DB.prepare(
    `SELECT id, name, start_date, end_date FROM gar_pa_editions
     WHERE id = ?1 AND status = 'attiva' AND registration_open = 1`
  ).bind(editionId).first();
  if (!edition) return jsonResponse({ error: 'Edizione non disponibile' }, 404);

  const weeks = await env.DB.prepare(
    `SELECT id, label, start_date, end_date, sort_order
     FROM gar_pa_weeks WHERE edition_id = ?1 AND enabled = 1
     ORDER BY sort_order, start_date`
  ).bind(editionId).all();
  const courses = await env.DB.prepare(
    `SELECT id, name, age_min, age_max, selection_only, sort_order
     FROM gar_pa_courses WHERE edition_id = ?1 AND enabled = 1
     ORDER BY sort_order, name`
  ).bind(editionId).all();
  const sessions = await env.DB.prepare(
    `SELECT s.id, s.week_id, s.course_id, s.session_date, s.start_time, s.end_time,
            c.name AS course_name, c.age_min, c.age_max, c.selection_only
     FROM gar_pa_sessions s
     JOIN gar_pa_courses c ON c.id = s.course_id
     WHERE s.edition_id = ?1 AND s.enabled = 1 AND c.enabled = 1
     ORDER BY s.session_date, s.start_time, c.sort_order`
  ).bind(editionId).all();
  return jsonResponse({ edition, weeks: weeks.results || [], courses: courses.results || [], sessions: sessions.results || [] });
}

async function paSubmitRequest(request, env, url) {
  if (!sameOrigin(request, url)) return jsonResponse({ error: 'Richiesta non autorizzata' }, 403);
  let data;
  try { data = await request.json(); } catch { return jsonResponse({ error: 'Dati non validi' }, 400); }

  const editionId = cleanText(data?.edition_id, 80);
  const parentFirst = cleanText(data?.parent_first_name, 100);
  const parentLast = cleanText(data?.parent_last_name, 100);
  const email = cleanText(data?.email, 254).toLowerCase();
  const phone = cleanText(data?.phone, 40);
  const athletes = Array.isArray(data?.athletes) ? data.athletes : [];
  if (!editionId || !parentFirst || !parentLast || !/^\S+@\S+\.\S+$/.test(email) || !phone || !athletes.length || athletes.length > 10) {
    return jsonResponse({ error: 'Controlla i dati del genitore e degli atleti.' }, 400);
  }

  const edition = await env.DB.prepare(
    `SELECT id FROM gar_pa_editions WHERE id = ?1 AND status = 'attiva' AND registration_open = 1`
  ).bind(editionId).first();
  if (!edition) return jsonResponse({ error: 'Le prenotazioni per questa edizione non sono aperte.' }, 409);

  const prepared = [];
  for (const athlete of athletes) {
    const firstName = cleanText(athlete?.first_name, 100);
    const lastName = cleanText(athlete?.last_name, 100);
    const birthDate = cleanText(athlete?.birth_date, 10);
    const weekId = cleanText(athlete?.week_id, 80);
    const sessionIds = Array.isArray(athlete?.session_ids) ? [...new Set(athlete.session_ids.map(x => cleanText(x, 80)).filter(Boolean))] : [];
    if (!firstName || !lastName || !weekId || sessionIds.length < 1 || sessionIds.length > 2 || (birthDate && !paDate(birthDate))) {
      return jsonResponse({ error: `Controlla i dati e le prove di ${firstName || 'un atleta'}: è possibile scegliere da una a due prove nella stessa settimana.` }, 400);
    }
    const week = await env.DB.prepare(
      `SELECT id FROM gar_pa_weeks WHERE id = ?1 AND edition_id = ?2 AND enabled = 1`
    ).bind(weekId, editionId).first();
    if (!week) return jsonResponse({ error: 'Una delle settimane selezionate non è disponibile.' }, 409);

    const placeholders = sessionIds.map(() => '?').join(',');
    const sessionsResult = await env.DB.prepare(
      `SELECT s.id, s.week_id, s.course_id, s.session_date, s.start_time, s.end_time,
              c.name AS course_name, c.age_min, c.age_max, c.selection_only
       FROM gar_pa_sessions s JOIN gar_pa_courses c ON c.id = s.course_id
       WHERE s.edition_id = ? AND s.enabled = 1 AND c.enabled = 1 AND s.id IN (${placeholders})`
    ).bind(editionId, ...sessionIds).all();
    const chosen = sessionsResult.results || [];
    if (chosen.length !== sessionIds.length || chosen.some(x => x.week_id !== weekId || x.selection_only)) {
      return jsonResponse({ error: 'Una o più prove non sono disponibili o non appartengono alla settimana scelta.' }, 409);
    }
    if (birthDate) {
      for (const session of chosen) {
        const age = paAgeOnDate(birthDate, session.session_date);
        if (age === null || (session.age_min !== null && age < session.age_min) || (session.age_max !== null && age > session.age_max)) {
          return jsonResponse({ error: `${firstName}: l'età non è compatibile con il corso ${session.course_name}.` }, 400);
        }
      }
    }
    if (chosen.length === 2) {
      const a = chosen[0], b = chosen[1];
      if (a.session_date === b.session_date && a.start_time < b.end_time && b.start_time < a.end_time) {
        return jsonResponse({ error: `${firstName}: le due prove selezionate si sovrappongono.` }, 400);
      }
    }
    prepared.push({ firstName, lastName, birthDate: birthDate || null, weekId, sessions: chosen });
  }

  const familyId = paId();
  const requestId = paId();
  const statements = [
    env.DB.prepare(`INSERT INTO gar_pa_families (id, parent_first_name, parent_last_name, email, phone) VALUES (?1, ?2, ?3, ?4, ?5)`)
      .bind(familyId, parentFirst, parentLast, email, phone),
    env.DB.prepare(`INSERT INTO gar_pa_requests (id, family_id, edition_id, email_status, notes) VALUES (?1, ?2, ?3, 'da_inviare', NULL)`)
      .bind(requestId, familyId, editionId)
  ];
  const createdBookings = [];
  for (const athlete of prepared) {
    const athleteId = paId();
    const bookingId = paId();
    createdBookings.push({ bookingId, athleteName: `${athlete.firstName} ${athlete.lastName}` });
    statements.push(env.DB.prepare(
      `INSERT INTO gar_pa_athletes (id, family_id, first_name, last_name, birth_date) VALUES (?1, ?2, ?3, ?4, ?5)`
    ).bind(athleteId, familyId, athlete.firstName, athlete.lastName, athlete.birthDate));
    statements.push(env.DB.prepare(
      `INSERT INTO gar_pa_bookings (id, request_id, athlete_id, edition_id, week_id, fee_amount, status) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'richiesta')`
    ).bind(bookingId, requestId, athleteId, editionId, athlete.weekId, PA_FEE_PER_ATHLETE));
    statements.push(env.DB.prepare(`INSERT INTO gar_pa_checks (booking_id) VALUES (?1)`).bind(bookingId));
    for (const session of athlete.sessions) {
      const trialId = paId();
      statements.push(env.DB.prepare(
        `INSERT INTO gar_pa_trials (id, booking_id, session_id, course_name_snapshot, session_date_snapshot, start_time_snapshot, end_time_snapshot)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
      ).bind(trialId, bookingId, session.id, session.course_name, session.session_date, session.start_time, session.end_time));
    }
    statements.push(env.DB.prepare(
      `INSERT INTO gar_pa_history (id, booking_id, action, description, old_value, new_value)
       VALUES (?1, ?2, 'creazione', 'Richiesta di Porte Aperte ricevuta', NULL, ?3)`
    ).bind(paId(), bookingId, JSON.stringify({ week_id: athlete.weekId, sessions: athlete.sessions.map(x => x.id) })));
  }
  try {
    await env.DB.batch(statements);
  } catch (error) {
    console.error('GAR Porte Aperte submit:', error);
    return jsonResponse({ error: 'Non è stato possibile registrare la richiesta. Riprova.' }, 500);
  }
  return jsonResponse({ ok: true, request_id: requestId, athlete_count: prepared.length, total_fee: prepared.length * PA_FEE_PER_ATHLETE, bookings: createdBookings }, 201);
}

async function paAdminList(env, url) {
  const editionId = cleanText(url.searchParams.get('edition_id'), 80);
  let sql = `SELECT b.id AS booking_id, b.request_id, b.athlete_id, b.edition_id, b.week_id,
                    b.fee_amount, b.status, b.payment_method, b.created_at, b.updated_at,
                    a.first_name AS athlete_first_name, a.last_name AS athlete_last_name, a.birth_date,
                    f.parent_first_name, f.parent_last_name, f.email, f.phone,
                    r.submitted_at, w.label AS week_label,
                    ck.teamartist_verified, ck.payment_verified, ck.receipt_verified,
                    ck.medical_certificate_verified, ck.insurance_verified, ck.whatsapp_sent,
                    ck.teamartist_checked_at, ck.payment_checked_at, ck.receipt_checked_at,
                    ck.certificate_checked_at, ck.insurance_checked_at, ck.whatsapp_sent_at, ck.internal_notes
             FROM gar_pa_bookings b
             JOIN gar_pa_athletes a ON a.id = b.athlete_id
             JOIN gar_pa_families f ON f.id = a.family_id
             JOIN gar_pa_requests r ON r.id = b.request_id
             JOIN gar_pa_weeks w ON w.id = b.week_id
             LEFT JOIN gar_pa_checks ck ON ck.booking_id = b.id`;
  const result = editionId
    ? await env.DB.prepare(`${sql} WHERE b.edition_id = ?1 ORDER BY b.created_at DESC`).bind(editionId).all()
    : await env.DB.prepare(`${sql} ORDER BY b.created_at DESC LIMIT 500`).all();
  const bookings = result.results || [];
  for (const booking of bookings) {
    const trials = await env.DB.prepare(
      `SELECT id, session_id, course_name_snapshot, session_date_snapshot, start_time_snapshot, end_time_snapshot
       FROM gar_pa_trials WHERE booking_id = ?1 ORDER BY session_date_snapshot, start_time_snapshot`
    ).bind(booking.booking_id).all();
    booking.trials = trials.results || [];
  }
  return jsonResponse({ bookings });
}

async function paAdminUpdateBooking(request, env, bookingId) {
  let data;
  try { data = await request.json(); } catch { return jsonResponse({ error: 'Dati non validi' }, 400); }
  const booking = await env.DB.prepare(
    `SELECT id, edition_id, week_id FROM gar_pa_bookings WHERE id = ?1`
  ).bind(bookingId).first();
  if (!booking) return jsonResponse({ error: 'Prenotazione non trovata' }, 404);
  const weekId = cleanText(data?.week_id, 80);
  const sessionIds = Array.isArray(data?.session_ids) ? [...new Set(data.session_ids.map(x => cleanText(x, 80)).filter(Boolean))] : [];
  if (!weekId || sessionIds.length < 1 || sessionIds.length > 2) return jsonResponse({ error: 'Seleziona una settimana e da una a due prove.' }, 400);
  const week = await env.DB.prepare(`SELECT id FROM gar_pa_weeks WHERE id = ?1 AND edition_id = ?2 AND enabled = 1`).bind(weekId, booking.edition_id).first();
  if (!week) return jsonResponse({ error: 'Settimana non valida.' }, 400);
  const placeholders = sessionIds.map(() => '?').join(',');
  const sessionsResult = await env.DB.prepare(
    `SELECT s.id, s.week_id, s.session_date, s.start_time, s.end_time, c.name AS course_name, c.selection_only
     FROM gar_pa_sessions s JOIN gar_pa_courses c ON c.id = s.course_id
     WHERE s.edition_id = ? AND s.enabled = 1 AND c.enabled = 1 AND s.id IN (${placeholders})`
  ).bind(booking.edition_id, ...sessionIds).all();
  const chosen = sessionsResult.results || [];
  if (chosen.length !== sessionIds.length || chosen.some(x => x.week_id !== weekId || x.selection_only)) return jsonResponse({ error: 'Le prove devono appartenere alla settimana scelta ed essere prenotabili.' }, 400);
  if (chosen.length === 2 && chosen[0].session_date === chosen[1].session_date && chosen[0].start_time < chosen[1].end_time && chosen[1].start_time < chosen[0].end_time) return jsonResponse({ error: 'Le prove selezionate si sovrappongono.' }, 400);

  const oldTrials = await env.DB.prepare(`SELECT session_id FROM gar_pa_trials WHERE booking_id = ?1`).bind(bookingId).all();
  const oldValue = JSON.stringify({ week_id: booking.week_id, sessions: (oldTrials.results || []).map(x => x.session_id) });
  const newValue = JSON.stringify({ week_id: weekId, sessions: sessionIds });
  const statements = [
    env.DB.prepare(`UPDATE gar_pa_bookings SET week_id = ?1, updated_at = CURRENT_TIMESTAMP WHERE id = ?2`).bind(weekId, bookingId),
    env.DB.prepare(`DELETE FROM gar_pa_trials WHERE booking_id = ?1`).bind(bookingId)
  ];
  for (const session of chosen) {
    statements.push(env.DB.prepare(
      `INSERT INTO gar_pa_trials (id, booking_id, session_id, course_name_snapshot, session_date_snapshot, start_time_snapshot, end_time_snapshot)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
    ).bind(paId(), bookingId, session.id, session.course_name, session.session_date, session.start_time, session.end_time));
  }
  statements.push(env.DB.prepare(
    `INSERT INTO gar_pa_history (id, booking_id, action, description, old_value, new_value)
     VALUES (?1, ?2, 'modifica_prenotazione', 'La segreteria ha modificato settimana e/o prove', ?3, ?4)`
  ).bind(paId(), bookingId, oldValue, newValue));
  try { await env.DB.batch(statements); }
  catch (error) { console.error('GAR Porte Aperte update booking:', error); return jsonResponse({ error: 'Modifica non riuscita.' }, 500); }
  return jsonResponse({ ok: true, booking_id: bookingId });
}

async function paAdminUpdateChecks(request, env, bookingId) {
  let data;
  try { data = await request.json(); } catch { return jsonResponse({ error: 'Dati non validi' }, 400); }
  const existing = await env.DB.prepare(`SELECT * FROM gar_pa_checks WHERE booking_id = ?1`).bind(bookingId).first();
  if (!existing) return jsonResponse({ error: 'Scheda verifiche non trovata' }, 404);
  const booking = await env.DB.prepare(`SELECT payment_method FROM gar_pa_bookings WHERE id = ?1`).bind(bookingId).first();
  if (!booking) return jsonResponse({ error: 'Prenotazione non trovata' }, 404);
  const method = Object.prototype.hasOwnProperty.call(data || {}, 'payment_method')
    ? cleanText(data.payment_method, 30)
    : (booking.payment_method || '');
  if (method && !['teamartist', 'bonifico'].includes(method)) return jsonResponse({ error: 'Metodo di pagamento non valido' }, 400);

  const flag = (name) => Object.prototype.hasOwnProperty.call(data || {}, name)
    ? (data[name] ? 1 : 0)
    : Number(existing[name] || 0);
  for (const name of ['teamartist_verified','payment_verified','receipt_verified','medical_certificate_verified','insurance_verified','whatsapp_sent']) {
    if (Object.prototype.hasOwnProperty.call(data || {}, name) && ![0, 1, true, false].includes(data[name])) {
      return jsonResponse({ error: `Valore non valido: ${name}` }, 400);
    }
  }
  if (flag('whatsapp_sent')) {
    const requiredOk = flag('teamartist_verified') && flag('payment_verified') &&
      flag('medical_certificate_verified') && flag('insurance_verified') &&
      (method !== 'bonifico' || flag('receipt_verified'));
    if (!requiredOk) return jsonResponse({ error: 'Non puoi registrare la conferma WhatsApp: mancano verifiche obbligatorie.' }, 409);
    const firstTrial = await env.DB.prepare(
      `SELECT session_date_snapshot, start_time_snapshot FROM gar_pa_trials
       WHERE booking_id = ?1 ORDER BY session_date_snapshot, start_time_snapshot LIMIT 1`
    ).bind(bookingId).first();
    if (!firstTrial) return jsonResponse({ error: 'La prenotazione non ha prove associate.' }, 409);
    const firstTrialAt = new Date(`${firstTrial.session_date_snapshot}T${String(firstTrial.start_time_snapshot).slice(0,5)}:00+01:00`);
    if (Number.isNaN(firstTrialAt.getTime()) || Date.now() > firstTrialAt.getTime() - 24 * 60 * 60 * 1000) {
      return jsonResponse({ error: 'La conferma deve essere registrata almeno 24 ore prima della prima prova.' }, 409);
    }
  }

  const fields = [
    ['teamartist_verified', 'teamartist_checked_at'],
    ['payment_verified', 'payment_checked_at'],
    ['receipt_verified', 'receipt_checked_at'],
    ['medical_certificate_verified', 'certificate_checked_at'],
    ['insurance_verified', 'insurance_checked_at'],
    ['whatsapp_sent', 'whatsapp_sent_at']
  ];
  const sets = [];
  const values = [];
  for (const [field, dateField] of fields) {
    if (Object.prototype.hasOwnProperty.call(data || {}, field)) {
      sets.push(`${field} = ?`); values.push(data[field] ? 1 : 0);
      sets.push(`${dateField} = ?`); values.push(data[field] ? new Date().toISOString() : null);
    }
  }
  if (Object.prototype.hasOwnProperty.call(data || {}, 'internal_notes')) {
    sets.push('internal_notes = ?'); values.push(cleanText(data.internal_notes, 4000));
  }
  if (Object.prototype.hasOwnProperty.call(data || {}, 'payment_method')) {
    await env.DB.prepare(`UPDATE gar_pa_bookings SET payment_method = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`).bind(method || null, bookingId).run();
  }
  if (!sets.length && !Object.prototype.hasOwnProperty.call(data || {}, 'payment_method')) return jsonResponse({ ok: true });
  if (sets.length) {
    sets.push('updated_at = CURRENT_TIMESTAMP');
    values.push(bookingId);
    await env.DB.prepare(`UPDATE gar_pa_checks SET ${sets.join(', ')} WHERE booking_id = ?`).bind(...values).run();
  }
  await env.DB.prepare(
    `INSERT INTO gar_pa_history (id, booking_id, action, description, new_value)
     VALUES (?1, ?2, 'aggiornamento_verifiche', 'La segreteria ha aggiornato la checklist', ?3)`
  ).bind(paId(), bookingId, JSON.stringify(data)).run();
  return jsonResponse({ ok: true });
}

async function paAdminHistory(env, bookingId) {
  const result = await env.DB.prepare(
    `SELECT action, description, old_value, new_value, created_at
     FROM gar_pa_history WHERE booking_id = ?1 ORDER BY created_at DESC LIMIT 100`
  ).bind(bookingId).all();
  return jsonResponse({ history: result.results || [] });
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
          return jsonResponse({ error: "Richiesta non autorizzata" }, 403);if (!sameOrigin(request, url)) {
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
      // PORTE APERTE - API PUBBLICHE
      // --------------------------------------

      if (path === "/api/porte-aperte/editions" && method === "GET") {
        return paListEditions(env);
      }

      if (path === "/api/porte-aperte/schedule" && method === "GET") {
        return paPublicSchedule(env, url);
      }

      if (path === "/api/porte-aperte/requests" && method === "POST") {
        return paSubmitRequest(request, env, url);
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

        if (path === "/api/admin/porte-aperte/bookings" && method === "GET") {
          return paAdminList(env, url);
        }

        const paBookingMatch = path.match(/^\/api\/admin\/porte-aperte\/bookings\/([a-f0-9-]+)$/i);
        if (paBookingMatch && method === "PUT") {
          if (!sameOrigin(request, url)) return jsonResponse({ error: "Richiesta non autorizzata" }, 403);
          return paAdminUpdateBooking(request, env, paBookingMatch[1]);
        }

        const paChecksMatch = path.match(/^\/api\/admin\/porte-aperte\/bookings\/([a-f0-9-]+)\/checks$/i);
        if (paChecksMatch && method === "PUT") {
          if (!sameOrigin(request, url)) return jsonResponse({ error: "Richiesta non autorizzata" }, 403);
          return paAdminUpdateChecks(request, env, paChecksMatch[1]);
        }

        const paHistoryMatch = path.match(/^\/api\/admin\/porte-aperte\/bookings\/([a-f0-9-]+)\/history$/i);
        if (paHistoryMatch && method === "GET") {
          return paAdminHistory(env, paHistoryMatch[1]);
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
