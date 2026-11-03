/* ============================================================
   Generátor nápisu — ovládání + kreslení náhrobní desky na canvas
   ============================================================ */
(function (KP) {
  'use strict';
  var cv = document.getElementById('napisCanvas');
  if (!cv) return;
  var g = cv.getContext('2d');
  var MAX_OSOB = 4;
  var ulozeny = KP.nacti('localStorage', 'kp_napis');
  var novy = !ulozeny || typeof ulozeny !== 'object';
  if (novy) {
    ulozeny = KP.vychoziNapis();
    ulozeny.titul = ulozeny.rodina = ulozeny.dolni = '';
    ulozeny.osoby = [{ jmeno: 'Jan Novák', narozen: '12. 3. 1935', umrti: '4. 6. 2024' }];
    ulozeny.orn = '';
    ulozeny.typ = 'jedna';
  }
  if (['jedna', 'manzele', 'rodina'].indexOf(ulozeny.typ) < 0) {
    ulozeny.typ = (ulozeny.titul || '').trim() || (ulozeny.rodina || '').trim() ? 'rodina' :
      Array.isArray(ulozeny.osoby) && ulozeny.osoby.length >= 2 ? 'manzele' : 'jedna';
  }
  var udaje = KP.normalizujNapis(ulozeny);
  function pocetOsob() { return udaje.typ === 'jedna' ? 1 : udaje.typ === 'manzele' ? 2 : MAX_OSOB; }
  function doplnOsoby() {
    var min = udaje.typ === 'rodina' ? 0 : pocetOsob();
    while (udaje.osoby.length < min) udaje.osoby.push({ jmeno: '', narozen: '', umrti: '' });
  }
  /* Uložené údaje zůstávají úplné; kreslicí funkce dostávají jen viditelné řádky. */
  function stavProNahled() {
    var n = Object.assign({}, udaje);
    n.osoby = udaje.osoby.slice(0, pocetOsob());
    if (udaje.typ !== 'rodina') n.titul = n.rodina = n.dolni = '';
    return n;
  }
  doplnOsoby();
  var stav = stavProNahled();
  /* Návaznost na konfigurátor pomníku: pomnik.js při každé změně zapisuje do kp_napis skutečný rozměr stély
     (deskaS/deskaV, vč. zúžení kvůli váze a svítilně) — zde se proto rozměr nepřepisuje. */

  var $ = function (id) { return document.getElementById(id); };
  var osobyEl = $('osoby');

  /* --- výběr kamene (dlaždice generované z KP.KAMENY) --- */
  var kamenyEl = $('kameny');
  KP.KAMENY.forEach(function (k) {
    var d = document.createElement('div'); d.className = 'chip';
    d.innerHTML = '<input type="radio" name="kamen" id="k-' + k.id + '" value="' + k.id + '"><label for="k-' + k.id + '"><span class="swatch"></span>' + k.nazev + '</label>';
    var sw = d.querySelector('.swatch');
    sw.style.backgroundImage = 'url(' + (KP.fotoUrl(k.id) || KP.textura(k.id, 128).toDataURL()) + ')'; // fotka vzorku
    sw.style.backgroundSize = 'cover';
    kamenyEl.appendChild(d);
  });

  /* --- ornament: náhledy předloh z knihovny (KP.ORNAMENTY) --- */
  var ornEl = $('ornamenty');
  function ornIkona(o) {
    var vb = o.w > o.h ? [0, (o.h - o.w) / 2, o.w, o.w] : [(o.w - o.h) / 2, 0, o.h, o.h];
    return '<svg viewBox="' + vb.join(' ') + '" aria-hidden="true">' + o.d.map(function (d) {
      return '<path' + (o.tah ? ' class="tah"' : o.eo ? ' fill-rule="evenodd"' : '') + ' d="' + d + '"/>';
    }).join('') + '</svg>';
  }
  [{ id: '', nazev: 'Bez ornamentu' }].concat(KP.ORNAMENTY || []).forEach(function (o) {
    var d = document.createElement('div'); d.className = 'chip';
    d.innerHTML = '<input type="radio" name="orn" id="o-' + (o.id || 'bez') + '" value="' + o.id + '"><label for="o-' + (o.id || 'bez') + '">' +
      (o.d ? ornIkona(o) : '<svg viewBox="0 0 40 40" aria-hidden="true"><path class="tah" style="stroke-width:2" d="M10 10L30 30M30 10L10 30"/></svg>') + o.nazev + '</label>';
    ornEl.appendChild(d);
  });
  function ornVolby() { $('ornVolby').hidden = !udaje.orn; $('o-ornV').textContent = udaje.ornV; }

  /* --- osoby --- */
  function vykresliOsoby() {
    osobyEl.innerHTML = '';
    var rodinna = udaje.typ === 'rodina', limit = pocetOsob();
    $('rodinneZahlavi').hidden = $('rodinnyDolni').hidden = !rodinna;
    udaje.osoby.forEach(function (o, i) {
      var box = document.createElement('div'); box.className = 'person';
      box.hidden = i >= limit;
      box.innerHTML =
        (rodinna ? '<button type="button" class="person__rm" aria-label="Odebrat osobu ' + (i + 1) + '">×</button>' : '') +
        '<label class="ctl"><span>Jméno' + (Math.min(udaje.osoby.length, limit) > 1 ? ' ' + (i + 1) : '') + '</span><input type="text" maxlength="40" data-k="jmeno"></label>' +
        '<div class="ctl-row"><label class="ctl"><span>Narozen/a</span><input type="text" inputmode="numeric" maxlength="12" placeholder="např. 12. 3. 1935" data-k="narozen"></label>' +
        '<label class="ctl"><span>Zemřel/a</span><input type="text" inputmode="numeric" maxlength="12" placeholder="nechte prázdné" data-k="umrti"></label></div>';
      box.querySelectorAll('input').forEach(function (inp) {
        inp.value = o[inp.dataset.k] || '';
        inp.addEventListener('input', function () { o[inp.dataset.k] = inp.value; zmena(); });
      });
      var rm = box.querySelector('.person__rm');
      if (rm) rm.addEventListener('click', function () { udaje.osoby.splice(i, 1); vykresliOsoby(); zmena(); });
      osobyEl.appendChild(box);
    });
    $('pridatOsobu').hidden = !rodinna || udaje.osoby.length >= MAX_OSOB;
  }
  $('pridatOsobu').addEventListener('click', function () {
    if (udaje.typ !== 'rodina' || udaje.osoby.length >= MAX_OSOB) return;
    udaje.osoby.push({ jmeno: '', narozen: '', umrti: '' });
    vykresliOsoby(); zmena();
    var inputs = osobyEl.querySelectorAll('input[data-k="jmeno"]'); inputs[inputs.length - 1].focus();
  });

  /* --- jednoduchá pole: id prvku → klíč stavu --- */
  var POLE = { 'n-titul': 'titul', 'n-rodina': 'rodina', 'n-dolni': 'dolni', 'n-vyska': 'vyska', 'n-deskaS': 'deskaS', 'n-deskaV': 'deskaV', 'n-zarovnani': 'zarovnani', 'n-tvar': 'tvar', 'n-ornV': 'ornV' };
  var CISELNE = { vyska: 1, deskaS: 1, deskaV: 1, ornV: 1 };
  Object.keys(POLE).forEach(function (id) {
    var el = $(id), k = POLE[id];
    el.value = udaje[k] != null ? udaje[k] : el.value;
    el.addEventListener('input', function () {
      if (CISELNE[k]) {
        var v = +el.value;
        if (!(v >= +el.min && v <= +el.max)) return; // rozepsané číslo mimo rozsah nekreslit
        udaje[k] = v;
      } else udaje[k] = el.value;
      zmena();
    });
  });
  function rozmerVolby() {
    $('deskyTyp').querySelectorAll('button').forEach(function (b) {
      b.setAttribute('aria-pressed', +b.dataset.s === udaje.deskaS && +b.dataset.v === udaje.deskaV);
    });
  }
  function vlastniRozmer(otevreny) {
    $('vlastniRozmer').hidden = !otevreny;
    $('jinyRozmer').setAttribute('aria-expanded', otevreny);
  }
  $('jinyRozmer').addEventListener('click', function () {
    vlastniRozmer($('vlastniRozmer').hidden);
    if (!$('vlastniRozmer').hidden) $('n-deskaS').focus();
  });
  var typovyRozmer = Array.prototype.some.call($('deskyTyp').querySelectorAll('button'), function (b) {
    return +b.dataset.s === udaje.deskaS && +b.dataset.v === udaje.deskaV;
  });
  vlastniRozmer(!typovyRozmer);
  rozmerVolby();
  $('deskyTyp').querySelectorAll('button').forEach(function (b) {
    b.addEventListener('click', function () {
      udaje.deskaS = +b.dataset.s; udaje.deskaV = +b.dataset.v;
      $('n-deskaS').value = udaje.deskaS; $('n-deskaV').value = udaje.deskaV; vlastniRozmer(false); zmena();
    });
  });
  $('n-verzalky').checked = udaje.verzalky !== false;
  $('n-verzalky').addEventListener('change', function () { udaje.verzalky = this.checked; zmena(); });

  ['font', 'technika', 'kamen', 'orn', 'ornPoz', 'tvar', 'typ'].forEach(function (name) {
    var r = document.querySelector('input[name="' + name + '"][value="' + udaje[name] + '"]');
    if (r) r.checked = true;
    document.querySelectorAll('input[name="' + name + '"]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        udaje[name] = inp.value;
        if (name === 'typ') { doplnOsoby(); vykresliOsoby(); }
        if (name === 'tvar') $('n-tvar').value = inp.value;
        if (name === 'ornPoz' || name === 'orn') udaje.ornDx = udaje.ornDy = udaje.ornRot = 0; // nová poloha = výchozí místo
        if (name === 'orn') vyber(inp.value ? 'orn' : 'txt');
        zmena();
      });
    });
  });

  /* --- epitaf --- */
  var preset = $('n-epitafPreset'), vlastni = $('n-epitaf'), vlastniBox = $('epitafVlastni');
  (function initEpitaf() {
    var e = udaje.epitaf || '';
    var shoda = Array.prototype.some.call(preset.options, function (o) { return o.value === e || (!o.value && !e); });
    if (e && !shoda) { preset.value = 'vlastni'; vlastni.value = e; vlastniBox.hidden = false; }
    else preset.value = e;
  })();
  preset.addEventListener('change', function () {
    if (preset.value === 'vlastni') { vlastniBox.hidden = false; vlastni.focus(); udaje.epitaf = vlastni.value; }
    else { vlastniBox.hidden = true; udaje.epitaf = preset.value; }
    zmena();
  });
  vlastni.addEventListener('input', function () { udaje.epitaf = vlastni.value; zmena(); });

  /* --- kreslení --- */
  var W = cv.width, H = cv.height;
  var PX, PY, PW, PH, PXMM, HRANA = 18, MAXW = 960, MAXH = 1250;
  /* Deska ve skutečném poměru stran; PXMM = px na mm. */
  function rozmery() {
    PXMM = Math.min(MAXW / (stav.deskaS * 10), MAXH / (stav.deskaV * 10));
    PW = stav.deskaS * 10 * PXMM; PH = stav.deskaV * 10 * PXMM;
    PX = (W - PW) / 2 - HRANA / 2; PY = 70 + (MAXH - PH) / 2;
  }

  /* Obrys desky. „Vlna" = typová zvlněná hrana UH: hřeben ve 25 % šířky, sedlo v 70 %, amplituda ~5 % šířky. */
  function obrys(ctx, x, y, w, h, tvar) {
    ctx.beginPath();
    if (tvar === 'oblouk') {
      var rise = w * 0.16;
      ctx.moveTo(x, y + h); ctx.lineTo(x, y + rise);
      ctx.quadraticCurveTo(x + w / 2, y - rise, x + w, y + rise);
      ctx.lineTo(x + w, y + h);
    } else if (tvar === 'vlna') {
      var a = w * 0.0507;
      ctx.moveTo(x, y + h); ctx.lineTo(x, y + a * 0.9);
      for (var i = 0; i <= 60; i++) {
        var u = i / 60, yy;
        if (u <= 0.25) yy = 0.9 * a * (1 + Math.cos(Math.PI * u / 0.25)) / 2 * 1;          // 0.9a → 0 (hřeben)
        else if (u <= 0.7) yy = 2 * a * (1 - Math.cos(Math.PI * (u - 0.25) / 0.45)) / 2;   // 0 → 2a (sedlo)
        else yy = 2 * a - 1.4 * a * (1 - Math.cos(Math.PI * (u - 0.7) / 0.3)) / 2;          // 2a → 0.6a
        ctx.lineTo(x + w * u, y + yy);
      }
      ctx.lineTo(x + w, y + h);
    } else {
      ctx.rect(x, y, w, h);
    }
    ctx.closePath();
  }
  function horniOkraj(tvar) { return tvar === 'oblouk' ? PW * 0.16 : tvar === 'vlna' ? PW * 0.0507 * 2 : 0; }
  rozmery();

  function kresli() {
    var kamen = KP.kamen(stav.kamen);
    rozmery();
    g.clearRect(0, 0, W, H);
    // stín pod deskou
    var sh = g.createRadialGradient(W / 2, PY + PH + 30, 10, W / 2, PY + PH + 30, PW * 0.65);
    sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sh; g.fillRect(0, PY + PH - 40, W, 160);

    var pat, im = KP.fotka(kamen.id), roz = KP.fotoRozmer(kamen.id);
    if (im && roz) { // jedna fotka celé desky ve skutečném měřítku, střed fotky = střed desky; bez opakování a zrcadlení
      pat = g.createPattern(im, 'no-repeat');
      var sc = roz[0] * PXMM / im.naturalWidth;
      if (pat.setTransform) pat.setTransform(new DOMMatrix().translate(PX + PW / 2 - im.naturalWidth * sc / 2, PY + PH / 2 - im.naturalHeight * sc / 2).scale(sc));
    } else pat = g.createPattern(KP.textura(kamen.id, 512), 'repeat');
    // boční hrana (tloušťka desky)
    g.save(); obrys(g, PX + HRANA, PY + HRANA * 0.6, PW, PH, stav.tvar);
    g.fillStyle = pat; g.fill(); g.fillStyle = 'rgba(0,0,0,.45)'; g.fill(); g.restore();
    // čelo desky
    g.save(); obrys(g, PX, PY, PW, PH, stav.tvar); g.clip();
    g.fillStyle = pat; g.fillRect(PX - 40, PY - 200, PW + 80, PH + 260);
    var lesk = g.createLinearGradient(PX, PY, PX + PW, PY + PH);
    lesk.addColorStop(0, 'rgba(255,255,255,.10)'); lesk.addColorStop(0.45, 'rgba(255,255,255,0)'); lesk.addColorStop(1, 'rgba(0,0,0,.18)');
    g.fillStyle = lesk; g.fillRect(PX, PY - 200, PW, PH + 200);
    var pad = Math.min(PW, PH) * 0.09, top = horniOkraj(stav.tvar);
    var info = KP.kresliText(g, stav, { x: PX + pad, y: PY + top + pad, w: PW - 2 * pad, h: PH - top - 2 * pad, pxmm: PXMM });
    posledni = info;
    g.restore();
    if (!bezVyberu) oznacVyber(info);
    // kóta rozměru desky
    g.save(); g.fillStyle = 'rgba(216,184,133,.85)'; g.font = '500 30px Manrope, sans-serif'; g.textAlign = 'center';
    g.fillText(stav.deskaS + ' × ' + stav.deskaV + ' cm', PX + PW / 2, PY + PH + 80); g.restore();
    ukazInfo(info);
    // fazeta
    g.save(); obrys(g, PX, PY, PW, PH, stav.tvar);
    g.lineWidth = 4; g.strokeStyle = kamen.svetly ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,.12)'; g.stroke(); g.restore();
  }

  /* Rozbor velikosti písma: vejde se? zbude místo na přípis? */
  function ukazInfo(info) {
    var el = $('vyskaInfo'), t = '', cls = '';
    $('o-vyska').textContent = stav.vyska;
    if (!info.vejdeSe) {
      t = 'Při ' + stav.vyska + ' mm se nápis na desku ' + stav.deskaS + ' × ' + stav.deskaV + ' cm <b>nevejde</b> — náhled je zmenšen na ' + info.pouzito + ' mm. Zvolte menší písmo, kratší text nebo větší desku.';
      cls = 'is-warn';
    } else if (info.volnoMm != null) {
      var dost = info.volnoMm >= info.pripisMm;
      t = 'Volné místo na desce: <b>' + info.volnoMm + ' mm</b>. Přípis další osoby (jméno + data) stejným písmem potřebuje asi <b>' + info.pripisMm + ' mm</b>' +
        (dost ? ' — vejde se.' : ' — <b>nevešel by se</b>. Pokud se bude připisovat, zvolte menší písmo nebo větší desku.');
      cls = dost ? 'is-ok' : 'is-warn';
    }
    el.className = 'sizeinfo' + (cls ? ' ' + cls : '');
    el.innerHTML = t;
  }

  /* --- výběr, posun a otočení nápisu / ornamentu (drag po desce + lišta) --- */
  var posledni = null, bezVyberu = false, cil = 'txt', tah = null, KROK = 5, KROK_ROT = 2, uchyt = null, UCHYT_R = 22;
  function oznacVyber(info) {
    var b = info[cil + 'Box']; uchyt = null; if (!b) return;
    var a = b.rot * Math.PI / 180, d = b.h / 2 + 12 + 46; // otáčecí úchyt nad horní hranou rámečku
    g.save(); g.translate(b.cx, b.cy); g.rotate(a);
    g.setLineDash([10, 8]); g.lineWidth = 2; g.strokeStyle = 'rgba(216,184,133,.9)';
    g.strokeRect(-b.w / 2 - 12, -b.h / 2 - 12, b.w + 24, b.h + 24);
    g.setLineDash([]); g.beginPath(); g.moveTo(0, -b.h / 2 - 12); g.lineTo(0, -d + UCHYT_R); g.stroke();
    g.beginPath(); g.arc(0, -d, UCHYT_R, 0, Math.PI * 2); g.fillStyle = 'rgba(216,184,133,.95)'; g.fill();
    g.strokeStyle = '#1a1712'; g.lineWidth = 3; g.beginPath(); g.arc(0, -d, UCHYT_R * 0.5, -Math.PI * 0.9, Math.PI * 0.55); g.stroke();
    g.restore();
    uchyt = { x: b.cx + Math.sin(a) * d, y: b.cy - Math.cos(a) * d };
  }
  function naUchytu(p) { return uchyt && Math.hypot(p.x - uchyt.x, p.y - uchyt.y) <= UCHYT_R + 14; }
  function vyber(c) {
    if (c === 'orn' && !udaje.orn) c = 'txt';
    cil = c;
    document.querySelectorAll('.lista__cil button').forEach(function (b) {
      var on = b.dataset.cil === cil; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on);
    });
    $('o-rot').textContent = Math.round(udaje[cil + 'Rot'] || 0) + '°';
  }
  function bod(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }
  function zasah(p, b) { // bod v otočeném obdélníku (s rezervou pro chycení)
    if (!b) return false;
    var a = -b.rot * Math.PI / 180, dx = p.x - b.cx, dy = p.y - b.cy;
    var x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a);
    return Math.abs(x) <= b.w / 2 + 16 && Math.abs(y) <= b.h / 2 + 16;
  }
  function coPodBodem(p) {
    if (!posledni) return null;
    if (zasah(p, posledni.ornBox)) return 'orn';
    if (zasah(p, posledni.txtBox)) return 'txt';
    return null;
  }
  function otevriKrok(id, posun) {
    var d = $(id); if (!d) return;
    document.querySelectorAll('details.sekce[data-krok]').forEach(function (o) { o.open = o === d; });
    if (posun) {
      d.querySelector('summary').focus({ preventScroll: true });
      posunNaKrok(d);
    }
  }
  // horní hrana viditelné plochy pro formulář: pod navigací, na mobilu i pod sticky deskou
  function hornaHrana() {
    var nav = document.querySelector('.nav');
    var h = nav ? nav.getBoundingClientRect().height : 0;
    if (window.matchMedia('(max-width: 899px)').matches) h += cv.closest('.stage').getBoundingClientRect().height;
    return h;
  }
  function posunNaKrok(d) {
    window.scrollTo({ top: Math.max(0, window.scrollY + d.getBoundingClientRect().top - hornaHrana() - 14), behavior: 'smooth' });
  }
  function otevri(id) { otevriKrok('sek-' + id, false); }
  document.querySelectorAll('[data-dalsi]').forEach(function (b) {
    b.addEventListener('click', function () { otevriKrok(b.dataset.dalsi, true); });
  });
  cv.addEventListener('pointerdown', function (e) {
    var p = bod(e), b;
    if (naUchytu(p)) { // otáčení tahem za úchyt kolem středu objektu
      b = posledni[cil + 'Box'];
      tah = { rot: true, cx: b.cx, cy: b.cy, a0: Math.atan2(p.y - b.cy, p.x - b.cx), r0: udaje[cil + 'Rot'] || 0 };
    } else {
      var co = coPodBodem(p);
      if (!co) return;
      vyber(co);
      b = posledni[co + 'Box'];
      tah = { x: p.x, y: p.y, dx: udaje[co + 'Dx'], dy: udaje[co + 'Dy'], cx: b.cx, cy: b.cy, co: co, posunuto: false };
    }
    cv.setPointerCapture(e.pointerId); cv.classList.add('is-tah');
    e.preventDefault(); kresli();
  });
  cv.addEventListener('pointermove', function (e) {
    var p = bod(e);
    if (!tah) { cv.style.cursor = naUchytu(p) ? 'alias' : coPodBodem(p) ? 'grab' : ''; return; }
    if (tah.rot) {
      var st = tah.r0 + (Math.atan2(p.y - tah.cy, p.x - tah.cx) - tah.a0) * 180 / Math.PI;
      st = ((st + 540) % 360) - 180;
      if (Math.abs(st) < 3) st = 0; // přichytit na vodorovnou polohu
      udaje[cil + 'Rot'] = Math.round(st);
      $('o-rot').textContent = udaje[cil + 'Rot'] + '°';
      zmena(); return;
    }
    if (!tah.posunuto && Math.hypot(p.x - tah.x, p.y - tah.y) < 8) return; // klepnutí, ne tah
    tah.posunuto = true;
    // střed objektu zůstane na desce
    var mx = Math.max(PX, Math.min(PX + PW, tah.cx + p.x - tah.x)) - tah.cx;
    var my = Math.max(PY, Math.min(PY + PH, tah.cy + p.y - tah.y)) - tah.cy;
    udaje[cil + 'Dx'] = Math.round(tah.dx + mx / PXMM);
    udaje[cil + 'Dy'] = Math.round(tah.dy + my / PXMM);
    zmena();
  });
  function konecTahu() { if (tah) { tah = null; cv.classList.remove('is-tah'); } }
  /* Klepnutí na nápis (bez posunu) otevře jeho úpravu: krok 1 a kurzor do prvního prázdného/prvního jména. */
  cv.addEventListener('pointerup', function () {
    var t = tah; konecTahu();
    if (!t || t.rot || t.posunuto) return;
    if (t.co === 'txt') {
      otevriKrok('sek-text', window.matchMedia('(max-width: 899px)').matches);
      var pole = osobyEl.querySelector('.person:not([hidden]) input[data-k="jmeno"]');
      if (pole) pole.focus({ preventScroll: true });
    } else if (t.co === 'orn') otevriKrok('sek-deska', window.matchMedia('(max-width: 899px)').matches);
  });
  cv.addEventListener('pointercancel', konecTahu);

  document.querySelectorAll('.lista__cil button').forEach(function (b) {
    b.addEventListener('click', function () {
      if (b.dataset.cil === 'orn' && !udaje.orn) { otevri('deska'); KP.toast('Nejdřív vyberte ornament.'); return; }
      vyber(b.dataset.cil); kresli();
    });
  });
  document.querySelectorAll('.lista [data-akce]').forEach(function (b) {
    b.addEventListener('click', function () {
      var a = b.dataset.akce, k = cil;
      if (a === 'nahoru') udaje[k + 'Dy'] -= KROK;
      else if (a === 'dolu') udaje[k + 'Dy'] += KROK;
      else if (a === 'vlevo') udaje[k + 'Dx'] -= KROK;
      else if (a === 'vpravo') udaje[k + 'Dx'] += KROK;
      else if (a === 'rotL') udaje[k + 'Rot'] = Math.max(-180, udaje[k + 'Rot'] - KROK_ROT);
      else if (a === 'rotP') udaje[k + 'Rot'] = Math.min(180, udaje[k + 'Rot'] + KROK_ROT);
      else if (a === 'reset') udaje[k + 'Dx'] = udaje[k + 'Dy'] = udaje[k + 'Rot'] = 0;
      else if (a === 'stred') { // vodorovně na osu desky
        var bx = posledni && posledni[k + 'Box'];
        if (bx) udaje[k + 'Dx'] = Math.round(udaje[k + 'Dx'] + (PX + PW / 2 - bx.cx) / PXMM);
      }
      $('o-rot').textContent = Math.round(udaje[k + 'Rot']) + '°';
      zmena();
    });
  });

  /* Stav sekcí akordeonu — co je zvoleno, je vidět i u zavřené sekce. */
  var POZ = { vlevo: 'vlevo', vpravo: 'vpravo', nahore: 'nad nápisem', pod: 'pod nápisem', dole: 'dole' };
  function souhrny() {
    var jm = stav.osoby.map(function (o) { return (o.jmeno || '').trim(); }).filter(Boolean);
    var hl = [stav.titul, stav.rodina].filter(function (x) { return (x || '').trim(); }).join(' ');
    $('st-text').textContent = [hl, jm.join(', '), stav.epitaf].filter(Boolean).join(' · ');
    var pismo = KP.FONTY.filter(function (f) { return f.id === stav.font; })[0] || KP.FONTY[0];
    $('st-pismo').textContent = pismo.nazev + ' · ' + stav.vyska + ' mm';
    var lab = document.querySelector('input[name="technika"]:checked + label');
    $('st-provedeni').textContent = lab ? lab.textContent.trim() : '';
    var orn = KP.ornament(stav.orn);
    $('st-orn').textContent = orn ? orn.nazev + ' · ' + POZ[stav.ornPoz] : 'bez ornamentu';
    $('st-kamen').textContent = KP.kamen(stav.kamen).nazev;
    $('st-deska').textContent = stav.deskaS + ' × ' + stav.deskaV + ' cm · ' + ({ obdelnik: 'obdélník', oblouk: 'oblouk', vlna: 'vlna' }[stav.tvar] || '');
  }
  // otevřená sekce zůstane jediná i v prohlížečích bez <details name>
  document.querySelectorAll('details.sekce[data-krok]').forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (!d.open) return;
      document.querySelectorAll('details.sekce[data-krok]').forEach(function (o) { if (o !== d) o.open = false; });
      if (d.id === 'sek-deska' && udaje.orn) vyber('orn'); else if (d.id === 'sek-text') vyber('txt');
      kresli();
      // mobil: zavřením předchozího kroku se obsah nad ním zkrátí a nový krok by zajel pod desku
      if (window.matchMedia('(max-width: 899px)').matches && d.getBoundingClientRect().top < hornaHrana()) posunNaKrok(d);
    });
  });

  var ulozT;
  function zmena() {
    stav = stavProNahled();
    rozmerVolby();
    ornVolby();
    souhrny();
    kresli();
    clearTimeout(ulozT); ulozT = setTimeout(uloz, 300);
  }
  function uloz() {
    KP.uloz('localStorage', 'kp_napis', udaje);
    var p = KP.nacti('localStorage', 'kp_pomnik2'); // rozměr desky předej konfigurátoru pomníku
    if (p) { p.stelaS = udaje.deskaS; p.stelaV = udaje.deskaV; KP.uloz('localStorage', 'kp_pomnik2', p); }
  }

  function shrnuti() {
    var k = KP.kamen(stav.kamen);
    var tech = { zlato: 'pískované, zlacené', stribro: 'pískované, stříbřené', bila: 'pískované, bílá barva', hloubene: 'pískované bez barvy' }[stav.technika];
    var pismo = KP.FONTY.filter(function (f) { return f.id === stav.font; })[0] || KP.FONTY[0];
    var r = ['Dobrý den, prosím o nabídku na nápis podle online návrhu:', ''];
    var hl = [stav.titul, stav.rodina].filter(function (t) { return (t || '').trim(); }).join(' ');
    if (hl) r.push('Záhlaví: ' + hl);
    stav.osoby.forEach(function (o) {
      if (!(o.jmeno || o.narozen || o.umrti)) return;
      r.push('• ' + (o.jmeno || '(jméno)') + (KP.datumText(o, stav.datum) ? ', ' + KP.datumText(o, stav.datum) : ''));
    });
    if (stav.epitaf) r.push('Epitaf: ' + stav.epitaf);
    if ((stav.dolni || '').trim()) r.push('Dolní řádek: ' + stav.dolni);
    var orn = KP.ornament(stav.orn);
    if (orn) r.push('Ornament: ' + orn.nazev + ', ' + { vlevo: 'vlevo od nápisu', vpravo: 'vpravo od nápisu', nahore: 'nad nápisem', pod: 'pod nápisem', dole: 'dole na desce' }[stav.ornPoz] + ', výška asi ' + stav.ornV + ' mm');
    var posun = ['txtDx', 'txtDy', 'txtRot', 'ornDx', 'ornDy', 'ornRot'].some(function (k) { return stav[k]; });
    if (posun) r.push('Rozvržení upraveno v náhledu (posun / otočení nápisu nebo ornamentu) — prosím podle přiloženého obrázku.');
    r.push('Deska: ' + stav.deskaS + ' × ' + stav.deskaV + ' cm, výška písma hlavního řádku ' + stav.vyska + ' mm');
    r.push('Písmo: ' + pismo.nazev + (stav.verzalky ? ' (velká písmena)' : '') + ', provedení: ' + tech);
    r.push('Kámen: ' + k.nazev + ' (' + k.pod + '), tvar desky: ' + ({ obdelnik: 'obdélník', oblouk: 'oblouk', vlna: 'vlna' }[stav.tvar] || stav.tvar));
    r.push('', 'Jde o nový náhrobek / přípis na stávající (doplňte prosím):');
    return r.join('\n');
  }

  $('poslatPoptavku').addEventListener('click', function () { uloz(); KP.doPoptavky(shrnuti()); });
  $('dokoncitNapis').addEventListener('click', function () { $('poslatPoptavku').click(); });
  $('napisForm').addEventListener('submit', function (e) { e.preventDefault(); });
  $('doPomniku').addEventListener('click', uloz);
  $('stahnout').addEventListener('click', function () {
    bezVyberu = true; kresli(); KP.stahni(cv, 'napis-kamenictvi-prochazka.png'); bezVyberu = false; setTimeout(kresli, 100); KP.toast('Obrázek se stahuje — můžete ho přiložit k e-mailu.'); });

  vykresliOsoby();
  ornVolby();
  souhrny();
  vyber('txt');
  kresli();
  KP.fontyPripraveny().then(kresli);
  KP.nactiFotky(kresli);
})(window.KP);
