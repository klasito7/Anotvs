// Entiende lo que decís o escribís y lo separa en cosas sueltas, cada una con su destino.
// "paseé a Vaca 40 minutos, falta yerba y gasté 12 lucas en el súper" → paseo + compras + gasto
// Sin IA: reglas. Tipos: walk (paseo), shop (compras), gasto, task (tarea), ev (evento), note (nota).
(function (root) {
  'use strict';
  // minúsculas y sin tildes, sin cambiar el largo (para cortar por posición)
  const fold = s => [...s].map(c => c.normalize('NFD')[0]).join('').toLowerCase();
  const dk = d => d.toLocaleDateString('sv-SE');
  const p2 = n => String(n).padStart(2, '0');
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const squash = s => s.replace(/\s+/g, ' ').trim();

  /* ---------- números en palabras ---------- */
  const NUMS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintiuna: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, doscientas: 200, trescientos: 300, trescientas: 300, cuatrocientos: 400, cuatrocientas: 400, quinientos: 500, quinientas: 500, seiscientos: 600, seiscientas: 600, setecientos: 700, setecientas: 700, ochocientos: 800, ochocientas: 800, novecientos: 900, novecientas: 900 };
  const W1 = Object.keys(NUMS).sort((a, b) => b.length - a.length).join('|');
  const WORDNUM = `(?:${W1})(?:\\s+(?:y\\s+)?(?:${W1}))*`;
  const NUM = `(?:\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?|\\d+(?:[.,]\\d+)?|${WORDNUM})`;
  function toNum(s) {
    s = fold(s).trim();
    if (/^\d/.test(s)) {
      if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return parseFloat(s.replace(/\./g, '').replace(',', '.'));
      return parseFloat(s.replace(',', '.'));
    }
    return s.split(/\s+/).reduce((t, w) => t + (NUMS[w] || 0), 0);
  }

  /* ---------- plata ---------- */
  const UNIT = { luca: 1e3, lucas: 1e3, luquitas: 1e3, mil: 1e3, k: 1e3, palo: 1e6, palos: 1e6, millon: 1e6, millones: 1e6, gamba: 100, gambas: 100, mango: 1, mangos: 1, peso: 1, pesos: 1 };
  const U = 'lucas?|luquitas|mil|k|palos?|millon(?:es)?|gambas?|mangos?|pesos?';
  const USD = 'dolares|dolar|usd|verdes';
  const B0 = '(?<![a-z0-9.,])', B1 = '(?![a-z0-9])';
  const RE_USD = new RegExp(`${B0}(?:(?:us\\$|u\\$s|usd)\\s*(${NUM})|(${NUM})\\s*(?:${USD}))${B1}`);
  const RE_HALF = new RegExp(`${B0}(media\\s+luca|medio\\s+palo|media\\s+gamba)${B1}`);
  const RE_UNIT = new RegExp(`${B0}\\$?\\s*(?:(${NUM})\\s*)?(${U})(?:\\s+y\\s+(medi[oa])|\\s+(?:con\\s+)?(${NUM})(?!\\s*(?:${U}|minutos?|min|horas?|hs?|kilos?|kg|litros?|de|%)${B1}))?(?:\\s+(?:de\\s+)?(?:pesos|mangos))?${B1}`);
  const RE_SIGN = new RegExp(`\\$\\s*(${NUM})${B1}`);
  const RE_BARE = new RegExp(`${B0}(\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?|\\d+(?:,\\d+)?)${B1}(?!\\s*(?::|\\/|minutos?|min\\b|horas?|hs\\b|kilos?|kg|litros?|unidades|paquetes?|cajas?))`);
  function money(f, bare) {
    let m;
    if ((m = RE_USD.exec(f))) return { n: toNum(m[1] || m[2]), cur: 'USD', i: m.index, len: m[0].length, sure: true };
    if ((m = RE_HALF.exec(f))) return { n: /palo/.test(m[1]) ? 5e5 : /luca/.test(m[1]) ? 500 : 50, cur: 'ARS', i: m.index, len: m[0].length, sure: true };
    if ((m = RE_UNIT.exec(f)) && (m[1] || m[2] === 'mil' || (m[3] && /^(?:luca|palo|gamba)$/.test(m[2])))) {
      const u = UNIT[m[2]]; let n = (m[1] ? toNum(m[1]) : 1) * u;
      if (m[3]) n += u / 2;
      else if (m[4]) { const x = toNum(m[4]); if (x < u) n += x; else return { n, cur: 'ARS', i: m.index, len: m[0].length - m[4].length, sure: true }; }
      return { n, cur: 'ARS', i: m.index, len: m[0].length, sure: true };
    }
    if ((m = RE_SIGN.exec(f))) { const n = toNum(m[1]); return { n, cur: 'ARS', i: m.index, len: m[0].length, sure: n >= 100 }; }
    if (bare && (m = RE_BARE.exec(f))) { const n = toNum(m[1]); return { n, cur: 'ARS', i: m.index, len: m[0].length, sure: n >= 100 }; }
    return null;
  }

  /* ---------- cuánto duró ---------- */
  function duration(f) {
    const T = [
      [/tres\s+cuartos\s+de\s+hora/, () => 45],
      [/(?:una\s+)?(?:hora|horita)\s+y\s+media/, () => 90],
      [/(?:una\s+)?(?:hora|horita)\s+y\s+cuarto/, () => 75],
      [new RegExp(`${B0}(${NUM})\\s*(?:horas?|hs?)\\s+y\\s+media`), m => toNum(m[1]) * 60 + 30],
      [new RegExp(`${B0}(${NUM})\\s*(?:horas?|horitas?|hs?)\\s+(?:y\\s+|con\\s+)?(${NUM})(?:\\s*(?:minutos|min))?${B1}`), m => toNum(m[1]) * 60 + toNum(m[2])],
      [/media\s+(?:hora|horita)/, () => 30],
      [/(?:un\s+)?cuarto\s+de\s+hora/, () => 15],
      [new RegExp(`${B0}(${NUM})\\s*(?:minutos?|minutitos?|min|')${B1}`), m => toNum(m[1])],
      [new RegExp(`(?<!las\\s)(?<!la\\s)${B0}(${NUM})\\s*(?:horas?|horitas?|h)${B1}`), m => toNum(m[1]) * 60]
    ];
    for (const [re, fn] of T) { const m = re.exec(f); if (m) return { min: Math.round(fn(m)), i: m.index, len: m[0].length }; }
    return null;
  }

  /* ---------- cuándo fue (para lo que ya pasó) ---------- */
  const WD = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
  const PARTE = { manana: 9, mediodia: 13, tarde: 17, noche: 21 };
  function past(f, now) {
    const d = new Date(now); d.setHours(0, 0, 0, 0);
    let day = false, h = null, mi = 0, m, parte = null; const cuts = [];
    const hit = re => { const x = re.exec(f); if (x) { cuts.push([x.index, x[0].length]); f = f.slice(0, x.index) + ' '.repeat(x[0].length) + f.slice(x.index + x[0].length); } return x; };
    if (hit(/\b(?:anteayer|antes\s+de\s+ayer|antier)\b/)) { d.setDate(d.getDate() - 2); day = true; }
    else if (hit(/\banoche\b/)) { d.setDate(d.getDate() - 1); day = true; parte = 'noche'; }
    else if (hit(/\bayer\b/)) { d.setDate(d.getDate() - 1); day = true; }
    else if (hit(/\b(?:hoy|recien|reci)\b/)) day = true;
    else if ((m = hit(/\b(?:el\s+)?(domingo|lunes|martes|miercoles|jueves|viernes|sabado)(?:\s+pasado)?\b/))) { d.setDate(d.getDate() - (((d.getDay() - WD.indexOf(m[1]) + 7) % 7) || 7)); day = true; }
    if ((m = hit(/\b(?:a|de|por|en|al)\s+(?:la\s+)?(manana|mediodia|tarde|noche)\b/))) parte = m[1];
    if ((m = hit(new RegExp(`\\ba\\s+las?\\s+(${NUM})(?:[:.](\\d{2})|\\s+y\\s+(media|cuarto))?\\s*(?:hs?|horas)?${B1}`)))) {
      h = Math.round(toNum(m[1])); mi = m[2] ? +m[2] : m[3] === 'media' ? 30 : m[3] === 'cuarto' ? 15 : 0;
      if (h > 23 || mi > 59) h = null;
      else if (h < 12 && h > 0) {
        if (parte === 'tarde' || parte === 'noche') h += 12;
        else if (parte !== 'manana') { // sin aclarar: la más cercana que ya haya pasado
          if (dk(d) === dk(now)) { if (h + 12 <= now.getHours()) h += 12; } else if (h < 8) h += 12;
        }
      }
    }
    if (h == null && parte) h = PARTE[parte];
    return { d, day, h, mi, exact: h != null && !parte, cuts };
  }
  const blank = (s, cuts) => { for (const [i, n] of cuts) s = s.slice(0, i) + ' '.repeat(n) + s.slice(i + n); return s; };

  /* ---------- con qué empieza cada cosa ---------- */
  const LEAD = '(?:(?:y|e|ah|eh|bueno|che|despues|ademas|tambien|encima|hoy|ayer|anoche|anteayer|recien|ya|a\\s+la\\s+(?:manana|tarde|noche))[\\s,]+)*';
  const IS = {
    walk: new RegExp(`^${LEAD}(?:(?:la\\s+)?(?:pasee|pase|paseamos|saque|sacamos|camine|caminamos|sali|salimos|fui|fuimos)\\b.*\\bvaca\\b|la\\s+(?:pasee|saque)\\b|(?:un\\s+)?paseo\\s+(?:con|de|a)\\s+(?:la\\s+)?vaca\\b|vaca\\s+(?:paseo|camino|salio)\\b)`),
    shop: new RegExp(`^${LEAD}(?:(?:me\\s+|nos\\s+)?faltan?\\s+(?!mucho|poco|para\\b|que\\b|un\\s+rato|\\d+\\s+(?:dias?|horas?|minutos?))|(?:hay|tengo|tenemos|habria)\\s+que\\s+comprar\\b|(?:necesito|necesitamos|quiero|acordate\\s+de|acordarme\\s+de|recordame|falta)\\s+comprar\\b|comprar\\b|compra\\b|se\\s+(?:me\\s+|nos\\s+)?(?:termino|terminaron|acabo|acabaron|esta\\s+(?:terminando|acabando)|estan\\s+(?:terminando|acabando))\\b|no\\s+(?:hay|queda|quedan|tengo|tenemos)\\s+mas\\b|no\\s+quedan?\\b|(?:me\\s+|nos\\s+)(?:quede|quedamos)\\s+sin\\b|(?:agrega|agregar|suma|sumar|pone|anota)\\s+(?:a|en)\\s+la\\s+lista\\b|(?:a|para)\\s+la\\s+lista\\b)`),
    gasto: new RegExp(`^${LEAD}(?:(?:me\\s+)?(?:gaste|gastamos|pague|pagamos|puse|pusimos|garpe)\\b|(?:me\\s+|nos\\s+)?(?:salio|salieron|costo|costaron|cobraron|cobro)\\b|compre\\b|compramos\\b|cargue\\b)`),
    task: new RegExp(`^${LEAD}(?:acordate\\b|acordarme\\b|recordame\\b|recordarme\\b|haceme\\s+acordar\\b|avisame\\b|que\\s+no\\s+me\\s+olvide\\b|no\\s+(?:me\\s+)?olvidar(?:me)?\\b|(?:tengo|hay|tenemos)\\s+que\\b|tarea\\b|pendiente\\b)`),
    note: new RegExp(`^${LEAD}(?:se\\s+me\\s+ocurrio\\b|(?:tengo\\s+|tuve\\s+)?una\\s+idea\\b|idea\\b|nota\\b|anota\\b|anotar\\b|anotame\\b|pense\\b|estaba\\s+pensando\\b|programon\\b)`)
  };
  const DAYW = '(?:hoy|manana|pasado\\s+manana|(?:el\\s+|este\\s+)?(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)|(?:el\\s+)?\\d{1,2}\\/\\d{1,2})';
  const HOURW = `(?:a\\s+las?\\s+(?:${NUM})|\\d{1,2}[:.]\\d{2}|\\d{1,2}\\s*hs?\\b|a\\s+la\\s+(?:manana|tarde|noche)|al\\s+mediodia)`;
  const RE_FUT = new RegExp(`^(?:y\\s+)?${DAYW}\\b`);
  const RE_HOUR = new RegExp(HOURW);
  const RE_AMT0 = new RegExp(`^(?:y\\s+)?(?:otr[oa]s?\\s+)?\\$?\\s*${NUM}\\s*(?:${U}|${USD})${B1}`);

  const FILLER = /^[\s,]*(?:bueno|che|eh|ah|a\s+ver|dale|listo|ok|y|hola|mira)[\s,]*$/;

  function starts(f) {
    f = f.replace(/^[\s,.;:!¡¿?]+/, '');
    for (const k of ['walk', 'shop', 'gasto', 'task', 'note']) if (IS[k].test(f)) {
      if (k === 'gasto' && /^(?:.*?\s)?compr(?:e|amos)\b/.test(f.slice(0, 40)) && !money(f, false)) continue; // "compré yerba" sin precio no es un gasto
      return k;
    }
    return null;
  }

  /* ---------- separar una frase larga en pedazos ---------- */
  function split(text) {
    const f = fold(text), out = []; let from = 0, kind = null;
    const re = /\s*[.;\n]+(?=\s|$)\s*|\s*,\s*(?:y\s+)?|\s+y\s+|\s+(?=(?:ademas|tambien|despues|encima)\s)/g;
    let m;
    while ((m = re.exec(f))) {
      const head = f.slice(from, m.index), rest = f.slice(m.index + m[0].length);
      if (!head.trim() || FILLER.test(head)) { from = m.index + m[0].length; continue; }
      if (!rest.trim()) break;
      kind = starts(head) || kind;
      const hard = /[.;\n]/.test(m[0]), comma = /,/.test(m[0]), adv = /^(?:ademas|tambien|despues|encima)\s/.test(rest);
      const nx = starts(rest); let cut = false, when = false;
      if (hard) cut = true;
      else if (kind === 'note') cut = !!nx && (comma || adv) || nx === 'gasto' || nx === 'walk';
      else if (nx) cut = true;
      else if (kind === 'gasto' && RE_AMT0.test(rest)) cut = !!money(head, true); // "gasté 12 lucas en el súper y 3 en el kiosco"
      else if (RE_FUT.test(rest) && RE_HOUR.test(rest.split(/[,.;]/)[0]) && (comma || kind)) cut = when = true; // "…, mañana a las 16 dentista"
      if (cut) { out.push([text.slice(from, m.index), kind]); from = m.index + m[0].length; if (when) kind = 'when'; else if (nx || hard) kind = nx; }
    }
    if (text.slice(from).trim()) out.push([text.slice(from), kind]);
    return out;
  }

  /* ---------- cada tipo ---------- */
  function doWalk(s, now) {
    let f = fold(s); const dur = duration(f);
    if (dur) f = blank(f, [[dur.i, dur.len]]);
    const km = new RegExp(`${B0}(${NUM})\\s*(?:km|kilometros?)(?:\\s+y\\s+(medio))?${B1}`).exec(f);
    const w = past(f, now), min = dur ? Math.max(5, Math.min(300, dur.min)) : 30;
    let st;
    if (w.h != null) { st = new Date(w.d); st.setHours(w.h, w.mi); if (st > now) st = new Date(+now - min * 6e4); }
    else if (w.day && dk(w.d) !== dk(now)) { st = new Date(w.d); st.setHours(18, 0); }
    else st = new Date(+now - min * 6e4);
    const e = { t: 'walk', min, date: dk(st), time: p2(st.getHours()) + ':' + p2(st.getMinutes()), km: km ? toNum(km[1]) + (km[2] ? 0.5 : 0) : 0 };
    if (!dur) e.ask = 'No dijiste cuánto: puse 30 minutos';
    else if (w.h == null && w.day && dk(w.d) !== dk(now)) e.ask = 'No dijiste la hora: puse las 18';
    return e;
  }

  const SHOP_CUT = new RegExp(`^${LEAD}(?:(?:me\\s+|nos\\s+)?faltan?(?:\\s+comprar)?|(?:(?:hay|tengo|tenemos|habria)\\s+que|necesito|necesitamos|quiero|acordate\\s+de|acordarme\\s+de|recordame)\\s+comprar|comprar|compra|se\\s+(?:me\\s+|nos\\s+)?(?:termino|terminaron|acabo|acabaron|esta\\s+(?:terminando|acabando)|estan\\s+(?:terminando|acabando))|no\\s+(?:hay|queda|quedan|tengo|tenemos)(?:\\s+mas)?|(?:me|nos)\\s+(?:quede|quedamos)\\s+sin|(?:agrega|agregar|suma|sumar|pone|anota)\\s+(?:a|en)\\s+la\\s+lista|(?:a|para)\\s+la\\s+lista)[\\s:,]*`);
  function doShop(s) {
    s = squash(s); const m = SHOP_CUT.exec(fold(s)); if (m) s = s.slice(m[0].length);
    s = cutRe(s, /\s+(?:en|del)\s+(?:el|la|lo\s+de)?\s*(?:super|supermercado|chino|almacen|kiosco|verduleria|carniceria|panaderia|farmacia|mayorista|coto|dia|jumbo|carrefour|trapal)\s*$/);
    s = cutRe(s, /\s+(?:a|en)\s+la\s+lista\s*$/);
    const items = s.split(/\s*,\s*(?:y\s+|e\s+)?|\s+(?:y|e|ni)\s+/i)
      .map(x => { let y = squash(x.replace(/[.;!?]+$/, '')); const l = /^(?:(?:tambien|ademas|mas|algo\s+de|un\s+poco\s+de|el|la|los|las|unos|unas)\s+)+/.exec(fold(y)); return l ? y.slice(l[0].length) : y; })
      .filter(x => x && !/^(?:tambien|ademas|mas|eso|nada\s+mas)$/.test(fold(x))).map(cap);
    return items.length ? { t: 'shop', items } : null;
  }
  function cutRe(s, re) { const m = re.exec(fold(s)); return m ? s.slice(0, m.index) + s.slice(m.index + m[0].length) : s; }

  function doGasto(s, now) {
    let f = fold(s); const mo = money(f, true) || (/\bgast(?:e|amos)\b/.test(f) ? { n: 0, cur: 'ARS', i: 0, len: 0, sure: false } : null); if (!mo) return null;
    s = blank(s, [[mo.i, mo.len]]); f = fold(s);
    const w = past(f, now); s = blank(s, w.cuts);
    s = squash(s.replace(/[,;]/g, ' '));
    s = cutRe(s, new RegExp(`^${LEAD}`));
    s = cutRe(s, /\b(?:me\s+|nos\s+)?(?:gaste|gastamos|pague|pagamos|puse|pusimos|garpe|salio|salieron|costo|costaron|cobraron|cobro|compre|compramos|cargue)\b/);
    s = squash(s);
    for (let i = 0; i < 3; i++) s = cutRe(s, /^(?:en|de|del|por|para|a|al|con|el|la|los|las|un|una|unos|unas|lo|y)\s+/);
    s = cutRe(s, /\s+(?:por|a|en|de|y|el|la)$/); s = s.replace(/^[\s.,:]+|[\s.,:]+$/g, '');
    if (/^(?:en|de|por|a|y|el|la)$/i.test(s)) s = '';
    const e = { t: 'gasto', n: Math.round(mo.n * 100) / 100, cur: mo.cur, what: cap(s) || 'Sin detalle', date: dk(w.d) };
    if (!mo.n) e.ask = '¿Cuánto fue? Tocá Cambiar y poné el monto';
    else if (!mo.sure && mo.cur === 'ARS') { e.ask = `¿Eran ${mo.n} lucas?`; e.fix = { n: mo.n * 1000 }; }
    return e;
  }

  // "a las nueve y media" → "a las 9:30"; "a la noche" sin hora → una hora estimada
  function clockWords(s) {
    let f = fold(s);
    const m = new RegExp(`\\ba\\s+las?\\s+(${W1}|\\d{1,2})(?:\\s+(y|menos)\\s+(media|cuarto|diez|veinte|veinticinco|cinco)|[:.](\\d{2}))?${B1}`).exec(f);
    if (m) {
      let h = toNum(m[1]), mi = m[4] ? +m[4] : 0;
      if (m[3]) { const x = m[3] === 'media' ? 30 : m[3] === 'cuarto' ? 15 : NUMS[m[3]]; if (m[2] === 'y') mi = x; else { h -= 1; mi = 60 - x; } }
      if (h >= 0 && h < 24) s = s.slice(0, m.index) + `a las ${h}:${p2(mi)}` + s.slice(m.index + m[0].length);
      return { s, said: true, h, pm: /\b(?:de|a|por)\s+la\s+(?:tarde|noche|manana)\b/.test(fold(s)) };
    }
    const md = /\bal\s+mediodia\b/.exec(f);
    if (md) return { s: s.slice(0, md.index) + 'a las 12:30' + s.slice(md.index + md[0].length), guess: '12:30' };
    const pt = /\b(?:a|por)\s+la\s+(manana|tarde|noche)\b/.exec(f);
    if (pt && !/\b\d{1,2}(?:[:.]\d{2}|\s*hs?\b)/.test(f)) { const h = PARTE[pt[1]]; return { s: s.slice(0, pt.index) + `a las ${h}:00` + s.slice(pt.index + pt[0].length), guess: `${h}:00` }; }
    return { s };
  }

  const TASK_CUT = new RegExp(`^${LEAD}(?:(?:acordate|acordarme|recordame|recordarme|haceme\\s+acordar|avisame|que\\s+no\\s+me\\s+olvide|no\\s+(?:me\\s+)?olvidar(?:me)?)(?:\\s+(?:de\\s+que|que|de))?(?:\\s+(?:tengo|hay)\\s+que)?|(?:tengo|hay|tenemos)\\s+que|tarea|pendiente)[\\s:,]+`);
  function doWhen(s, now, kind) {
    s = squash(s); const orig = s;
    const task = kind === 'task', m = TASK_CUT.exec(fold(s));
    if (task && m) s = s.slice(m[0].length); else s = cutRe(s, new RegExp(`^(?:(?:y|ademas|tambien|despues|encima)\\s+)+`));
    let next = false; const qv = /\s+que\s+viene\b/.exec(fold(s)); if (qv) { next = true; s = s.slice(0, qv.index) + s.slice(qv.index + qv[0].length); }
    const c = clockWords(s), p = root.M_PARSE.parse(c.s, now);
    let date = p.date, time = p.time; const asks = [];
    if (next && date === dk(now)) { const d = new Date(date + 'T12:00'); d.setDate(d.getDate() + 7); date = dk(d); }
    if (time && !p.hasDate && new Date(`${date}T${time}`) < now) {
      const h = +time.slice(0, 2);
      if (h < 12 && !c.pm && new Date(`${date}T${p2(h + 12)}${time.slice(2)}`) > now) time = p2(h + 12) + time.slice(2); // "a las 6" dicho a las 15 → 18
      else { const d = new Date(date + 'T12:00'); d.setDate(d.getDate() + 1); date = dk(d); }
    } else if (time && c.said && !c.pm && +time.slice(0, 2) >= 1 && +time.slice(0, 2) <= 6) asks.push(`¿${+time.slice(0, 2)} de la mañana o de la tarde?`);
    if (c.guess) asks.push(`No dijiste la hora exacta: puse ${c.guess}`);
    if (now.getHours() < 5 && /\bmanana\b/.test(fold(orig).replace(/\b(?:a|de|por)\s+la\s+manana\b/g, ''))) asks.push('Ya pasó la medianoche: fijate si el día es ese');
    const title = squash(p.title.replace(/^[,.:;\s]+|[,.:;\s]+$/g, '')) || cap(orig);
    const isEv = !task && !!time;
    const e = isEv ? { t: 'ev', title, date, time, end: p.end || null } : { t: 'task', title, date: date || null, time: time || null };
    if (asks.length) e.ask = asks[0];
    return e;
  }

  function doNote(s) {
    s = squash(s); s = cutRe(s, new RegExp(`^(?:(?:y|ademas|tambien|encima)[\\s,]+)+`));
    const prog = /\bprogramon(?:es|azo)?\b/.test(fold(s));
    s = cutRe(s, /^(?:anota(?:r|me)?(?:\s+que)?|nota)[\s:,]+/);
    s = cap(s.replace(/[\s,;]+$/, ''));
    return s ? { t: 'note', text: prog ? s + ' #programones' : s } : null;
  }

  function one(s, kind, now) {
    const k = starts(fold(s)) || kind, f = fold(s);
    let e = null;
    if (k === 'walk') e = doWalk(s, now);
    else if (k === 'shop') e = doShop(s);
    else if (k === 'gasto') e = doGasto(s, now);
    else if (k === 'task') e = doWhen(s, now, 'task');
    else if (k === 'note') e = doNote(s);
    if (e) return e;
    // sin palabra clave: "la yerba me salió 3 lucas", "12 lucas de nafta"
    if (money(f, false) && (/\b(?:salio|salieron|costo|costaron|gaste|pague|compre|cobraron)\b/.test(f) || RE_AMT0.test(f))) return doGasto(s, now);
    const p = root.M_PARSE.parse(clockWords(s).s, now);
    if ((!k || k === 'when') && (p.time || (p.hasDate && p.date > dk(now))) && !/\b(?:ayer|anoche|anteayer)\b/.test(f)) return doWhen(s, now, 'when');
    return doNote(s);
  }

  function parse(text, now) {
    now = now || new Date();
    const out = [];
    for (const [s, kind] of split(String(text || '').replace(/\r/g, ''))) {
      if (!/[a-z0-9]/i.test(fold(s))) continue;
      const e = one(s, kind, now); if (!e) continue;
      e.raw = squash(s);
      const prev = out.find(x => x.t === 'shop');
      if (e.t === 'shop' && prev) { for (const i of e.items) if (!prev.items.some(j => fold(j) === fold(i))) prev.items.push(i); prev.raw += ', ' + e.raw; }
      else out.push(e);
    }
    return out;
  }
  // para cuando corregís el tipo con un toque: se vuelve a leer la misma frase como otra cosa
  function as(raw, t, now) {
    now = now || new Date(); let e = null;
    if (t === 'walk') e = doWalk(raw, now);
    else if (t === 'shop') e = doShop(raw);
    else if (t === 'gasto') e = doGasto(raw, now) || { t: 'gasto', n: 0, cur: 'ARS', what: cap(squash(raw)), date: dk(now) };
    else if (t === 'task') e = doWhen(raw, now, 'task');
    else if (t === 'ev') { const x = doWhen(raw, now, 'when'); e = { t: 'ev', title: x.title, date: x.date || dk(now), time: x.time || null, end: x.end || null }; }
    else e = doNote(raw);
    if (!e) e = { t: 'note', text: cap(squash(raw)) };
    e.raw = raw; return e;
  }

  const api = { parse, as, fold };
  if (typeof module !== 'undefined' && module.exports) { root.M_PARSE = require('./fecha.js'); module.exports = api; } else root.AN_PARSE = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
