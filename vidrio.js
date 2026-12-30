/* Vidrio de la app. Un shader dobla en la orilla lo que hay detrás y pone la luz. JS y WebGL 1, sin librerías.
 Tres formas de usarlo, de la más viva a la más quieta:
  1. la barra de abajo: lienzo propio, con una foto de lo que pasa por detrás al deslizar
  2. los deslizadores (modos, 100|200, grados, opciones): una imagen quieta cada uno; solo se dibujan al tocarlos o cambiar
  3. campos, botones y burbujas: una imagen hecha una vez, que el CSS estira. No cuestan nada después
 Se usa con vidSync(), vidPiezas(), vidFoto() y vidSuelta(). Si el teléfono va lento no se quita: queda quieto, como imagen fija.
 La idea (foto del contenido en un canvas, lente que sube al tocar, letras que se amplían aparte) y el perfil de la curva
 vienen de estos proyectos, los dos con licencia MIT:
  bilalgursen/liquid-glass, Copyright (c) 2026 Bilal Abdullah Gürşen
  unzoid/liquid-glass, Copyright (c) 2026 Glass HQ, unzoid, ktiays (UiUi); (c) 2025-2026 ktiays (IPR); (c) 2024-Present ktiays (Respring)
 Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation
 files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy,
 modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software
 is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be
 included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
 EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
 IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS
 IN THE SOFTWARE. */
(() => {
"use strict";

/* ---------- Medidas y colores ---------- */
const MARGEN = 26;        // aire alrededor de la barra, para la sombra y la lente
const AIRE = 14;          // lo mismo en los deslizadores
const DESLIZA = ".mode-ctl,.seg-ctl,.subtabs,.vctl,.grade";
const FOTO_MAX = 1200;    // alto máximo de la foto del contenido, en px de pantalla
const FOTO_PUNTO = 1.5;   // detalle de la foto; se ve borrosa o apretada, no hace falta más
const FOTO_CADA = 250;    // ms mínimos entre dos fotos
const OCULTA = 60000;     // ms con la app oculta antes de soltar la memoria
const NO_FOTO = ".topbar,.thumb,.garland,.subtabs b";   // lo que se queda fijo arriba o es adorno

// tinte: color y cuánto tapa al centro. orilla: cuánto tapa en el canto. alfa: lo mismo en las piezas sueltas (centro, canto)
// lente: color de la letra. marca: brillo de la lente. luz: línea, brillo, borde y sombra
const TONO = {
  claro: {tinte: [1, 1, 1, .66], orilla: .22, alfa: [.2, .78], letra: [.118, .133, .173], lente: [.039, .333, .216], marca: [1, 1, 1, .5], luz: [1, .75, .15, .24],
    red: "30,36,50", linea: .06, manchas: [[.55, .38, .15, .8, "175,195,215", .4], [.5, .32, .9, .97, "200,205,215", .5]]},
  oscuro: {tinte: [.16, .16, .175, .75], orilla: .3, alfa: [.3, .85], letra: [.933, .918, .965], lente: [.357, .89, .643], marca: [1, 1, 1, .1], luz: [.85, .28, 0, .5],
    red: "255,255,255", linea: .05, manchas: [[.55, .38, .08, .04, "90,110,140", .35], [.5, .32, .9, .97, "120,120,135", .3]]}
};

/* ---------- Shader ---------- */
const VS = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
const FS = `precision highp float;
uniform vec2 uTam;                       // lienzo, en px de pantalla
uniform float uPunto,uOrilla,uSube,uLetras,uAire,uRadio;
uniform vec2 uAlfa;                      // cuánto tapa una pieza suelta: centro y canto. La barra va en 1,1
uniform vec4 uBarra,uTira,uTinte,uBrillo,uMarca,uLuz;   // cajas: centro y medio tamaño
uniform vec3 uTinta,uAcento;
uniform sampler2D uHoja,uSuave,uTexto,uFondo;

// distancia a una caja redondeada (z, negativa adentro) y hacia dónde queda la orilla (xy)
vec3 redonda(vec2 p,vec2 h,float r){vec2 v=p-clamp(p,r-h,h-r);float l=length(v);return vec3(l>1e-4?v/l:vec2(0.,-1.),l-r);}
vec3 capsula(vec2 p,vec2 h){return redonda(p,h,min(h.x,h.y));}
vec3 pieza(vec2 p){return redonda(p-uBarra.xy,uBarra.zw,uRadio);}
float curva(float w,float b){float t=clamp(w/b,0.,1.);return 1.-sqrt(t*(2.-t));}
vec2 enHoja(vec2 p){return clamp((p+uTira.xy)/uTira.zw,vec2(.001),vec2(.999));}
// el fondo fijo va en una sola imagen: arriba nítido, abajo borroso
vec3 fondo(vec2 p,float borroso){vec2 q=clamp(p/uTam,vec2(.002),vec2(.998));return texture2D(uFondo,vec2(q.x,(q.y+borroso)*.5)).rgb;}
vec3 nitido(vec2 p){vec4 c=texture2D(uHoja,enHoja(p));return c.rgb+fondo(p,0.)*(1.-c.a);}
vec3 suave(vec2 p){
 vec4 c=.28*texture2D(uSuave,enHoja(p))+.18*(texture2D(uSuave,enHoja(p+vec2(4.5,1.5)))+texture2D(uSuave,enHoja(p+vec2(-1.5,4.5)))
  +texture2D(uSuave,enHoja(p+vec2(-4.5,-1.5)))+texture2D(uSuave,enHoja(p+vec2(1.5,-4.5))));
 return c.rgb+fondo(p,1.)*(1.-c.a);}
// luz fija, de arriba a la izquierda: una línea en el canto y un brillo suave hacia adentro
vec3 alumbra(vec3 c,vec3 f){
 float w=-f.z,k=dot(f.xy,vec2(-.447,-.894)),s=abs(k*k*k)*(k>0.?1.:.6);
 c*=1.-uLuz.z*(1.-.6*abs(k))*max(1.-w/9.,0.);
 return c+(1.-c)*s*(uLuz.x*(1.-smoothstep(.5,1.5,abs(w-.7)))+uLuz.y*max(1.-w/8.,0.));}
float centro(float w,float r){return smoothstep(r*.04,r*.36,w);}
vec3 cristal(vec2 p,vec3 f,float r){
 float w=max(-f.z,0.),c=curva(w,r*.6),k=centro(w,r);vec2 o=-f.xy*c*r*.8;
 vec3 s=vec3(nitido(p+o*.94).r,nitido(p+o).g,nitido(p+o*1.06).b);
 vec3 m=uAlfa.x<1.?uTinte.rgb:mix(suave(p+o),uTinte.rgb,uTinte.a);
 return alumbra(mix(mix(s,uTinte.rgb,uOrilla),m,k),f);}
// la pantalla con la barra puesta, para que la lente la vuelva a doblar
vec3 escena(vec2 p){vec3 f=pieza(p);float c=1.-smoothstep(-.5,.5,f.z);
 return c>0.?mix(nitido(p),cristal(p,f,uRadio),c):nitido(p);}
float letra(vec2 p){vec2 q=(p-uBarra.xy)/(uBarra.zw*2.)+.5;return q.x<0.||q.y<0.||q.x>1.||q.y>1.?0.:texture2D(uTexto,q).a;}
float sombra(vec2 p,vec2 h,float y,float s){return 1./(1.+exp(1.7*capsula(p-vec2(0.,y),h).z/s));}
vec4 encima(vec4 a,vec3 c,float k){return vec4(c*k,k)+a*(1.-k);}

void main(){
 float e=.6/uPunto;vec2 p=vec2(gl_FragCoord.x,uTam.y*uPunto-gl_FragCoord.y)/uPunto;vec4 o=vec4(0.);
 // 1. sombra y borde, solo por fuera cuando la pieza deja ver el fondo
 vec3 f=pieza(p);
 if(uAire>1.){float s=uLuz.w*sombra(p-uBarra.xy,uBarra.zw,uAire*.27,uAire*.35)+uLuz.z*(1.-smoothstep(.4,1.4,abs(f.z-.5)));
 o.a=min(s,.8)*smoothstep(0.,uAire*.6,min(p.y,uTam.y-p.y))*smoothstep(0.,uAire*.3,min(p.x,uTam.x-p.x));}
 // 2. la pieza
 float c=1.-smoothstep(-e,e,f.z);
 if(c>0.){
  float a=mix(uAlfa.y,uAlfa.x,centro(max(-f.z,0.),uRadio));vec3 b=cristal(p,f,uRadio);
  if(uLetras>.5){float t=letra(p);b=mix(b,uTinta,t);a=mix(a,1.,t);}
  o=vec4(b*a,a)*c+o*(1.-c);}
 // 3. la lente: en reposo marca dónde estás, y al tocar crece y amplía la letra
 if(uMarca.w>.01){
  vec2 a=vec2(uMarca.x,uBarra.y),q=p-a,h=uMarca.yz;f=capsula(q,h);
  o=encima(o,vec3(0.),(.13+.09*uSube)*uMarca.w*sombra(q,h,3.+2.*uSube,2.5+1.5*uSube)*(1.-smoothstep(2.,9.+5.*uSube,f.z)));
  c=(1.-smoothstep(-e,e,f.z))*uMarca.w;
  if(c>0.){
   float w=-f.z,r=h.y,v=curva(w,r*.6);vec2 b=-f.xy*v*r*.62;
   vec3 m=v>.01?vec3(escena(p+b*.92).r,escena(p+b).g,escena(p+b*1.08).b):escena(p);
   m=mix(m,uBrillo.rgb,uBrillo.a*(1.-.45*v));
   if(uLetras>.5)m=mix(m,uAcento,letra(a+(q-f.xy*curva(w,12.)*10.*uSube)/(1.+.16*uSube)));
   o=encima(o,alumbra(m,f),c);}}
 gl_FragColor=o;}`;

/* ---------- WebGL ---------- */
const HOJA = 0, SUAVE = 1, TEXTO = 2, FONDO = 3;

function compila(gl, tipo, texto) {
  const s = gl.createShader(tipo);
  gl.shaderSource(s, texto); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s) || "shader");
  return s;
}
function programa(gl) {
  const p = gl.createProgram();
  gl.attachShader(p, compila(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(p, compila(gl, gl.FRAGMENT_SHADER, FS));
  gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error("programa");
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return p;
}
function motor(gl) {
  const p = programa(gl), sitio = {}, U = n => n in sitio ? sitio[n] : sitio[n] = gl.getUniformLocation(p, n);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  ["uHoja", "uSuave", "uTexto", "uFondo"].forEach((n, i) => {
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(U(n), i);
  });
  return {
    // sube el lienzo a la tarjeta gráfica y lo vacía: no se guardan dos copias
    sube(i, lienzo) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, lienzo);
      lienzo.width = 0;
    },
    dibuja(w, h, datos) {
      gl.viewport(0, 0, w, h);
      for (const n in datos) {
        const v = datos[n];
        if (typeof v === "number") gl.uniform1f(U(n), v); else gl["uniform" + v.length + "fv"](U(n), v);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
}

/* ---------- La foto: copia fondos, letras, íconos y dibujos a un lienzo ---------- */
function lienzo(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}
const invisible = c => !c || /^(transparent|rgba\(\d+, \d+, \d+, 0\))$/.test(c);

function Pintor(x, ox, oy, alto, tinta) {
  function caja(l, t, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    x.beginPath(); x.moveTo(l + r, t);
    x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r);
    x.closePath();
  }
  const letraDe = s => { x.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; x.fillStyle = tinta || s.color; x.textBaseline = "middle"; };
  const pon = (t, b) => x.fillText(t, b.left - ox, b.top - oy + b.height / 2 + 1);

  function texto(n) {
    if (!n.data.trim()) return;
    const r = document.createRange(); r.selectNodeContents(n);
    const bs = r.getClientRects();
    if (!bs.length || bs[bs.length - 1].bottom < oy || bs[0].top > oy + alto) return;
    letraDe(getComputedStyle(n.parentElement));
    if (bs.length === 1) return pon(n.data.trim(), bs[0]);
    // varios renglones: se juntan las palabras que caen a la misma altura
    let fila = null;
    for (const m of n.data.matchAll(/\S+/g)) {
      r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
      const b = r.getClientRects()[0];
      if (!b) continue;
      if (fila && Math.abs(fila.b.top - b.top) < 3) { fila.t += " " + m[0]; continue; }
      if (fila) pon(fila.t, fila.b);
      fila = {t: m[0], b};
    }
    if (fila) pon(fila.t, fila.b);
  }
  // lo escrito en un campo no es texto de la página: se toma de su valor
  function campo(e, b, s) {
    const lista = e.tagName === "SELECT", v = lista ? (e.selectedOptions[0] || {}).text : e.value || e.placeholder;
    if (!v || e.type === "file") return;
    letraDe(s);
    const px = parseFloat(s.fontSize) || 16, paso = parseFloat(s.lineHeight) || px * 1.45, izq = b.left + (parseFloat(s.paddingLeft) || 12);
    if (e.tagName !== "TEXTAREA") return pon(v, {left: izq, top: b.top, height: b.height});
    x.save(); caja(b.left - ox, b.top - oy, b.width, b.height, 0); x.clip();
    let y = b.top + (parseFloat(s.paddingTop) || 10) - e.scrollTop;
    const ancho = b.right - izq * 2 + b.left;
    for (const linea of v.split("\n")) {
      let t = "";
      for (const p of linea.split(" ")) {
        if (t && x.measureText(t + " " + p).width > ancho) { pon(t, {left: izq, top: y, height: paso}); y += paso; t = p; }
        else t = t ? t + " " + p : p;
      }
      pon(t, {left: izq, top: y, height: paso}); y += paso;
    }
    x.restore();
  }
  // linea: el ícono lleva contorno, también en sus partes rellenas
  function trazos(e, linea) {
    const cierra = (lleno, d) => { if (lleno) d ? x.fill(d) : x.fill(); if (!lleno || linea) d ? x.stroke(d) : x.stroke(); };
    const num = (n, k) => +n.getAttribute(k) || 0;
    for (const n of e.children) {
      const f = n.getAttribute("fill"), lleno = f && f !== "none";
      if (n.tagName === "g") { trazos(n, linea); continue; }
      if (!/^(path|circle|rect)$/.test(n.tagName)) continue;
      x.fillStyle = tinta || (lleno && f !== "currentColor" ? f : x.strokeStyle);
      if (n.tagName === "path") { cierra(lleno, new Path2D(n.getAttribute("d"))); continue; }
      if (n.tagName === "circle") { x.beginPath(); x.arc(num(n, "cx"), num(n, "cy"), num(n, "r"), 0, 7); }
      else caja(num(n, "x"), num(n, "y"), num(n, "width"), num(n, "height"), num(n, "rx"));
      cierra(lleno);
    }
  }
  function icono(e, b, s) {
    const v = (e.getAttribute("viewBox") || "0 0 24 24").split(/[ ,]+/).map(Number);
    x.save(); x.translate(b.left - ox, b.top - oy); x.scale(b.width / v[2], b.height / v[3]); x.translate(-v[0], -v[1]);
    x.strokeStyle = tinta || s.color; x.lineWidth = parseFloat(e.getAttribute("stroke-width")) || 2; x.lineCap = x.lineJoin = "round";
    trazos(e, !/^(none|)$/.test(e.getAttribute("stroke") || "")); x.restore();
  }
  function relleno(b, s) {
    const radio = parseFloat(s.borderTopLeftRadius) * (/%/.test(s.borderTopLeftRadius) ? b.width / 100 : 1) || 0;
    const l = b.left - ox, t = b.top - oy;
    if (!invisible(s.backgroundColor)) { x.fillStyle = s.backgroundColor; caja(l, t, b.width, b.height, radio); x.fill(); }
    // de un degradado basta el color del centro
    const g = /gradient/.test(s.backgroundImage || "") && s.backgroundImage.match(/rgba?\([^)]+\)/g);
    if (g) { x.fillStyle = g[g.length >> 1]; caja(l, t, b.width, b.height, radio); x.fill(); }
    const borde = parseFloat(s.borderBottomWidth) || 0;
    if (!borde || invisible(s.borderBottomColor)) return;
    x.strokeStyle = s.borderBottomColor; x.lineWidth = borde;
    if (parseFloat(s.borderTopWidth)) { caja(l + borde / 2, t + borde / 2, b.width - borde, b.height - borde, radio); x.stroke(); }
    else { x.beginPath(); x.moveTo(l, t + b.height); x.lineTo(l + b.width, t + b.height); x.stroke(); }
  }
  return function ver(n) {
    if (n.nodeType === 3) return texto(n);
    if (n.nodeType !== 1 || n.matches(NO_FOTO)) return;
    const b = n.getBoundingClientRect();
    if (b.width < 2 || b.height < 2 || b.bottom < oy || b.top > oy + alto) return;
    const s = getComputedStyle(n);
    if (s.visibility === "hidden" || s.opacity === "0") return;
    if (n.tagName === "svg") return icono(n, b, s);
    if (n.tagName === "CANVAS") { if (!tinta && n.width) x.drawImage(n, b.left - ox, b.top - oy, b.width, b.height); return; }
    if (!tinta) relleno(b, s);
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName)) return campo(n, b, s);
    if (n.tagName === "IMG") { if (n.complete && n.naturalWidth) x.drawImage(n, b.left - ox, b.top - oy, b.width, b.height); return; }
    n.childNodes.forEach(ver);
  };
}
// la borrosa sale de achicarla a la mitad tres veces: se paga una vez por foto, no en cada cuadro
function borrosa(c) {
  let a = c;
  for (let i = 0; i < 3; i++) {
    const b = lienzo(a.width / 2, a.height / 2), x = b.getContext("2d");
    x.imageSmoothingQuality = "high"; x.drawImage(a, 0, 0, b.width, b.height);
    if (a !== c) a.width = 0;
    a = b;
  }
  return a;
}
// el fondo fijo de la app (.bgfx): color, cuadrícula de 22 px y manchas suaves
// marcada: cuánto se nota la cuadrícula; en las piezas sueltas va más, para que se vea doblada en la orilla
function fondoFijo(m, tono, marcada = 1) {
  const c = lienzo(m.w, m.h * 2), x = c.getContext("2d"), W = innerWidth, H = innerHeight;
  const base = getComputedStyle(document.body).backgroundColor;
  for (const abajo of [0, 1]) {
    x.save(); x.beginPath(); x.rect(0, abajo * m.h, m.w, m.h); x.clip();
    x.translate(-m.x, abajo * m.h - m.y);
    x.fillStyle = invisible(base) ? "#888" : base; x.fillRect(m.x, m.y, m.w, m.h);
    for (const [rx, ry, cx, cy, color, a] of tono.manchas) {
      x.save(); x.translate(cx * W, cy * H); x.scale(rx * W, ry * H);
      const g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(${color},${a})`); g.addColorStop(.7, `rgba(${color},0)`);
      x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore();
    }
    x.fillStyle = `rgba(${tono.red},${tono.linea * marcada})`;
    if (marcada && !abajo) {
      for (let y = Math.ceil(m.y / 22) * 22; y < m.y + m.h; y += 22) x.fillRect(m.x, y, m.w, 1);
      for (let q = Math.ceil(m.x / 22) * 22; q < m.x + m.w; q += 22) x.fillRect(q, m.y, 1, m.h);
    }
    x.restore();
  }
  return c;
}

/* ---------- Estado, todo en un objeto ---------- */
const resorte = (x = 0) => ({x, v: 0, meta: x});
const E = {
  barra: null, taller: null, piezas: new Map(), hechas: {}, tono: TONO.claro, punto: 2, tira: {y: 0, h: 1}, hoja: null,
  raf: 0, antes: 0, sucia: false, foto: false, reloj: 0, ultimaFoto: 0, dedo: null,
  apagado: "", quieto: false, perdidas: 0, ultimo: 0, ritmo: [], puesto: false, oculta: 0,
  cuenta: {dibujos: 0, piezas: 0, fotos: 0, msFoto: 0, mb: 0}
};
const barra = () => document.getElementById("tabbar");
const menos = matchMedia("(prefers-reduced-motion: reduce)"), solido = matchMedia("(prefers-reduced-transparency: reduce)");
const oscuro = matchMedia("(prefers-color-scheme: dark)");
const cristalSi = () => typeof AJ === "undefined" || AJ.glass !== false;
const conviene = () => cristalSi() && !E.apagado && !menos.matches && !solido.matches && !document.body.classList.contains("v-mech") && !document.hidden;

function mueve(s, T, z, dt, fin) {
  const w = 6.2832 / T, n = Math.ceil(dt / .004), h = dt / n;
  for (let i = 0; i < n; i++) { s.v += (w * w * (s.meta - s.x) - 2 * z * w * s.v) * h; s.x += s.v * h; }
  if (Math.abs(s.meta - s.x) > fin || Math.abs(s.v) > fin * 20) return true;
  s.x = s.meta; s.v = 0; return false;
}
function tarjeta() {
  const cv = lienzo(2, 2), gl = cv.getContext("webgl", {alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true});
  if (!gl) throw Error("sin WebGL");
  cv.addEventListener("webglcontextlost", () => {
    if (!E.barra || (E.barra.cv !== cv && E.taller.cv !== cv)) return;
    vidSuelta(); if (++E.perdidas > 1) E.apagado = "perdido"; else setTimeout(vidSync, 500);
  });
  return {cv, gl, motor: motor(gl)};
}

/* ---------- Una pieza: la barra o un deslizador ---------- */
function Pieza(el, aire) {
  return {el, aire, cv: null, m: null, firma: "", alza: 0, x: resorte(), ancho: resorte(), sube: resorte(), ver: resorte(), estira: resorte()};
}
// deja una pieza en su lugar final, sin animar
function asienta(p) {
  p.sube.meta = p.estira.meta = 0; p.el.classList.remove("vid-alza");
  for (const s of [p.x, p.ancho, p.sube, p.ver, p.estira]) { s.x = s.meta; s.v = 0; }
}
function mide(p) {
  const r = p.el.getBoundingClientRect(), a = p.aire;
  p.m = {x: r.left - a, y: r.top - a, w: r.width + a * 2, h: r.height + a * 2, bw: r.width, bh: r.height,
    botones: [...p.el.querySelectorAll("button")].filter(b => !b.hidden).map(b => { const q = b.getBoundingClientRect(); return {x: q.left - r.left + a + q.width / 2, w: q.width, b}; })};
}
const actual = p => p.m.botones.findIndex(b => b.b.matches('[aria-current="page"],[aria-pressed="true"],[aria-selected="true"]'));
function marca(p, i, yaMismo) {
  const b = p.m.botones[i]; p.ver.meta = b ? 1 : 0; if (!b) return;
  if (p.ver.x < .05 || yaMismo) { p.x.x = b.x; p.ancho.x = b.w; p.x.v = 0; }
  p.x.meta = b.x; p.ancho.meta = b.w;
  if (yaMismo) p.ver.x = 1;
}
function datos(p) {
  const m = p.m, t = E.tono, sube = Math.max(0, Math.min(1, p.sube.x)), est = Math.max(-.16, Math.min(.16, p.estira.x)), crece = p === E.barra ? 5 : 3;
  const dentro = p.m.botones.length ? Math.max(2, (m.bh - p.m.botones[0].b.offsetHeight) / 2) : 0;
  return {
    uTam: [m.w, m.h], uPunto: E.punto, uAire: p.aire, uRadio: p.radio || m.bh / 2 + sube * 1.2, uAlfa: p === E.barra ? [1, 1] : t.alfa,
    uBarra: [m.w / 2, m.h / 2, m.bw / 2 + sube * 2, m.bh / 2 + sube * 1.2],
    uTinte: t.tinte, uOrilla: t.orilla, uTinta: t.letra, uAcento: t.lente, uBrillo: t.marca, uLuz: t.luz,
    uMarca: [p.x.x, (p.ancho.x / 2 + crece * sube) * (1 + est), (m.bh / 2 - dentro + (dentro + crece - 1) * sube) * (1 - est * .8), p.ver.x],
    uSube: sube, uLetras: sube > .004 ? 1 : 0
  };
}
function letras(p) {
  const r = p.el.getBoundingClientRect(), c = lienzo(r.width * E.punto, r.height * E.punto), x = c.getContext("2d");
  x.scale(E.punto, E.punto);
  p.el.childNodes.forEach(Pintor(x, r.left, r.top, r.height, "#fff"));
  (p === E.barra ? p : E.taller).motor.sube(TEXTO, c);
}

/* ---------- El taller: un solo WebGL que dibuja todas las piezas ---------- */
function enTaller(p, red) {
  const T = E.taller, w = Math.round(p.m.w * E.punto), h = Math.round(p.m.h * E.punto);
  if (T.cv.width !== w || T.cv.height !== h) { T.cv.width = w; T.cv.height = h; }
  if (T.fondo !== p.firma) { T.motor.sube(FONDO, fondoFijo(p.m, E.tono, red ? 3 : 0)); T.fondo = p.firma; }
  T.motor.dibuja(w, h, datos(p)); E.cuenta.piezas++;
  return T.cv;
}
const cabe = (cv, p) => { cv.style.width = p.m.w + "px"; cv.style.height = p.m.h + "px"; };
// quieta: se copia una vez a su propio lienzo y ahí se queda
function pintaPieza(p) {
  const T = E.taller, {width: w, height: h} = enTaller(p, true);
  if (p.cv.width !== w || p.cv.height !== h) { p.cv.width = w; p.cv.height = h; cabe(p.cv, p); }
  const c = p.cv.getContext("2d");
  c.clearRect(0, 0, w, h); c.drawImage(T.cv, 0, 0); p.cv.style.visibility = "";
  if (T.p === p) { T.p = null; T.cv.remove(); }
}
// en movimiento: el lienzo del taller se pone en su lugar. Copiar en cada cuadro era lo caro
function pintaViva(p) {
  const T = E.taller; enTaller(p, true); T.p = p;
  if (T.cv.parentNode !== p.el) { p.el.prepend(T.cv); p.cv.style.visibility = "hidden"; cabe(T.cv, p); }
}
const claveDe = el => { const b = el.querySelector("[data-m],[data-p]"); return b ? b.dataset.m || b.dataset.p : el; };
// acomoda un deslizador. Si la app volvió a escribir su HTML, el lienzo se pasa al nuevo sin dibujarlo otra vez
function acomoda(el) {
  const k = claveDe(el), nueva = !E.piezas.has(k), p = E.piezas.get(k) || Pieza(el, AIRE);
  if (nueva) { p.cv = lienzo(1, 1); p.cv.className = "vidrio"; p.cv.setAttribute("aria-hidden", "true"); E.piezas.set(k, p); }
  p.el = el; if (p.cv.parentNode !== el) el.prepend(p.cv);
  mide(p);
  const firma = [p.m.bw | 0, p.m.bh | 0, p.m.x % 22 | 0, (p.m.y + scrollY) % 22 | 0, E.tono === TONO.oscuro, el.className.includes("est")].join(), i = actual(p);
  if (E.dedo && E.dedo.p === p) return k;
  const movida = p.i !== i, ya = nueva || E.quieto, cambio = firma !== p.firma; p.i = i; p.firma = firma; marca(p, i, ya);
  if (ya ? movida || cambio : cambio && !movida) pintaPieza(p);
  if (movida && !ya) pide();
  return k;
}

/* ---------- Imágenes hechas una vez para campos, botones y burbujas ---------- */
function imagen(caja, red, radio) {
  const p = Pieza(null, 0); p.radio = radio;
  p.m = {x: caja.x, y: caja.y, w: caja.w, h: caja.h, bw: caja.w, bh: caja.h, botones: []}; p.firma = "imagen" + E.tono.orilla + caja.x + "," + caja.y + "," + caja.w;
  const cv = enTaller(p, red), c = lienzo(cv.width, cv.height);
  c.getContext("2d").drawImage(cv, 0, 0);
  return `url(${c.toDataURL()})`;
}
function imagenes() {
  const s = document.body.style;
  if (E.hechas.tono !== E.tono) { E.hechas = {tono: E.tono}; s.setProperty("--vid-pieza", imagen({x: 0, y: 0, w: 80, h: 80}, false, 32)); }
  // las dos redondas llevan la cuadrícula de su lugar; se rehacen solo si cambia la pantalla, nunca al escribir ni al contar
  const firma = innerWidth + "x" + innerHeight;
  for (const [n, q] of [["burbuja", "#cbub"], ["deshacer", "#undo svg"]]) {
    if (E.hechas[n] === firma) continue;
    const r = document.querySelector(q).getBoundingClientRect(); if (!r.width) continue;
    E.hechas[n] = firma; s.setProperty("--vid-" + n, imagen({x: r.left, y: r.top, w: r.width, h: r.height}, true, r.width / 2));
  }
}

/* ---------- La barra ---------- */
function tomaFoto() {
  const t0 = performance.now(), {m, motor, cv} = E.barra; E.foto = false; E.ultimaFoto = t0;
  E.hoja = E.quieto ? null : document.querySelector(".view.active .page");
  if (!E.hoja) {   // en Conteo no pasa nada por detrás, y quieto no se sigue: basta el fondo
    E.tira = {y: 0, h: 1}; motor.sube(HOJA, lienzo(1, 1)); motor.sube(SUAVE, lienzo(1, 1));
  } else {
    const todo = Math.max(document.documentElement.scrollHeight, innerHeight), de = Math.max(0, Math.min(m.y, todo - m.h));
    const h = Math.min(todo + MARGEN - de, FOTO_MAX), y = Math.max(de, Math.min(todo + MARGEN - h, scrollY + m.y - (h - m.h) / 2));
    const k = Math.min(E.punto, FOTO_PUNTO), c = lienzo(m.w * k, h * k), x = c.getContext("2d");
    E.tira = {y, h}; x.scale(k, k);
    E.hoja.childNodes.forEach(Pintor(x, m.x, y - scrollY, h));
    const s = borrosa(c);
    E.cuenta.mb = (c.width * c.height * 1.02 + cv.width * cv.height * 3) * 4 / 1048576;
    motor.sube(HOJA, c); motor.sube(SUAVE, s);
  }
  E.cuenta.fotos++; E.cuenta.msFoto = performance.now() - t0;
}
const seAcabo = () => { const m = E.barra.m, a = scrollY + m.y, t = E.tira; return a < t.y - 2 && t.y > m.y || a + m.h > t.y + t.h + 2 && t.y + t.h < document.documentElement.scrollHeight - 2; };
function pintaBarra() {
  const p = E.barra, m = p.m;
  if (E.hoja && (E.foto || seAcabo())) tomaFoto();
  p.motor.dibuja(p.cv.width, p.cv.height, Object.assign(datos(p), {uTira: [0, E.hoja ? m.y + scrollY - E.tira.y : 0, m.w, E.hoja ? E.tira.h : m.h]}));
  E.cuenta.dibujos++; E.sucia = false;
}

/* ---------- Movimiento ---------- */
// uno de cada tres cuadros tarde mientras se mueve. Se compara con el ritmo del propio teléfono: en bajo consumo todo va
// parejo a 30 por segundo, y eso no es ir lento
function vaLento(t) {
  const d = t - E.ultimo, R = E.ritmo; E.ultimo = t;
  if (d > 120 || R.push(d) < 60) return false;
  R.sort((a, b) => a - b); E.ritmo = [];
  const tarde = 1.45 * Math.max(16.7, Math.min(34, R[12]));
  return R.filter(x => x > tarde).length > 20;
}
// deja de animar y de seguir el contenido, pero el vidrio se queda en todos lados. Dura hasta volver a abrir la app
function aquieta() {
  E.quieto = true; E.dedo = null; asienta(E.barra);
  for (const p of E.piezas.values()) { asienta(p); p.i = -2; }
  vidSync();
}
// cualquier error quita el vidrio: nunca puede dejar a nadie sin controles
function falla(e) { E.apagado = "error"; vidSuelta(); console.warn("Vidrio apagado:", e.message); }
function cuadro(t) { E.raf = 0; if (E.barra) try { avanza(t); } catch (e) { falla(e); } }
function vive(p, t, dt) {
  const con = E.dedo && E.dedo.p === p;
  if (!con && p.sube.meta && Math.abs(p.x.x - p.x.meta) < 8 && t - p.alza > 220) p.sube.meta = 0;
  p.estira.meta = Math.min(.14, Math.abs(p.x.v) / 5200) * Math.min(1, p.sube.x * 1.2);
  const vivo = [mueve(p.x, con && E.dedo.va ? .2 : .4, .85, dt, .05), mueve(p.ancho, .25, 1, dt, .05), mueve(p.sube, p.sube.meta ? .25 : .36, 1, dt, .002),
    mueve(p.ver, .25, 1, dt, .004), mueve(p.estira, .3, .7, dt, .002)].some(Boolean);
  p.el.classList.toggle("vid-alza", p.sube.x > .004);
  return vivo;
}
function avanza(t) {
  if (!E.quieto && vaLento(t)) return aquieta();
  const dt = Math.min(.034, E.antes ? (t - E.antes) / 1000 : .016); E.antes = t;
  let sigue = !!E.dedo;
  if (vive(E.barra, t, dt)) { sigue = true; E.sucia = true; }
  if (E.sucia) pintaBarra();
  // solo una se mueve a la vez en el lienzo del taller; si cambian varias, las demás pasan directo a su lugar
  for (const p of E.piezas.values()) {
    const va = vive(p, t, dt), T = E.taller, suyo = !T.p || T.p === p;
    if (va && suyo) pintaViva(p); else if (va || T.p === p && !p.sube.meta) { asienta(p); pintaPieza(p); }
    if (T.p === p) sigue = true;
  }
  if (sigue || E.barra.sube.meta) pide(); else E.antes = E.ultimo = 0;
}
const pide = () => { if (!E.raf) E.raf = requestAnimationFrame(cuadro); };

/* ---------- Dedo: solo mueve la lente. Quien cambia las cosas sigue siendo la app ---------- */
const piezaDe = el => !el ? null : el === E.barra.el ? E.barra : E.piezas.get(claveDe(el));
function baja(e) {
  if (!E.barra || E.quieto || e.button || !e.target.closest) return;
  const p = piezaDe(e.target.closest("#tabbar," + DESLIZA)); if (!p) return;
  const T = E.taller;
  try { if (p !== E.barra && T.p && T.p !== p) { asienta(T.p); pintaPieza(T.p); } mide(p); letras(p); } catch (x) { return falla(x); }
  const x = e.clientX - p.m.x, i = p.m.botones.reduce((a, b, k, t) => Math.abs(b.x - x) < Math.abs(t[a].x - x) ? k : a, 0);
  E.dedo = {id: e.pointerId, x, va: false, p}; marca(p, i); p.sube.meta = 1; p.alza = performance.now(); pide();
}
function arrastra(e) {
  if (!E.dedo || !E.barra || e.pointerId !== E.dedo.id) return;
  const p = E.dedo.p, x = e.clientX - p.m.x, t = p.m.botones; if (!E.dedo.va && Math.abs(x - E.dedo.x) < 8) return;
  E.dedo.va = true; p.x.meta = Math.max(t[0].x, Math.min(t[t.length - 1].x, x)); pide();
}
function levanta(e) {
  if (!E.dedo || e.pointerId !== E.dedo.id) return;
  const p = E.dedo.p; E.dedo = null; if (!E.barra) return;
  p.alza = Math.max(p.alza, performance.now() - 160);
  setTimeout(() => { if (!E.barra || E.dedo) return; if (p === E.barra) marca(p, actual(p)); else p.i = -2; vidPiezas(); pide(); }, 0);
}
const desliza = () => { if (E.barra && E.hoja) { E.sucia = true; pide(); } };
const cambiaTam = () => { if (E.barra) vidSync(); };
// al contar no se revisa nada: los botones de las células salen aquí mismo
function toca(e) { if (!E.barra || e.target.closest && e.target.closest(".cell,.undo-cell,.rbigkey,.rside")) return; vidPiezas(); vidFoto(); }
function alOcultar() {
  clearTimeout(E.oculta);
  if (document.hidden) E.oculta = setTimeout(vidSuelta, OCULTA); else vidSync();
}
// un solo juego de escuchas, puestas una vez
function escucha() {
  if (E.puesto) return; E.puesto = true;
  document.addEventListener("pointerdown", baja); document.addEventListener("click", toca); document.addEventListener("input", toca);
  addEventListener("pointermove", arrastra, {passive: true}); addEventListener("pointerup", levanta); addEventListener("pointercancel", levanta);
  addEventListener("scroll", desliza, {passive: true}); addEventListener("resize", cambiaTam);
  document.addEventListener("visibilitychange", alOcultar);
  [menos, solido, oscuro].forEach(q => q.addEventListener && q.addEventListener("change", vidSync));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(cambiaTam);
}

/* ---------- Lo que usa la app ---------- */
function arma() {
  E.barra = Object.assign(Pieza(barra(), MARGEN), tarjeta()); E.barra.cv.id = "vidrio"; E.barra.cv.setAttribute("aria-hidden", "true");
  E.taller = Object.assign(tarjeta(), {p: null}); E.taller.cv.className = "vidrio"; E.taller.motor.sube(HOJA, lienzo(1, 1)); E.taller.motor.sube(SUAVE, lienzo(1, 1));
  barra().before(E.barra.cv); document.body.classList.add("vid");
}
// revisa si toca tener vidrio, lo arma o lo suelta, y lo acomoda a la pantalla de ahora
function vidSync() {
  escucha();
  if (!conviene() || !barra().offsetWidth) { if (!document.hidden) vidSuelta(); return; }
  try {
    const nuevo = !E.barra; if (nuevo) arma();
    const tema = document.documentElement.getAttribute("data-theme"), p = E.barra;
    E.tono = (tema ? tema === "dark" : oscuro.matches) ? TONO.oscuro : TONO.claro; E.punto = Math.min(devicePixelRatio || 1, 2);
    mide(p); p.cv.width = Math.round(p.m.w * E.punto); p.cv.height = Math.round(p.m.h * E.punto);
    p.cv.style.cssText = `left:${p.m.x}px;top:${p.m.y}px;width:${p.m.w}px;height:${p.m.h}px`;
    p.motor.sube(FONDO, fondoFijo(p.m, E.tono)); tomaFoto();
    if (!E.dedo) marca(p, actual(p), nuevo || E.quieto);
    pintaBarra(); vidPiezas(); pide();
  } catch (e) { falla(e); }
}
// revisa los deslizadores que se ven. Solo dibuja los que cambiaron
function vidPiezas() {
  if (!E.barra) return;
  try {
    imagenes();
    const hay = new Set([...document.querySelectorAll(DESLIZA)].filter(el => el.offsetWidth).map(acomoda));
    for (const [k, p] of E.piezas) if (!hay.has(k)) { if (E.taller.p === p) { E.taller.p = null; E.taller.cv.remove(); } p.cv.width = 0; p.cv.remove(); E.piezas.delete(k); }
  } catch (e) { falla(e); }
}
// avisa que cambió lo que pasa bajo la barra. En Conteo no hace nada
function vidFoto() {
  if (!E.barra || !E.hoja || E.reloj) return;
  E.reloj = setTimeout(() => { E.reloj = 0; if (!E.barra || !E.hoja) return; E.foto = E.sucia = true; pide(); }, Math.max(0, E.ultimaFoto + FOTO_CADA - performance.now()));
}
// quita el vidrio y devuelve su memoria. Todo vuelve solo al cristal de siempre
function vidSuelta() {
  cancelAnimationFrame(E.raf); clearTimeout(E.reloj); E.raf = E.reloj = E.antes = 0; E.dedo = E.hoja = null; E.hechas = {};
  document.body.classList.remove("vid"); ["pieza", "burbuja", "deshacer"].forEach(n => document.body.style.removeProperty("--vid-" + n));
  document.querySelectorAll(".vid-alza").forEach(el => el.classList.remove("vid-alza"));
  for (const p of E.piezas.values()) { p.cv.width = 0; p.cv.remove(); }
  E.piezas.clear();
  const {barra: b, taller: t} = E; E.barra = E.taller = null;
  if (b) { b.cv.remove(); t.cv.remove(); }
  [b, t].forEach(q => { const x = q && q.gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); });
}
Object.assign(window, {vidSync, vidPiezas, vidFoto, vidSuelta, vidEstado: E});
})();
