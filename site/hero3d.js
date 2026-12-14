// Abertura 3D: casa com piscina → câmera mergulha → tubulação embaixo da obra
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
  const CEU = new THREE.Color("#0c2038"), AGUA = new THREE.Color("#0b5f8f"), TERRA = new THREE.Color("#040b14");
  scene.fog = new THREE.Fog(CEU, 30, 140);

  /* ---------- céu ao entardecer ---------- */
  const ceu = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {},
    vertexShader: "varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 v;void main(){float h=v.y;
      vec3 top=vec3(.03,.07,.16),mid=vec3(.10,.22,.42),hor=vec3(.95,.55,.32);
      vec3 c=mix(hor,mid,smoothstep(-.02,.22,h));c=mix(c,top,smoothstep(.2,.7,h));
      float s=pow(max(dot(normalize(v),normalize(vec3(-.6,.08,-1.))),0.),40.);c+=vec3(1.,.7,.45)*s*.8;
      if(h<0.)c=vec3(.02,.03,.05);gl_FragColor=vec4(c,1.);}`
  }));
  scene.add(ceu);

  /* ---------- luzes ---------- */
  scene.add(new THREE.HemisphereLight("#8fb4e8", "#1a1410", .55));
  const sol = new THREE.DirectionalLight("#ffc79a", 1.6); sol.position.set(-30, 12, -40); scene.add(sol);
  const lua = new THREE.DirectionalLight("#9ec3ff", .35); lua.position.set(20, 30, 25); scene.add(lua);

  /* ---------- deck e jardim ---------- */
  const texPedra = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d");
    g.fillStyle = "#8d877d"; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? "0,0,0" : "255,255,255"},${Math.random() * .05})`; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2) }
    g.strokeStyle = "rgba(40,36,30,.55)"; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, 512); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(512, i * 128); g.stroke() }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  const PW = 12, PL = 5, PD = 1.7; // piscina: largura x, comprimento z, profundidade
  // deck com recorte da piscina (4 placas em volta)
  const deckMat = new THREE.MeshStandardMaterial({ map: texPedra, roughness: .85 });
  const deck = new THREE.Group(); scene.add(deck);
  const placa = (x, z, w, l) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), deckMat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0, z); const tt = texPedra.clone(); tt.needsUpdate = true; tt.repeat.set(w / 4, l / 4); m.material = deckMat.clone(); m.material.map = tt; deck.add(m) };
  placa(0, -(PL / 2 + 6), 34, 12); placa(0, PL / 2 + 5, 34, 10); placa(-(PW / 2 + 5), 0, 10, PL); placa(PW / 2 + 5, 0, 10, PL);
  // gramado em volta do deck (com buraco no meio, para não tampar a piscina)
  const forma = new THREE.Shape([[-150, -150], [150, -150], [150, 150], [-150, 150]].map(([x, y]) => new THREE.Vector2(x, y)));
  forma.holes.push(new THREE.Path([[-17, -14.5], [17, -14.5], [17, 12.5], [-17, 12.5]].map(([x, y]) => new THREE.Vector2(x, y))));
  const grama = new THREE.Mesh(new THREE.ShapeGeometry(forma), new THREE.MeshStandardMaterial({ color: "#13201a", roughness: 1 })); grama.rotation.x = -Math.PI / 2; grama.position.y = -.01; deck.add(grama);
  // borda (pedra clara)
  const bordaMat = new THREE.MeshStandardMaterial({ color: "#d9d2c3", roughness: .6 });
  const borda = (x, z, w, l) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, .08, l), bordaMat); m.position.set(x, .04, z); deck.add(m) };
  borda(0, -PL / 2 - .25, PW + 1, .5); borda(0, PL / 2 + .25, PW + 1, .5); borda(-PW / 2 - .25, 0, .5, PL); borda(PW / 2 + .25, 0, .5, PL);

  /* ---------- piscina: azulejo + cáusticas ---------- */
  const U = { t: { value: 0 } };
  const azulejo = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.FrontSide, fog: false,
    vertexShader: "varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",
    fragmentShader: `uniform float t;varying vec3 w;
      float caus(vec2 uv){vec2 p=mod(uv*6.2831,6.2831)-250.;vec2 i=p;float c=1.;for(int n=0;n<4;n++){float tt=t*(1.-3.5/float(n+1));i=p+vec2(cos(tt-i.x)+sin(tt+i.y),sin(tt-i.y)+cos(tt+i.x));c+=1./length(vec2(p.x/(sin(i.x+tt)/.005),p.y/(cos(i.y+tt)/.005)));}c/=4.;c=1.17-pow(c,1.4);return pow(abs(c),8.);}
      void main(){vec2 uv=abs(w.y+${PD.toFixed(2)})<.01?w.xz:(abs(abs(w.x)-${(PW / 2).toFixed(2)})<.01?w.zy:w.xy);
        vec2 g=abs(fract(uv*4.)-.5);float rej=smoothstep(.47,.5,max(g.x,g.y));
        vec3 base=mix(vec3(.55,.83,.92),vec3(.28,.6,.75),rej);
        float prof=clamp(-w.y/${PD.toFixed(2)},0.,1.);base*=mix(1.,.62,prof);
        float c=caus(uv*.22+vec2(t*.01));base+=vec3(.75,.95,1.)*c*.75;
        // raia escura no fundo
        if(abs(w.y+${PD.toFixed(2)})<.01&&abs(w.z)<.12&&abs(w.x)<${(PW / 2 - .8).toFixed(2)})base*=.35;
        gl_FragColor=vec4(base,1.);}`
  });
  const pisc = new THREE.Group(); scene.add(pisc);
  const fundo = new THREE.Mesh(new THREE.PlaneGeometry(PW, PL), azulejo); fundo.rotation.x = -Math.PI / 2; fundo.position.y = -PD; pisc.add(fundo);
  const parede = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), azulejo); m.position.set(x, y, z); m.rotation.y = ry; pisc.add(m) };
  parede(PW, PD, 0, -PD / 2, -PL / 2, 0); parede(PW, PD, 0, -PD / 2, PL / 2, Math.PI); parede(PL, PD, -PW / 2, -PD / 2, 0, Math.PI / 2); parede(PL, PD, PW / 2, -PD / 2, 0, -Math.PI / 2);
  [-4, 0, 4].forEach(x => { const l = new THREE.PointLight("#5fd6ff", 7, 9, 1.6); l.position.set(x, -1.1, -PL / 2 + .3); pisc.add(l) });

  /* ---------- água ---------- */
  const agua = new THREE.Mesh(new THREE.PlaneGeometry(PW, PL, 120, 50), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false,
    vertexShader: `uniform float t;varying vec3 w;varying vec3 n;
      float hgt(vec2 p){return .025*sin(p.x*2.1+t*1.6)+.02*sin(p.y*2.7-t*1.3)+.012*sin((p.x+p.y)*4.3+t*2.2);}
      void main(){vec3 p=position;vec2 q=(modelMatrix*vec4(p,1.)).xz;float h=hgt(q);
        float e=.05;n=normalize(vec3(-(hgt(q+vec2(e,0.))-h)/e,1.,-(hgt(q+vec2(0.,e))-h)/e));
        vec4 wp=modelMatrix*vec4(p,1.);wp.y+=h;w=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}`,
    fragmentShader: `varying vec3 w;varying vec3 n;
      void main(){vec3 V=normalize(cameraPosition-w);vec3 N=gl_FrontFacing?n:-n;
        float f=pow(1.-max(dot(N,V),0.),3.);
        vec3 deep=vec3(.02,.42,.62),sky=vec3(.35,.45,.62),sun=vec3(1.,.75,.5);
        vec3 R=reflect(-V,N);float s=pow(max(dot(R,normalize(vec3(-.6,.25,-1.))),0.),120.);
        vec3 c=mix(deep,sky,f)+sun*s*1.4;float a=mix(.42,.9,f);
        if(!gl_FrontFacing){c=mix(vec3(.25,.75,.95),vec3(.85,.97,1.),pow(max(dot(-N,V),0.),2.)*.6);a=.55;}
        gl_FragColor=vec4(c,a);}`
  }));
  agua.rotation.x = -Math.PI / 2; agua.position.y = -.08; scene.add(agua);

  /* ---------- casa moderna ---------- */
  const casa = new THREE.Group(); scene.add(casa); casa.position.set(0, 0, -PL / 2 - 7.5);
  const branco = new THREE.MeshStandardMaterial({ color: "#ecebe6", roughness: .75 });
  const escuro = new THREE.MeshStandardMaterial({ color: "#2a2724", roughness: .8 });
  const madeira = new THREE.MeshStandardMaterial({ color: "#7a4f30", roughness: .7 });
  const vidro = new THREE.MeshStandardMaterial({ color: "#2b2118", emissive: "#ffb066", emissiveIntensity: 1.25, roughness: .2 });
  const caixa = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); casa.add(b); return b };
  caixa(22, .3, 9, 0, .15, 0, escuro);                    // base
  caixa(16, 3.2, 7, -1, 1.9, -.5, escuro);                 // térreo (recuado)
  caixa(15.4, 2.7, .08, -1, 1.85, 3.05, vidro);            // vidro térreo
  for (let i = 0; i <= 7; i++) caixa(.08, 2.8, .14, -8.6 + i * 2.2, 1.85, 3.1, escuro); // caixilhos
  caixa(24, 3, 9.6, 1.5, 4.95, .2, branco);                // pavimento superior em balanço
  caixa(23.6, .25, 10.2, 1.5, 6.55, .2, branco);           // laje
  caixa(10, 1.7, .08, 6.5, 4.95, 5.02, vidro);             // janela superior
  for (let i = 0; i < 26; i++) caixa(.12, 2.4, .1, -9.6 + i * .32, 4.95, 5.06, madeira); // brises de madeira
  caixa(.6, 3.4, 9, 12.4, 1.9, 0, branco);                 // parede lateral
  const luzCasa = new THREE.PointLight("#ffb36b", 18, 18, 1.5); luzCasa.position.set(-1, 2.2, 4.5); casa.add(luzCasa);
  // vasos e plantas
  const verde = new THREE.MeshStandardMaterial({ color: "#1f3a22", roughness: 1 });
  [[-9, 4.6], [-5, 4.6], [5.5, 4.6], [9, 4.6]].forEach(([x, z]) => { caixa(1.2, .7, 1.2, x, .35, z, escuro); const p = new THREE.Mesh(new THREE.IcosahedronGeometry(.9, 1), verde); p.position.set(x, 1.4, z); p.scale.y = 1.4; casa.add(p) });
  // espreguiçadeiras
  const esp = (x) => { const g = new THREE.Group(); const a = new THREE.Mesh(new THREE.BoxGeometry(.8, .12, 2), branco); a.position.y = .35; g.add(a); const b = new THREE.Mesh(new THREE.BoxGeometry(.8, .1, .8), branco); b.position.set(0, .6, -.9); b.rotation.x = .6; g.add(b); g.position.set(x, 0, PL / 2 + 2.2); scene.add(g); return g };
  const espreg = [esp(-3), esp(-1.6), esp(1.6), esp(3)];

  /* ---------- tubulação embaixo ---------- */
  const tubos = new THREE.Group(); scene.add(tubos); tubos.position.y = -PD - 3.3;
  const grade = new THREE.GridHelper(40, 40, "#1d4f80", "#10304f"); grade.position.y = -.6; grade.material.transparent = true; grade.material.opacity = .45; tubos.add(grade);
  const frio = new THREE.MeshStandardMaterial({ color: "#5AAEE6", emissive: "#2a78c8", emissiveIntensity: 1.3, roughness: .35, metalness: .1 });
  const quente = new THREE.MeshStandardMaterial({ color: "#ff7a5c", emissive: "#d63c22", emissiveIntensity: 1.3, roughness: .35, metalness: .1 });
  const caminho = pts => { const c = new THREE.CurvePath(); for (let i = 1; i < pts.length; i++) c.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i - 1]), new THREE.Vector3(...pts[i]))); return c };
  const tuboList = [];
  const addTubo = (pts, mat, r = .045) => { const geo = new THREE.TubeGeometry(caminho(pts), 160, r, 10, false); geo.setDrawRange(0, 0); const m = new THREE.Mesh(geo, mat); tubos.add(m); tuboList.push(m); return m };
  // painel manifold
  const painel = new THREE.Mesh(new THREE.BoxGeometry(5.4, .5, .6), new THREE.MeshStandardMaterial({ color: "#0d1826", emissive: "#0b2a4a", emissiveIntensity: .6, metalness: .4, roughness: .4 })); painel.position.set(0, 0, 0); tubos.add(painel);
  for (let i = 0; i < 10; i++) {
    const x = -2.25 + i * .5, q = i % 2 === 1, s = i < 5 ? -1 : 1;
    const zl = -2 - (i % 3) * 1.1 - Math.random() * .8, xl = x + s * (2 + Math.random() * 4.5), h = .6 + (i % 4) * .25;
    addTubo([[x, .25, 0], [x, h, 0], [x, h, zl], [xl, h, zl], [xl, h + .9 + Math.random() * .7, zl]], q ? quente : frio);
  }
  addTubo([[9, -.1, 6], [9, -.1, .45], [2.7, -.1, .45], [2.7, 0, 0]], frio, .11);
  const pontos = []; tubos.visible = false;

  /* ---------- bolhas ---------- */
  const NB = 260, bg = new THREE.BufferGeometry(), bp = new Float32Array(NB * 3), bv = new Float32Array(NB);
  for (let i = 0; i < NB; i++) { bp[i * 3] = (Math.random() - .5) * PW * .9; bp[i * 3 + 1] = -PD + Math.random() * PD; bp[i * 3 + 2] = (Math.random() - .5) * PL * .9; bv[i] = .2 + Math.random() * .6 }
  bg.setAttribute("position", new THREE.BufferAttribute(bp, 3));
  const bolhas = new THREE.Points(bg, new THREE.PointsMaterial({ color: "#dff6ff", size: .035, transparent: true, opacity: .8, depthWrite: false })); scene.add(bolhas); bolhas.visible = false;

  /* ---------- câmera guiada pela rolagem ---------- */
  const K = [ // [progresso, posição, alvo]
    [0.00, [17, 8.5, 21], [-1, .5, -3]],
    [0.16, [11, 5.5, 13], [0, -.3, -1]],
    [0.32, [4.5, 2.4, 5.5], [0, -.8, 0]],
    [0.44, [1.6, .5, 2.2], [0, -1.1, -.3]],
    [0.52, [.9, -.55, 1.4], [-.4, -1.2, -1.5]],
    [0.62, [-.6, -1.05, .2], [-3, -1.4, -1.8]],
    [0.72, [-.6, -3.2, 3.2], [0, -4.9, -1.2]],
    [0.86, [5, -2.2, 8.5], [0, -3.7, -2]],
    [1.00, [7.5, -1.9, 11.5], [0, -3.5, -2.5]],
  ];
  const v3 = a => new THREE.Vector3(...a);
  const ease = t => t * t * (3 - 2 * t);
  function pose(p) {
    let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++;
    const [a, pa, ta] = K[i], [b, pb, tb] = K[i + 1], k = ease(Math.min(1, Math.max(0, (p - a) / (b - a))));
    return [v3(pa).lerp(v3(pb), k), v3(ta).lerp(v3(tb), k)];
  }

  function tam() { const w = stage.clientWidth, h = stage.clientHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, w < 700 ? 1.5 : 1.75)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 58 : 42; cam.updateProjectionMatrix() }
  addEventListener("resize", tam); tam();

  let vis = true, P = 0, Ps = 0; const clamp = v => Math.max(0, Math.min(1, v));
  new IntersectionObserver(es => { vis = es[0].isIntersecting }).observe(sec);
  const relogio = new THREE.Clock();
  const cor = new THREE.Color();
  function quadro() {
    requestAnimationFrame(quadro); if (!vis) return;
    const t = relogio.getElapsedTime(); U.t.value = t;
    const r = sec.getBoundingClientRect(); P = clamp(-r.top / (r.height - innerHeight)); Ps += (P - Ps) * (REDUZ ? 1 : .08);
    const [pos, alvo] = pose(Ps);
    // leve deriva no começo
    if (Ps < .3) { pos.x += Math.sin(t * .15) * .6 * (1 - Ps / .3); pos.y += Math.sin(t * .2) * .2 }
    cam.position.copy(pos); cam.lookAt(alvo);
    const y = cam.position.y, sobAgua = y < -.08 && y > -PD, sobTerra = y <= -PD;
    // névoa e fundo conforme o lugar da câmera
    if (sobTerra) { scene.fog.color.copy(TERRA); scene.fog.near = 6; scene.fog.far = 40; scene.background = TERRA }
    else if (sobAgua) { scene.fog.color.copy(AGUA); scene.fog.near = .2; scene.fog.far = 9; scene.background = AGUA }
    else { scene.fog.color.copy(CEU); scene.fog.near = 30; scene.fog.far = 140; scene.background = null }
    ceu.visible = !sobTerra && !sobAgua; casa.visible = !sobTerra; espreg.forEach(e => e.visible = !sobTerra); deck.visible = !sobTerra; pisc.visible = !sobTerra; agua.visible = !sobTerra;
    bolhas.visible = sobAgua || (Ps > .46 && Ps < .7);
    if (bolhas.visible) { const a = bg.attributes.position.array; for (let i = 0; i < NB; i++) { a[i * 3 + 1] += bv[i] * .012 * (1 + Math.abs(P - Ps) * 40); if (a[i * 3 + 1] > -.1) a[i * 3 + 1] = -PD } bg.attributes.position.needsUpdate = true }
    // tubos se desenham conforme a câmera desce
    const k = clamp((Ps - .6) / .3); tubos.visible = Ps > .55;
    tuboList.forEach((m, i) => { const kk = clamp(k * 1.35 - i * .025); m.geometry.setDrawRange(0, Math.floor(m.geometry.index.count * kk)) });
    renderer.render(scene, cam);
  }
  requestAnimationFrame(quadro);
}
