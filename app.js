
'use strict';

// ==========================================
// GAR APP - FRONTEND PUBBLICO
// Comunicazioni caricate dal database D1
// ==========================================

let notices = [];

const baseCategories = [
  'Saggi',
  'Eventi',
  'Shop',
  'Informazioni',
  'Pagamenti',
  'Orari',
  'Iscrizioni'
];

const courses = [
  'Mini Gym',
  'Play Gym',
  'Super Gym',
  'Mini Gym Maschile',
  'Top Gym / Top Gym 3',
  'Acrobatica & Parkour Maschile',
  'Danza Aerea',
  'Preagonistico',
  'Silver Base',
  'Silver Top / Gold'
];

let selectedCategory = 'Tutte';

const categoryFilters = document.getElementById('categoryFilters');

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

function safeHttpUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value, window.location.origin);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    return url.href;
  } catch {
    return '';
  }
}

function dateLabel(value) {
  if (!value) return '';
  const datePart = String(value).slice(0, 10);
  const date = new Date(`${datePart}T12:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('it-IT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

function mapPublicNotice(item) {
  const dateValue = item.event_date || item.created_at || item.updated_at || '';
  return {
    id: item.id,
    date: String(dateValue).slice(0, 10),
    category: String(item.category || '').trim() || 'Informazioni',
    important: item.featured === true || Number(item.featured) === 1,
    title: item.title || 'Comunicazione GAR',
    summary: item.summary || '',
    body: item.body || '',
    linkUrl: safeHttpUrl(item.link_url),
    imageUrl: safeHttpUrl(item.image_url),
    sortOrder: Number(item.sort_order || 0)
  };
}

function renderFilters() {
  if (!categoryFilters) return;

  const dynamicCategories = [
    ...new Set(notices.map(item => item.category).filter(Boolean))
  ];

  const categories = [
    'Tutte',
    ...new Set([...baseCategories, ...dynamicCategories])
  ];

  if (selectedCategory !== 'Tutte' && !categories.includes(selectedCategory)) {
    selectedCategory = 'Tutte';
  }

  categoryFilters.innerHTML = categories.map(category => `
    <button
      class="chip ${category === selectedCategory ? 'active' : ''}"
      data-category="${escapeHtml(category)}"
      type="button">
      ${escapeHtml(category)}
    </button>
  `).join('');

  categoryFilters.querySelectorAll('button').forEach(button => {
    button.addEventListener('click', () => {
      selectedCategory = button.dataset.category || 'Tutte';
      renderFilters();
      renderNotices();
    });
  });
}

function noticeMarkup(notice) {
  const fullText = notice.body
    ? `<details class="notice-details">
         <summary>Leggi il testo completo</summary>
         <p>${escapeHtml(notice.body).replace(/\r?\n/g, '<br>')}</p>
       </details>`
    : '';

  const image = notice.imageUrl
    ? `<p><a class="notice-link" href="${escapeHtml(notice.imageUrl)}"
         target="_blank" rel="noopener noreferrer">
         Apri immagine o allegato ↗</a></p>`
    : '';

  const link = notice.linkUrl
    ? `<a class="notice-link" href="${escapeHtml(notice.linkUrl)}"
         target="_blank" rel="noopener noreferrer">
         Apri comunicazione o allegato ↗</a>`
    : '';

  return `
    <article class="notice-card">
      <div class="notice-meta">
        ${notice.important
          ? '<span class="badge">IN PRIMO PIANO</span>'
          : ''}
        <span class="notice-category">
          ${escapeHtml(notice.category)}
        </span>
        ${notice.date
          ? `<span>${escapeHtml(dateLabel(notice.date))}</span>`
          : ''}
      </div>
      <h2>${escapeHtml(notice.title)}</h2>
      ${notice.summary
        ? `<p>${escapeHtml(notice.summary)}</p>`
        : ''}
      ${fullText}
      ${image}
      ${link}
    </article>
  `;
}

function renderNotices() {
  const target = document.getElementById('noticeList');
  if (!target) return;

  const query = (
    document.getElementById('noticeSearch')?.value || ''
  ).trim().toLowerCase();

  const filtered = notices.filter(notice => {
    const categoryMatches =
      selectedCategory === 'Tutte' ||
      notice.category === selectedCategory;

    const text = `
      ${notice.title}
      ${notice.summary}
      ${notice.body}
      ${notice.category}
    `.toLowerCase();

    return categoryMatches && (!query || text.includes(query));
  });

  target.innerHTML = filtered.length
    ? filtered.map(noticeMarkup).join('')
    : '<div class="no-results">Nessuna comunicazione pubblicata al momento.</div>';
}

function renderFeatured() {
  const target = document.getElementById('featuredNotice');
  if (!target) return;

  const notice =
    notices.find(item => item.important) || notices[0];

  if (!notice) {
    target.innerHTML = `
      <div>
        <h3>Nessuna comunicazione in primo piano</h3>
        <p>Le comunicazioni pubblicate dalla segreteria compariranno qui.</p>
      </div>
      <button class="button navy" data-open="bacheca" type="button">
        Vai alla bacheca →
      </button>
    `;
    return;
  }

  target.innerHTML = `
    <div>
      <div class="notice-meta">
        <span class="badge">
          ${notice.important ? 'IN PRIMO PIANO' : 'COMUNICAZIONE'}
        </span>
        ${notice.date
          ? `<span>${escapeHtml(dateLabel(notice.date))}</span>`
          : ''}
      </div>
      <h3>${escapeHtml(notice.title)}</h3>
      <p>${escapeHtml(notice.summary)}</p>
    </div>
    <button class="button navy" data-open="bacheca" type="button">
      Leggi in bacheca →
    </button>
  `;
}

async function loadPublicNotices() {
  const list = document.getElementById('noticeList');

  if (list) {
    list.innerHTML =
      '<div class="no-results">Caricamento comunicazioni...</div>';
  }

  try {
    const response = await fetch(
      '/api/public/content?section=bacheca',
      {
        method: 'GET',
        cache: 'no-store',
        headers: {
          'Accept': 'application/json'
        }
      }
    );

    if (!response.ok) {
      throw new Error(
        `Errore di caricamento (${response.status})`
      );
    }

    const data = await response.json();

    notices = Array.isArray(data.items)
      ? data.items.map(mapPublicNotice)
      : [];

    renderFilters();
    renderNotices();
    renderFeatured();

  } catch (error) {
    console.error('GAR APP - caricamento Bacheca:', error);

    if (list) {
      list.innerHTML =
        '<div class="no-results">Non è stato possibile caricare le comunicazioni. Riprova più tardi.</div>';
    }

    const featured = document.getElementById('featuredNotice');

    if (featured) {
      featured.innerHTML =
        '<p>Le comunicazioni non sono momentaneamente disponibili.</p>';
    }
  }
}

function renderCourses() {
  const target = document.getElementById('courseGrid');
  if (!target) return;

  target.innerHTML = courses.map((course, index) => `
    <article class="course-card">
      <div class="course-symbol">
        ${['✦', '♡', '✧', '♧', '◇', '↗', '☆', '✺', '✦', '✧'][index]}
      </div>
      <h2>${escapeHtml(course)}</h2>
      <p>
        Informazioni sul percorso, sulle caratteristiche dell'attività
        e su come ricevere dettagli.
      </p>
      <a href="#contatti" data-open="contatti">
        Chiedi informazioni →
      </a>
    </article>
  `).join('');
}

function openPage(id) {
  document.querySelectorAll('.page').forEach(page =>
    page.classList.remove('active')
  );

  const target = document.getElementById(id);
  if (target) target.classList.add('active');

  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.toggle('active', link.dataset.nav === id);
  });

  document.getElementById('mainNav')?.classList.remove('open');

  document.getElementById('menuToggle')
    ?.setAttribute('aria-expanded', 'false');

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });

  if (id === 'bacheca') {
    loadPublicNotices();
  }
}

document.addEventListener('click', event => {
  const opener = event.target.closest('[data-open]');

  if (opener) {
    event.preventDefault();
    openPage(opener.dataset.open);
    return;
  }

  const nav = event.target.closest('[data-nav]');

  if (nav) {
    event.preventDefault();
    openPage(nav.dataset.nav);
  }
});

document.getElementById('menuToggle')?.addEventListener(
  'click',
  () => {
    const nav = document.getElementById('mainNav');
    if (!nav) return;

    nav.classList.toggle('open');

    document.getElementById('menuToggle')
      ?.setAttribute(
        'aria-expanded',
        String(nav.classList.contains('open'))
      );
  }
);

document.getElementById('noticeSearch')
  ?.addEventListener('input', renderNotices);

function bindPlaceholders() {
  document.querySelectorAll('.link-placeholder').forEach(anchor => {
    if (anchor.dataset.bound) return;

    anchor.dataset.bound = '1';

    anchor.addEventListener('click', event => {
      event.preventDefault();
      alert(
        'Questo collegamento verrà configurato con il link ufficiale GAR.'
      );
    });
  });
}

// ==========================================
// AVVIO PAGINA PUBBLICA
// ==========================================

renderCourses();
renderFilters();
renderNotices();
renderFeatured();
loadPublicNotices();
bindPlaceholders();

if (
  'serviceWorker' in navigator &&
  location.protocol.startsWith('http')
) {
  navigator.serviceWorker
    .register('./service-worker.js')
    .catch(() => {});
}
