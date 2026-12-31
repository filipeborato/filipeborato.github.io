'use strict';

const OWNER = 'filipeborato';
const TTL = 60 * 60 * 1000;
const TIMEOUT = 4000;

// localStorage can throw when blocked; the page must work without it.
const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* optional */ } },
};

/* ---------- Latest releases ---------- */

const valid = (repo, r) =>
  typeof r?.tag === 'string' && r.tag !== '' &&
  /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
  typeof r.url === 'string' && r.url.startsWith(`https://github.com/${OWNER}/${repo}/`);

function readCache(repo) {
  try {
    const r = JSON.parse(store.get(`release:${repo}`));
    const age = Date.now() - r.time;
    return age >= 0 && age < TTL && valid(repo, r) ? r : null;
  } catch { return null; }
}

async function latestRelease(repo) {
  const cached = readCache(repo);
  if (cached) return cached;

  const res = await fetch(`https://api.github.com/repos/${OWNER}/${repo}/releases/latest`, {
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const release = {
    tag: data.tag_name,
    date: String(data.published_at).slice(0, 10),
    url: data.html_url,
    time: Date.now(),
  };
  if (!valid(repo, release)) throw new Error('Unexpected response');
  store.set(`release:${repo}`, JSON.stringify(release));
  return release;
}

function showRelease(repo, { tag, date, url }) {
  for (const el of document.querySelectorAll(`[data-repo="${repo}"]`)) {
    el.querySelectorAll('[data-version]').forEach((n) => { n.textContent = tag; });
    el.querySelectorAll('[data-date]').forEach((n) => { n.textContent = date; });
    el.querySelectorAll('[data-download]').forEach((n) => { n.href = url; });
  }
}

const repos = new Set([...document.querySelectorAll('[data-repo]')].map((el) => el.dataset.repo));
// A failed repo simply keeps the version and link already in the HTML.
Promise.allSettled([...repos].map(async (repo) => showRelease(repo, await latestRelease(repo))));

/* ---------- Language: English lives in the HTML ---------- */

const pt = {
  title: 'Borato Audio Plugins: VST3 gratuitos e open-source',
  lang: 'Idioma',
  profiles: 'Perfis',
  footer: 'Rodapé',
  intro: 'Plugins VST3 gratuitos e open-source feitos em C++20 e JUCE. Sem assinatura, sem DRM e com código aberto.',
  version: 'Versão',
  formats: 'Formatos',
  systems: 'Sistemas',
  license: 'Licença',
  free: 'Uso livre',
  nt1: 'Emulação de fita analógica com redes neurais recorrentes (GRU16 / GRU32) treinadas em capturas reais da Akai 4000D (Maxell 7.5 IPS / Scotch 3.75 IPS) e CHOWTape 2.11.4, com modo HQ (2× oversampling) e aceleração opcional em GPU CUDA.',
  nt1Alt: 'Interface do Neural Tape NT-1: medidores VU, rolos de fita e knobs de controle',
  r224: 'Reverb algorítmico inspirado na sonoridade e densidade clássica dos processadores Lexicon.',
  r224Alt: 'Interface do Borato-224: display numérico vermelho, botões de programa e faders',
  eq: 'Equalizador paralelo baseado em soma de sinal Delta com coloração harmônica Tube e Iron.',
  eqAlt: 'Interface do Borato-EQ: cinco bandas com knobs de frequência e ganho',
  all: 'Todos os plugins',
  tNt1: 'Emulação de fita',
  t224: 'Reverb',
  tEq: 'Equalizador paralelo',
  tWaves: 'Sintetizador wavetable',
  tLa2a: 'Compressor óptico',
  tGravitas: 'Compressor paralelo multibanda',
  tMorphium: 'Sintetizador experimental',
  install: 'Não há instalador automático: baixe o arquivo da release no GitHub e copie a pasta .vst3 para a pasta de plugins do sistema. A única exceção é o Morphium, que também tem instalador para Windows. AU é só para macOS.',
  about: 'Sobre',
  aboutText: 'Filipe Borato é desenvolvedor independente de plugins e áudio DSP em Curitiba, PR. Projetos publicados para estudo, uso real em estúdio e feedback aberto via GitHub Issues.',
};

// Each entry: [write the text, English text, key]
const texts = [[(v) => { document.title = v; }, document.title, 'title']];
document.querySelectorAll('[data-i18n]').forEach((el) =>
  texts.push([(v) => { el.textContent = v; }, el.textContent, el.dataset.i18n]));
document.querySelectorAll('[data-i18n-alt]').forEach((el) =>
  texts.push([(v) => { el.alt = v; }, el.alt, el.dataset.i18nAlt]));
document.querySelectorAll('[data-i18n-label]').forEach((el) =>
  texts.push([(v) => el.setAttribute('aria-label', v), el.getAttribute('aria-label'), el.dataset.i18nLabel]));

const buttons = document.querySelectorAll('.lang button');

function setLanguage(lang) {
  document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en';
  texts.forEach(([write, en, key]) => write(lang === 'pt' ? pt[key] : en));
  buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
}

buttons.forEach((b) => b.addEventListener('click', () => {
  setLanguage(b.dataset.lang);
  store.set('lang', b.dataset.lang);
}));
setLanguage(store.get('lang') === 'pt' ? 'pt' : 'en');
document.querySelector('.lang').hidden = false;

/* ---------- Missing screenshots ---------- */

document.querySelectorAll('.shot img').forEach((img) => {
  const missing = () => img.parentElement.classList.add('missing');
  if (img.complete && img.naturalWidth === 0) missing();
  else img.addEventListener('error', missing);
});
