'use strict';

/* ---------- Dati (salvati solo sul telefono) ---------- */

const CHIAVE = 'watchlist.dati.v1';
const SENZA_SEZIONE = 'Senza sezione';
const SCHEDE = [
  { id: 'guardando', nome: 'Sto guardando', vuoto: 'Niente in corso. Premi "Sto guardando" su un titolo.' },
  { id: 'davedere', nome: 'Da vedere', vuoto: 'Lista vuota. Premi "+ Aggiungi".' },
  { id: 'visti', nome: 'Visti', vuoto: 'Ancora nessun titolo visto.' },
  { id: 'tutti', nome: 'Tutti', vuoto: 'Lista vuota. Premi "+ Aggiungi".' }
];

const stato = { scheda: 'davedere', genere: null, cerca: '', aperti: new Set(), inModifica: null };
let dati = caricaDati();

function caricaDati() {
  const grezzo = localStorage.getItem(CHIAVE);
  if (!grezzo) return { versione: 1, titoli: [] };
  try {
    const d = JSON.parse(grezzo);
    if (d && Array.isArray(d.titoli)) return d;
  } catch (e) { /* gestito sotto */ }
  // Dati illeggibili: li metto da parte (mai cancellati) e riparto vuoto.
  localStorage.setItem(CHIAVE + '.illeggibile.' + Date.now(), grezzo);
  alert('I dati salvati non erano leggibili: ne ho conservato una copia e riparto da una lista vuota.');
  return { versione: 1, titoli: [] };
}

function salvaDati() {
  try {
    localStorage.setItem(CHIAVE, JSON.stringify(dati));
  } catch (e) {
    alert('Non riesco a salvare: memoria del telefono piena?');
  }
}

function salvaERidisegna() { salvaDati(); ridisegna(); }

const adesso = () => new Date().toISOString();
const nuovoId = () => (crypto.randomUUID ? crypto.randomUUID()
  : Date.now().toString(36) + Math.random().toString(36).slice(2));
const vuoto = v => v == null || v === '' || (Array.isArray(v) && v.length === 0);

function conteggioEpisodi(t) {
  let tot = 0, visti = 0;
  for (const s of t.stagioni || []) {
    tot += s.episodi.length;
    visti += s.episodi.filter(Boolean).length;
  }
  return { tot, visti };
}

function inScheda(t, scheda) {
  if (scheda === 'tutti') return true;
  if (scheda === 'visti') return !!t.visto;
  if (scheda === 'guardando') return !t.visto && !!t.guardando;
  return !t.visto && !t.guardando;
}

/* ---------- Azioni ---------- */

function toggleGuardando(t) {
  t.guardando = !t.guardando;
  if (t.guardando && !t.iniziato) t.iniziato = adesso();
  salvaERidisegna();
}

function impostaVisto(t, valore) {
  if (!valore && t.visto) {
    if (!confirm(`Togliere "${t.titolo}" dai visti?`)) return ridisegna();
    t.visto = null;
  } else if (valore) {
    t.visto = adesso();
    t.guardando = false;
  }
  salvaERidisegna();
}

function toggleEpisodio(t, si, ei) {
  const s = t.stagioni[si];
  if (s.episodi[ei]) {
    if (!confirm(`Togliere la spunta all'episodio ${ei + 1} della stagione ${s.numero}?`)) return ridisegna();
    s.episodi[ei] = null;
  } else {
    s.episodi[ei] = adesso();
    if (!t.visto) t.guardando = true;
  }
  proponiSerieVista(t);
  salvaERidisegna();
}

function segnaStagione(t, si) {
  const ora = adesso();
  t.stagioni[si].episodi = t.stagioni[si].episodi.map(e => e || ora);
  if (!t.visto) t.guardando = true;
  proponiSerieVista(t);
  salvaERidisegna();
}

function proponiSerieVista(t) {
  const { tot, visti } = conteggioEpisodi(t);
  if (tot > 0 && visti === tot && !t.visto &&
      confirm(`Hai visto tutti gli episodi di "${t.titolo}". La segno come vista?`)) {
    t.visto = adesso();
    t.guardando = false;
  }
}

function haStorico(t) {
  return !!t.visto || conteggioEpisodi(t).visti > 0;
}

/* ---------- Modulo aggiungi / modifica ---------- */

const dlg = document.getElementById('modulo');
const form = document.getElementById('form-titolo');

function apriModulo(t) {
  stato.inModifica = t ? t.id : null;
  form.reset();
  document.getElementById('modulo-titolo').textContent = t ? 'Modifica' : 'Aggiungi';
  document.getElementById('btn-elimina').hidden = !t;
  if (t) {
    form.titolo.value = t.titolo;
    form.tipo.value = t.tipo;
    form.sezione.value = t.sezione || '';
    form.generi.value = (t.generi || []).join(', ');
    form.episodi.value = (t.stagioni || []).map(s => s.episodi.length).join(', ');
    form.note.value = t.note || '';
  }
  const sezioni = [...new Set(dati.titoli.map(x => x.sezione).filter(Boolean))].sort();
  document.getElementById('elenco-sezioni').replaceChildren(...sezioni.map(s => el('option', { value: s })));
  aggiornaCampoEpisodi();
  dlg.showModal();
}

function aggiornaCampoEpisodi() {
  document.getElementById('campo-episodi').hidden = form.tipo.value !== 'serie';
}

function leggiGeneri(testo) {
  const visti = new Set();
  return testo.split(',').map(g => g.trim()).filter(Boolean)
    .map(g => g.charAt(0).toUpperCase() + g.slice(1))
    .filter(g => !visti.has(g.toLowerCase()) && visti.add(g.toLowerCase()));
}

function leggiConteggi(testo) {
  return testo.split(/[,;\s]+/).map(n => parseInt(n, 10))
    .filter(n => Number.isFinite(n) && n > 0 && n <= 500).slice(0, 100);
}

function costruisciStagioni(conteggi, vecchie = []) {
  return conteggi.map((n, i) => {
    const v = (vecchie[i] && vecchie[i].episodi) || [];
    return { numero: i + 1, episodi: Array.from({ length: n }, (_, j) => v[j] || null) };
  });
}

function episodiPersi(conteggi, vecchie = []) {
  return vecchie.reduce((tot, s, i) => tot + s.episodi.slice(conteggi[i] || 0).filter(Boolean).length, 0);
}

form.addEventListener('submit', e => {
  e.preventDefault();
  const titolo = form.titolo.value.trim();
  if (!titolo) return;
  const esistente = stato.inModifica && dati.titoli.find(x => x.id === stato.inModifica);
  const t = esistente || { id: nuovoId(), aggiunto: adesso(), visto: null, guardando: false, stagioni: [], piattaforme: [] };

  t.titolo = titolo;
  t.tipo = form.tipo.value;
  t.sezione = form.sezione.value.trim();
  t.generi = leggiGeneri(form.generi.value);
  t.note = form.note.value.trim();

  if (t.tipo === 'serie') {
    const conteggi = leggiConteggi(form.episodi.value);
    const persi = episodiPersi(conteggi, t.stagioni);
    if (persi > 0 && !confirm(`Così perderesti ${persi} episodi già spuntati. Continuare?`)) return;
    t.stagioni = costruisciStagioni(conteggi, t.stagioni);
  }
  // Se diventa "film" le stagioni restano salvate: nessuno storico perso.

  if (!esistente) dati.titoli.push(t);
  dlg.close();
  salvaERidisegna();
  if (!esistente) arricchisci(t);
});

form.tipo.addEventListener('change', aggiornaCampoEpisodi);
document.getElementById('btn-annulla').addEventListener('click', () => dlg.close());
document.getElementById('btn-elimina').addEventListener('click', () => {
  const t = dati.titoli.find(x => x.id === stato.inModifica);
  if (!t) return;
  const avviso = haStorico(t) ? '\nAttenzione: perderai anche i visti/episodi spuntati.' : '';
  if (!confirm(`Eliminare "${t.titolo}"?${avviso}`)) return;
  dati.titoli = dati.titoli.filter(x => x !== t);
  dlg.close();
  salvaERidisegna();
});
document.getElementById('btn-aggiungi').addEventListener('click', () => apriModulo(null));

/* ---------- Punto previsto: dettagli da fonti esterne (fonti.js) ---------- */

async function arricchisci(t) {
  if (!window.Fonti || !Fonti.attivo) return;
  try {
    const d = await Fonti.cercaDettagli(t.titolo, t.tipo);
    if (!d) return;
    // Riempie solo campi vuoti; non tocca mai visti, "Sto guardando" o spunte.
    for (const k of ['copertina', 'anno', 'link', 'generi', 'piattaforme']) {
      if (!vuoto(d[k]) && vuoto(t[k])) t[k] = d[k];
    }
    if (t.tipo === 'serie' && Array.isArray(d.stagioni) && vuoto(t.stagioni)) {
      t.stagioni = costruisciStagioni(d.stagioni);
    }
    t.dettagliAggiornati = adesso();
    salvaERidisegna();
  } catch (e) {
    console.warn('Dettagli non recuperati', e);
  }
}

/* ---------- Copia di sicurezza ---------- */

document.getElementById('btn-esporta').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(dati, null, 2)], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: `watchlist-${adesso().slice(0, 10)}.json` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});

document.getElementById('file-importa').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (!d || !Array.isArray(d.titoli)) throw new Error('formato');
    const ids = new Set(dati.titoli.map(t => t.id));
    const nuovi = d.titoli.filter(t => t && t.id && t.titolo && !ids.has(t.id));
    if (!nuovi.length) return alert('Nessun titolo nuovo nella copia.');
    // Aggiunge soltanto: i titoli già presenti (e il loro storico) non vengono toccati.
    if (!confirm(`Aggiungere ${nuovi.length} titoli dalla copia? Quelli già presenti restano come sono.`)) return;
    dati.titoli.push(...nuovi);
    salvaERidisegna();
  } catch (err) {
    alert('File non valido.');
  }
});

/* ---------- Disegno ---------- */

function el(tag, props = {}, ...figli) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k in n) n[k] = v;
    else n.setAttribute(k, v);
  }
  for (const f of figli.flat()) {
    if (f == null || f === false) continue;
    n.append(f instanceof Node ? f : String(f));
  }
  return n;
}

function ridisegna() {
  // Schede in alto
  document.getElementById('schede').replaceChildren(...SCHEDE.map(s => {
    const n = dati.titoli.filter(t => inScheda(t, s.id)).length;
    return el('button', {
      class: 'scheda' + (stato.scheda === s.id ? ' attiva' : ''),
      'aria-current': stato.scheda === s.id ? 'page' : null,
      onclick: () => { stato.scheda = s.id; ridisegna(); }
    }, s.nome, el('span', { class: 'conta' }, n));
  }));

  // Chip dei generi
  const tuttiGeneri = [...new Set(dati.titoli.flatMap(t => t.generi || []))].sort((a, b) => a.localeCompare(b, 'it'));
  if (stato.genere && !tuttiGeneri.includes(stato.genere)) stato.genere = null;
  document.getElementById('generi').replaceChildren(...(tuttiGeneri.length ? [null, ...tuttiGeneri] : []).map(g =>
    el('button', {
      class: 'chip' + (stato.genere === g ? ' attiva' : ''),
      onclick: () => { stato.genere = g; ridisegna(); }
    }, g || 'Tutti i generi')));

  // Elenco filtrato e raggruppato per sezione
  const q = stato.cerca.toLowerCase();
  const elenco = dati.titoli.filter(t => inScheda(t, stato.scheda)
    && (!stato.genere || (t.generi || []).includes(stato.genere))
    && (!q || t.titolo.toLowerCase().includes(q)));

  const gruppi = new Map();
  for (const t of elenco) {
    const s = t.sezione || SENZA_SEZIONE;
    if (!gruppi.has(s)) gruppi.set(s, []);
    gruppi.get(s).push(t);
  }
  const nomi = [...gruppi.keys()].sort((a, b) =>
    a === SENZA_SEZIONE ? 1 : b === SENZA_SEZIONE ? -1 : a.localeCompare(b, 'it'));

  document.getElementById('lista').replaceChildren(...nomi.map(nome =>
    el('section', { class: 'gruppo' },
      nomi.length > 1 || nome !== SENZA_SEZIONE ? el('h2', {}, nome) : null,
      gruppi.get(nome).sort((a, b) => a.titolo.localeCompare(b.titolo, 'it')).map(cartella))));

  const msgVuoto = document.getElementById('vuoto');
  msgVuoto.hidden = elenco.length > 0;
  msgVuoto.textContent = (q || stato.genere) ? 'Nessun titolo con questi filtri.'
    : SCHEDE.find(s => s.id === stato.scheda).vuoto;
}

function cartella(t) {
  const { tot, visti } = conteggioEpisodi(t);
  const aperto = stato.aperti.has(t.id);
  const serie = t.tipo === 'serie';
  return el('article', { class: 'card' + (t.visto ? ' visto' : '') + (t.guardando ? ' in-corso' : '') },
    copertina(t),
    el('div', { class: 'corpo' },
      el('h3', {}, t.titolo, t.anno ? el('small', {}, ` (${t.anno})`) : null),
      el('div', { class: 'meta' },
        el('span', { class: 'badge' }, serie ? 'Serie' : 'Film'),
        (t.generi || []).map(g => el('span', { class: 'genere' }, g))),
      piattaforme(t),
      t.note ? el('p', { class: 'note' }, t.note) : null,
      serie && tot ? el('div', { class: 'barra', title: `${visti}/${tot} episodi` },
        el('span', { style: `width:${Math.round(visti / tot * 100)}%` })) : null,
      el('div', { class: 'azioni' },
        t.visto ? null : el('button', {
          class: 'btn-guardando' + (t.guardando ? ' attivo' : ''),
          'aria-pressed': String(!!t.guardando),
          onclick: () => toggleGuardando(t)
        }, t.guardando ? '▶ Sto guardando' : 'Sto guardando'),
        el('label', { class: 'spunta' },
          el('input', { type: 'checkbox', checked: !!t.visto, onchange: e => impostaVisto(t, e.target.checked) }),
          'Visto'),
        serie && tot ? el('button', {
          class: 'btn-link',
          onclick: () => { aperto ? stato.aperti.delete(t.id) : stato.aperti.add(t.id); ridisegna(); }
        }, `Episodi ${visti}/${tot} ${aperto ? '▲' : '▼'}`) : null,
        el('button', { class: 'btn-icona', 'aria-label': 'Modifica', onclick: () => apriModulo(t) }, '✎')),
      aperto ? episodi(t) : null));
}

function copertina(t) {
  if (t.copertina) {
    return el('img', { class: 'copertina', src: t.copertina, alt: '', loading: 'lazy', referrerPolicy: 'no-referrer' });
  }
  const iniziali = t.titolo.split(/\s+/).slice(0, 2).map(p => p[0] || '').join('').toUpperCase();
  return el('div', { class: 'copertina segnaposto', 'aria-hidden': 'true' }, iniziali);
}

function piattaforme(t) {
  if (vuoto(t.piattaforme)) {
    return el('p', { class: 'piattaforme muto' }, 'Dove vederlo: in arrivo');
  }
  return el('p', { class: 'piattaforme' }, t.piattaforme.map(p => {
    const nome = p.link && /^https?:\/\//.test(p.link)
      ? el('a', { href: p.link, target: '_blank', rel: 'noopener noreferrer' }, p.nome)
      : el('span', {}, p.nome);
    return el('span', { class: 'piattaforma' + (p.costoExtra ? ' extra' : '') },
      nome, p.costoExtra ? ` · ${p.costoExtra}` : '');
  }));
}

function episodi(t) {
  return el('div', { class: 'episodi' }, t.stagioni.map((s, si) => {
    const visti = s.episodi.filter(Boolean).length;
    return el('div', { class: 'stagione' },
      el('div', { class: 'stagione-testa' },
        el('strong', {}, `Stagione ${s.numero}`),
        el('span', { class: 'muto' }, ` ${visti}/${s.episodi.length}`),
        visti < s.episodi.length ? el('button', { class: 'btn-link', onclick: () => segnaStagione(t, si) }, 'Segna tutta') : null),
      el('div', { class: 'griglia' }, s.episodi.map((v, ei) =>
        el('label', { class: 'ep' + (v ? ' fatto' : '') },
          el('input', { type: 'checkbox', checked: !!v, onchange: () => toggleEpisodio(t, si, ei) }),
          ei + 1))));
  }));
}

document.getElementById('cerca').addEventListener('input', e => { stato.cerca = e.target.value.trim(); ridisegna(); });

/* ---------- Avvio ---------- */

if (dati.titoli.some(t => inScheda(t, 'guardando'))) stato.scheda = 'guardando';
ridisegna();

if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
