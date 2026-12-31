/* Tema de Año Nuevo. Todo vive aquí; index.html solo lo llama con fiesta("..."). Si este archivo falta, la app cuenta igual.
 fondo    fuegos artificiales detrás de la app. Usa el mismo lienzo y el mismo ritmo que las olas; mientras se cuenta, se apagan
 mesa     las uvas sobre las barras y la botella con copas. Son imágenes quietas: se hacen una vez y no cuestan nada
 final    al completar: se hace de noche tres segundos, truenan los fuegos y las chispas escriben el año. Un toque lo quita
 campana  el sonido al completar */
const anoNuevo = (() => {
"use strict";
const TAU = Math.PI * 2, tope = (v, a, b) => Math.min(b, Math.max(a, v)), sale = u => 1 - (1 - tope(u, 0, 1)) ** 3, azar = (a, b) => a + Math.random() * (b - a);
const quieto = () => !!window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Pólvora: la misma para el fondo y para el final ---------- */
// el color de cada sal: sodio, estroncio, cobre, bario, magnesio. De noche brillan; en claro van más hondos para verse sobre blanco
const SALES = {noche: ["255,184,92", "255,74,64", "92,150,255", "84,235,132", "255,240,214"], dia: ["204,122,6", "214,34,44", "34,88,220", "14,146,76", "214,40,122"]};
const FRENO = 1.9, LUZ = {};
function luz(color, noche) {                                   // el punto de luz de una chispa: centro blanco de calor y halo de color
  const k = color + noche; if (LUZ[k]) return LUZ[k];
  const c = document.createElement("canvas"), x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); c.width = c.height = 64;
  (noche ? [[0, "255,255,255", 1], [.1, "255,255,255", .95], [.2, color, .8], [.45, color, .2], [1, color, 0]] : [[0, color, 1], [.16, color, .95], [.3, color, .32], [.6, color, .08], [1, color, 0]])
    .forEach(([p, q, a]) => g.addColorStop(p, `rgba(${q},${a})`));
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return LUZ[k] = c;
}
const punto = (x, img, a, b, r) => x.drawImage(img, a - r, b - r, r * 2, r * 2);
function cohete(o) {                                           // un fuego: sube, truena y cae. tipo 0 bola de dos colores, 1 sauce dorado, 2 bola que chisporrotea
  const f = Object.assign({t: 0, sube: .8, tipo: 0, sal: 1, radio: 140, x: 0, y: 0, piso: 0}, o), n = f.tipo === 1 ? 64 : 88;
  f.s = Array.from({length: n}, (_, i) => {                    // puntos repartidos en una esfera, vistos de frente
    const dentro = f.tipo === 0 && i % 4 === 0, z = 1 - 2 * (i + .5) / n, a = i * 2.39996 + azar(-.12, .12), v = f.radio * FRENO * (dentro ? .5 : 1) * azar(.9, 1.06), q = Math.sqrt(1 - z * z);
    return {vx: Math.cos(a) * q * v, vy: Math.sin(a) * q * v, cerca: .62 + .38 * z, vida: (f.tipo === 1 ? 2.3 : 1.5) * azar(.78, 1.1), sal: f.tipo === 1 ? 0 : dentro ? 4 : f.sal, fase: Math.random() * 9};
  });
  f.dx = azar(-26, 26); f.fin = f.sube + (f.tipo === 1 ? 2.6 : 1.75);
  return f;
}
const cae = {0: 62, 1: 88, 2: 62};
function traza(x, f, s, ds, noche, fuerza) {                   // dibuja lo que avanzó en este cuadro; la estela la deja el lienzo, que se borra poco a poco
  const S = SALES[noche ? "noche" : "dia"], raya = (color, a, x0, y0, x1, y1, g) => { x.globalAlpha = a * fuerza; x.strokeStyle = `rgb(${color})`; x.lineWidth = g; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); };
  if (s < f.sube) {
    const en = w => { const u = sale(w / f.sube); return [f.x - f.dx * (1 - u), f.piso + (f.y - f.piso) * u]; }, [a, b] = en(Math.max(0, s - ds)), [c, d] = en(s);
    raya(S[0], .75, a, b, c, d, 1.7); x.globalAlpha = .22 * fuerza; for (let i = 1; i <= 4; i++) punto(x, luz(S[0], noche), a + (c - a) * i / 4, b + (d - b) * i / 4, 4.5); return;
  }
  const u = s - f.sube, antes = Math.max(0, u - ds);
  if (u < .16) { x.globalAlpha = (1 - u / .16) * (noche ? .8 : .35) * fuerza; punto(x, luz(S[f.tipo === 1 ? 0 : f.sal], noche), f.x, f.y, f.radio * (.5 + u * 2)); }
  for (const p of f.s) {
    const w = u / p.vida; if (w > 1) continue;
    const en = t => { const k = (1 - Math.exp(-FRENO * t)) / FRENO; return [f.x + p.vx * k, f.y + p.vy * k + cae[f.tipo] * t * t / 2]; }, [a, b] = en(antes), [c, d] = en(u);
    let v = p.cerca * (1 - w * w); if (w > (f.tipo === 2 ? .45 : .7)) v *= Math.random() < .45 ? 1.25 : .3;     // al apagarse parpadean
    raya(S[p.sal], Math.min(1, v), a, b, c, d, (f.tipo === 1 ? 1.1 : 1.5) + (noche ? 0 : .5));
    x.globalAlpha = Math.min(1, v) * fuerza; punto(x, luz(S[p.sal], noche), c, d, (noche ? 5.4 : 4.4) * (1 - .45 * w));
  }
}
function borra(x, W, H, cuanto) { x.globalCompositeOperation = "destination-out"; x.globalAlpha = 1; x.fillStyle = `rgba(0,0,0,${cuanto})`; x.fillRect(0, 0, W, H); }

/* ---------- Fondo ---------- */
const CADA = 1700, CALMA = 1500;                               // ms entre fuegos, y de espera después del último toque a una célula
const F = {vivos: [], prox: 0, toque: -1e9, apaga: 0, n: 0, sal: 2, tipo: 2, vista: "", ultimo: 0};
addEventListener("pointerdown", e => { if (e.target.closest && e.target.closest(".cell,.rbigkey")) F.toque = performance.now(); }, {passive: true});
function techo() { const m = document.querySelector(".view.active .modebar"), b = m && m.getBoundingClientRect(); return b && b.height ? b.bottom : 0; }
function lanza(t, W, H, conteo) {
  const n = F.n++, arriba = conteo ? techo() : 0, alto = H - arriba, lado = n % 2 ? azar(.62, .78) : azar(.22, .4);
  F.vivos.push(cohete({t: t / 1000, x: W * lado, y: arriba + alto * (conteo ? azar(.2, .5) : .3), piso: H - 40, radio: Math.min(W, H) * azar(.34, .42), sal: [1, 2, 3][F.sal = (F.sal + 1) % 3], tipo: [0, 1, 2][F.tipo = (F.tipo + 1) % 3], techo: arriba}));
  F.prox = conteo && !(n % 2) ? t + CADA : Infinity;           // salen de dos en dos y el cielo descansa; en las demás pantallas, uno al entrar
}
function fondo(ctx, t, W, H, G, dpr, dk) {
  const conteo = document.body.classList.contains("counting"), vista = location.hash + document.getElementById("v-count").dataset.mode, ds = Math.min(.1, (t - F.ultimo) / 1000);
  const cuenta = t - F.toque < CALMA, otra = F.vista !== vista;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (otra || t - F.ultimo > 200) ctx.clearRect(0, 0, W, H);   // cambió la pantalla, o las olas pintaron mientras el tema estaba apagado
  if (otra) { F.vista = vista; F.vivos = []; F.n = 0; F.prox = t + 250; }
  F.ultimo = t;
  if (cuenta) { F.vivos = []; if (conteo) F.prox = t + 300; }
  else if (t > F.prox && F.vivos.length < 2) lanza(t, W, H, conteo);
  F.vivos = F.vivos.filter(f => t / 1000 - f.t < f.fin);
  if (!F.vivos.length && conteo && F.prox === Infinity) F.prox = t + 1100;
  if (!F.vivos.length) {                                       // unos cuadros para que se vaya la última estela, y a descansar
    if (F.apaga > 0) { if (--F.apaga) borra(ctx, W, H, .4); else ctx.clearRect(0, 0, W, H); }
  } else {
    F.apaga = 10; borra(ctx, W, H, dk ? .15 : .11);
    ctx.globalCompositeOperation = dk ? "lighter" : "source-over"; ctx.lineCap = "round";
    for (const f of F.vivos) traza(ctx, f, t / 1000 - f.t, ds, dk, conteo ? 1 : .45);
    const y = techo(); if (y) {                                // detrás de los controles de arriba no pasan chispas
      const g = ctx.createLinearGradient(0, y - 6, 0, y + 30); g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalCompositeOperation = "destination-out"; ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, 0, W, y + 30);
    }
  }
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; ctx.setTransform(1, 0, 0, 1, 0, 0);
  return true;
}

/* ---------- Final ---------- */
const DURA = 3.7;
const ano = () => { const d = new Date(); return String(d.getFullYear() + (d.getMonth() === 11 ? 1 : 0)); };   // en diciembre ya festeja el que entra
function letrero(W, cy) {                                      // puntos sobre el trazo del año, con la letra del sistema
  const c = document.createElement("canvas"), x = c.getContext("2d"), w = Math.min(W * .84, 560), P = [], paso = w / 54; c.width = Math.ceil(w); c.height = Math.ceil(w * .5);
  x.font = "800 " + w * .4 + "px -apple-system,system-ui,sans-serif"; const k = w * .4 * w * .98 / x.measureText(ano()).width;
  x.font = "800 " + k + "px -apple-system,system-ui,sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(ano(), w / 2, c.height / 2);
  const d = x.getImageData(0, 0, c.width, c.height).data, hay = (a, b) => d[(Math.round(b) * c.width + Math.round(a)) * 4 + 3] > 120;
  for (let b = paso; b < c.height - paso; b += paso) for (let a = paso; a < w - paso; a += paso) if (hay(a, b)) P.push({x: (W - w) / 2 + a + azar(-.8, .8), y: cy - c.height / 2 + b + azar(-.8, .8), t: .35 + a / w * .35 + azar(0, .22), vida: azar(2.7, 3.05), fase: Math.random() * 9});
  c.width = 0; return P;
}
function escribe(x, P, s, ox, oy) {
  const oro = luz(SALES.noche[0], true), plata = luz(SALES.noche[4], true);
  for (const p of P) {
    const u = tope((s - p.t) / .55, 0, 1); if (s < p.t) continue;
    const e = sale(u), z = Math.max(0, s - p.vida), a = 1 - tope(z / .6, 0, 1); if (!a) continue;
    x.globalAlpha = a * (u < 1 ? .3 : .07 + .17 * Math.abs(Math.sin(s * 6 + p.fase)));
    punto(x, p.fase > 6.5 ? plata : oro, ox + (p.x - ox) * e, oy + (p.y - oy) * e - 40 * Math.sin(u * Math.PI) + 160 * z * z, 5.6);
  }
}
function final(caja) {
  if (quieto()) return true;
  document.querySelectorAll(".fx-ano").forEach(c => c.remove());
  const W = innerWidth, H = innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2), cv = document.createElement("canvas"), x = cv.getContext("2d");
  cv.className = "fx fx-ano"; cv.width = W * dpr; cv.height = H * dpr; document.body.appendChild(cv); x.scale(dpr, dpr); x.lineCap = "round";
  const cy = tope(caja.top + caja.height * .42, 120, H - 120), R = Math.min(W, H) * .4, P = letrero(W, cy);
  const V = [[.5, 0, .02, 4, 0, .95], [.2, -.24, .5, 1, 0, .8], [.82, -.2, .85, 2, 2, .85], [.26, .27, 1.2, 3, 2, .8], [.76, .3, 1.55, 1, 0, .85], [.5, -.3, 1.8, 0, 1, 1]].map(([a, b, t, sal, tipo, r]) => cohete({x: W * a, y: tope(cy + H * b, 60, H - 60), t, sal, tipo, radio: R * r, sube: 0}));
  let t0 = performance.now(), antes = 0, fuera = 0;
  const quita = () => { if (!fuera) { fuera = antes || .01; cv.classList.add("se-va"); removeEventListener("pointerdown", quita, true); } };
  setTimeout(() => { if (cv.isConnected && !fuera) addEventListener("pointerdown", quita, true); }, 500);   // el medio segundo evita que lo quite el mismo toque que completó
  const cuadro = () => {
    const s = (performance.now() - t0) / 1000, ds = Math.min(.08, s - antes); antes = s;
    if (s > DURA - .5) quita();
    if (fuera && s > fuera + .5 || !cv.isConnected) { quita(); cv.width = cv.height = 0; cv.remove(); return; }
    borra(x, W, H, .1); x.globalCompositeOperation = "lighter";
    for (const f of V) if (s > f.t && s < f.t + f.fin) traza(x, f, s - f.t, ds, true, 1);
    escribe(x, P, s, W / 2, cy); x.globalCompositeOperation = "source-over"; x.globalAlpha = 1; requestAnimationFrame(cuadro);
  };
  requestAnimationFrame(cuadro);
  return true;
}

/* ---------- La mesa: uvas sobre las barras, y la botella con copas ---------- */
const TONOS = `<defs>
<radialGradient id="v" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#F3F9C6"/><stop offset=".3" stop-color="#BBD862"/><stop offset=".72" stop-color="#7DAA35"/><stop offset="1" stop-color="#4A761D"/></radialGradient>
<radialGradient id="t" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#E9B4C2"/><stop offset=".3" stop-color="#A63D59"/><stop offset=".72" stop-color="#6B1631"/><stop offset="1" stop-color="#3A0719"/></radialGradient>
<linearGradient id="h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#93C456"/><stop offset="1" stop-color="#3C7A2A"/></linearGradient>
<linearGradient id="b" x1="0" x2="1"><stop offset="0" stop-color="#16301F"/><stop offset=".16" stop-color="#5E8F6C"/><stop offset=".3" stop-color="#234A31"/><stop offset=".78" stop-color="#112619"/><stop offset=".93" stop-color="#4B7A58"/><stop offset="1" stop-color="#16301F"/></linearGradient>
<linearGradient id="o" x1="0" x2="1"><stop offset="0" stop-color="#8F6414"/><stop offset=".25" stop-color="#F7DB8C"/><stop offset=".6" stop-color="#CD9A35"/><stop offset="1" stop-color="#8A5F12"/></linearGradient>
<linearGradient id="e" x1="0" x2="1"><stop offset="0" stop-color="#D9CDB2"/><stop offset=".3" stop-color="#FFFBF0"/><stop offset="1" stop-color="#D6C9AC"/></linearGradient>
<linearGradient id="w" x1="0" x2="1"><stop offset="0" stop-color="#7E1230"/><stop offset=".3" stop-color="#C2304F"/><stop offset="1" stop-color="#5E0C22"/></linearGradient></defs>`;
const hoja = (x, y, s, g) => `<g transform="translate(${x} ${y}) rotate(${g}) scale(${s})"><path d="M0 0C-2.4-3.4-6.4-4.2-8.6-1.6-7.4-.4-7.6 1-9 2.8-6.2 3-5.4 4.6-5.6 7.2-3.4 5.8-1.4 7 0 9.8 1.4 7 3.4 5.8 5.6 7.2 5.4 4.6 6.2 3 9 2.8 7.6 1 7.4-.4 8.6-1.6 6.4-4.2 2.4-3.4 0 0Z" fill="url(#h)" stroke="#2C5E20" stroke-width=".5"/><path d="M0 .4V8M0 2.4L-5.6.4M0 2.4L5.6.4M0 4.4L-3.6 5.2M0 4.4L3.6 5.2" stroke="#D5EBA4" stroke-opacity=".65" stroke-width=".55" fill="none"/></g>`;
function racimo(x, y, s, tono) {                               // de atrás hacia adelante, para que unas uvas tapen a otras
  const F = [[-6.4, 4], [0, 3.2], [6.4, 4], [-3.4, 7.6], [3.4, 7.6], [-7.6, 9.4], [7.4, 9.6], [0, 11.2], [-4.6, 13.4], [4.6, 13.6], [0, 16.6], [-2.4, 20], [2.5, 20.4], [.2, 24]];
  return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0-3.5C.8-1 .2 1 0 4" stroke="#7B5B33" stroke-width="1.5" fill="none" stroke-linecap="round"/>${F.map(([a, b]) => `<circle cx="${a}" cy="${b}" r="4" fill="url(#${tono})" stroke="${tono === "v" ? "#41691A" : "#2B0512"}" stroke-opacity=".45" stroke-width=".4"/>`).join("")}</g>`;
}
const imagen = (w, h, d, clase) => { const i = new Image(); i.alt = ""; i.className = clase; i.width = w; i.height = h; i.draggable = false; i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${TONOS}${d}</svg>`); return i; };
function parra(w, sitios, s) {                                 // la rama corre por la orilla de la barra; de ella cuelgan los racimos
  const Y = 13, n = Math.max(2, Math.round(w / 64)), k = w / n; let r = `M10 ${Y}`; for (let i = 0; i < n; i++) r += `Q${(i + .5) * k} ${Y + (i % 2 ? 4 : -4)} ${i === n - 1 ? w - 10 : (i + 1) * k} ${Y}`;
  let d = `<path d="${r}" fill="none" stroke="#6E5130" stroke-width="1.7" stroke-linecap="round"/><path d="${r}" fill="none" stroke="#B08A58" stroke-width=".6" stroke-linecap="round"/>`;
  for (let i = 0; i < n; i++) { const x = (i + .5) * k; if (sitios.every(q => Math.abs(q * w - x) > 22)) d += hoja(x, Y - 2, .72 * s, i % 2 ? 150 : 24) + `<path d="M${x + 6} ${Y - 1}q5 -7 8 -3t-3 3" fill="none" stroke="#7E9A48" stroke-width=".8" stroke-linecap="round"/>`; }
  sitios.forEach((q, i) => { const x = q * w; d += hoja(x - 7, Y - 3, .8 * s, 38) + racimo(x, Y + 1, .82 * s, i % 2 ? "t" : "v") + hoja(x + 6, Y - 3, .78 * s, -34); });
  return imagen(Math.round(w), 44, d, "garland parra");
}
const copa = (x, y, g) => `<g transform="translate(${x} ${y}) rotate(${g})"><path d="M-6.6-31C-8.6-21-6-14.6 0-14.2 6-14.6 8.6-21 6.6-31Z" fill="#fff" fill-opacity=".3"/><path d="M-7.3-24.6C-7.2-18.4-4.6-15 0-14.8 4.6-15 7.2-18.4 7.3-24.6Z" fill="url(#w)"/><ellipse cx="0" cy="-24.6" rx="7.3" ry="1.5" fill="#D9536E"/><path d="M-6.6-31C-8.6-21-6-14.6 0-14.2 6-14.6 8.6-21 6.6-31M0-14.2V-1.6M-5.4-.6C-3-1.8 3-1.8 5.4-.6" fill="none" stroke="#8D99AB" stroke-width=".9" stroke-linecap="round"/><ellipse cx="0" cy="-31" rx="6.6" ry="1.3" fill="none" stroke="#8D99AB" stroke-width=".8"/><path d="M-5.2-28.6C-6.2-23.6-5.4-20-4-18" stroke="#fff" stroke-opacity=".9" stroke-width="1.1" fill="none" stroke-linecap="round"/></g>`;
function botella(alto) {
  const d = `<ellipse cx="42" cy="61.4" rx="36" ry="2.2" fill="#000" fill-opacity=".16"/>${copa(13, 61, -3)}
<path d="M37.8 3h8.4v15.4c0 4.6 5.6 6 5.6 13.4V58c0 2.4-1.2 3.4-3.4 3.4H35.6c-2.2 0-3.4-1-3.4-3.4V31.8c0-7.4 5.6-8.8 5.6-13.4Z" fill="url(#b)"/><path d="M37.4 2.6c0-1 .6-1.6 1.6-1.6h6c1 0 1.6.6 1.6 1.6V15h-9.2Z" fill="url(#o)"/><path d="M37.4 5.4h9.2" stroke="#7D5510" stroke-width=".7"/>
<path d="M32.2 36.4h19.6v16H32.2Z" fill="url(#e)"/><path d="M34 38.4h16M34 50.6h16" stroke="#B98A2C" stroke-width=".7"/><text x="42" y="47.4" font-family="Georgia,serif" font-weight="700" font-size="7.4" text-anchor="middle" fill="#5E0C22">${ano()}</text><path d="M35.4 27.6c-1 1.6-1.3 3-1.3 5v1.6" stroke="#CFE8D4" stroke-opacity=".75" stroke-width="1.2" fill="none" stroke-linecap="round"/>
${copa(65, 61, 3)}${racimo(80, 47.5, .5, "v")}${hoja(80, 45, .5, -20)}`;
  const i = imagen(90, 64, d, "garland botella"); i.style.height = alto + "px"; i.style.width = "auto"; return i;
}
let puesta = "";
function mesa() {                                              // solo trabaja si cambió la pantalla, el modo o el tamaño
  const modo = document.getElementById("v-count").dataset.mode || "conteo", conteo = document.body.classList.contains("counting"), llave = [location.hash, modo, innerWidth, innerHeight, document.body.className].join();
  if (llave === puesta) return true; puesta = llave;
  document.querySelectorAll(".parra,.botella").forEach(e => e.remove());
  const barra = document.getElementById("tabbar"), modos = document.querySelector(".mode-ctl"), titulo = document.querySelector(".view.active .topbar"), pon = (el, s, k) => { if (el && el.offsetWidth > 60) el.appendChild(parra(el.offsetWidth, s, k)); };
  if (barra.offsetWidth > 300) pon(barra, [.25, .5, .75], 1);
  if (conteo) pon(modos, [.035, .965], .72);
  pon(titulo, [.6, .74], 1);
  if (titulo) { const h = titulo.querySelector("h1"); if (h) h.appendChild(botella(42)); return true; }
  if (modo !== "conteo") return true;
  const n = document.querySelector('.cell[data-id="nrbc"] img'), a = n && n.getBoundingClientRect(), b = barra.getBoundingClientRect();   // el hueco que queda abajo del nRBC
  if (!a || !a.width || Math.abs(a.left + a.width / 2 - b.left - b.width / 2) > b.width * .2) return true;
  const alto = Math.min(62, b.top - (a.top + a.height * .77) - 2); if (alto > 30) barra.appendChild(botella(Math.round(alto)));
  return true;
}
addEventListener("resize", () => setTimeout(() => { if (document.body.classList.contains("nye")) mesa(); }, 60));
function recoge() { puesta = ""; document.querySelectorAll(".parra,.botella").forEach(e => e.remove()); }

/* ---------- Sonido: dos campanadas y el chisporroteo ---------- */
function campana() {
  if (!AJ.sound) return true;
  const a = audio(), t0 = a.currentTime + .04;
  const golpe = (t, f, v) => [[.5, .5, 1.9], [1, 1, 1.6], [1.2, .55, 1.2], [1.5, .3, 1], [2, .6, .9], [2.74, .3, .6], [3.76, .16, .4]].forEach(([m, k, d]) => {
    const o = a.createOscillator(), g = a.createGain(); o.type = "sine"; o.frequency.value = f * m;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v * k, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + .05); });
  golpe(t0, 523.25, .2); golpe(t0 + .5, 659.25, .17);
  for (let i = 0; i < 18; i++) {
    const t = t0 + .3 + Math.random() * 1.1, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = noise(); f.type = "bandpass"; f.frequency.value = 3200 + Math.random() * 3600; f.Q.value = 2;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.05 + Math.random() * .08, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + .03);
    s.connect(f).connect(g).connect(a.destination); s.start(t); s.stop(t + .05);
  }
  return true;
}
return {fondo, mesa, recoge, final, campana, estado: F};
})();
