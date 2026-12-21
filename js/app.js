/* Anotvs: un solo lugar para anotar todo. Lo entendés vos, lo separa la app y cada cosa va a donde corresponde.
   Paseos → Lifebgood. Notas, tareas, eventos, compras y gastos → Myndvs.
   Las tres viven en klasito7.github.io. Cada cosa se deja en su propia clave (anotvs-q:lb:<id> o anotvs-q:my:<id>)
   y en el momento se abre la otra app escondida ("motor") para que la guarde con sus propias reglas. */
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }, del: k => { try { localStorage.removeItem(k); } catch (e) { /* nada */ } } };
const dk = d => d.toLocaleDateString('sv-SE');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const plata = (n, cur) => (cur === 'USD' ? 'US$ ' : '$ ') + Number(n || 0).toLocaleString('es-AR', { maximumFractionDigits: 2 });
const dura = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
const dia = k => { if (!k) return ''; const t = new Date(), n = Math.round((new Date(k + 'T12:00') - new Date(dk(t) + 'T12:00')) / 864e5); return { '-1': 'Ayer', 0: 'Hoy', 1: 'Mañana' }[n] || cap(new Date(k + 'T12:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })); };
const TIPOS = { walk: ['Paseo', 'lb'], shop: ['Compras', 'my'], gasto: ['Gasto', 'my'], task: ['Tarea', 'my'], ev: ['Evento', 'my'], note: ['Nota', 'my'] };
const APP = { lb: ['Lifebgood', '../Lifebgood/'], my: ['Myndvs', '../myndvs/'] };
const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

let cards = [], fixes = new Map(), out = new Set(), open = -1, seen = new Set();
const tx = $('#tx');

/* ---------- leer lo que dice el renglón ---------- */
function read() {
  const L = AN_PARSE.parse(tx.value), cnt = {};
  // lo que corregiste a mano se mantiene aunque sigas escribiendo (se reconoce por la frase)
  cards = L.map(e => { const k = e.raw + '#' + (cnt[e.raw] = (cnt[e.raw] || 0) + 1); return Object.assign({ key: k }, fixes.get(k) || e); }).filter(c => !out.has(c.key));
  if (open >= cards.length) open = -1;
  ls.set('anotvs-borrador', tx.value); draw();
}
function grow() { tx.style.height = 'auto'; tx.style.height = Math.min(168, tx.scrollHeight + 3) + 'px'; }
function setText(v) { tx.value = v; grow(); read(); }
function reset() { fixes.clear(); out.clear(); seen.clear(); open = -1; setText(''); }

/* ---------- papelitos ---------- */
function resumen(c) {
  if (c.t === 'walk') return [`Paseo con Vaca, ${dura(c.min)}`, `${dia(c.date)}, ${c.time}${c.km ? ` · ${String(c.km).replace('.', ',')} km` : ''}`];
  if (c.t === 'shop') return [c.items.join(', '), ''];
  if (c.t === 'gasto') return [`${plata(c.n, c.cur)}`, `${c.what} · ${dia(c.date)}`];
  if (c.t === 'note') return [c.text, ''];
  return [c.title, c.date ? `${dia(c.date)}${c.time ? ', ' + c.time : ''}${c.end ? ' a ' + c.end : ''}` : 'Sin fecha'];
}
const inp = (l, f, v, a) => `<label${/ancho/.test(a || '') ? ' class="ancho"' : ''}>${l}<input data-f="${f}" value="${esc(v)}" ${(a || '').replace('ancho', '')}></label>`;
function campos(c) {
  const fecha = inp('Día', 'date', c.date || '', 'type="date"'), hora = inp('Hora', 'time', c.time || '', 'type="time"');
  if (c.t === 'walk') return inp('Minutos', 'min', c.min, 'type="number" inputmode="numeric" min="5" max="300"') + fecha + hora;
  if (c.t === 'shop') return `<label class="ancho">Uno por renglón<textarea data-f="items">${esc(c.items.join('\n'))}</textarea></label>`;
  if (c.t === 'gasto') return inp('Monto', 'n', String(c.n).replace('.', ','), 'inputmode="decimal"') + `<label>Moneda<select data-f="cur"><option value="ARS">Pesos</option><option value="USD"${c.cur === 'USD' ? ' selected' : ''}>Dólares</option></select></label>` + inp('En qué', 'what', c.what, 'ancho') + fecha;
  if (c.t === 'note') return `<label class="ancho">Nota<textarea data-f="text">${esc(c.text)}</textarea></label>`;
  return inp('Qué', 'title', c.title, 'ancho') + fecha + hora;
}
function draw() {
  const has = cards.length > 0;
  $('#titulo').textContent = has ? 'Voy a guardar esto' : 'Contame qué pasó';
  $('#ejemplos').hidden = has || ls.get('anotvs-log', []).length > 2;
  $('#slips').innerHTML = cards.map((c, i) => {
    const [a, b] = resumen(c), [n, app] = TIPOS[c.t], nw = !seen.has(c.key); seen.add(c.key);
    return `<article class="slip${nw ? ' nuevo' : ''}" data-i="${i}">
      <header><span>${n} → ${APP[app][0]}</span><button type="button" class="x" data-a="saca" aria-label="No guardar: ${esc(a)}">${X}</button></header>
      ${c.t === 'shop' ? `<ul>${c.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p class="que">${esc(a)}</p>`}
      ${b ? `<p class="cuando">${esc(b)}</p>` : ''}
      ${c.ask ? `<p class="duda"><span>${esc(c.ask)}</span>${c.fix ? '<button type="button" data-a="lucas">Sí, lucas</button>' : ''}</p>` : ''}
      <button type="button" class="edita" data-a="edita" aria-expanded="${open === i}">${open === i ? 'Listo' : 'Cambiar'}</button>
      ${open === i ? `<div class="ed"><div class="tipos" role="group" aria-label="Qué es">${Object.keys(TIPOS).map(t => `<button type="button" data-tipo="${t}" aria-pressed="${t === c.t}">${TIPOS[t][0]}</button>`).join('')}</div><div class="campos">${campos(c)}</div></div>` : ''}
    </article>`;
  }).join('');
  const g = $('#go'); g.hidden = !has; g.textContent = cards.length === 1 ? 'Guardar' : `Guardar las ${cards.length} cosas`;
  if (!has) avisar(''); log();
}
function keep(c) { delete c.ask; delete c.fix; fixes.set(c.key, c); }
$('#slips').addEventListener('click', e => {
  const b = e.target.closest('button'), s = e.target.closest('.slip'); if (!b || !s) return;
  const i = +s.dataset.i, c = cards[i];
  if (b.dataset.tipo) { cards[i] = Object.assign(AN_PARSE.as(c.raw, b.dataset.tipo), { key: c.key }); fixes.set(c.key, cards[i]); draw(); return; }
  if (b.dataset.a === 'saca') { out.add(c.key); open = -1; read(); if (!cards.length) reset(); }
  else if (b.dataset.a === 'lucas') { c.n = c.fix.n; keep(c); draw(); }
  else if (b.dataset.a === 'edita') { open = open === i ? -1 : i; draw(); }
});
// los campos se guardan al salir de cada uno, sin redibujar mientras escribís
$('#slips').addEventListener('input', e => {
  const f = e.target.dataset.f, s = e.target.closest('.slip'); if (!f || !s) return;
  const c = cards[+s.dataset.i], v = e.target.value;
  if (f === 'min') c.min = Math.round(+v) || 0;
  else if (f === 'n') c.n = parseFloat(v.replace(/\./g, '').replace(',', '.')) || 0;
  else if (f === 'items') c.items = v.split('\n').map(x => x.trim()).filter(Boolean);
  else c[f] = v || (f === 'date' || f === 'time' ? null : '');
  keep(c);
  const [a, b] = resumen(c), q = s.querySelector('.que'), w = s.querySelector('.cuando'), d = s.querySelector('.duda'), u = s.querySelector('ul');
  if (q) q.textContent = a; if (w) w.textContent = b; if (d) d.remove(); if (u) u.innerHTML = c.items.map(x => `<li>${esc(x)}</li>`).join('');
});

/* ---------- guardar ---------- */
function falla(c) {
  if (c.t === 'walk') return !(c.min >= 5 && c.min <= 300) ? 'El paseo tiene que durar entre 5 minutos y 5 horas' : !c.date || !c.time ? 'Al paseo le falta el día o la hora' : new Date(`${c.date}T${c.time}`) > new Date() ? 'Ese paseo todavía no pasó: revisá el día y la hora' : '';
  if (c.t === 'gasto') return !(c.n > 0) ? 'Al gasto le falta el monto' : !c.date ? 'Al gasto le falta el día' : '';
  if (c.t === 'shop') return c.items.length ? '' : 'La lista de compras está vacía';
  if (c.t === 'note') return c.text.trim() ? '' : 'La nota está vacía';
  return !c.title.trim() ? 'Falta decir qué es' : c.t === 'ev' && !c.date ? 'Al evento le falta el día' : c.t === 'task' && c.time && !c.date ? 'A la tarea le falta el día' : '';
}
const avisar = m => { $('#aviso').textContent = m; $('#aviso').hidden = !m; if (m) $('#aviso').scrollIntoView({ block: 'center' }); };
function guardar() {
  stopMic(); if (!cards.length) return;
  for (let i = 0; i < cards.length; i++) { const m = falla(cards[i]); if (m) { open = i; draw(); avisar(m); return; } }
  const base = Date.now(), L = ls.get('anotvs-log', []), nuevos = [];
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i], app = TIPOS[c.t][1], id = base.toString(36) + i.toString(36).padStart(2, '0') + Math.random().toString(36).slice(2, 6);
    const q = { id, t: c.t, c: base };
    if (c.t === 'walk') Object.assign(q, { start: new Date(`${c.date}T${c.time}`).getTime(), min: c.min, km: c.km || 0 });
    else for (const f of ['text', 'title', 'date', 'time', 'end', 'items', 'n', 'cur', 'what']) if (c[f] != null) q[f] = c[f];
    if (!ls.set(`anotvs-q:${app}:${id}`, q)) { nuevos.forEach(x => ls.del(`anotvs-q:${x.app}:${x.id}`)); avisar('El navegador no me deja guardar (¿modo incógnito o memoria llena?). No se guardó nada.'); return; }
    const [a, b] = resumen(c); nuevos.push({ id, app, t: c.t, a, b: c.t === 'gasto' ? c.what : '', at: base, n: c.t === 'gasto' ? c.n : 0, cur: c.cur || '', d: c.date || '' });
  }
  ls.set('anotvs-log', [...nuevos.reverse(), ...L].slice(0, 300));
  try { navigator.vibrate && navigator.vibrate(20); } catch (e) { /* nada */ }
  reset(); tx.blur(); window.scrollTo(0, 0);
  // la ventanita de Google solo se puede abrir justo cuando tocás: por eso se pide acá
  if (MY && navigator.onLine && nuevos.some(x => x.t === 'ev' || x.t === 'task') && MY.google() && !MY.permiso()) pedirGoogle();
  toast(nuevos.length === 1 ? 'Anotado' : `Anotadas ${nuevos.length} cosas`); entrar();
}

/* ---------- las otras apps, escondidas: guardan en el momento ---------- */
const MOT = {}; let MY = null, andando = false, otra = false, traba = {}, gPide = null;
// si el celu todavía tiene guardada la versión vieja de la otra app, primero se actualiza
async function alDia(app) {
  if (!window.caches || !navigator.serviceWorker) return;
  const url = new URL(APP[app][1], location.href).href, vieja = async () => { const r = await caches.match(url + 'js/app.js', { ignoreSearch: true }); return !!r && !(await r.text()).includes('ANOTVS_MOTOR'); };
  if (!await vieja()) return;
  const reg = await navigator.serviceWorker.getRegistration(url); if (reg) await reg.update().catch(() => {});
  for (let i = 0; i < 24 && await vieja(); i++) await new Promise(r => setTimeout(r, 500));
}
function motor(app) {
  if (MOT[app]) return MOT[app];
  const f = document.createElement('iframe'); f.className = 'motor'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.title = APP[app][0];
  const cerrar = () => { f.remove(); delete MOT[app]; if (app === 'my') MY = null; };
  MOT[app] = (async () => {
    try {
      await alDia(app).catch(() => {});
      const m = await new Promise((ok, no) => {
        setTimeout(() => no(new Error('tarda')), 15000);
        f.onload = () => { try { const x = f.contentWindow.ANOTVS_MOTOR; if (!x) return no(new Error('vieja')); Promise.resolve(x.ready).then(() => ok(x)); } catch (e) { no(e); } };
        f.src = APP[app][1] + '#motor'; document.body.appendChild(f);
      });
      if (app === 'my') { MY = m; m.preparar(); }
      return Object.assign({ m, cerrar });
    } catch (e) { cerrar(); throw e; }
  })();
  return MOT[app];
}
const esperan = app => ls.get('anotvs-log', []).filter(x => x.app === app && enEspera(x)).length;
async function entrar() {
  if (andando) { otra = true; return; }
  andando = true; log();
  await Promise.all(['lb', 'my'].map(async app => {
    if (!esperan(app)) { if (app === 'my' && MY) await google(); return; }
    try {
      let { m, cerrar } = await motor(app);
      if (app === 'my') {
        let est = await m.estado(); if (est === 'viejo') { cerrar(); ({ m, cerrar } = await motor(app)); est = await m.estado(); }
        if (est !== 'ok') { traba.my = 'clave'; cerrar(); return; }
        await m.take(); traba.my = ''; log(); await google(); Promise.resolve(m.nube()).catch(() => {});
      } else {
        const r = await m.take(); traba.lb = r.nueva ? 'nueva' : ''; log(); if (r.ok) await m.cola().catch(() => {}); cerrar();
      }
    } catch (e) { traba[app] = 'fallo'; }
  }));
  andando = false; log(); if (otra) { otra = false; entrar(); }
}
/* Google: lo que ya entró en Myndvs y falta mandar al calendario o a las tareas */
let gErr = '';
async function google() {
  if (!MY) return;
  if (gPide) await gPide;
  if (MY && MY.faltan().length && MY.permiso() && navigator.onLine) { const e = await MY.mandar(); gErr = e === 'permiso' ? '' : e; }
  if (MY) ls.set('anotvs-google', MY.faltan()); log();
}
function pedirGoogle() { if (!MY || gPide) return; gErr = ''; gPide = Promise.resolve(MY.pedir()).catch(() => { gErr = 'No se abrió o se cerró la ventana de Google.'; }).then(() => { gPide = null; }); }
const enEspera = x => { try { return localStorage.getItem(`anotvs-q:${x.app}:${x.id}`) != null; } catch (e) { return false; } };
function borrar(x) { ls.del(`anotvs-q:${x.app}:${x.id}`); ls.set('anotvs-log', ls.get('anotvs-log', []).filter(y => y.id !== x.id)); }

/* ---------- lo ya anotado ---------- */
function log() {
  let L = ls.get('anotvs-log', []);
  if (!L.length) { $('#log').innerHTML = ''; return; }
  // si Myndvs tiene contraseña, lo que ya entró no queda escrito acá
  if ((ls.get('myndvs-cfg', {}) || {}).lock) { let ch = false; for (const x of L) if (x.app === 'my' && x.a && !enEspera(x)) { x.a = ''; x.b = ''; ch = true; } if (ch) ls.set('anotvs-log', L); }
  const mes = dk(new Date()).slice(0, 7), sum = L.filter(x => x.t === 'gasto' && x.cur !== 'USD' && x.d.startsWith(mes)).reduce((s, x) => s + x.n, 0);
  const fg = new Set(ls.get('anotvs-google', [])), nG = fg.size, bar = [];
  for (const a of ['lb', 'my']) {
    const n = L.filter(x => x.app === a && enEspera(x)).length, N = APP[a][0], link = `<a href="${APP[a][1]}">Abrir ${N}</a>`; if (!n || andando) continue;
    if (traba[a] === 'clave') bar.push(`<span>Myndvs tiene contraseña y hoy no la abriste. Abrila una vez y entra todo.</span>${link}`);
    else if (traba[a] === 'nueva') bar.push(`<span>Todavía no estrenaste Lifebgood en este navegador.</span>${link}`);
    else if (traba[a]) bar.push(`<span>No pude entrar en ${N}. Quedó anotado acá.</span><button type="button" data-b="entrar">Reintentar</button>`);
  }
  if (nG && !andando) bar.push(`<span>${gErr ? esc(gErr) + ' ' : ''}${nG === 1 ? 'Falta mandar 1 cosa' : `Faltan mandar ${nG} cosas`} a Google.</span><button type="button" data-b="google">Mandar</button>`);
  $('#log').innerHTML = `<div class="cab"><h2>Anotado</h2>${sum ? `<span>Gastos del mes: ${plata(sum)}</span>` : ''}</div>
    ${bar.map(x => `<div class="espera">${x}</div>`).join('')}
    ${L.slice(0, 30).map(x => { const w = enEspera(x), N = APP[x.app][0]; return `<div class="r" data-id="${x.id}"><div><b>${esc(x.a || TIPOS[x.t][0])}${x.b ? ` · ${esc(x.b)}` : ''}</b><small>${w ? (andando ? `Entrando en ${N}…` : `Falta entrar en ${N}`) : `Entró en ${N}${fg.has(x.id) ? ', falta Google' : ''}`}</small></div>${w && !andando ? '<button type="button" data-b="borrar">Borrar</button>' : ''}</div>`; }).join('')}`;
}
$('#log').addEventListener('click', async e => {
  const b = e.target.closest('[data-b]'); if (!b) return;
  if (b.dataset.b === 'entrar') { traba = {}; entrar(); return; }
  if (b.dataset.b === 'google') { if (MY) { if (!MY.permiso()) pedirGoogle(); await google(); } else { b.textContent = 'Preparando…'; await motor('my').catch(() => {}); log(); toast(MY ? 'Listo: tocá Mandar de nuevo' : 'No pude abrir Myndvs'); } return; }
  const x = ls.get('anotvs-log', []).find(y => y.id === b.closest('.r').dataset.id); if (x && enEspera(x)) borrar(x); draw();
});

/* ---------- hablar ---------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null;
const ERR = { 'not-allowed': 'El micrófono está bloqueado para este sitio. Tocá el candado de la barra de Chrome y permitilo.', 'service-not-allowed': 'Este navegador no deja usar el dictado. Probá con el micrófono del teclado.', 'audio-capture': 'No encuentro ningún micrófono.', network: 'Para dictar hace falta internet. Mientras, podés escribir.', 'language-not-supported': 'Este navegador no dicta en castellano. Probá con el micrófono del teclado.' };
function startMic(auto) {
  if (!SR || rec) return;
  const prev = tx.value.trim(), r = rec = new SR();
  r.lang = 'es-AR'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
  r.onresult = e => { if (rec !== r) return; const t = [...e.results].map(x => x[0].transcript.trim()).join(' ').trim(); setText((prev ? prev.replace(/[.\s]*$/, '. ') : '') + cap(t)); };
  r.onerror = e => { if (e.error === 'no-speech') toast('No te escuché. Tocá el micrófono y probá de nuevo.'); else if (ERR[e.error] && !(auto && e.error === 'not-allowed')) avisar(ERR[e.error]); };
  r.onend = () => { if (rec !== r) return; rec = null; micUI(); };
  avisar(''); try { r.start(); micUI(); } catch (e) { rec = null; micUI(); }
}
function stopMic() { const r = rec; if (!r) return; rec = null; micUI(); try { r.abort(); } catch (e) { /* ya estaba */ } }
function micUI() { const b = $('#mic'), on = !!rec; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Dejar de escuchar' : 'Hablar'); tx.placeholder = on ? 'Te escucho…' : SR ? 'Escribilo o decilo' : 'Escribí o usá el micrófono del teclado'; }
$('#mic').onclick = () => { if (rec) { try { rec.stop(); } catch (e) { stopMic(); } } else startMic(false); };
$('#mic').hidden = !SR;

/* ---------- lo demás ---------- */
let tT = 0;
function toast(m, l, fn) { const t = $('#toast'); t.innerHTML = `<span>${esc(m)}</span>${l ? `<button type="button">${esc(l)}</button>` : ''}`; t.hidden = false; if (l) t.querySelector('button').onclick = () => { t.hidden = true; fn(); }; clearTimeout(tT); tT = setTimeout(() => { t.hidden = true; }, l ? 6000 : 3500); }
tx.addEventListener('input', () => { stopMic(); grow(); read(); });
tx.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); guardar(); } });
$('#dock').addEventListener('submit', e => { e.preventDefault(); guardar(); });
$('#ejemplos').addEventListener('click', e => { const b = e.target.closest('[data-ej]'); if (b) setText(b.dataset.ej); });
window.addEventListener('storage', e => { if (!e.key || (e.key.startsWith('anotvs-q:') && !e.newValue)) log(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) stopMic(); else { log(); if (esperan('lb') || esperan('my')) entrar(); } });
window.addEventListener('online', () => entrar());
micUI(); setText(ls.get('anotvs-borrador', '') || '');
if (location.hash === '#hablar') { history.replaceState(null, '', location.pathname); startMic(true); }
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => { /* sin modo offline */ });
// Myndvs queda lista de entrada, así al guardar no hay espera
setTimeout(async () => { try { await motor('my'); await google(); } catch (e) { /* se reintenta al guardar */ } entrar(); }, 400);
