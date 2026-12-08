
(() => {
  "use strict";

  // Gestione GAR viene caricata esclusivamente su /gestione
  const currentPath = location.pathname.replace(/\/+$/, "");

  if (currentPath !== "/gestione") return;

  const main = document.querySelector("main");
  if (!main) return;

  // Nasconde la navigazione pubblica nella pagina amministrativa
  const nav = document.getElementById("mainNav");
  const menu = document.getElementById("menuToggle");
  const footer = document.querySelector("footer");
  const brand = document.querySelector(".brand");

  if (nav) nav.hidden = true;
  if (menu) menu.hidden = true;
  if (footer) footer.hidden = true;
  if (brand) brand.href = "/";

  document.body.classList.add("gar-admin-body");

  const adminStyle = document.createElement("style");

  adminStyle.textContent = `
    body.gar-admin-body {
      background:#071629;
      color:#edf3f9;
      min-height:100vh;
    }

    body.gar-admin-body main {
      max-width:none;
      padding:0;
      min-height:calc(100vh - 82px);
    }

    body.gar-admin-body .topbar {
      border-bottom:1px solid rgba(216,182,106,.25);
    }

    #garAdminApp {
      min-height:calc(100vh - 82px);
      display:grid;
      grid-template-columns:245px minmax(0,1fr);
      background:#071629;
    }

    #garAdminApp * {
      box-sizing:border-box;
    }

    .ga-sidebar {
      background:#091c31;
      border-right:1px solid rgba(216,182,106,.18);
      padding:26px 16px;
    }

    .ga-brand {
      padding:4px 10px 24px;
      border-bottom:1px solid rgba(255,255,255,.1);
      margin-bottom:22px;
    }

    .ga-brand strong {
      display:block;
      color:#f0d79e;
      letter-spacing:2px;
      font-size:15px;
    }

    .ga-brand small {
      color:#96a9bd;
      display:block;
      margin-top:4px;
    }

    .ga-nav-title {
      color:#8198af;
      font-size:10px;
      letter-spacing:1.6px;
      text-transform:uppercase;
      font-weight:800;
      padding:10px 12px;
    }

    .ga-nav {
      display:grid;
      gap:6px;
    }

    .ga-nav button {
      text-align:left;
      border:1px solid transparent;
      color:#cfdae5;
      background:transparent;
      padding:11px 12px;
      border-radius:10px;
      cursor:pointer;
      font:inherit;
      font-size:13px;
      width:100%;
    }

    .ga-nav button:hover,
    .ga-nav button.active {
      background:rgba(216,182,106,.12);
      color:#f0d79e;
      border-color:rgba(216,182,106,.2);
    }

    .ga-main {
      min-width:0;
      padding:30px clamp(18px,4vw,48px) 55px;
    }

    .ga-top {
      display:flex;
      justify-content:space-between;
      align-items:center;
      gap:18px;
      flex-wrap:wrap;
      padding-bottom:22px;
      border-bottom:1px solid rgba(255,255,255,.1);
      margin-bottom:28px;
    }

    .ga-top h1 {
      font-size:clamp(25px,3vw,34px);
      color:#f0d79e;
      margin:0;
    }

    .ga-top p {
      color:#9db0c4;
      font-size:13px;
      margin:5px 0 0;
    }

    .ga-account {
      font-size:12px;
      color:#c8d6e4;
      overflow-wrap:anywhere;
    }

    .ga-button {
      border:1px solid rgba(216,182,106,.45);
      background:rgba(216,182,106,.1);
      color:#f0d79e;
      padding:10px 15px;
      border-radius:10px;
      font:inherit;
      font-size:13px;
      font-weight:750;
      cursor:pointer;
    }

    .ga-button:hover {
      background:rgba(216,182,106,.2);
    }

    .ga-button.primary {
      background:#d8b66a;
      color:#102642;
      border-color:#d8b66a;
    }

    .ga-button.danger {
      color:#ffb5ad;
      border-color:rgba(255,120,110,.3);
    }

    .ga-button:disabled {
      opacity:.5;
      cursor:wait;
    }

    .ga-cards {
      display:grid;
      grid-template-columns:repeat(3,minmax(0,1fr));
      gap:14px;
      margin-bottom:28px;
    }

    .ga-card {
      background:#102b46;
      border:1px solid rgba(216,182,106,.19);
      border-radius:15px;
      padding:19px;
      min-width:0;
    }

    .ga-card small {
      color:#9db0c4;
      font-size:12px;
    }

    .ga-card strong {
      display:block;
      font-size:27px;
      color:#f0d79e;
      margin-top:5px;
    }

    .ga-panel {
      background:#0d233b;
      border:1px solid rgba(216,182,106,.2);
      border-radius:16px;
      padding:22px;
      min-width:0;
    }

    .ga-panel h2 {
      color:#f0d79e;
      margin:0 0 8px;
      font-size:19px;
    }

    .ga-panel p {
      color:#aebdcb;
      font-size:13px;
    }

    .ga-toolbar {
      display:flex;
      justify-content:space-between;
      align-items:center;
      flex-wrap:wrap;
      gap:12px;
      margin-bottom:22px;
    }

    .ga-toolbar h2 {
      margin:0;
      color:#f0d79e;
      font-size:21px;
    }

    .ga-list {
      display:grid;
      gap:12px;
    }

    .ga-item {
      background:#102b46;
      border:1px solid rgba(255,255,255,.09);
      border-radius:13px;
      padding:17px;
      display:flex;
      justify-content:space-between;
      align-items:flex-start;
      gap:18px;
      min-width:0;
    }

    .ga-item-copy {
      min-width:0;
      overflow-wrap:anywhere;
    }

    .ga-item h3 {
      color:#f0d79e;
      margin:7px 0;
      font-size:16px;
    }

    .ga-item p {
      color:#aebdcb;
      margin:4px 0;
      font-size:12px;
    }

    .ga-meta {
      display:flex;
      gap:8px;
      flex-wrap:wrap;
      align-items:center;
      font-size:11px;
      color:#b6c7d7;
    }

    .ga-status {
      padding:4px 9px;
      border-radius:30px;
      background:rgba(255,255,255,.08);
    }

    .ga-status.pubblicato {
      background:rgba(81,180,132,.15);
      color:#9ce3bb;
    }

    .ga-status.bozza {
      background:rgba(216,182,106,.13);
      color:#f0d79e;
    }

    .ga-item-actions {
      display:flex;
      gap:7px;
      flex-wrap:wrap;
      flex-shrink:0;
    }

    .ga-form {
      display:grid;
      grid-template-columns:1fr 1fr;
      gap:15px;
    }

    .ga-field {
      display:grid;
      gap:6px;
      min-width:0;
    }

    .ga-field.full {
      grid-column:1/-1;
    }

    .ga-field label {
      color:#cfdae5;
      font-size:12px;
      font-weight:700;
    }

    .ga-field input,
    .ga-field textarea,
    .ga-field select {
      width:100%;
      background:#071629;
      color:#edf3f9;
      border:1px solid #34516e;
      border-radius:9px;
      padding:11px 12px;
      font:inherit;
      font-size:13px;
      min-width:0;
    }

    .ga-field textarea {
      min-height:125px;
      resize:vertical;
    }

    .ga-field input:focus,
    .ga-field textarea:focus,
    .ga-field select:focus {
      outline:2px solid rgba(216,182,106,.45);
      border-color:#d8b66a;
    }

    .ga-check {
      display:flex;
      gap:9px;
      align-items:center;
      color:#cfdae5;
      font-size:13px;
    }

    .ga-form-actions {
      grid-column:1/-1;
      display:flex;
      justify-content:space-between;
      align-items:center;
      gap:12px;
      flex-wrap:wrap;
      margin-top:8px;
    }

    .ga-empty {
      text-align:center;
      padding:40px 15px;
      color:#9db0c4;
    }

    .ga-empty strong {
      display:block;
      color:#f0d79e;
      font-size:17px;
      margin-bottom:8px;
    }

    .ga-message {
      padding:12px 15px;
      border-radius:9px;
      margin-bottom:18px;
      background:rgba(81,180,132,.12);
      color:#a8e8c1;
      font-size:13px;
    }

    .ga-message.error {
      background:rgba(220,100,90,.12);
      color:#ffb5ad;
    }

    .ga-login {
      max-width:650px;
      margin:70px auto;
      padding:36px 25px;
      text-align:center;
      background:#102b46;
      border:1px solid rgba(216,182,106,.3);
      border-radius:20px;
    }

    .ga-login h1 {
      color:#f0d79e;
      font-size:30px;
    }

    .ga-login p {
      color:#b6c7d7;
    }

    .ga-login-button {
      display:flex;
      justify-content:center;
      min-height:45px;
      margin:27px auto 15px;
    }

    .ga-back {
      display:inline-block;
      margin-top:20px;
      color:#f0d79e;
      text-decoration:none;
      font-size:13px;
    }

    @media(max-width:850px) {
      #garAdminApp {
        grid-template-columns:1fr;
      }

      .ga-sidebar {
        padding:15px;
        border-right:0;
        border-bottom:1px solid rgba(216,182,106,.2);
      }

      .ga-nav {
        display:flex;
        overflow-x:auto;
      }

      .ga-nav button {
        width:auto;
        white-space:nowrap;
      }

      .ga-nav-title {
        display:none;
      }

      .ga-cards {
        grid-template-columns:1fr;
      }
    }

    @media(max-width:580px) {
      .ga-main {
        padding:22px 14px 40px;
      }

      .ga-item {
        display:block;
      }

      .ga-item-actions {
        margin-top:13px;
      }

      .ga-form {
        grid-template-columns:1fr;
      }

      .ga-field.full,
      .ga-form-actions {
        grid-column:1;
      }

      .ga-login {
        margin:30px 12px;
        padding:26px 16px;
      }
    }
  `;

  document.head.appendChild(adminStyle);

  // ==========================================
  // ELEMENTI PRINCIPALI
  // ==========================================

  function setStatus(message) {
    const target = document.getElementById("gaLoginStatus");
    if (target) target.textContent = message;
  }

  function showLogin() {
    main.innerHTML = `
      <section class="ga-login">
        <img
          src="/gar-logo.png"
          alt="Ginnastica Artistica Recanati"
          style="width:92px;height:92px;object-fit:contain;background:white;border-radius:50%;padding:7px"
        >

        <p style="color:#d8b66a;letter-spacing:2px;font-size:11px;font-weight:800">
          AREA AMMINISTRATIVA RISERVATA
        </p>

        <h1>Gestione GAR</h1>

        <p>
          La segreteria digitale della Ginnastica Artistica Recanati.
          Accedi con l'account Google autorizzato.
        </p>

        <div id="gaGoogleButton" class="ga-login-button"></div>

        <p id="gaLoginStatus" role="status" aria-live="polite">
          Preparazione accesso...
        </p>

        <a class="ga-back" href="/">
          ← Torna a GAR APP Famiglie
        </a>
      </section>
    `;
  }

  async function checkSession() {
    const response = await fetch("/api/auth/me", {
      credentials: "same-origin",
      cache: "no-store"
    });

    if (!response.ok) return null;

    const data = await response.json();

    return data.authenticated ? data.email : null;
  }

  function loadGoogleScript() {
    return new Promise((resolve, reject) => {
      if (window.google?.accounts?.id) {
        resolve();
        return;
      }

      const existing = document.querySelector(
        'script[data-gar-google="true"]'
      );

      if (existing) {
        existing.addEventListener("load", resolve, { once:true });
        existing.addEventListener("error", reject, { once:true });
        return;
      }

      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.dataset.garGoogle = "true";
      script.onload = resolve;
      script.onerror = reject;

      document.head.appendChild(script);
    });
  }

  async function receiveGoogleCredential(response) {
    if (!response?.credential) {
      setStatus("Credenziale Google non ricevuta.");
      return;
    }

    setStatus("Verifica dell'account in corso...");

    try {
      const result = await fetch("/api/auth/google", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Content-Type":"application/json"
        },
        body: JSON.stringify({
          credential:response.credential
        })
      });

      const data = await result.json();

      if (!result.ok) {
        setStatus(data.error || "Account non autorizzato.");
        return;
      }

      const email = await checkSession();

      if (!email) {
        setStatus("Sessione non verificata. Riprova.");
        return;
      }

      await showDashboard(email);

    } catch {
      setStatus("Errore di collegamento. Riprova.");
    }
  }

  async function initializeLogin() {
    try {
      setStatus("Preparazione accesso Google...");

      const [configResponse, nonceResponse] =
        await Promise.all([
          fetch("/api/auth/config", { cache:"no-store" }),
          fetch("/api/auth/nonce", { cache:"no-store" })
        ]);

      if (!configResponse.ok || !nonceResponse.ok) {
        throw new Error("Configurazione non disponibile");
      }

      const config = await configResponse.json();
      const nonceData = await nonceResponse.json();

      await loadGoogleScript();

      window.google.accounts.id.initialize({
        client_id:config.clientId,
        nonce:nonceData.nonce,
        callback:receiveGoogleCredential,
        auto_select:false,
        itp_support:true
      });

      window.google.accounts.id.renderButton(
        document.getElementById("gaGoogleButton"),
        {
          type:"standard",
          theme:"outline",
          size:"large",
          text:"signin_with",
          shape:"pill",
          logo_alignment:"left",
          width:280,
          locale:"it"
        }
      );

      setStatus("Seleziona l'account Google della segreteria.");

    } catch {
      setStatus("Impossibile caricare Google. Riprova più tardi.");
    }
  }

  // ==========================================
  // DASHBOARD E GESTIONE CONTENUTI
  // ==========================================

  const sections = [
    ["", "Tutti i contenuti"],
    ["bacheca", "Bacheca e comunicazioni"],
    ["moduli", "Moduli Google"],
    ["eventi", "Eventi"],
    ["documenti", "Documenti"],
    ["orari", "Orari"],
    ["corsi", "Corsi"],
    ["faq", "FAQ"],
    ["staff", "Staff"]
  ];

  const state = {
    email:"",
    section:"",
    items:[],
    editing:null,
    message:""
  };

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&":"&amp;",
      "<":"&lt;",
      ">":"&gt;",
      '"':"&quot;",
      "'":"&#39;"
    })[char]);
  }

  function labelFor(section) {
    return sections.find(item => item[0] === section)?.[1] || section;
  }

  function showMessage(message, error = false) {
    const target = document.getElementById("gaMessage");
    if (!target) return;

    target.textContent = message;
    target.className = error
      ? "ga-message error"
      : "ga-message";
  }

  async function loadItems() {
    const query = state.section
      ? "?section=" + encodeURIComponent(state.section)
      : "";

    const response = await fetch(
      "/api/admin/content" + query,
      {
        credentials:"same-origin",
        cache:"no-store"
      }
    );

    if (!response.ok) {
      throw new Error("Non è stato possibile leggere i contenuti.");
    }

    const data = await response.json();
    state.items = data.items || [];
  }

  function renderDashboard() {
    main.innerHTML = `
      <div id="garAdminApp">

        <aside class="ga-sidebar">
          <div class="ga-brand">
            <strong>GESTIONE GAR</strong>
            <small>Area amministrativa riservata</small>
          </div>

          <div class="ga-nav-title">GESTIONE CONTENUTI</div>

          <nav class="ga-nav" id="gaNavigation">
            ${sections.map(([key,label]) => `
              <button
                type="button"
                data-section="${key}"
                class="${state.section === key ? "active" : ""}">
                ${label}
              </button>
            `).join("")}
          </nav>
        </aside>

        <section class="ga-main">

          <div class="ga-top">
            <div>
              <h1>La tua segreteria digitale</h1>
              <p>Gestisci i contenuti che vedranno le famiglie.</p>
            </div>

            <div>
              <div class="ga-account" id="gaAdminEmail"></div>
              <a
                href="/"
                style="color:#d8b66a;font-size:12px">
                Apri GAR APP pubblica ↗
              </a>
            </div>
          </div>

          <div class="ga-cards" id="gaCounters"></div>

          <div id="gaMessage" style="display:none"></div>

          <section class="ga-panel" id="gaAdminView"></section>

          <p style="
            color:#7f95aa;
            font-size:11px;
            margin-top:24px;
            text-align:right;
          ">
            GAR APP · Ginnastica Artistica Recanati
            <button
              type="button"
              class="ga-button"
              data-action="logout">
              Esci
            </button>
          </p>

        </section>
      </div>
    `;

    document.getElementById("gaAdminEmail").textContent =
      state.email;

    renderView();
    loadAndRender();
  }

  async function loadAndRender() {
    try {
      await loadItems();
      renderCounters();
      renderView();
    } catch (error) {
      showMessage(error.message, true);
    }
  }

  function renderCounters() {
    const target = document.getElementById("gaCounters");
    if (!target) return;

    const published = state.items.filter(
      item => item.status === "pubblicato"
    ).length;

    const drafts = state.items.filter(
      item => item.status === "bozza"
    ).length;

    target.innerHTML = `
      <div class="ga-card">
        <small>Contenuti caricati</small>
        <strong>${state.items.length}</strong>
      </div>

      <div class="ga-card">
        <small>Pubblicati</small>
        <strong>${published}</strong>
      </div>

      <div class="ga-card">
        <small>Bozze</small>
        <strong>${drafts}</strong>
      </div>
    `;
  }

  function renderView() {
    const target = document.getElementById("gaAdminView");
    if (!target) return;

    const title = labelFor(state.section);

    target.innerHTML = `
      <div class="ga-toolbar">
        <h2>${escapeHtml(title)}</h2>

        <button
          type="button"
          class="ga-button primary"
          data-action="new">
          + Nuovo contenuto
        </button>
      </div>

      ${state.editing !== null ? editorMarkup() : ""}

      <div class="ga-list">
        ${state.items.length
          ? state.items.map(item => itemMarkup(item)).join("")
          : `
            <div class="ga-empty">
              <strong>Ancora nessun contenuto</strong>
              Qui compariranno i contenuti che creerai
              dal pannello di gestione.
              <br><br>
              Premi «Nuovo contenuto» per iniziare.
            </div>
          `
        }
      </div>
    `;
  }

  function itemMarkup(item) {
    const status = item.status || "bozza";

    return `
      <article class="ga-item">
        <div class="ga-item-copy">
          <div class="ga-meta">
            <span class="ga-status ${escapeHtml(status)}">
              ${escapeHtml(status)}
            </span>
            <span>${escapeHtml(labelFor(item.section))}</span>
            ${item.category
              ? `<span>· ${escapeHtml(item.category)}</span>`
              : ""}
          </div>

          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.summary || "Nessuna descrizione")}</p>
          ${item.link_url
            ? `<p>Link: ${escapeHtml(item.link_url)}</p>`
            : ""}
        </div>

        <div class="ga-item-actions">
          <button
            type="button"
            class="ga-button"
            data-edit="${escapeHtml(item.id)}">
            Modifica
          </button>

          <button
            type="button"
            class="ga-button"
            data-toggle="${escapeHtml(item.id)}">
            ${status === "pubblicato" ? "Metti in bozza" : "Pubblica"}
          </button>
        </div>
      </article>
    `;
  }

  function editorMarkup() {
    const item = state.editing || {};

    return `
      <form class="ga-panel" id="gaContentForm" style="margin-bottom:24px">

        <div class="ga-toolbar">
          <h2>${item.id ? "Modifica contenuto" : "Nuovo contenuto"}</h2>

          <button
            type="button"
            class="ga-button"
            data-action="cancel">
            Chiudi
          </button>
        </div>

        <div class="ga-form">

          <div class="ga-field">
            <label for="gaSection">Sezione</label>
            <select id="gaSection" name="section" required>
              ${sections.filter(([key]) => key).map(([key,label]) => `
                <option
                  value="${key}"
                  ${item.section === key ? "selected" : ""}>
                  ${label}
                </option>
              `).join("")}
            </select>
          </div>

          <div class="ga-field">
            <label for="gaCategory">Categoria</label>
            <input
              id="gaCategory"
              name="category"
              value="${escapeHtml(item.category || "")}"
              placeholder="Es. Saggi, Kit societario, Orari">
          </div>

          <div class="ga-field full">
            <label for="gaTitle">Titolo *</label>
            <input
              id="gaTitle"
              name="title"
              required
              maxlength="180"
              value="${escapeHtml(item.title || "")}"
              placeholder="Titolo della comunicazione">
          </div>

          <div class="ga-field full">
            <label for="gaSummary">Descrizione breve</label>
            <input
              id="gaSummary"
              name="summary"
              maxlength="500"
              value="${escapeHtml(item.summary || "")}"
              placeholder="Testo di anteprima per le famiglie">
          </div>

          <div class="ga-field full">
            <label for="gaBody">Testo completo</label>
            <textarea
              id="gaBody"
              name="body"
              placeholder="Scrivi qui il contenuto completo...">${escapeHtml(item.body || "")}</textarea>
          </div>

          <div class="ga-field full">
            <label for="gaLink">Link esterno (Google Moduli, TeamArtist, ecc.)</label>
            <input
              id="gaLink"
              name="link_url"
              type="url"
              value="${escapeHtml(item.link_url || "")}"
              placeholder="https://...">
          </div>

          <div class="ga-field full">
            <label for="gaImage">Link immagine (facoltativo)</label>
            <input
              id="gaImage"
              name="image_url"
              type="url"
              value="${escapeHtml(item.image_url || "")}"
              placeholder="https://...">
          </div>

          <div class="ga-field">
            <label for="gaEventDate">Data evento</label>
            <input
              id="gaEventDate"
              name="event_date"
              type="date"
              value="${escapeHtml(item.event_date || "")}">
          </div>

          <div class="ga-field">
            <label for="gaExpires">Data di scadenza</label>
            <input
              id="gaExpires"
              name="expires_at"
              type="date"
              value="${escapeHtml(item.expires_at || "")}">
          </div>

          <div class="ga-field">
            <label for="gaStatus">Stato</label>
            <select name="status" id="gaStatus">
              <option value="bozza" ${item.status === "bozza" || !item.status ? "selected" : ""}>Salva come bozza</option>
              <option value="pubblicato" ${item.status === "pubblicato" ? "selected" : ""}>Pubblica per le famiglie</option>
              <option value="archiviato" ${item.status === "archiviato" ? "selected" : ""}>Archivia</option>
            </select>
          </div>

          <div class="ga-field">
            <label for="gaOrder">Ordine di visualizzazione</label>
            <input
              id="gaOrder"
              name="sort_order"
              type="number"
              value="${Number(item.sort_order || 0)}">
          </div>

          <div class="ga-field full">
            <label class="ga-check">
              <input
                type="checkbox"
                name="featured"
                ${item.featured ? "checked" : ""}>
              Metti in primo piano
            </label>
          </div>

          <div class="ga-form-actions">
            <button
              type="button"
              class="ga-button"
              data-action="cancel">
              Annulla
            </button>

            <button
              type="submit"
              class="ga-button primary">
              Salva contenuto
            </button>
          </div>

        </div>
      </form>
    `;
  }

  function openEditor(item = null) {
    state.editing = item;
    renderView();
  }

  async function saveContent(form) {
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    button.textContent = "Salvataggio...";

    const formData = new FormData(form);

    const data = {
      section:formData.get("section"),
      category:formData.get("category"),
      title:formData.get("title"),
      summary:formData.get("summary"),
      body:formData.get("body"),
      link_url:formData.get("link_url"),
      image_url:formData.get("image_url"),
      event_date:formData.get("event_date"),
      expires_at:formData.get("expires_at"),
      status:formData.get("status"),
      featured:formData.has("featured"),
      sort_order:Number(formData.get("sort_order") || 0)
    };

    try {
      const editing = state.editing;

      const response = await fetch(
        editing
          ? "/api/admin/content/" + encodeURIComponent(editing.id)
          : "/api/admin/content",
        {
          method:editing ? "PUT" : "POST",
          credentials:"same-origin",
          cache:"no-store",
          headers:{
            "Content-Type":"application/json"
          },
          body:JSON.stringify(data)
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Salvataggio non riuscito.");
      }

      state.section = data.section;
      state.editing = null;
      state.message = "Contenuto salvato correttamente.";

      await loadItems();
      renderDashboard();

      showMessage(state.message);

    } catch (error) {
      button.disabled = false;
      button.textContent = "Salva contenuto";
      showMessage(error.message, true);
    }
  }

  async function togglePublished(id) {
    const item = state.items.find(value => value.id === id);
    if (!item) return;

    const nextStatus =
      item.status === "pubblicato" ? "bozza" : "pubblicato";

    const data = {
      section:item.section,
      category:item.category,
      title:item.title,
      summary:item.summary,
      body:item.body,
      link_url:item.link_url,
      image_url:item.image_url,
      event_date:item.event_date,
      expires_at:item.expires_at,
      status:nextStatus,
      featured:!!item.featured,
      sort_order:Number(item.sort_order || 0)
    };

    try {
      const response = await fetch(
        "/api/admin/content/" + encodeURIComponent(id),
        {
          method:"PUT",
          credentials:"same-origin",
          cache:"no-store",
          headers:{
            "Content-Type":"application/json"
          },
          body:JSON.stringify(data)
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Aggiornamento non riuscito.");
      }

      await loadItems();
      renderDashboard();
      showMessage(
        nextStatus === "pubblicato"
          ? "Contenuto pubblicato."
          : "Contenuto riportato in bozza."
      );

    } catch (error) {
      showMessage(error.message, true);
    }
  }

  async function logout() {
    try {
      const response = await fetch("/api/auth/logout", {
        method:"POST",
        credentials:"same-origin",
        cache:"no-store"
      });

      if (!response.ok) throw new Error("Uscita non riuscita");

      window.location.href = "/";

    } catch {
      showMessage("Non è stato possibile uscire dal pannello.", true);
    }
  }

  // ==========================================
  // EVENTI DELLA DASHBOARD
  // ==========================================

  main.addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (!button) return;

    if (button.dataset.section !== undefined) {
      state.section = button.dataset.section;
      state.editing = null;

      try {
        await loadItems();
        renderDashboard();
      } catch (error) {
        showMessage(error.message, true);
      }

      return;
    }

    if (button.dataset.action === "new") {
      openEditor({
        section:state.section || "bacheca",
        status:"bozza"
      });
      return;
    }

    if (button.dataset.action === "cancel") {
      state.editing = null;
      renderView();
      return;
    }

    if (button.dataset.action === "logout") {
      await logout();
      return;
    }

    if (button.dataset.edit) {
      const item = state.items.find(
        value => value.id === button.dataset.edit
      );

      if (item) openEditor(item);
      return;
    }

    if (button.dataset.toggle) {
      await togglePublished(button.dataset.toggle);
    }
  });

  main.addEventListener("submit", async event => {
    if (event.target.id !== "gaContentForm") return;

    event.preventDefault();
    await saveContent(event.target);
  });

  // ==========================================
  // AVVIO
  // ==========================================

  async function start() {
    showLogin();

    try {
      const email = await checkSession();

      if (email) {
        state.email = email;
        renderDashboard();
      } else {
        await initializeLogin();
      }

    } catch {
      setStatus("Non è stato possibile verificare l'accesso.");
    }
  }

  start();

})();
