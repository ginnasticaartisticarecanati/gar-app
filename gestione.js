
(() => {
  "use strict";

  // ==========================================
  // GAR APP - GESTIONE RISERVATA
  // ==========================================

  const main = document.querySelector("main");
  const footerLinks = document.querySelector(".footer-links");

  if (!main || !footerLinks) {
    console.error("GAR APP: struttura principale non trovata.");
    return;
  }

  // Evita la creazione di pagine duplicate
  if (document.getElementById("gestione")) return;

  // ==========================================
  // CREAZIONE PAGINA GESTIONE GAR
  // ==========================================

  const page = document.createElement("section");

  page.id = "gestione";
  page.className = "page";

  page.innerHTML = `
    <section class="page-intro">
      <span class="eyebrow">AREA RISERVATA</span>
      <h1>Gestione GAR</h1>
      <p>
        Il pannello di amministrazione della
        Ginnastica Artistica Recanati.
      </p>
    </section>

    <div class="content-card" id="garAdminCard">

      <div style="
        text-align:center;
        max-width:520px;
        margin:auto;
        padding:20px 10px;
      ">

        <div style="
          font-size:42px;
          color:#d8b66a;
          margin-bottom:16px;
        ">✦</div>

        <h2>Benvenuta nella tua segreteria digitale</h2>

        <p>
          Accedi con l'account Google autorizzato
          per gestire le comunicazioni e i contenuti GAR.
        </p>

        <div
          id="garGoogleButton"
          style="
            display:flex;
            justify-content:center;
            align-items:center;
            margin:28px auto 16px;
            min-height:44px;
          ">
        </div>

        <p
          id="garLoginStatus"
          role="status"
          aria-live="polite"
          style="
            font-size:13px;
            color:#b6c5d5;
            margin-top:18px;
          ">
          Seleziona l'accesso per entrare nel gestionale.
        </p>

      </div>
    </div>
  `;

  main.appendChild(page);

  // ==========================================
  // COLLEGAMENTO NEL PIE' DI PAGINA
  // ==========================================

  const adminLink = document.createElement("button");

  adminLink.type = "button";
  adminLink.textContent = "Gestione GAR – Area riservata";
  adminLink.dataset.open = "gestione";

  adminLink.setAttribute(
    "aria-label",
    "Apri Gestione GAR - Area riservata"
  );

  footerLinks.appendChild(adminLink);

  // ==========================================
  // STATO DEL LOGIN
  // ==========================================

  let loginInitialized = false;
  let initPromise = null;

  function getAdminCard() {
    return document.getElementById("garAdminCard");
  }

  function setStatus(message) {
    const status =
      document.getElementById("garLoginStatus") ||
      document.getElementById("garDashboardStatus");

    if (status) {
      status.textContent = message;
    }
  }

  // ==========================================
  // SCHERMATA DOPO ACCESSO AUTORIZZATO
  // ==========================================

  function showDashboard(email) {
    const container = getAdminCard();

    if (!container) return;

    container.innerHTML = `
      <div style="
        text-align:center;
        max-width:560px;
        margin:auto;
        padding:20px 10px;
      ">

        <div style="
          font-size:42px;
          color:#d8b66a;
          margin-bottom:15px;
        ">✓</div>

        <h2>Benvenuta in Gestione GAR</h2>

        <p>Accesso effettuato correttamente.</p>

        <p>Account autorizzato:</p>

        <p
          id="garAdminEmail"
          style="
            font-weight:750;
            color:#f3dfa9;
            overflow-wrap:anywhere;
          ">
        </p>

        <div style="
          margin:28px 0;
          padding:22px;
          background:rgba(216,182,106,.08);
          border:1px solid rgba(216,182,106,.25);
          border-radius:16px;
        ">

          <h3 style="color:#f3dfa9">
            Il tuo spazio di gestione
          </h3>

          <p>
            Qui potrai gestire le comunicazioni,
            i moduli Google, gli eventi e i documenti
            della Ginnastica Artistica Recanati.
          </p>

          <p class="small-note">
            Gli strumenti di amministrazione
            verranno attivati progressivamente.
          </p>

        </div>

        <p
          id="garDashboardStatus"
          role="status"
          aria-live="polite">
        </p>

        <button
          id="garLogout"
          class="button gold"
          type="button">
          Esci dal pannello
        </button>

      </div>
    `;

    document.getElementById("garAdminEmail").textContent = email;

    // ========================================
    // USCITA DAL GESTIONALE
    // ========================================

    document
      .getElementById("garLogout")
      .addEventListener("click", async () => {

        const button = document.getElementById("garLogout");

        button.disabled = true;
        button.textContent = "Uscita in corso...";

        try {
          const response = await fetch("/api/auth/logout", {
            method: "POST",
            credentials: "same-origin",
            cache: "no-store"
          });

          if (!response.ok) {
            throw new Error("Uscita non completata");
          }

          if (window.google?.accounts?.id) {
            window.google.accounts.id.disableAutoSelect();
          }

          window.location.reload();

        } catch (error) {
          button.disabled = false;
          button.textContent = "Esci dal pannello";

          setStatus(
            "Non è stato possibile uscire. Riprova."
          );
        }
      });
  }

  // ==========================================
  // CONTROLLO SESSIONE
  // ==========================================

  async function checkSession() {
    const response = await fetch("/api/auth/me", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store"
    });

    if (!response.ok) {
      return false;
    }

    const data = await response.json();

    if (data.authenticated && data.email) {
      showDashboard(data.email);
      return true;
    }

    return false;
  }

  // ==========================================
  // RICEZIONE CREDENZIALE GOOGLE
  // ==========================================

  async function receiveGoogleCredential(response) {

    if (!response || !response.credential) {
      setStatus(
        "Google non ha restituito una credenziale valida. Riprova."
      );
      return;
    }

    setStatus("Verifica dell'account in corso...");

    try {
      const result = await fetch("/api/auth/google", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          credential: response.credential
        })
      });

      const data = await result.json();

      if (!result.ok) {
        setStatus(
          data.error || "Accesso non autorizzato."
        );
        return;
      }

      const verified = await checkSession();

      if (!verified) {
        setStatus(
          "Sessione non verificata. Riprova ad accedere."
        );
      }

    } catch (error) {
      setStatus(
        "Errore di collegamento. Controlla la connessione e riprova."
      );
    }
  }

  // ==========================================
  // CARICAMENTO GOOGLE IDENTITY SERVICES
  // ==========================================

  function loadGoogleScript() {

    return new Promise((resolve, reject) => {

      if (window.google?.accounts?.id) {
        resolve();
        return;
      }

      const existingScript = document.querySelector(
        'script[data-gar-google="true"]'
      );

      if (existingScript) {
        existingScript.addEventListener("load", resolve, {
          once: true
        });

        existingScript.addEventListener("error", reject, {
          once: true
        });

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

  // ==========================================
  // INIZIALIZZAZIONE ACCESSO GOOGLE
  // ==========================================

  async function initializeLogin() {

    if (loginInitialized) return;

    if (initPromise) {
      return initPromise;
    }

    initPromise = (async () => {

      try {
        setStatus("Verifica delle impostazioni di accesso...");

        const [configResponse, nonceResponse] = await Promise.all([
          fetch("/api/auth/config", {
            method: "GET",
            cache: "no-store"
          }),

          fetch("/api/auth/nonce", {
            method: "GET",
            cache: "no-store"
          })
        ]);

        if (!configResponse.ok || !nonceResponse.ok) {
          throw new Error("Configurazione non disponibile");
        }

        const config = await configResponse.json();
        const nonceData = await nonceResponse.json();

        if (!config.clientId || !nonceData.nonce) {
          throw new Error("Dati di accesso incompleti");
        }

        setStatus("Caricamento del pulsante Google...");

        await loadGoogleScript();

        const buttonContainer =
          document.getElementById("garGoogleButton");

        if (!buttonContainer || !window.google?.accounts?.id) {
          throw new Error("Pulsante Google non disponibile");
        }

        window.google.accounts.id.initialize({
          client_id: config.clientId,
          nonce: nonceData.nonce,
          callback: receiveGoogleCredential,
          auto_select: false,
          itp_support: true
        });

        window.google.accounts.id.renderButton(
          buttonContainer,
          {
            type: "standard",
            theme: "outline",
            size: "large",
            text: "signin_with",
            shape: "pill",
            logo_alignment: "left",
            width: 280,
            locale: "it"
          }
        );

        loginInitialized = true;

        setStatus(
          "Seleziona l'account Google della segreteria."
        );

      } catch (error) {

        loginInitialized = false;
        initPromise = null;

        setStatus(
          "Impossibile caricare l'accesso Google. Riprova più tardi."
        );
      }

    })();

    return initPromise;
  }

  // ==========================================
  // APERTURA PAGINA GESTIONE GAR
  // ==========================================

  document.addEventListener("click", async (event) => {

    const target = event.target;

    if (!(target instanceof Element)) return;

    const trigger = target.closest(
      '[data-open="gestione"]'
    );

    if (!trigger) return;

    try {
      const authenticated = await checkSession();

      if (!authenticated) {
        await initializeLogin();
      }

    } catch (error) {

      setStatus(
        "Non è stato possibile verificare l'accesso."
      );
    }
  });

  // ==========================================
  // CONTROLLO SESSIONE ALL'APERTURA
  // ==========================================

  checkSession().catch(() => {
    // Nessuna sessione attiva: il login verrà
    // inizializzato quando si apre Gestione GAR.
  });

})();
