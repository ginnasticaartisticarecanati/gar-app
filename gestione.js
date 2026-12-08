
(() => {
  "use strict";

  const main = document.querySelector("main");
  const footerLinks = document.querySelector(".footer-links");

  if (!main || !footerLinks) return;

  // Crea la pagina privata Gestione GAR
  const page = document.createElement("section");
  page.id = "gestione";
  page.className = "page";

  page.innerHTML = `
    <section class="page-intro">
      <span class="eyebrow">AREA RISERVATA</span>
      <h1>Gestione GAR</h1>
      <p>Il pannello di amministrazione della Ginnastica Artistica Recanati.</p>
    </section>

    <div class="content-card" id="garAdminCard">
      <div style="text-align:center;max-width:520px;margin:auto">
        <div style="font-size:38px;color:#d8b66a;margin-bottom:12px">✦</div>
        <h2>Benvenuta nella tua segreteria digitale</h2>
        <p>Accedi con l'account Google autorizzato per gestire le comunicazioni e i contenuti GAR.</p>

        <div id="garGoogleButton"
          style="display:flex;justify-content:center;margin:28px auto 16px;min-height:44px">
        </div>

        <p id="garLoginStatus"
          role="status"
          aria-live="polite"
          style="font-size:13px;color:#b6c5d5">
          Preparazione accesso...
        </p>
      </div>
    </div>
  `;

  main.appendChild(page);

  // Aggiunge l'accesso nel piè di pagina pubblico
  const adminLink = document.createElement("button");
  adminLink.type = "button";
  adminLink.textContent = "Gestione GAR";
  adminLink.dataset.open = "gestione";
  adminLink.setAttribute("aria-label", "Apri Gestione GAR");
  footerLinks.appendChild(adminLink);

  let loginInitialized = false;
  let initPromise = null;

  const card = () => document.getElementById("garAdminCard");

  function setStatus(message) {
    const status = document.getElementById("garLoginStatus");
    if (status) status.textContent = message;
  }

  function showDashboard(email) {
    const container = card();
    if (!container) return;

    container.innerHTML = `
      <div style="text-align:center;max-width:560px;margin:auto">
        <div style="font-size:38px;color:#d8b66a">✓</div>
        <h2>Accesso effettuato</h2>
        <p>Account autorizzato:</p>
        <p id="garAdminEmail" style="font-weight:700"></p>
        <p>Il collegamento sicuro con Gestione GAR è attivo.</p>
        <p class="small-note">Stiamo preparando gli strumenti per gestire comunicazioni, moduli ed eventi.</p>
        <button id="garLogout" class="button gold" type="button">Esci dal pannello</button>
      </div>
    `;

    document.getElementById("garAdminEmail").textContent = email;

    document.getElementById("garLogout").addEventListener("click", async () => {
      const button = document.getElementById("garLogout");
      button.disabled = true;
      button.textContent = "Uscita in corso...";

      try {
        const response = await fetch("/api/auth/logout", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store"
        });

        if (!response.ok) throw new Error("Uscita non completata");

        if (window.google?.accounts?.id) {
          window.google.accounts.id.disableAutoSelect();
        }

        window.location.reload();
      } catch {
        button.disabled = false;
        button.textContent = "Esci dal pannello";
        setStatus("Non è stato possibile uscire. Riprova.");
      }
    });
  }

  async function checkSession() {
    const response = await fetch("/api/auth/me", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store"
    });

    if (!response.ok) return false;

    const data = await response.json();

    if (data.authenticated && data.email) {
      showDashboard(data.email);
      return true;
    }

    return false;
  }

  async function receiveGoogleCredential(response) {
    if (!response || !response.credential) {
      setStatus("Google non ha restituito una credenziale. Riprova.");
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
        setStatus(data.error || "Accesso non autorizzato.");
        return;
      }

      const verified = await checkSession();

      if (!verified) {
        setStatus("Sessione non verificata. Riprova ad accedere.");
      }
    } catch {
      setStatus("Errore di collegamento. Controlla la connessione e riprova.");
    }
  }

  async function initializeLogin() {
    if (loginInitialized) return;

    if (initPromise) {
      return initPromise;
    }

    initPromise = (async () => {
      try {
        setStatus("Verifica delle impostazioni di accesso...");

        const [configResponse, nonceResponse] = await Promise.all([
          fetch("/api/auth/config", { cache: "no-store" }),
          fetch("/api/auth/nonce", { cache: "no-store" })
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

        const script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.defer = true;

        script.onload = () => {
          try {
            window.google.accounts.id.initialize({
              client_id: config.clientId,
              nonce: nonceData.nonce,
              callback: receiveGoogleCredential,
              auto_select: false,
              itp_support: true
            });

            window.google.accounts.id.renderButton(
              document.getElementById("garGoogleButton"),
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
            setStatus("Seleziona l'account Google della segreteria.");
          } catch {
            initPromise = null;
            setStatus("Impossibile inizializzare Google. Riprova.");
          }
        };

        script.onerror = () => {
          initPromise = null;
          setStatus("Non è stato possibile caricare Google. Riprova.");
        };

        document.head.appendChild(script);

      } catch {
        initPromise = null;
        setStatus("Configurazione non disponibile. Riprova più tardi.");
      }
    })();

    return initPromise;
  }

  // Quando si apre Gestione GAR, verifica la sessione e prepara il login.
  document.addEventListener("click", async (event) => {
    const trigger = event.target.closest('[data-open="gestione"]');
    if (!trigger) return;

    try {
      const authenticated = await checkSession();
      if (!authenticated) {
        await initializeLogin();
      }
    } catch {
      setStatus("Non è stato possibile verificare l'accesso.");
    }
  });

  // Se una sessione esiste già, mostra il pannello al nuovo accesso.
  checkSession().catch(() => {});
})();
