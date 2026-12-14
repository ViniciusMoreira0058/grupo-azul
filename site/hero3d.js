// Abertura 3D: chegando a uma casa de alto padrão → entrando pela porta → paredes ficam transparentes e mostram a tubulação
import * as THREE from "./vendor/three.module.min.js";

const sec = document.querySelector(".dive"), stage = document.querySelector(".dive-stage");
const REDUZ = matchMedia("(prefers-reduced-motion: reduce)").matches;
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }) } catch (e) { renderer = null }
if (renderer) iniciar();

function iniciar() {
  window.__hero3d = true;
  const cv = renderer.domElement; cv.id = "dive3d"; cv.setAttribute("aria-hidden", "true");
  Object.assign(cv.style, { position: "absolute", inset: "0", width: "100%", height: "100%" });
  stage.insertBefore(cv, stage.querySelector(".dive-vignette"));
  const velho = document.getElementById("diveCanvas"); if (velho) velho.style.display = "none";
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(42, 1, .05, 400);
  scene.fog = new THREE.Fog("#0c2038", 40, 160);

  /* ---------- céu ao entardecer ---------- */
  const ceu = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { x: { value: 0 } },
    vertexShader: "varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `uniform float x;varying vec3 v;void main(){float h=v.y;
      vec3 top=vec3(.03,.07,.16),mid=vec3(.10,.22,.42),hor=vec3(.95,.55,.32);
      vec3 c=mix(hor,mid,smoothstep(-.02,.22,h));c=mix(c,top,smoothstep(.2,.7,h));
      float s=pow(max(dot(normalize(v),normalize(vec3(-.8,.06,-1.))),0.),40.);c+=vec3(1.,.7,.45)*s*.8;
      if(h<0.)c=vec3(.02,.03,.05);c=mix(c,vec3(.015,.035,.07),x);gl_FragColor=vec4(c,1.);}`
  }));
  scene.add(ceu);

  /* ---------- luzes ---------- */
  const hemi = new THREE.HemisphereLight("#8fb4e8", "#1a1410", .55); scene.add(hemi);
  const sol = new THREE.DirectionalLight("#ffc79a", 1.3); sol.position.set(-40, 14, -30); scene.add(sol);
  const lua = new THREE.DirectionalLight("#9ec3ff", .4); lua.position.set(20, 30, 25); scene.add(lua);

  /* ---------- texturas ---------- */
  const tex = (w, h, f, rep) => { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(...rep); return t };
  const ruido = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? "0,0,0" : "255,255,255"},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2) } };
  const tPedra = tex(512, 512, (g, w, h) => { g.fillStyle = "#6f6a62"; g.fillRect(0, 0, w, h); ruido(g, w, h, 4000, .06); g.strokeStyle = "rgba(30,28,24,.6)"; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke() } }, [10, 6]);
  const tPiso = tex(1024, 1024, (g, w, h) => { g.fillStyle = "#cfc8bc"; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(140,130,120,${Math.random() * .12})`; g.lineWidth = Math.random() * 2; g.beginPath(); let x = Math.random() * w, y = 0; g.moveTo(x, y); while (y < h) { x += (Math.random() - .5) * 50; y += 30; g.lineTo(x, y) } g.stroke() } g.strokeStyle = "rgba(120,112,100,.5)"; g.lineWidth = 2; for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * w / 2, 0); g.lineTo(i * w / 2, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 2); g.lineTo(w, i * h / 2); g.stroke() } }, [8, 5]);
  const tMadeira = tex(512, 512, (g, w, h) => { g.fillStyle = "#6b4528"; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(30,15,5,${Math.random() * .25})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(w / 3, y + Math.random() * 10, w * 2 / 3, y - Math.random() * 10, w, y); g.stroke() } }, [2, 1]);

  /* ---------- materiais da casa (ficam transparentes no "raio-x") ---------- */
  const casca = []; const M = (o) => { const m = new THREE.MeshStandardMaterial(o); m.transparent = true; casca.push(m); return m };
  const branco = M({ color: "#ecebe6", roughness: .8 }), escuro = M({ color: "#2a2724", roughness: .8 }), concreto = M({ color: "#8d8a84", roughness: .9 });
  const madeira = M({ map: tMadeira, roughness: .6 }), piso = M({ map: tPiso, roughness: .35 }), parInt = M({ color: "#e4e0d8", roughness: .9 });
  const pedra = M({ map: tPedra, roughness: .85 }), bancada = M({ color: "#f1efea", roughness: .2 }), tecido = M({ color: "#8c8378", roughness: 1 }), verde = M({ color: "#24402a", roughness: 1 });
  const vidro = new THREE.MeshPhysicalMaterial({ color: "#9fb8c8", transparent: true, opacity: .22, roughness: .05, metalness: .1, depthWrite: false }); casca.push(vidro); vidro.userData.base = .22;
  const luzQ = new THREE.MeshBasicMaterial({ color: "#ffd9a6", transparent: true }); casca.push(luzQ);
  const casa = new THREE.Group(); scene.add(casa);
  const bordas = new THREE.Group(); scene.add(bordas);
  const linhaMat = new THREE.LineBasicMaterial({ color: "#5AAEE6", transparent: true, opacity: 0, depthWrite: false });
  const caixa = (w, h, d, x, y, z, m, borda = true, pai = casa) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); pai.add(b); if (borda && pai === casa) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(b.geometry), linhaMat); e.position.copy(b.position); bordas.add(e) } return b };

  // terreno
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), M({ color: "#141f18", roughness: 1 })); chao.rotation.x = -Math.PI / 2; chao.position.y = -.36; casa.add(chao);
  caixa(30, .1, 14, 0, -.31, 14.5, pedra, false);                    // calçada da frente
  // laje do térreo (os tubos passam por dentro dela)
  caixa(21, .34, 13, 0, -.17, 0, concreto);
  const pisoM = new THREE.Mesh(new THREE.PlaneGeometry(20.4, 12.4), piso); pisoM.rotation.x = -Math.PI / 2; pisoM.position.y = .002; casa.add(pisoM);
  const HT = 3.4; // pé-direito
  // paredes externas
  caixa(21, HT, .3, 0, HT / 2, -6.35, branco);                        // fundo
  caixa(.3, HT, 13, -10.35, HT / 2, 0, branco); caixa(.3, HT, 13, 10.35, HT / 2, 0, branco);
  // fachada de vidro com porta pivotante aberta no meio
  [[-10.2, -1.1], [1.1, 10.2]].forEach(([a, b]) => { const w = b - a; caixa(w, HT, .05, (a + b) / 2, HT / 2, 6.4, vidro, false) });
  for (let x = -10.2; x <= 10.21; x += 2.3) if (Math.abs(x) > 1.2) caixa(.1, HT, .16, x, HT / 2, 6.4, escuro);
  caixa(2.2, .4, .2, 0, HT - .2, 6.4, escuro);
  const porta = new THREE.Group(); porta.position.set(1.05, 0, 6.4); casa.add(porta);
  // pavimento superior em balanço
  caixa(24, .4, 15, 1.5, HT + .2, .8, branco);
  caixa(23, 3, 13.6, 1.5, HT + 1.9, .4, branco);
  caixa(12, 1.9, .08, 5.5, HT + 1.9, 7.22, vidro, false);
  for (let i = 0; i < 30; i++) caixa(.12, 2.6, .1, -10 + i * .32, HT + 1.9, 7.26, madeira, false);
  caixa(24.4, .3, 15.4, 1.5, HT + 3.55, .8, branco);
  // luz que vaza do interior e arandelas da fachada
  [[-6, 2.2, 3], [0, 2.4, 1], [6, 2.2, 2], [-3, 2.4, -3], [4, 2.4, -3]].forEach(([x, y, z]) => { const l = new THREE.PointLight("#ffb36b", 9, 12, 1.6); l.position.set(x, y, z); casa.add(l) });
  [-8, -4, 4, 8].forEach(x => { caixa(.5, .08, .3, x, HT - .1, 6.7, luzQ, false); const l = new THREE.SpotLight("#ffcc8a", 6, 6, .6, .6); l.position.set(x, HT - .2, 6.8); l.target.position.set(x, 0, 6.9); casa.add(l, l.target) });

  /* interior */
  // banheiro (x 5 → 10, z -6.2 → -2) com vão de porta
  caixa(.14, HT, 2.8, 5, HT / 2, -4.8, parInt); caixa(3.8, HT, .14, 7.9, HT / 2, -2, parInt);
  // cozinha: bancada no fundo + armário + ilha
  caixa(5.5, .9, .65, -6.6, .45, -5.85, escuro); caixa(5.6, .06, .7, -6.6, .93, -5.85, bancada);
  caixa(5.5, 1.2, .4, -6.6, 2.4, -6.0, madeira);
  caixa(3.2, .9, 1.1, -6.4, .45, -2.4, escuro); caixa(3.4, .06, 1.2, -6.4, .93, -2.4, bancada);
  [-7.4, -6.4, -5.4].forEach(x => { const p = new THREE.Mesh(new THREE.SphereGeometry(.16, 20, 12), luzQ); p.position.set(x, 2.2, -2.4); casa.add(p); const f = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 1.1), escuro); f.position.set(x, 2.85, -2.4); casa.add(f) });
  // sala: sofá em L, tapete, mesa de centro, painel de TV
  caixa(5, .1, 3.6, 1.5, .05, 1.8, tecido, false);
  caixa(3.8, .45, 1, 1.2, .3, 3.2, tecido); caixa(3.8, .5, .25, 1.2, .7, 3.65, tecido); caixa(1, .45, 2.4, 3.6, .3, 2.2, tecido);
  caixa(1.4, .35, .8, 1.2, .18, 1.6, madeira);
  caixa(4, 2.4, .12, 1.5, 1.6, -6.12, madeira); caixa(2.4, 1.3, .05, 1.5, 1.6, -6.04, escuro, false);
  // banheiro: bancada e box
  caixa(1.6, .2, .5, 7.2, .85, -5.9, madeira); caixa(1.7, .04, .52, 7.2, .97, -5.9, bancada);
  caixa(.05, 2.1, 1.6, 8.6, 1.05, -4.2, vidro, false);
  // plantas
  [[-9.4, 5.4], [9.4, 5.4], [-3.6, -5.6]].forEach(([x, z]) => { caixa(.6, .6, .6, x, .3, z, escuro); const p = new THREE.Mesh(new THREE.IcosahedronGeometry(.55, 1), verde); p.position.set(x, 1.1, z); p.scale.y = 1.6; casa.add(p) });
  // escada
  for (let i = 0; i < 12; i++) caixa(1.2, .06, .4, -2.2, .2 + i * .27, -1 - i * .4, madeira, false);

  /* ---------- tubulação (dentro da laje e das paredes) ---------- */
  const rede = new THREE.Group(); scene.add(rede);
  const frio = new THREE.MeshStandardMaterial({ color: "#5AAEE6", emissive: "#2a78c8", emissiveIntensity: 1.2, roughness: .35 });
  const quente = new THREE.MeshStandardMaterial({ color: "#ff7a5c", emissive: "#d63c22", emissiveIntensity: 1.2, roughness: .35 });
  const esgoto = new THREE.MeshStandardMaterial({ color: "#cfd3d8", emissive: "#4b5560", emissiveIntensity: .6, roughness: .5 });
  const tubos = [];
  const tubo = (pts, mat, r = .06) => {
    const P = pts.map(p => new THREE.Vector3(...p)), c = new THREE.CurvePath(), R = .18; let ini = P[0].clone();
    for (let i = 1; i < P.length - 1; i++) { const a = P[i].clone().sub(P[i - 1]).normalize(), b = P[i + 1].clone().sub(P[i]).normalize(); const p1 = P[i].clone().addScaledVector(a, -R), p2 = P[i].clone().addScaledVector(b, R); c.add(new THREE.LineCurve3(ini, p1)); c.add(new THREE.QuadraticBezierCurve3(p1, P[i].clone(), p2)); ini = p2 }
    c.add(new THREE.LineCurve3(ini, P[P.length - 1]));
    const geo = new THREE.TubeGeometry(c, 300, r, 10, false); geo.setDrawRange(0, 0); const m = new THREE.Mesh(geo, mat); rede.add(m); tubos.push(m);
    const fim = new THREE.Mesh(new THREE.SphereGeometry(r * 2.2, 16, 10), new THREE.MeshBasicMaterial({ color: "#eaf6ff", transparent: true, opacity: 0 })); fim.position.copy(P[P.length - 1]); rede.add(fim); m.userData.fim = fim;
  };
  // painel Manifold na parede do fundo
  const MX = .6, MZ = -6.18, MY = .7;
  const painel = new THREE.Mesh(new THREE.BoxGeometry(1.8, .7, .12), new THREE.MeshStandardMaterial({ color: "#0d1826", emissive: "#14385e", emissiveIntensity: .9, metalness: .4, roughness: .4 })); painel.position.set(MX, MY, MZ); rede.add(painel);
  const Y = -.17; // altura dos tubos dentro da laje
  const dest = [ // [x, y, z, quente?, desvio na laje]
    [-7.2, 1.0, -6.18, 0, -.5], [-6.9, 1.0, -6.18, 1, -.35],        // pia da cozinha (parede do fundo)
    [-6.6, 1.0, -2.4, 0, -.2], [-6.3, 1.0, -2.4, 1, -.05],           // ilha
    [6.9, 1.05, -6.18, 0, .1], [7.2, 1.05, -6.18, 1, .25],           // cuba do banheiro
    [9.4, 2.1, -4.6, 0, .4], [9.4, 2.1, -4.3, 1, .55],               // chuveiro (parede lateral)
    [-2.9, HT + .4, -6.18, 0, -.65], [-2.6, HT + .4, -6.18, 1, -.8],  // prumada para o andar de cima
  ];
  dest.forEach(([x, y, z, q, d], i) => {
    const sx = MX - .75 + i * .16;
    tubo([[sx, MY - .3, MZ], [sx, Y, MZ], [sx, Y, MZ + 1.2 + d], [x, Y, MZ + 1.2 + d], [x, Y, z], [x, y, z]], q ? quente : frio);
  });
  tubo([[12, -.3, 10], [12, Y, 3], [12, Y, MZ + .6], [MX + 1.1, Y, MZ + .6], [MX + 1.1, MY, MZ]], frio, .08); // entrada da rua
  tubo([[7.6, .4, -5.9], [7.6, Y - .05, -5.9], [7.6, Y - .05, 2], [12, -.3, 2]], esgoto, .07);                 // esgoto do banheiro
  tubo([[-6.6, .4, -5.9], [-6.6, Y - .05, -5.9], [-6.6, Y - .05, 2], [-12, -.3, 2]], esgoto, .07);             // esgoto da cozinha
  rede.visible = false;

  /* ---------- câmera guiada pela rolagem ---------- */
  const K = [ // [progresso, posição, alvo]
    [0.00, [15, 5.2, 25], [0, 2.6, 0]],
    [0.16, [8, 3.2, 18], [0, 2.4, 0]],
    [0.30, [1.6, 1.8, 12], [0, 1.7, 2]],
    [0.40, [-.4, 1.65, 7.6], [-.4, 1.6, 0]],
    [0.50, [-.3, 1.7, 3.2], [-4, 1.3, -3.5]],
    [0.60, [2.4, 1.75, 2.2], [2, 1.2, -6]],
    [0.72, [3.5, 3.0, 4.2], [0, .6, -3.5]],
    [0.86, [12, 8, 15], [0, 1.7, -2]],
    [1.00, [16, 10.5, 20], [0, 2.1, -2]],
  ];
  const v3 = a => new THREE.Vector3(...a), ease = t => t * t * (3 - 2 * t);
  function pose(p) {
    let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++;
    const [a, pa, ta] = K[i], [b, pb, tb] = K[i + 1], k = ease(Math.min(1, Math.max(0, (p - a) / (b - a))));
    return [v3(pa).lerp(v3(pb), k), v3(ta).lerp(v3(tb), k)];
  }

  function tam() { const w = stage.clientWidth, h = stage.clientHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, w < 700 ? 1.5 : 1.75)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 60 : 42; cam.updateProjectionMatrix() }
  addEventListener("resize", tam); tam();

  let vis = true, P = 0, Ps = 0; const clamp = v => Math.max(0, Math.min(1, v)), sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) };
  new IntersectionObserver(es => { vis = es[0].isIntersecting }).observe(sec);
  const relogio = new THREE.Clock(); let ultX = -1;
  function quadro() {
    requestAnimationFrame(quadro); if (!vis) return;
    const t = relogio.getElapsedTime();
    const r = sec.getBoundingClientRect(); P = clamp(-r.top / (r.height - innerHeight)); Ps += (P - Ps) * (REDUZ ? 1 : .08);
    const [pos, alvo] = pose(Ps);
    if (Ps < .3) { const k = 1 - Ps / .3; pos.x += Math.sin(t * .15) * .8 * k; pos.y += Math.sin(t * .2) * .25 * k }
    cam.position.copy(pos); cam.lookAt(alvo);
    // raio-x: a casa fica transparente e a tubulação acende
    const X = sm(.6, .74, Ps);
    if (Math.abs(X - ultX) > .002) {
      ultX = X;
      casca.forEach(m => { const b = m.userData.base ?? 1; m.opacity = b * (1 - X * .9); m.depthWrite = X < .05 && b === 1 });
      linhaMat.opacity = X * .45; ceu.material.uniforms.x.value = X * .85;
      hemi.intensity = .55 * (1 - X * .5);
    }
    rede.visible = Ps > .58;
    const k = clamp((Ps - .62) / .26);
    tubos.forEach((m, i) => { const kk = clamp(k * 1.5 - i * .03); m.geometry.setDrawRange(0, Math.floor(m.geometry.index.count * kk)); m.userData.fim.material.opacity = kk >= 1 ? .6 + .4 * Math.sin(t * 3 + i) : 0 });
    renderer.render(scene, cam);
  }
  requestAnimationFrame(quadro);
}
