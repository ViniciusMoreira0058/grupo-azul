/* Grupo Azul Hidráulica · site */
(() => {
  "use strict";
  // ===== AJUSTES =====
  const WHATS = "5516992463857";
  // Fotos das obras: coloque os arquivos em site/obras/ e liste aqui. Sem fotos, a seção fica escondida.
  const OBRAS = [
    // { foto: "obras/casa-franca.jpg", titulo: "Residência alto padrão", local: "Franca-SP · Manifold + PEX" },
  ];
  // ====================

  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const REDUZ = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wa = txt => `https://wa.me/${WHATS}${txt ? "?text=" + encodeURIComponent(txt) : ""}`;
  const MSG_PADRAO = "Olá, Grupo Azul! Vim pelo site e gostaria de um orçamento.";
  ["#waFloat", "#waDirect", "#waFoot"].forEach(s => { const a = $(s); if (a) a.href = wa(MSG_PADRAO) });
  $("#ano").textContent = new Date().getFullYear();

  /* ---------- navegação ---------- */
  const nav = $("#nav");
  const onScrollNav = () => nav.classList.toggle("solid", scrollY > innerHeight * 3.2);
  addEventListener("scroll", onScrollNav, { passive: true }); onScrollNav();

  /* ---------- revelar ao rolar ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target) } }), { threshold: .18, rootMargin: "0px 0px -6% 0px" });
  const observar = () => $$(".reveal:not(.in), .mf-art:not(.in)").forEach(el => io.observe(el));

  /* ---------- parede: arrastar para abrir ---------- */
  const wv = $("#wallView"), wr = $("#wallRange");
  const setWall = v => wv.style.setProperty("--p", v + "%");
  wr.addEventListener("input", () => setWall(wr.value)); setWall(wr.value);
  // dica: a parede abre sozinha uma vez quando aparece
  if (!REDUZ) {
    const wio = new IntersectionObserver(es => { if (es[0].isIntersecting) { wio.disconnect(); let t0 = null; const anim = t => { t0 ??= t; const k = Math.min(1, (t - t0) / 1600), e = .5 - Math.cos(k * Math.PI) / 2; const v = 100 - e * 72; setWall(v); wr.value = v; if (k < 1) requestAnimationFrame(anim) }; requestAnimationFrame(anim) } }, { threshold: .5 });
    wio.observe(wv);
  }

  /* ---------- manifold (desenho) ---------- */
  (() => {
    const svg = $("#mfSvg"); if (!svg) return; const gL = svg.querySelector(".mf-lines"), gT = svg.querySelector(".mf-labels");
    const pts = [["CHUVEIRO", 1], ["LAVATÓRIO", 0], ["BACIA", 0], ["CHUVEIRO 2", 1], ["COZINHA", 0], ["BANHEIRA", 1], ["LAVANDERIA", 0], ["JARDIM", 0]];
    const NS = "http://www.w3.org/2000/svg";
    pts.forEach(([nome, quente], i) => {
      const x = 75 + i * 52.8, top = i % 2 ? 190 : 104;
      const p = document.createElementNS(NS, "path");
      const d = `M${x} 370 V${top + 40} q0 -24 ${i < 4 ? -14 : 14} -32 V${top}`;
      p.setAttribute("d", d); p.setAttribute("stroke", quente ? "#e2523b" : "#5AAEE6");
      gL.appendChild(p); const len = Math.ceil(p.getTotalLength()); p.style.setProperty("--len", len); p.style.transitionDelay = (i * .09) + "s";
      const c = document.createElementNS(NS, "circle"); const ex = x + (i < 4 ? -14 : 14); c.setAttribute("cx", ex); c.setAttribute("cy", top); c.setAttribute("r", 6); c.setAttribute("fill", "#e9f3fc"); gL.appendChild(c);
      const t = document.createElementNS(NS, "text"); t.setAttribute("x", ex - 4); t.setAttribute("y", top - 14); t.setAttribute("transform", `rotate(-38 ${ex - 4} ${top - 14})`); t.textContent = nome; t.style.transitionDelay = (1 + i * .08) + "s"; gT.appendChild(t);
    });
  })();

  /* ---------- obras ---------- */
  (() => {
    const g = $("#worksGrid");
    if (!OBRAS.length) { $("#obras").remove(); const l = $('.nav-links a[href="#obras"]'); if (l) l.remove(); return }
    g.innerHTML = OBRAS.map((o, i) => `<figure class="work reveal" data-i="${i}"><img src="${o.foto}" alt="${esc(o.titulo || "Obra do Grupo Azul")}" loading="lazy"><figcaption>${esc(o.titulo || "")}<small>${esc(o.local || "")}</small></figcaption></figure>`).join("");
    g.addEventListener("click", e => { const f = e.target.closest(".work"); if (!f) return; const o = OBRAS[+f.dataset.i]; const lb = document.createElement("div"); lb.className = "lightbox"; lb.innerHTML = `<img src="${o.foto}" alt="">`; lb.onclick = () => lb.remove(); document.body.appendChild(lb) });
  })();
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])) }
  observar();

  /* ---------- assistente ---------- */
  const SERVICOS = ["Instalação hidráulica completa", "Sistema Manifold", "Tubulação PEX", "Esgoto", "Teste de estanqueidade", "Steel Frame", "Outro"];
  const PASSOS = [
    { k: "Serviço", q: "Olá! Sou o assistente do Grupo Azul. Qual serviço você precisa?", opts: SERVICOS },
    { k: "Tipo de obra", q: "É para que tipo de obra?", opts: ["Casa nova", "Reforma", "Piscina", "Comercial", "Outro"] },
    { k: "Tipo de piscina", q: "Qual o tipo da piscina?", opts: ["Alvenaria", "Vinil", "Fibra", "Ainda não sei"], se: r => r["Tipo de obra"] === "Piscina" },
    { k: "Fase da obra", q: "Em que fase está a obra?", opts: ["Ainda no projeto", "Fundação ou estrutura", "Paredes levantadas", "Acabamento", "Obra pronta (manutenção)"] },
    { k: "Cidade", q: "Em qual cidade fica a obra?", input: "Ex.: Franca-SP" },
    { k: "Tamanho", q: r => r["Tipo de obra"] === "Piscina" ? "Qual o tamanho aproximado da piscina?" : "Qual o tamanho aproximado da obra?", opts: r => r["Tipo de obra"] === "Piscina" ? ["Até 20 m²", "20 a 40 m²", "Mais de 40 m²", "Não sei ainda"] : ["Até 150 m²", "150 a 300 m²", "300 a 500 m²", "Mais de 500 m²", "Não sei ainda"] },
    { k: "Urgência", q: "Para quando você precisa?", opts: ["Urgente", "Este mês", "Nos próximos 3 meses", "Só pesquisando por enquanto"] },
    { k: "Nome", q: "Para finalizar, qual o seu nome?", input: "Seu nome" },
  ];
  const box = $("#assist"), body = $("#assistBody"), foot = $("#assistFoot");
  let resp = {}, passo = 0, ultimoFoco = null;
  const val = (v, r) => typeof v === "function" ? v(r) : v;
  const fala = (txt, cls = "bot") => { const d = document.createElement("div"); d.className = "msg " + cls; d.textContent = txt; body.appendChild(d); body.scrollTop = body.scrollHeight; return d };
  function abrir(svc) {
    ultimoFoco = document.activeElement; resp = {}; passo = 0; body.innerHTML = ""; box.hidden = false; document.body.style.overflow = "hidden";
    if (svc) { fala(PASSOS[0].q); fala(svc, "me"); resp[PASSOS[0].k] = svc; passo = 1 }
    perguntar();
  }
  function fechar() { box.hidden = true; document.body.style.overflow = ""; if (ultimoFoco) ultimoFoco.focus() }
  function perguntar() {
    while (passo < PASSOS.length && PASSOS[passo].se && !PASSOS[passo].se(resp)) passo++;
    if (passo >= PASSOS.length) return final();
    const p = PASSOS[passo];
    setTimeout(() => {
      fala(val(p.q, resp)); foot.innerHTML = "";
      if (p.input) {
        foot.innerHTML = `<input class="assist-in" id="aIn" placeholder="${esc(p.input)}" autocomplete="${p.k === "Nome" ? "name" : "address-level2"}"><button class="btn btn-primary" id="aOk">Enviar</button>`;
        const inp = $("#aIn"), ok = () => { const v = inp.value.trim().replace(/\s+/g, " "); if (v.length < 2) { inp.focus(); return } responder(v.slice(0, 80)) };
        $("#aOk").onclick = ok; inp.onkeydown = e => { if (e.key === "Enter") ok() }; inp.focus();
      } else {
        val(p.opts, resp).forEach(o => { const b = document.createElement("button"); b.className = "chip"; b.textContent = o; b.onclick = () => responder(o); foot.appendChild(b) });
        const f = foot.querySelector(".chip"); if (f) f.focus({ preventScroll: true });
      }
    }, body.childElementCount ? 280 : 60);
  }
  function responder(v) { fala(v, "me"); resp[PASSOS[passo].k] = v; passo++; foot.innerHTML = ""; perguntar() }
  function texto() {
    const linhas = PASSOS.filter(p => p.k !== "Nome" && resp[p.k]).map(p => `• ${p.k}: ${resp[p.k]}`);
    return `Olá, Grupo Azul! Vim pelo site e quero um orçamento.\n\n${linhas.join("\n")}\n\nMeu nome: ${resp.Nome}`;
  }
  function final() {
    setTimeout(() => {
      fala(`Obrigado, ${resp.Nome.split(" ")[0]}! Já deixei a mensagem pronta. É só tocar em "Abrir WhatsApp" e enviar. A equipe te responde com o orçamento.`);
      fala(texto(), "sum");
      foot.innerHTML = `<a class="btn btn-primary" id="aWa" href="${wa(texto())}" target="_blank" rel="noopener" style="flex:1">Abrir WhatsApp</a><button class="chip" id="aDe">Recomeçar</button><p class="assist-note">O assistente não informa preços nem prazos. Isso fica com a equipe do Grupo Azul.</p>`;
      $("#aDe").onclick = () => abrir(); $("#aWa").focus({ preventScroll: true });
    }, 280);
  }
  $$("[data-assist]").forEach(b => b.addEventListener("click", () => abrir(b.dataset.svc)));
  $("#assistClose").onclick = fechar;
  box.addEventListener("click", e => { if (e.target === box) fechar() });
  addEventListener("keydown", e => { if (e.key === "Escape" && !box.hidden) fechar() });

  /* ---------- ABERTURA: superfície → mergulho → estrutura ---------- */
  const sec = $(".dive"), cv = $("#diveCanvas"), cx = cv.getContext("2d");
  const L = [".l1", ".l2", ".l3", ".l4"].map(s => $(s));
  const depthNum = $("#depthNum"), depthBar = $("#depthBar");
  let W = 0, H = 0, DPR = 1, P = 0, Ps = 0, vis = true;
  const off = document.createElement("canvas"), oc = off.getContext("2d"); let img = null, OW = 0, OH = 0;
  function tam() {
    DPR = Math.min(devicePixelRatio || 1, 1.6); W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    OW = Math.max(96, Math.round(W / 9)); OH = Math.max(64, Math.round(H / 9)); if (OW * OH > 26000) { const k = Math.sqrt(26000 / (OW * OH)); OW = Math.round(OW * k); OH = Math.round(OH * k) }
    off.width = OW; off.height = OH; img = oc.createImageData(OW, OH);
  }
  addEventListener("resize", tam); tam();
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }, lerp = (a, b, t) => a + (b - a) * t;
  function progresso() { const r = sec.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight)) }

  // cáusticas (reflexos de luz no fundo da piscina), calculadas em baixa resolução
  function causticas(t, brilho, escala) {
    const d = img.data, TAU = 6.2831853, inten = .005;
    for (let y = 0; y < OH; y++) for (let x = 0; x < OW; x++) {
      let px = ((x / OW) * escala * (OW / OH)) * TAU % TAU - 250, py = ((y / OH) * escala) * TAU % TAU - 250;
      let ix = px, iy = py, c = 1;
      for (let n = 0; n < 4; n++) {
        const tt = t * (1 - 3.5 / (n + 1));
        const nx = px + Math.cos(tt - ix) + Math.sin(tt + iy), ny = py + Math.sin(tt - iy) + Math.cos(tt + ix); ix = nx; iy = ny;
        c += 1 / Math.hypot(px / (Math.sin(ix + tt) / inten), py / (Math.cos(iy + tt) / inten));
      }
      c /= 4; c = 1.17 - Math.pow(c, 1.4); let v = Math.pow(Math.abs(c), 8);
      const i = (y * OW + x) * 4; v = Math.min(1, v * brilho);
      d[i] = 210; d[i + 1] = 245; d[i + 2] = 255; d[i + 3] = v * 255;
    }
    oc.putImageData(img, 0, 0);
  }

  // rede de tubos em perspectiva isométrica (gerada uma vez)
  const TUBOS = (() => {
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const out = [];
    for (let i = 0; i < 12; i++) {
      const x0 = -3.3 + i * .6, quente = i % 2 === 1, sinal = i < 6 ? -1 : 1;
      const pts = [[x0, 0, 0], [x0, 0, .35 + (i % 3) * .12]];
      const ly = -(1.2 + rnd() * 2.6); pts.push([x0, ly, pts[1][2]]);
      const lx = x0 + sinal * (.6 + rnd() * 2.2); pts.push([lx, ly, pts[1][2]]);
      pts.push([lx, ly, pts[1][2] + .8 + rnd() * 1.6]);
      out.push({ pts, quente });
    }
    out.push({ pts: [[4.2, 1.8, 0], [4.2, 0, 0], [-3.6, 0, 0]], quente: false, tronco: true });
    return out;
  })();
  function iso(p, u, ox, oy) { return [ox + (p[0] - p[1]) * u * .866, oy + (p[0] + p[1]) * u * .5 - p[2] * u] }
  function tubos(k, alpha, t) {
    const u = W > H ? Math.min(W / 21, H / 11) : Math.min(W / 11.5, H / 12), ox = W / 2 - u * .6, oy = H * (W > H ? .78 : .68);
    cx.save(); cx.globalAlpha = alpha; cx.lineCap = "round"; cx.lineJoin = "round";
    // grade técnica
    cx.strokeStyle = "rgba(90,174,230,.10)"; cx.lineWidth = 1;
    for (let g = -8; g <= 8; g++) { let a = iso([g, -8, 0], u, ox, oy), b = iso([g, 8, 0], u, ox, oy); cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke(); a = iso([-8, g, 0], u, ox, oy); b = iso([8, g, 0], u, ox, oy); cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke() }
    TUBOS.forEach((tb, n) => {
      const kk = clamp(k * 1.25 - (tb.tronco ? 0 : .03 * n)); if (kk <= 0) return;
      const P2 = tb.pts.map(p => iso(p, u, ox, oy)); let tot = 0; const seg = [];
      for (let i = 1; i < P2.length; i++) { const l = Math.hypot(P2[i][0] - P2[i - 1][0], P2[i][1] - P2[i - 1][1]); seg.push(l); tot += l }
      let resta = tot * kk; const caminho = new Path2D(); caminho.moveTo(P2[0][0], P2[0][1]); let fim = P2[0];
      for (let i = 1; i < P2.length && resta > 0; i++) { const f = Math.min(1, resta / seg[i - 1]); fim = [lerp(P2[i - 1][0], P2[i][0], f), lerp(P2[i - 1][1], P2[i][1], f)]; caminho.lineTo(fim[0], fim[1]); resta -= seg[i - 1] }
      const cor = tb.quente ? "226,82,59" : "90,174,230", lw = tb.tronco ? u * .16 : u * .085;
      cx.strokeStyle = `rgba(${cor},.18)`; cx.lineWidth = lw * 3.2; cx.stroke(caminho);
      cx.strokeStyle = `rgb(${cor})`; cx.lineWidth = lw; cx.stroke(caminho);
      cx.strokeStyle = "rgba(255,255,255,.35)"; cx.lineWidth = lw * .28; cx.stroke(caminho);
      if (kk >= 1 && !tb.tronco) { const e = P2[P2.length - 1], pul = .6 + .4 * Math.sin(t * 2 + n); cx.fillStyle = `rgba(${cor},${.25 * pul})`; cx.beginPath(); cx.arc(e[0], e[1], lw * 2.6, 0, 7); cx.fill(); cx.fillStyle = "#e9f3fc"; cx.beginPath(); cx.arc(e[0], e[1], lw * .9, 0, 7); cx.fill() }
    });
    // painel manifold
    const a = iso([-3.7, -.25, .05], u, ox, oy), b = iso([3.7, -.25, .05], u, ox, oy), c2 = iso([3.7, .25, .05], u, ox, oy), d2 = iso([-3.7, .25, .05], u, ox, oy);
    cx.globalAlpha = alpha * sm(.05, .3, k); cx.fillStyle = "#0b1622"; cx.strokeStyle = "#5AAEE6"; cx.lineWidth = 1.5;
    cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.lineTo(c2[0], c2[1]); cx.lineTo(d2[0], d2[1]); cx.closePath(); cx.fill(); cx.stroke();
    cx.restore();
  }

  // bolhas
  const BOLHAS = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: .6 + Math.random() * 2.6, v: .3 + Math.random() * .9, f: Math.random() * 6 }));

  let ultimo = 0;
  function quadro(ts) {
    requestAnimationFrame(quadro);
    if (!vis) return;
    const t = ts / 1000; ultimo = t;
    P = progresso(); Ps += (P - Ps) * (REDUZ ? 1 : .12); const p = Ps;
    // textos
    const faixa = (a, b, f = .05) => sm(a - f, a, p) * (1 - sm(b, b + f, p));
    const ops = [1 - sm(.06, .14, p), faixa(.2, .32), faixa(.47, .6), sm(.76, .84, p)];
    L.forEach((el, i) => { el.style.opacity = ops[i]; el.style.transform = `translateY(${(1 - ops[i]) * (i === 0 ? -30 : 30)}px)` });
    const pct = Math.round(P * 100); depthNum.textContent = pct; depthBar.style.width = pct + "%";

    if (window.__hero3d) return;
    cx.clearRect(0, 0, W, H);
    const A = 1 - sm(.36, .5, p);            // superfície
    const B = sm(.34, .48, p) * (1 - sm(.66, .8, p)); // embaixo d'água
    const C = sm(.58, .7, p);                // estrutura

    if (A > 0) {
      // câmera descendo sobre a piscina
      const z = lerp(1, 7.5, Math.pow(sm(0, .5, p), 1.6));
      cx.save(); cx.globalAlpha = 1; cx.translate(W / 2, H / 2); cx.scale(z, z); cx.translate(-W / 2, -H / 2);
      // deck de pedra
      cx.fillStyle = "#15181c"; cx.fillRect(-W, -H, W * 3, H * 3);
      cx.strokeStyle = "rgba(255,255,255,.035)"; cx.lineWidth = 1;
      const pl = Math.min(W, H) * .085; for (let x = -W; x < W * 2; x += pl) { cx.beginPath(); cx.moveTo(x, -H); cx.lineTo(x, H * 2); cx.stroke() } for (let y = -H; y < H * 2; y += pl) { cx.beginPath(); cx.moveTo(-W, y); cx.lineTo(W * 2, y); cx.stroke() }
      // piscina
      const pw = W > H ? W * .62 : W * .78, ph = W > H ? H * .6 : H * .64, px = (W - pw) / 2, py = (H - ph) / 2, br = Math.min(pw, ph) * .04;
      const halo = cx.createRadialGradient(W / 2, H / 2, Math.min(pw, ph) * .3, W / 2, H / 2, Math.max(pw, ph) * .85); halo.addColorStop(0, "rgba(40,170,230,.35)"); halo.addColorStop(1, "rgba(40,170,230,0)"); cx.fillStyle = halo; cx.fillRect(-W, -H, W * 3, H * 3);
      cx.fillStyle = "#2a2e33"; rr(px - 14, py - 14, pw + 28, ph + 28, br + 10); cx.fill();
      cx.save(); rr(px, py, pw, ph, br); cx.clip();
      const g = cx.createLinearGradient(px, py, px + pw, py + ph); g.addColorStop(0, "#23b3e8"); g.addColorStop(.55, "#1390d0"); g.addColorStop(1, "#0b6db4"); cx.fillStyle = g; cx.fillRect(px, py, pw, ph);
      // azulejos do fundo, levemente ondulados
      cx.strokeStyle = "rgba(4,60,110,.28)"; cx.lineWidth = 1.2; const tl = pw / 22;
      for (let x = px; x <= px + pw; x += tl) { cx.beginPath(); for (let y = py; y <= py + ph; y += 8) cx.lineTo(x + Math.sin(y * .05 + t * 1.6) * 1.6, y); cx.stroke() }
      for (let y = py; y <= py + ph; y += tl) { cx.beginPath(); for (let x = px; x <= px + pw; x += 8) cx.lineTo(x, y + Math.sin(x * .05 + t * 1.3) * 1.6); cx.stroke() }
      // raias
      cx.fillStyle = "rgba(5,40,90,.35)"; for (let i = 1; i < 4; i++) { const ly = py + ph * i / 4; cx.fillRect(px + pw * .06, ly - 3, pw * .88, 6) }
      // cáusticas
      causticas(t * .9, 1.15, 3.2); cx.imageSmoothingEnabled = true; cx.globalCompositeOperation = "lighter"; cx.globalAlpha = .85; cx.drawImage(off, px, py, pw, ph); cx.globalCompositeOperation = "source-over"; cx.globalAlpha = 1;
      // reflexo do céu
      const s = cx.createLinearGradient(px, py, px + pw * .7, py + ph); s.addColorStop(0, "rgba(255,255,255,.22)"); s.addColorStop(.4, "rgba(255,255,255,0)"); cx.fillStyle = s; cx.fillRect(px, py, pw, ph);
      // anéis do mergulho
      const sp = sm(.28, .46, p); if (sp > 0 && sp < 1) for (let r = 0; r < 3; r++) { const rr2 = (sp * 1.4 - r * .18) * Math.min(pw, ph) * .5; if (rr2 > 0) { cx.strokeStyle = `rgba(255,255,255,${.5 * (1 - sp)})`; cx.lineWidth = 2.5 / z * 3; cx.beginPath(); cx.ellipse(W / 2, H / 2, rr2, rr2 * .82, 0, 0, 7); cx.stroke() } }
      cx.restore(); cx.restore();
      // sombra de borda (profundidade)
      if (A < 1) { cx.fillStyle = `rgba(6,40,72,${1 - A})`; cx.fillRect(0, 0, W, H) }
    }
    if (B > 0) {
      cx.save(); cx.globalAlpha = B;
      const fundo = sm(.4, .72, p);
      const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, `rgb(${lerp(28, 6, fundo)},${lerp(150, 34, fundo)},${lerp(210, 70, fundo)})`); g.addColorStop(1, `rgb(${lerp(6, 3, fundo)},${lerp(48, 14, fundo)},${lerp(96, 30, fundo)})`);
      cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      // raios de luz
      cx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 7; i++) { const x = W * (i / 6) + Math.sin(t * .4 + i) * 40, w = W * .05 + (i % 3) * 18; const rg = cx.createLinearGradient(0, 0, 0, H * .9); rg.addColorStop(0, `rgba(170,230,255,${.16 * (1 - fundo)})`); rg.addColorStop(1, "rgba(170,230,255,0)"); cx.fillStyle = rg; cx.beginPath(); cx.moveTo(x - w * .3, 0); cx.lineTo(x + w * .3, 0); cx.lineTo(x + w * 2 + W * .08, H); cx.lineTo(x - w * 2 + W * .08, H); cx.fill() }
      // cáusticas fracas vistas de baixo
      causticas(t * .7, .7, 2.2); cx.globalAlpha = B * .35 * (1 - fundo); cx.drawImage(off, 0, 0, W, H);
      cx.globalCompositeOperation = "source-over"; cx.globalAlpha = B;
      // bolhas sobem mais rápido enquanto o visitante rola
      const vel = 1 + Math.abs(P - Ps) * 60;
      BOLHAS.forEach(b => { b.y -= .0016 * b.v * vel; if (b.y < -.05) { b.y = 1.05; b.x = Math.random() } const x = b.x * W + Math.sin(t * 2 + b.f) * 8, y = b.y * H; cx.strokeStyle = "rgba(220,245,255,.55)"; cx.lineWidth = 1; cx.beginPath(); cx.arc(x, y, b.r * 1.6, 0, 7); cx.stroke() });
      cx.restore();
    }
    if (C > 0) {
      cx.save(); cx.globalAlpha = C; cx.fillStyle = "#040c16"; cx.fillRect(0, 0, W, H); cx.restore();
      tubos(sm(.6, .92, p), C, t);
    }
  }
  function rr(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath() }
  new IntersectionObserver(es => { vis = es[0].isIntersecting }, { threshold: 0 }).observe(sec);
  requestAnimationFrame(quadro);
})();
