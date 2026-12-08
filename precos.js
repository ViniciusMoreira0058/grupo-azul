/* Precificação e medição: levantamento da obra por ambiente (quantos pontos,
   metros de tubo, registros, louças), preço calculado pela tabela de preços
   do Grupo Azul + margem e impostos, e depois a medição do que já foi feito
   para cobrar por etapa. Vira orçamento em PDF e lançamento a receber.
   Por enquanto só na demonstração (?demo=1): salva no navegador. */
(() => {
  if (!DEMO) return;

  const KEY = "ga-precos-demo";
  const UN = { pt: "ponto", m: "metro", un: "unidade", vb: "verba", m2: "m²" };
  const CATS_P = ["Água fria", "Água quente", "Esgoto e águas pluviais", "Gás", "Louças e metais", "Equipamentos", "Serviços gerais"];
  const ST_M = { "Levantamento": "c-mute", "Orçado": "c-info", "Em execução": "c-warn", "Concluída": "c-good" };

  // tabela inicial: valores de exemplo, o dono ajusta na aba "Tabela de preços"
  const TAB0 = [
    ["Água fria", "Ponto de água fria (PPR/PVC)", "pt", 38, 95],
    ["Água fria", "Tubulação PPR Ø25 mm", "m", 14, 22],
    ["Água fria", "Tubulação PPR Ø32 mm", "m", 22, 26],
    ["Água fria", "Registro de gaveta / pressão", "un", 85, 70],
    ["Água fria", "Caixa d'água / reservatório (instalação)", "un", 0, 480],
    ["Água quente", "Ponto de água quente (PPR PN25)", "pt", 52, 120],
    ["Água quente", "Tubulação PPR PN25 Ø25 mm", "m", 19, 26],
    ["Água quente", "Isolamento térmico de tubo", "m", 9, 8],
    ["Esgoto e águas pluviais", "Ponto de esgoto Ø40/50 mm", "pt", 28, 85],
    ["Esgoto e águas pluviais", "Ponto de esgoto Ø100 mm (vaso)", "pt", 45, 110],
    ["Esgoto e águas pluviais", "Ralo sifonado / linear", "un", 120, 90],
    ["Esgoto e águas pluviais", "Caixa de inspeção / gordura", "un", 180, 260],
    ["Gás", "Ponto de gás (cobre/multicamada)", "pt", 95, 160],
    ["Gás", "Tubulação de gás multicamada", "m", 38, 34],
    ["Gás", "Teste de estanqueidade", "vb", 0, 280],
    ["Louças e metais", "Instalação de bacia sanitária", "un", 25, 140],
    ["Louças e metais", "Instalação de cuba / lavatório", "un", 20, 110],
    ["Louças e metais", "Instalação de misturador / torneira", "un", 10, 75],
    ["Louças e metais", "Instalação de ducha / chuveiro", "un", 12, 80],
    ["Louças e metais", "Instalação de banheira / spa", "un", 60, 650],
    ["Equipamentos", "Aquecedor a gás (instalação)", "un", 140, 520],
    ["Equipamentos", "Pressurizador (instalação)", "un", 90, 380],
    ["Equipamentos", "Filtro central de entrada", "un", 70, 240],
    ["Serviços gerais", "Abertura e fechamento de rasgo", "m", 6, 32],
    ["Serviços gerais", "Visita técnica e projeto", "vb", 0, 350]
  ].map((x, i) => ({ id: i + 1, cat: x[0], nome: x[1], un: x[2], mat: x[3], mao: x[4] }));

  // atalhos para começar um ambiente já com o que costuma ter
  const MODELOS = {
    "Banheiro": [[1, 3], [6, 2], [9, 2], [10, 1], [11, 1], [4, 2], [16, 1], [17, 1], [18, 1], [19, 1]],
    "Cozinha": [[1, 2], [6, 1], [9, 2], [13, 1], [18, 1], [4, 1]],
    "Área de serviço": [[1, 3], [9, 2], [11, 1], [18, 1]],
    "Área técnica": [[2, 12], [7, 8], [8, 8], [21, 1], [22, 1], [23, 1]]
  };

  let D0 = null; // { tab, cfg, med, seq }
  const salvar = () => { try { localStorage.setItem(KEY, JSON.stringify(D0)) } catch (e) { } };
  function dados() {
    if (D0) return D0;
    try { D0 = JSON.parse(localStorage.getItem(KEY) || "null") } catch (e) { D0 = null }
    if (!D0 || !D0.tab) { D0 = { tab: TAB0.map(t => ({ ...t })), cfg: { margem: 35, imposto: 6 }, med: [], seq: 0 }; semear(); salvar() }
    return D0;
  }
  const sv = id => D0.tab.find(t => t.id === +id) || { nome: "Serviço apagado", un: "un", mat: 0, mao: 0, cat: "" };
  const amb = (nome, lista, feito = 0) => ({ nome, itens: lista.map(([s, q]) => ({ sv: s, qtd: q, feito: Math.round(q * feito * 2) / 2 })) });
  function semear() {
    const cs = clients.slice(0, 3); if (!cs.length) return;
    const mk = (c, titulo, dd, status, ambs, extra = {}) => D0.med.push(Object.assign({ id: ++D0.seq, n: "MED-" + String(D0.seq).padStart(3, "0"), cli: c.id, titulo, d: addDays(HOJE, dd), status, margem: D0.cfg.margem, imposto: D0.cfg.imposto, desconto: 0, obs: "", amb: ambs, faturado: 0, orc: "" }, extra));
    mk(cs[0], "Reforma hidráulica completa · apartamento", -40, "Em execução", [amb("Banheiro suíte", MODELOS["Banheiro"], .8), amb("Banheiro social", MODELOS["Banheiro"], .5), amb("Cozinha", MODELOS["Cozinha"], 1), amb("Área técnica", MODELOS["Área técnica"], .3)], { faturado: 4000 });
    mk(cs[1], "Banheiro master com banheira", -6, "Orçado", [amb("Banheiro master", [...MODELOS["Banheiro"], [20, 1], [21, 1]])]);
    mk(cs[2 % cs.length], "Troca da prumada de água quente", -1, "Levantamento", [amb("Prumada", [[7, 18], [8, 18], [24, 10], [4, 3]])]);
  }

  // ---------- contas ----------
  const custo = (it) => { const s = sv(it.sv); return { mat: s.mat * it.qtd, mao: s.mao * it.qtd } };
  const fator = m => (1 + (+m.margem || 0) / 100) / Math.max(.01, 1 - (+m.imposto || 0) / 100);
  const precoUn = (m, it) => { const s = sv(it.sv); return (s.mat + s.mao) * fator(m) };
  function contas(m) {
    let mat = 0, mao = 0, exec = 0;
    m.amb.forEach(a => a.itens.forEach(it => { const c = custo(it); mat += c.mat; mao += c.mao; exec += precoUn(m, it) * Math.min(+it.feito || 0, +it.qtd || 0) }));
    const custoT = mat + mao, bruto = custoT * fator(m), desc = +m.desconto || 0, total = Math.max(0, bruto - desc);
    const k = bruto ? total / bruto : 0; exec *= k;
    const imposto = total * (+m.imposto || 0) / 100, lucro = total - imposto - custoT;
    return { mat, mao, custo: custoT, bruto, desc, total, imposto, lucro, exec, pct: total ? exec / total : 0, aFaturar: Math.max(0, exec - (+m.faturado || 0)) };
  }
  const pct = v => Math.round(v * 100) + "%";

  // ---------- lançamentos e orçamentos criados aqui continuam depois de trocar de perfil na demo ----------
  const criadosL = [], criadosQ = [];
  const _loadDemo = loadDemo;
  loadDemo = () => { _loadDemo(); dados(); criadosL.forEach(l => { l.id = nextId(lanc); lanc.push(l) }); criadosQ.forEach(q => { q.id = nextId(quotes); quotes.unshift(q) }) };

  // ---------- estilos só desta parte ----------
  document.head.insertAdjacentHTML("beforeend", `<style>
  .pm-row{display:grid;grid-template-columns:minmax(0,1fr) 84px 84px 110px 34px;gap:8px;align-items:center}
  .pm-row .sub{text-align:right;font-weight:700}
  .pm-amb{border:1px solid var(--line);border-radius:14px;padding:12px;display:grid;gap:8px;background:var(--surface-2)}
  .pm-amb .ah{display:flex;gap:8px;align-items:center}
  .pm-amb .ah .input{font-weight:700}
  .pm-sum{display:grid;gap:6px;border:1px solid var(--line);border-radius:14px;padding:14px}
  .pm-sum div{display:flex;justify-content:space-between;gap:10px}
  .pm-sum .big{font-size:18px;font-weight:800;border-top:1px solid var(--line);padding-top:8px}
  .pm-bar{height:8px;border-radius:99px;background:var(--surface-2);overflow:hidden}
  .pm-bar i{display:block;height:100%;background:linear-gradient(90deg,#3A7BD5,#5AAEE6)}
  .pm-tab{display:grid;grid-template-columns:minmax(0,1fr) 70px 96px 96px 96px 34px;gap:8px;align-items:center}
  @media (max-width:640px){.pm-row{grid-template-columns:1fr 1fr 1fr 34px}.pm-row>:first-child{grid-column:1/-1}.pm-row.eyebrow>:first-child{display:none}
   .pm-tab{grid-template-columns:1fr 1fr 1fr 34px}.pm-tab .nm{grid-column:1/-1}}
  </style>`);

  let aba = "med", filtro = "abertas";

  VIEWS.prc = () => {
    const D = dados();
    $("#main").innerHTML = head("Precificação e medição", "Levante a obra por ambiente, calcule o preço pela sua tabela e meça o que já foi feito para cobrar.", aba === "med" ? `<button class="btn primary" id="pmNew">+ Nova medição</button>` : `<button class="btn" id="pmCfg">Margem e impostos</button><button class="btn primary" id="ptNew">+ Serviço</button>`)
      + `<div class="toolbar"><div class="tabs" id="pmAbas"><button data-a="med" class="${aba === "med" ? "active" : ""}">Medições</button><button data-a="tab" class="${aba === "tab" ? "active" : ""}">Tabela de preços</button></div></div><div id="pmBody"></div>`;
    $$("#pmAbas button").forEach(b => b.onclick = () => { aba = b.dataset.a; VIEWS.prc() });
    if (aba === "med") { listaMed(D); $("#pmNew").onclick = () => editar() } else { tabela(D); $("#ptNew").onclick = () => servForm(); $("#pmCfg").onclick = cfgForm }
  };

  function listaMed(D) {
    const cs = D.med.map(m => [m, contas(m)]);
    const abertas = cs.filter(([m]) => m.status !== "Concluída");
    const emExec = cs.filter(([m]) => m.status === "Em execução");
    const aFat = cs.reduce((s, [, c]) => s + c.aFaturar, 0);
    const marg = cs.length ? cs.reduce((s, [, c]) => s + (c.total ? c.lucro / c.total : 0), 0) / cs.length : 0;
    const lista = cs.filter(([m]) => filtro === "todas" || (filtro === "abertas" ? m.status !== "Concluída" : m.status === "Concluída")).sort((a, b) => b[0].d.localeCompare(a[0].d));
    $("#pmBody").innerHTML = `<div class="grid kpis" style="margin:14px 0">
   <div class="card kpi"><div class="eyebrow">Em aberto</div><div class="v num">${abertas.length}</div><div class="d">${brl0(abertas.reduce((s, [, c]) => s + c.total, 0))} em serviços</div></div>
   <div class="card kpi"><div class="eyebrow">Em execução</div><div class="v num">${emExec.length}</div><div class="d">${emExec.length ? pct(emExec.reduce((s, [, c]) => s + c.pct, 0) / emExec.length) + " feito em média" : "Nenhuma obra medindo"}</div></div>
   <div class="card kpi"><div class="eyebrow">Feito e não cobrado</div><div class="v num ${aFat > 0 ? "down" : ""}">${brl0(aFat)}</div><div class="d">Lance a medição para cobrar</div></div>
   <div class="card kpi"><div class="eyebrow">Lucro médio</div><div class="v num">${pct(marg)}</div><div class="d">depois de material, mão de obra e impostos</div></div>
  </div>
  <div class="toolbar"><div class="tabs" id="pmF">${[["abertas", "Em aberto"], ["concl", "Concluídas"], ["todas", "Todas"]].map(([k, l]) => `<button data-f="${k}" class="${filtro === k ? "active" : ""}">${l}</button>`).join("")}</div></div>
  <div class="card"><div class="list">${lista.map(([m, c]) => `<div class="row click" data-m="${m.id}"><span class="ev-ic">📐</span><div class="grow"><div class="t">${esc(clientById(m.cli).name)} · ${esc(m.titulo)}</div><div class="s">${m.n} · ${fd(m.d)} · ${m.amb.length} ${m.amb.length === 1 ? "ambiente" : "ambientes"}${m.orc ? " · " + esc(m.orc) : ""}</div>${m.status === "Em execução" ? `<div class="pm-bar" style="margin-top:6px;max-width:260px"><i style="width:${pct(c.pct)}"></i></div>` : ""}</div><div style="text-align:right;display:grid;gap:4px;justify-items:end"><span class="chip ${ST_M[m.status]}">${m.status}</span><span class="s num">${brl0(c.total)}${m.status === "Em execução" ? " · " + pct(c.pct) + " feito" : ""}</span></div></div>`).join("") || `<p class="s" style="margin:0">Nenhuma medição aqui. Toque em "+ Nova medição" para levantar uma obra.</p>`}</div></div>`;
    $$("#pmF button").forEach(b => b.onclick = () => { filtro = b.dataset.f; VIEWS.prc() });
    $$("#pmBody [data-m]").forEach(r => r.onclick = () => editar(D.med.find(m => m.id === +r.dataset.m)));
  }

  /* ---------- medição: levantamento, preço e execução ---------- */
  function editar(m0) {
    const D = dados();
    if (!clients.length) { toast("Cadastre um cliente antes."); go("cli"); return }
    const m = m0 ? JSON.parse(JSON.stringify(m0)) : { cli: clients[0].id, titulo: "", d: HOJE, status: "Levantamento", margem: D.cfg.margem, imposto: D.cfg.imposto, desconto: 0, obs: "", amb: [amb("Banheiro", MODELOS["Banheiro"])], faturado: 0, orc: "" };
    const opts = sel => CATS_P.map(cat => `<optgroup label="${esc(cat)}">${D.tab.filter(t => t.cat === cat).map(t => `<option value="${t.id}" ${t.id === +sel ? "selected" : ""}>${esc(t.nome)} (${UN[t.un]})</option>`).join("")}</optgroup>`).join("");
    const mede = () => ["Em execução", "Concluída"].includes(m.status);
    modal(`<div class="sheet-head"><div><div class="eyebrow">${m0 ? m0.n : "Nova medição"}</div><h2>${m0 ? esc(m0.titulo) : "Levantar obra"}</h2></div><button class="x" data-close aria-label="Fechar">×</button></div>
  <div class="form-grid"><div class="field"><label for="pmC">Cliente</label><select class="input" id="pmC">${clients.map(c => `<option value="${c.id}" ${c.id === m.cli ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></div>
   <div class="field"><label for="pmT">Serviço / obra</label><input class="input" id="pmT" value="${esc(m.titulo)}" placeholder="Ex.: Reforma hidráulica do apartamento"></div>
   <div class="field"><label for="pmD">Data do levantamento</label><input class="input" type="date" id="pmD" value="${m.d}"></div>
   <div class="field"><label for="pmS">Situação</label><select class="input" id="pmS">${Object.keys(ST_M).map(s => `<option ${s === m.status ? "selected" : ""}>${s}</option>`).join("")}</select></div></div>
  <div id="pmAmbs" class="grid" style="gap:10px"></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span class="s">Adicionar ambiente:</span>${Object.keys(MODELOS).map(k => `<button class="btn sm" data-mod="${esc(k)}">+ ${esc(k)}</button>`).join("")}<button class="btn sm" data-mod="">+ Em branco</button></div>
  <div class="form-grid"><div class="field"><label for="pmMg">Margem de lucro (%)</label><input class="input num" type="number" step="0.5" id="pmMg" value="${m.margem}"></div><div class="field"><label for="pmIm">Impostos sobre a nota (%)</label><input class="input num" type="number" step="0.5" id="pmIm" value="${m.imposto}"></div><div class="field"><label for="pmDs">Desconto (R$)</label><input class="input num" type="number" step="0.01" min="0" id="pmDs" value="${m.desconto || 0}"></div></div>
  <div class="pm-sum num" id="pmSum"></div>
  <div class="field"><label for="pmO">Observações (vão para o orçamento)</label><textarea class="input" id="pmO" placeholder="Ex.: Não inclui quebra e acabamento de piso e revestimento.">${esc(m.obs)}</textarea></div>
  <p class="s form-err" id="pmErr" hidden></p>
  <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">${m0 ? `<button class="btn ghost" id="pmDel">Excluir</button>` : "<span></span>"}<span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="pmLanc" hidden>Lançar medição a receber</button><button class="btn" id="pmOrc">Gerar orçamento</button><button class="btn primary" id="pmSave">Salvar</button></span></div>`, true);

    const lerTopo = () => { m.cli = +$("#pmC").value; m.titulo = $("#pmT").value.trim(); m.d = $("#pmD").value || HOJE; m.status = $("#pmS").value; m.margem = +$("#pmMg").value || 0; m.imposto = +$("#pmIm").value || 0; m.desconto = +$("#pmDs").value || 0; m.obs = $("#pmO").value.trim() };
    const resumo = () => {
      lerTopo(); const c = contas(m);
      $$("#pmAmbs [data-sub]").forEach(el => { const [a, i] = el.dataset.sub.split("-").map(Number), it = m.amb[a].itens[i]; el.textContent = brl(precoUn(m, it) * it.qtd) });
      $$("#pmAmbs [data-at]").forEach(el => { const a = m.amb[+el.dataset.at]; el.textContent = brl(a.itens.reduce((s, it) => s + precoUn(m, it) * it.qtd, 0)) });
      $("#pmSum").innerHTML = `<div><span class="s">Material</span><span>${brl(c.mat)}</span></div><div><span class="s">Mão de obra</span><span>${brl(c.mao)}</span></div><div><span class="s">Custo total</span><b>${brl(c.custo)}</b></div>
      <div><span class="s">Impostos (${m.imposto}%)</span><span>${brl(c.imposto)}</span></div>${c.desc ? `<div><span class="s">Desconto</span><span>− ${brl(c.desc)}</span></div>` : ""}
      <div><span class="s">Lucro</span><span class="${c.lucro < 0 ? "down" : ""}">${brl(c.lucro)} · ${c.total ? pct(c.lucro / c.total) : "0%"}</span></div>
      <div class="big"><span>Preço para o cliente</span><span>${brl(c.total)}</span></div>
      ${mede() ? `<div style="margin-top:6px"><span class="s">Executado</span><span>${brl(c.exec)} · ${pct(c.pct)}</span></div><div class="pm-bar"><i style="width:${pct(c.pct)}"></i></div><div><span class="s">Já cobrado</span><span>${brl(m.faturado || 0)}</span></div><div><span class="s">Feito e não cobrado</span><b>${brl(c.aFaturar)}</b></div>` : ""}`;
      const lb = $("#pmLanc"); lb.hidden = !(mede() && c.aFaturar > 0.5); lb.textContent = `Lançar ${brl0(c.aFaturar)} a receber`;
    };
    const draw = () => {
      $("#pmAmbs").innerHTML = m.amb.map((a, ai) => `<div class="pm-amb"><div class="ah"><input class="input" data-an="${ai}" value="${esc(a.nome)}" aria-label="Nome do ambiente"><b class="num" data-at="${ai}" style="white-space:nowrap"></b><button class="x" data-arm="${ai}" aria-label="Remover ambiente">×</button></div>
       <div class="pm-row eyebrow"><span>Serviço</span><span>Medido</span><span>${mede() ? "Feito" : ""}</span><span style="text-align:right">Subtotal</span><span></span></div>
       ${a.itens.map((it, ii) => `<div class="pm-row"><select class="input" data-k="sv" data-i="${ai}-${ii}" aria-label="Serviço">${opts(it.sv)}</select><input class="input num" type="number" min="0" step="any" data-k="qtd" data-i="${ai}-${ii}" value="${it.qtd}" aria-label="Quantidade medida"><input class="input num" type="number" min="0" step="any" data-k="feito" data-i="${ai}-${ii}" value="${it.feito || 0}" aria-label="Quantidade feita" ${mede() ? "" : "hidden"}>${mede() ? "" : "<span></span>"}<span class="sub num" data-sub="${ai}-${ii}"></span><button class="x" data-rm="${ai}-${ii}" aria-label="Remover">×</button></div>`).join("")}
       <button class="btn sm" data-add="${ai}" style="justify-self:start">+ Item</button></div>`).join("") || `<p class="s" style="margin:0">Adicione um ambiente para começar.</p>`;
      $$("#pmAmbs [data-an]").forEach(i => i.oninput = () => m.amb[+i.dataset.an].nome = i.value);
      $$("#pmAmbs [data-i]").forEach(i => i.oninput = i.onchange = () => { const [a, ii] = i.dataset.i.split("-").map(Number); m.amb[a].itens[ii][i.dataset.k] = +i.value || 0; resumo() });
      $$("#pmAmbs [data-rm]").forEach(b => b.onclick = () => { const [a, ii] = b.dataset.rm.split("-").map(Number); m.amb[a].itens.splice(ii, 1); draw() });
      $$("#pmAmbs [data-arm]").forEach(b => b.onclick = () => { m.amb.splice(+b.dataset.arm, 1); draw() });
      $$("#pmAmbs [data-add]").forEach(b => b.onclick = () => { m.amb[+b.dataset.add].itens.push({ sv: D.tab[0].id, qtd: 1, feito: 0 }); draw() });
      resumo();
    };
    $$("[data-mod]").forEach(b => b.onclick = () => { const k = b.dataset.mod, n = m.amb.filter(a => a.nome.startsWith(k || "Ambiente")).length; m.amb.push(k ? amb(n ? `${k} ${n + 1}` : k, MODELOS[k]) : { nome: "Ambiente " + (m.amb.length + 1), itens: [{ sv: D.tab[0].id, qtd: 1, feito: 0 }] }); draw() });
    ["#pmMg", "#pmIm", "#pmDs"].forEach(s => $(s).oninput = resumo);
    $("#pmS").onchange = draw;

    const validar = () => {
      lerTopo(); m.amb.forEach(a => a.itens = a.itens.filter(it => it.qtd > 0)); m.amb = m.amb.filter(a => a.itens.length);
      const err = t => { $("#pmErr").textContent = t; $("#pmErr").hidden = false; return false };
      if (!m.titulo) return err("Escreva o serviço ou a obra.");
      if (!m.amb.length) return err("Adicione pelo menos um ambiente com itens.");
      return true;
    };
    const gravar = () => {
      if (m0) Object.assign(m0, m); else { m.id = ++D.seq; m.n = "MED-" + String(m.id).padStart(3, "0"); D.med.push(m); m0 = m }
      salvar(); return m0;
    };
    $("#pmSave").onclick = () => { if (!validar()) return; gravar(); closeModal(); VIEWS.prc(); toast("Medição salva") };
    $("#pmOrc").onclick = () => {
      if (!validar()) return; const reg = gravar(), c = contas(reg), k = c.bruto ? c.total / c.bruto : 1;
      const items = []; reg.amb.forEach(a => a.itens.forEach(it => { const s = sv(it.sv); items.push([`${a.nome} · ${s.nome}`, it.qtd, Math.round(precoUn(reg, it) * k * 100) / 100]) }));
      const q = { id: nextId(quotes), n: nextQuoteNumber(), client: reg.cli, date: HOJE, status: "Rascunho", title: reg.titulo, items, note: [reg.obs, `Conforme levantamento ${reg.n} de ${fd(reg.d)}.`].filter(Boolean).join("\n") };
      quotes.unshift(q); criadosQ.push(q);
      reg.orc = q.n; if (reg.status === "Levantamento") reg.status = "Orçado"; salvar();
      closeModal(); toast(`Orçamento ${q.n} criado`); pdfPreview(q);
    };
    $("#pmLanc").onclick = () => {
      if (!validar()) return; const reg = gravar(), c = contas(reg), v = Math.round(c.aFaturar * 100) / 100; if (v <= 0) return;
      const cli = clientById(reg.cli), ob = obras.find(o => o.client === reg.cli && o.end >= HOJE);
      const l = { id: nextId(lanc), type: "in", d: HOJE, desc: `Medição ${reg.n} · ${pct(c.pct)} executado · ${reg.titulo}`, cat: "Obra", who: cli.contact || cli.name, obra: ob ? ob.id : null, pay: "PIX", v, paid: false };
      lanc.push(l); criadosL.push(l); reg.faturado = Math.round(((+reg.faturado || 0) + v) * 100) / 100;
      if (c.pct >= .999) reg.status = "Concluída"; salvar();
      closeModal(); VIEWS.prc(); toast(`${brl(v)} lançado a receber no Financeiro`);
    };
    const del = $("#pmDel"); if (del) twoStep(del, "Toque de novo para excluir", () => { D.med = D.med.filter(x => x.id !== m0.id); salvar(); closeModal(); VIEWS.prc(); toast("Medição excluída") });
    draw();
  }

  /* ---------- tabela de preços ---------- */
  function tabela(D) {
    $("#pmBody").innerHTML = `<div class="card" style="margin:14px 0"><p class="s" style="margin:0">Preço para o cliente = (material + mão de obra) com <b>${D.cfg.margem}%</b> de margem e <b>${D.cfg.imposto}%</b> de impostos. Os valores abaixo são exemplos: ajuste para os preços do Grupo Azul. Medições novas usam a tabela atual.</p></div>`
      + CATS_P.map(cat => { const l = D.tab.filter(t => t.cat === cat); return l.length ? `<div class="card" style="margin-bottom:12px"><div class="eyebrow" style="margin-bottom:8px">${esc(cat)}</div><div class="list">${l.map(t => { const p = (t.mat + t.mao) * fator(D.cfg); return `<div class="row click" data-t="${t.id}"><div class="grow"><div class="t">${esc(t.nome)}</div><div class="s">por ${UN[t.un]} · material ${brl(t.mat)} · mão de obra ${brl(t.mao)}</div></div><b class="num">${brl(p)}</b></div>` }).join("")}</div></div>` : "" }).join("");
    $$("#pmBody [data-t]").forEach(r => r.onclick = () => servForm(D.tab.find(t => t.id === +r.dataset.t)));
  }
  function servForm(t) {
    const D = dados(), v = t || { cat: CATS_P[0], nome: "", un: "pt", mat: 0, mao: 0 };
    modal(`<div class="sheet-head"><div><div class="eyebrow">Tabela de preços</div><h2>${t ? "Editar serviço" : "Novo serviço"}</h2></div><button class="x" data-close aria-label="Fechar">×</button></div>
  <div class="field"><label for="tsN">Serviço</label><input class="input" id="tsN" value="${esc(v.nome)}" placeholder="Ex.: Ponto de água filtrada"></div>
  <div class="form-grid"><div class="field"><label for="tsC">Grupo</label><select class="input" id="tsC">${CATS_P.map(c => `<option ${c === v.cat ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div><div class="field"><label for="tsU">Cobrado por</label><select class="input" id="tsU">${Object.entries(UN).map(([k, l]) => `<option value="${k}" ${k === v.un ? "selected" : ""}>${l}</option>`).join("")}</select></div>
  <div class="field"><label for="tsM">Material (R$)</label><input class="input num" type="number" min="0" step="0.01" id="tsM" value="${v.mat}"></div><div class="field"><label for="tsO">Mão de obra (R$)</label><input class="input num" type="number" min="0" step="0.01" id="tsO" value="${v.mao}"></div></div>
  <p class="s" id="tsP" style="margin:0"></p><p class="s form-err" id="tsErr" hidden></p>
  <div style="display:flex;justify-content:space-between;gap:8px">${t ? `<button class="btn ghost" id="tsDel">Excluir</button>` : "<span></span>"}<span style="display:flex;gap:8px"><button class="btn" data-close>Cancelar</button><button class="btn primary" id="tsGo">Salvar</button></span></div>`);
    const prev = () => $("#tsP").textContent = `Preço para o cliente: ${brl(((+$("#tsM").value || 0) + (+$("#tsO").value || 0)) * fator(D.cfg))} por ${UN[$("#tsU").value]}`;
    ["#tsM", "#tsO", "#tsU"].forEach(s => $(s).oninput = $(s).onchange = prev); prev();
    $("#tsGo").onclick = () => {
      const nome = $("#tsN").value.trim(); if (!nome) { $("#tsErr").textContent = "Escreva o nome do serviço."; $("#tsErr").hidden = false; return }
      const n = { cat: $("#tsC").value, nome, un: $("#tsU").value, mat: +$("#tsM").value || 0, mao: +$("#tsO").value || 0 };
      if (t) Object.assign(t, n); else D.tab.push({ id: D.tab.reduce((x, y) => Math.max(x, y.id), 0) + 1, ...n });
      salvar(); closeModal(); VIEWS.prc(); toast("Tabela de preços salva");
    };
    const del = $("#tsDel"); if (del) {
      const usado = D.med.some(m => m.amb.some(a => a.itens.some(it => it.sv === t.id)));
      if (usado) del.onclick = () => toast("Esse serviço está em uma medição. Tire de lá antes de excluir.");
      else twoStep(del, "Toque de novo para excluir", () => { D.tab = D.tab.filter(x => x.id !== t.id); salvar(); closeModal(); VIEWS.prc() });
    }
  }
  function cfgForm() {
    const D = dados();
    modal(`<div class="sheet-head"><div><div class="eyebrow">Padrão para medições novas</div><h2>Margem e impostos</h2></div><button class="x" data-close aria-label="Fechar">×</button></div>
  <div class="form-grid"><div class="field"><label for="cfM">Margem de lucro (%)</label><input class="input num" type="number" step="0.5" id="cfM" value="${D.cfg.margem}"></div><div class="field"><label for="cfI">Impostos sobre a nota (%)</label><input class="input num" type="number" step="0.5" id="cfI" value="${D.cfg.imposto}"></div></div>
  <p class="s" style="margin:0">Cada medição pode ter a sua própria margem. Isso muda só as próximas.</p>
  <div style="display:flex;justify-content:flex-end;gap:8px"><button class="btn" data-close>Cancelar</button><button class="btn primary" id="cfGo">Salvar</button></div>`);
    $("#cfGo").onclick = () => { D.cfg = { margem: +$("#cfM").value || 0, imposto: +$("#cfI").value || 0 }; salvar(); closeModal(); VIEWS.prc(); toast("Padrão salvo") };
  }

  /* ---------- menu ---------- */
  ICON.prc = '<path d="M3 17 17 3l4 4L7 21H3z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>';
  PAGES.splice(PAGES.findIndex(p => p[0] === "orc"), 0, ["prc", "Precificação e medição"]);
  ALLOWED.admin.push("prc"); ALLOWED.fin.push("prc");
})();
