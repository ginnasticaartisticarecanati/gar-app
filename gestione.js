
(() => {
  "use strict";

  // ==========================================
  // GAR APP - PORTALE AMMINISTRATIVO PRIVATO
  // ==========================================

  const currentPath = location.pathname.replace(/\/+$/, "");

  // Non eseguire questo codice sul sito pubblico.
  if (currentPath !== "/gestione") return;

  const main = document.querySelector("main");

  if (!main) return;

  document.title = "Gestione GAR - Area riservata";

  // Nasconde intestazione e footer pubblici.
  const header = document.querySelector("header.topbar");
  const footer = document.querySelector("footer");

  if (header) header.hidden = true;
  if (footer) footer.hidden = true;

  let currentEmail = "";
  let items = [];
  let selectedSection = "";
  let editingItem = null;

  const sections = [
    ["bacheca", "Bacheca e comunicazioni"],
    ["moduli", "Moduli Google"],
    ["eventi", "Eventi"],
    ["documenti", "Documenti"],
    ["orari", "Orari"],
    ["corsi", "Corsi"],
    ["faq", "FAQ"],
    ["staff", "Staff"]
  ];

  // ==========================================
  // GRAFICA RISERVATA
  // ==========================================

  const style = document.createElement("style");

  style.textContent = `
    body {
      background:#071629 !important;
    }

    #gestioneRoot {
      min-height:100vh;
      color:#edf3f9;
      background:#071629;
      font-family:inherit;
    }

    #gestioneRoot * {
      box-sizing:border-box;
    }

    .gar-login {
      max-width:650px;
      margin:55px auto;
      padding:35px 22px;
      text-align:center;
      background:#102b46;
      border:1px solid rgba(216,182,106,.3);
      border-radius:20px;
    }

    .gar-login h1 {
      color:#f0d79e;
      font-size:30px;
    }

    .gar-login p {
      color:#b6c7d7;
    }

    .gar-google-button {
      display:flex;
      align-items:center;
      justify-content:center;
      margin:28px auto;
      min-height:45px;
    }

    .gar-layout {
      display:grid;
      grid-template-columns:245px minmax(0,1fr);
      min-height:100vh;
    }

    .gar-sidebar {
      background:#091c31;
      border-right:1px solid rgba(216,182,106,.2);
      padding:25px 15px;
    }

    .gar-brand {
      padding:8px 10px 24px;
      border-bottom:1px solid rgba(255,255,255,.1);
      margin-bottom:20px;
    }

    .gar-brand strong {
      display:block;
      color:#f0d79e;
      font-size:16px;
      letter-spacing:2px;
    }

    .gar-brand small {
      display:block;
      color:#96a9bd;
      margin-top:5px;
    }

    .gar-menu {
      display:grid;
      gap:6px;
    }

    .gar-menu button {
      text-align:left;
      background:transparent;
      border:1px solid transparent;
      color:#cfdae5;
      padding:12px;
      border-radius:9px;
      font:inherit;
      font-size:13px;
      cursor:pointer;
    }

    .gar-menu button.active,
    .gar-menu button:hover {
      background:rgba(216,182,106,.12);
      color:#f0d79e;
      border-color:rgba(216,182,106,.2);
    }

    .gar-main {
      min-width:0;
      padding:30px clamp(16px,4vw,48px);
    }

    .gar-top {
      display:flex;
      justify-content:space-between;
      align-items:center;
      gap:15px;
      flex-wrap:wrap;
      padding-bottom:22px;
      border-bottom:1px solid rgba(255,255,255,.1);
      margin-bottom:25px;
    }

    .gar-top h1 {
      color:#f0d79e;
      font-size:30px;
      margin:0;
    }

    .gar-top p {
      color:#9db0c4;
      font-size:13px;
      margin:6px 0 0;
    }

    .gar-account {
      color:#c8d6e4;
      font-size:12px;
      overflow-wrap:anywhere;
    }

    .gar-counters {
      display:grid;
      grid-template-columns:repeat(3,minmax(0,1fr));
      gap:13px;
      margin-bottom:25px;
    }

    .gar-counter {
      background:#102b46;
      border:1px solid rgba(216,182,106,.2);
      padding:18px;
      border-radius:13px;
    }

    .gar-counter small {
      color:#9db0c4;
    }

    .gar-counter strong {
      display:block;
      color:#f0d79e;
      font-size:27px;
      margin-top:6px;
    }

    .gar-panel {
      background:#0d233b;
      border:1px solid rgba(216,182,106,.2);
      border-radius:15px;
      padding:21px;
    }

    .gar-heading {
      display:flex;
      justify-content:space-between;
      align-items:center;
      flex-wrap:wrap;
      gap:12px;
      margin-bottom:20px;
    }

    .gar-heading h2 {
      color:#f0d79e;
      font-size:20px;
      margin:0;
    }

    .gar-button {
      background:rgba(216,182,106,.1);
      color:#f0d79e;
      border:1px solid rgba(216,182,106,.4);
      padding:10px 14px;
      border-radius:9px;
      font:inherit;
      font-size:12px;
      font-weight:750;
      cursor:pointer;
    }

    .gar-button.primary {
      background:#d8b66a;
      color:#102642;
      border-color:#d8b66a;
    }

    .gar-button:disabled {
      opacity:.5;
      cursor:wait;
    }

    .gar-list {
      display:grid;
      gap:12px;
    }

    .gar-item {
      display:flex;
      justify-content:space-between;
      align-items:flex-start;
      gap:15px;
      padding:16px;
      background:#102b46;
      border:1px solid rgba(255,255,255,.08);
      border-radius:12px;
    }

    .gar-item h3 {
      color:#f0d79e;
      font-size:16px;
      margin:8px 0;
    }

    .gar-item p {
      font-size:12px;
      color:#aebdcb;
      overflow-wrap:anywhere;
    }

    .gar-item-actions {
      display:flex;
      flex-wrap:wrap;
      gap:7px;
      flex-shrink:0;
    }

    .gar-status {
      color:#f0d79e;
      background:rgba(216,182,106,.12);
      border-radius:20px;
      padding:4px 9px;
      font-size:11px;
    }

    .gar-status.pubblicato {
      background:rgba(81,180,132,.15);
      color:#9ce3bb;
    }

    .gar-form {
      display:grid;
      grid-template-columns:1fr 1fr;
      gap:14px;
    }

    .gar-field {
      display:grid;
      gap:6px;
      min-width:0;
    }

    .gar-field.full {
      grid-column:1/-1;
    }

    .gar-field label {
      font-size:12px;
      color:#cfdae5;
      font-weight:700;
    }

    .gar-field input,
    .gar-field textarea,
    .gar-field select {
      width:100%;
      background:#071629;
      color:#edf3f9;
      border:1px solid #34516e;
      border-radius:8px;
      padding:11px;
      font:inherit;
      font-size:13px;
    }

    .gar-field textarea {
      min-height:120px;
      resize:vertical;
    }

    .gar-form-actions {
      grid-column:1/-1;
      display:flex;
      justify-content:space-between;
      gap:12px;
      flex-wrap:wrap;
      margin-top:8px;
    }

    .gar-empty {
      padding:35px 12px;
      text-align:center;
      color:#9db0c4;
    }

    .gar-alert {
      margin-bottom:15px;
      padding:12px;
      background:rgba(81,180,132,.12);
      color:#a8e8c1;
      border-radius:9px;
      font-size:13px;
    }

    .gar-alert.error {
      background:rgba(220,100,90,.12);
      color:#ffb5ad;
    }

    .gar-back {
      display:inline-block;
      margin-top:20px;
      color:#f0d79e;
      text-decoration:none;
      font-size:13px;
    }

    @media(max-width:850px) {
      .gar-layout {
        grid-template-columns:1fr;
      }

      .gar-sidebar {
        border-right:0;
        border-bottom:1px solid rgba(216,182,106,.2);
      }

      .gar-menu {
        display:flex;
        overflow-x:auto;
      }

      .gar-menu button {
        white-space:nowrap;
      }

      .gar-counters {
        grid-template-columns:1fr;
      }
    }

    @media(max-width:580px) {
      .gar-main {
        padding:20px 12px;
      }

      .gar-form {
        grid-template-columns:1fr;
      }

      .gar-field.full,
      .gar-form-actions {
        grid-column:1;
      }

      .gar-item {
        display:block;
      }

      .gar-item-actions {
        margin-top:12px;
      }
    }
  `;

  document.head.appendChild(style);

  // ==========================================
  // FUNZIONI DI UTILITÀ
  // ==========================================

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&":"&amp;",
      "<":"&lt;",
      ">":"&gt;",
      '"':"&quot;",
      "'":"&#39;"
    })[char]);
  }

  function setStatus(message) {
    const target = document.getElementById("garLoginStatus");
    if (target) target.textContent = message;
  }

  function showAlert(message, error = false) {
    const target = document.getElementById("garAlert");
    if (!target) return;

    target.textContent = message;
    target.className = error
      ? "gar-alert error"
      : "gar-alert";
    target.hidden = false;
  }

  function sectionName(value) {
    return sections.find(section => section[0] === value)?.[1] || value;
  }

  // ==========================================
  // PAGINA DI ACCESSO
  // ==========================================

  function showLogin() {
    main.innerHTML = `
      <section class="gar-login">

        <img
          src="/gar-logo.png"
          alt="Ginnastica Artistica Recanati"
          style="
            width:90px;
            height:90px;
            object-fit:contain;
            background:white;
            border-radius:50%;
            padding:7px;
          ">

        <p style="
          color:#d8b66a;
          font-weight:800;
          letter-spacing:2px;
          font-size:11px;
        ">
          AREA AMMINISTRATIVA RISERVATA
        </p>

        <h1>Gestione GAR</h1>

        <p>
          La segreteria digitale della
          Ginnastica Artistica Recanati.
        </p>

        <div
          id="garGoogleButton"
          class="gar-google-button">
        </div>

        <p id="garLoginStatus" role="status" aria-live="polite">
          Preparazione accesso...
        </p>

        <a class="gar-back" href="/">
          ← Torna a GAR APP Famiglie
        </a>
      </section>
    `;
  }

  // ==========================================
  // CONTROLLO SESSIONE
  // ==========================================

  async function checkSession() {
    const response = await fetch("/api/auth/me", {
      credentials:"same-origin",
      cache:"no-store"
    });

    if (!response.ok) return null;

    const data = await response.json();

    return data.authenticated ? data.email : null;
  }

  // ==========================================
  // CARICAMENTO GOOGLE
  // ==========================================

  function loadGoogleScript() {
    return new Promise((resolve,reject) => {

      if (window.google?.accounts?.id) {
        resolve();
        return;
      }

      const script = document.createElement("script");

      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;

      script.onload = resolve;
      script.onerror = reject;

      document.head.appendChild(script);
    });
  }

  async function startGoogleLogin() {
    try {
      setStatus("Preparazione accesso Google...");

      const [configResponse, nonceResponse] =
        await Promise.all([
          fetch("/api/auth/config", {cache:"no-store"}),
          fetch("/api/auth/nonce", {cache:"no-store"})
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
        document.getElementById("garGoogleButton"),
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

  async function receiveGoogleCredential(response) {
    if (!response?.credential) {
      setStatus("Credenziale Google non ricevuta.");
      return;
    }

    setStatus("Verifica dell'account in corso...");

    try {
      const result = await fetch("/api/auth/google", {
        method:"POST",
        credentials:"same-origin",
        cache:"no-store",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          credential:response.credential
        })
      });

      const data = await result.json();

      if (!result.ok) {
        setStatus(data.error || "Account non autorizzato.");
        return;
      }

      currentEmail = await checkSession();

      if (!currentEmail) {
        setStatus("Sessione non verificata. Riprova.");
        return;
      }

      await showDashboard();

    } catch {
      setStatus("Errore di collegamento. Riprova.");
    }
  }

  // ==========================================
  // LETTURA CONTENUTI DAL DATABASE
  // ==========================================

  async function loadItems() {
    const query = selectedSection
      ? "?section=" + encodeURIComponent(selectedSection)
      : "";

    const response = await fetch(
      "/api/admin/content" + query,
      {
        credentials:"same-origin",
        cache:"no-store"
      }
    );

    if (!response.ok) {
      throw new Error("Impossibile leggere i contenuti.");
    }

    const data = await response.json();
    items = data.items || [];
  }

  // ==========================================
  // DASHBOARD
  // ==========================================

  async function showDashboard() {
    main.innerHTML = `
      <div class="gar-layout">

        <aside class="gar-sidebar">

          <div class="gar-brand">
            <strong>GESTIONE GAR</strong>
            <small>Area amministrativa riservata</small>
          </div>

          <nav class="gar-menu">
            ${sections.map(([key,label]) => `
              <button
                type="button"
                data-section="${key}"
                class="${selectedSection === key ? "active" : ""}">
                ${label}
              </button>
            `).join("")}
          </nav>

        </aside>

        <section class="gar-main">

          <div class="gar-top">
            <div>
              <h1>La tua segreteria digitale</h1>
              <p>Gestisci le informazioni destinate alle famiglie.</p>
            </div>

            <div class="gar-account">
              ${escapeHtml(currentEmail)}
              <br>
              <a href="/" style="color:#d8b66a">
                Apri GAR APP pubblica ↗
              </a>
            </div>
          </div>

          <div class="gar-counters" id="garCounters"></div>

          <div id="garAlert" class="gar-alert" hidden></div>

          <section class="gar-panel" id="garContentPanel"></section>

          <div style="text-align:right;margin-top:24px">
            <button type="button" class="gar-button" data-action="logout">
              Esci dal gestionale
            </button>
          </div>

        </section>

      </div>
    `;

    await refreshDashboard();
  }

  async function refreshDashboard() {
    try {
      await loadItems();
      renderCounters();
      renderContentPanel();
    } catch (error) {
      showAlert(error.message,true);
    }
  }

  function renderCounters() {
    const target = document.getElementById("garCounters");

    const published = items.filter(
      item => item.status === "pubblicato"
    ).length;

    const drafts = items.filter(
      item => item.status === "bozza"
    ).length;

    target.innerHTML = `
      <div class="gar-counter">
        <small>Contenuti totali</small>
        <strong>${items.length}</strong>
      </div>

      <div class="gar-counter">
        <small>Pubblicati</small>
        <strong>${published}</strong>
      </div>

      <div class="gar-counter">
        <small>Bozze</small>
        <strong>${drafts}</strong>
      </div>
    `;
  }

  // ==========================================
  // ELENCO CONTENUTI
  // ==========================================

  function renderContentPanel() {
    const target = document.getElementById("garContentPanel");

    target.innerHTML = `
      <div class="gar-heading">
        <h2>${escapeHtml(sectionName(selectedSection) || "Tutti i contenuti")}</h2>

        <button
          type="button"
          class="gar-button primary"
          data-action="new">
          + Nuovo contenuto
        </button>
      </div>

      <div id="garEditor"></div>

      <div class="gar-list">
        ${items.length
          ? items.map(item => `
            <article class="gar-item">

              <div style="min-width:0;overflow-wrap:anywhere">

                <div style="
                  display:flex;
                  gap:8px;
                  flex-wrap:wrap;
                  align-items:center;
                  font-size:11px;
                ">
                  <span class="gar-status ${escapeHtml(item.status)}">
                    ${escapeHtml(item.status)}
                  </span>

                  <span style="color:#aebdcb">
                    ${escapeHtml(sectionName(item.section))}
                  </span>

                  ${item.category
                    ? `<span style="color:#aebdcb">· ${escapeHtml(item.category)}</span>`
                    : ""}
                </div>

                <h3>${escapeHtml(item.title)}</h3>
                <p>${escapeHtml(item.summary || "Nessuna descrizione")}</p>

              </div>

              <div class="gar-item-actions">

                <button
                  type="button"
                  class="gar-button"
                  data-edit="${escapeHtml(item.id)}">
                  Modifica
                </button>

                <button
                  type="button"
                  class="gar-button"
                  data-toggle="${escapeHtml(item.id)}">
                  ${item.status === "pubblicato" ? "Rendi bozza" : "Pubblica"}
                </button>

                <button
                  type="button"
                  class="gar-button"
                  data-archive="${escapeHtml(item.id)}">
                  Archivia
                </button>

              </div>

            </article>
          `).join("")
          : `
            <div class="gar-empty">
              <strong>Ancora nessun contenuto</strong>
              Qui compariranno le comunicazioni che creerai.
            </div>
          `
        }
      </div>
    `;
  }

  // ==========================================
  // MODULO NUOVO / MODIFICA CONTENUTO
  // ==========================================

  function openEditor(item = null) {
editingItem = item && item.id ? item : null;
    renderContentPanel();

    const target = document.getElementById("garEditor");
    const data = item || {};

    target.innerHTML = `
      <form id="garContentForm" class="gar-panel" style="margin-bottom:20px">

        <div class="gar-heading">
<h2>${item && item.id ? "Modifica contenuto" : "Nuovo contenuto"}</h2>
<button type="button" class="gar-button" data-action="cancel">
            Chiudi
          </button>
        </div>

        <div class="gar-form">

          <div class="gar-field">
            <label for="garSection">Sezione *</label>
            <select id="garSection" name="section" required>
              ${sections.map(([key,label]) => `
                <option
                  value="${key}"
                  ${data.section === key ? "selected" : ""}>
                  ${label}
                </option>
              `).join("")}
            </select>
          </div>

          <div class="gar-field">
            <label for="garCategory">Categoria</label>
            <input
              id="garCategory"
              name="category"
              maxlength="80"
              value="${escapeHtml(data.category || "")}"
              placeholder="Es. Saggi, Kit societario">
          </div>

          <div class="gar-field full">
            <label for="garTitle">Titolo *</label>
            <input
              id="garTitle"
              name="title"
              required
              maxlength="180"
              value="${escapeHtml(data.title || "")}">
          </div>

          <div class="gar-field full">
            <label for="garSummary">Descrizione breve</label>
            <input
              id="garSummary"
              name="summary"
              maxlength="500"
              value="${escapeHtml(data.summary || "")}">
          </div>

          <div class="gar-field full">
            <label for="garBody">Testo completo</label>
            <textarea id="garBody" name="body">${escapeHtml(data.body || "")}</textarea>
          </div>

          <div class="gar-field full">
            <label for="garLink">Link esterno (Google Moduli, TeamArtist, ecc.)</label>
            <input
              id="garLink"
              name="link_url"
              type="url"
              value="${escapeHtml(data.link_url || "")}"
              placeholder="https://...">
          </div>

          <div class="gar-field full">
            <label for="garImage">Link immagine (facoltativo)</label>
            <input
              id="garImage"
              name="image_url"
              type="url"
              value="${escapeHtml(data.image_url || "")}"
              placeholder="https://...">
          </div>

          <div class="gar-field">
            <label for="garEventDate">Data evento</label>
            <input
              id="garEventDate"
              name="event_date"
              type="date"
              value="${escapeHtml(data.event_date || "")}">
          </div>

          <div class="gar-field">
            <label for="garExpires">Scadenza contenuto</label>
            <input
              id="garExpires"
              name="expires_at"
              type="date"
              value="${escapeHtml(data.expires_at || "")}">
          </div>

          <div class="gar-field">
            <label for="garStatus">Pubblicazione</label>
            <select id="garStatus" name="status">
              <option value="bozza" ${data.status === "bozza" || !data.status ? "selected" : ""}>Salva come bozza</option>
              <option value="pubblicato" ${data.status === "pubblicato" ? "selected" : ""}>Pubblica per le famiglie</option>
              <option value="archiviato" ${data.status === "archiviato" ? "selected" : ""}>Archivia</option>
            </select>
          </div>

          <div class="gar-field">
            <label for="garOrder">Ordine visualizzazione</label>
            <input
              id="garOrder"
              name="sort_order"
              type="number"
              value="${Number(data.sort_order || 0)}">
          </div>

          <div class="gar-field full">
            <label style="display:flex;gap:8px;align-items:center">
              <input
                type="checkbox"
                name="featured"
                ${data.featured ? "checked" : ""}>
              Metti in primo piano
            </label>
          </div>

          <div class="gar-form-actions">
            <button
              type="button"
              class="gar-button"
              data-action="cancel">
              Annulla
            </button>

            <button
              type="submit"
              class="gar-button primary">
              Salva contenuto
            </button>
          </div>

        </div>
      </form>
    `;
  }

  // ==========================================
  // SALVATAGGIO NEL DATABASE
  // ==========================================

  async function saveContent(form) {
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    button.textContent = "Salvataggio...";

    const values = new FormData(form);

    const data = {
      section:values.get("section"),
      category:values.get("category"),
      title:values.get("title"),
      summary:values.get("summary"),
      body:values.get("body"),
      link_url:values.get("link_url"),
      image_url:values.get("image_url"),
      event_date:values.get("event_date"),
      expires_at:values.get("expires_at"),
      status:values.get("status"),
      featured:values.has("featured"),
      sort_order:Number(values.get("sort_order") || 0)
    };

    try {
      const response = await fetch(
        editingItem
          ? "/api/admin/content/" + encodeURIComponent(editingItem.id)
          : "/api/admin/content",
        {
          method:editingItem ? "PUT" : "POST",
          credentials:"same-origin",
          cache:"no-store",
          headers:{"Content-Type":"application/json"},
          body:JSON.stringify(data)
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Salvataggio non riuscito.");
      }

      selectedSection = data.section;
      editingItem = null;

      await loadItems();
      renderDashboard();

      showAlert(
        data.status === "pubblicato"
          ? "Contenuto pubblicato correttamente."
          : "Contenuto salvato come bozza."
      );

    } catch (error) {
      button.disabled = false;
      button.textContent = "Salva contenuto";
      showAlert(error.message,true);
    }
  }

  // ==========================================
  // CAMBIO STATO: PUBBLICA / BOZZA / ARCHIVIA
  // ==========================================

  async function changeStatus(id, status) {
    const item = items.find(value => value.id === id);
    if (!item) return;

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
      status,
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
          headers:{"Content-Type":"application/json"},
          body:JSON.stringify(data)
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Aggiornamento non riuscito.");
      }

      await loadItems();
      renderDashboard();

      showAlert(
        status === "pubblicato"
          ? "Contenuto pubblicato."
          : status === "archiviato"
            ? "Contenuto archiviato."
            : "Contenuto riportato in bozza."
      );

    } catch (error) {
      showAlert(error.message,true);
    }
  }

  // ==========================================
  // USCITA
  // ==========================================

  async function logout() {
    try {
      const response = await fetch("/api/auth/logout", {
        method:"POST",
        credentials:"same-origin",
        cache:"no-store"
      });

      if (!response.ok) {
        throw new Error("Uscita non riuscita");
      }

      location.href = "/";

    } catch {
      showAlert("Non è stato possibile uscire dal pannello.",true);
    }
  }

  // ==========================================
  // EVENTI DELLA DASHBOARD
  // ==========================================

  main.addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (!button) return;

    if (button.dataset.section !== undefined) {
      selectedSection = button.dataset.section;
      editingItem = null;
      await refreshDashboard();
      return;
    }

    if (button.dataset.action === "new") {
      openEditor({
        section:selectedSection || "bacheca",
        status:"bozza"
      });
      return;
    }

    if (button.dataset.action === "cancel") {
      editingItem = null;
      renderContentPanel();
      return;
    }

    if (button.dataset.action === "logout") {
      await logout();
      return;
    }

    if (button.dataset.edit) {
      const item = items.find(
        value => value.id === button.dataset.edit
      );

      if (item) openEditor(item);
      return;
    }

    if (button.dataset.toggle) {
      const item = items.find(
        value => value.id === button.dataset.toggle
      );

      if (item) {
        await changeStatus(
          item.id,
          item.status === "pubblicato" ? "bozza" : "pubblicato"
        );
      }

      return;
    }

    if (button.dataset.archive) {
      await changeStatus(button.dataset.archive,"archiviato");
    }
  });

  main.addEventListener("submit", async event => {
    if (event.target.id !== "garContentForm") return;

    event.preventDefault();
    await saveContent(event.target);
  });

  async function renderDashboard() {
    const root = document.getElementById("garContentPanel");
    if (!root) return;

    await loadItems();
  }

  // ==========================================
  // AVVIO DEL PORTALE
  // ==========================================

  async function start() {
    showLogin();

    try {
      currentEmail = await checkSession();

      if (currentEmail) {
        await showDashboardPage();
      } else {
        await startGoogleLogin();
      }

    } catch {
      setStatus("Non è stato possibile verificare l'accesso.");
    }
  }

  async function showDashboardPage() {
    await showDashboardShell();
    await refreshDashboard();
  }

  async function showDashboardShell() {
    main.innerHTML = `
      <div class="gar-layout">

        <aside class="gar-sidebar">

          <div class="gar-brand">
            <strong>GESTIONE GAR</strong>
            <small>Area amministrativa riservata</small>
          </div>

          <nav class="gar-menu">
            ${sections.map(([key,label]) => `
              <button
                type="button"
                data-section="${key}"
                class="${selectedSection === key ? "active" : ""}">
                ${escapeHtml(label)}
              </button>
            `).join("")}
          </nav>

        </aside>

        <section class="gar-main">

          <div class="gar-top">
            <div>
              <h1>La tua segreteria digitale</h1>
              <p>Gestisci le informazioni destinate alle famiglie.</p>
            </div>

            <div class="gar-account">
              ${escapeHtml(currentEmail)}
              <br>
              <a href="/" style="color:#d8b66a">
                Apri GAR APP pubblica ↗
              </a>
            </div>
          </div>

          <div class="gar-counters" id="garCounters"></div>

          <div id="garAlert" class="gar-alert" hidden></div>

          <section class="gar-panel" id="garContentPanel"></section>

          <div style="text-align:right;margin-top:24px">
            <button
              type="button"
              class="gar-button"
              data-action="logout">
              Esci dal gestionale
            </button>
          </div>

        </section>

      </div>
    `;

    renderCounters();
    renderContentPanel();
  }

  // Prima verifica la sessione, poi mostra il pannello.
  start();

})();
