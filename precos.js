/* Precificação e medição de obra (para obras com construtora):
   1 · Equipe e serviços  → imposto, margem, caução, retenção de INSS, prazo,
                             recursos (quem trabalha e a diária) e serviços por cômodo
   2 · Orçamento          → valor por cômodo ou detalhado, cenários de INSS, PDF
   3 · Controle de avanço → % acumulado de cada serviço em cada medição
   4 · Relatório por medição → o que cobrar nesta medição (com caução), PDF, lança a receber
   5 · Prestadores        → o que cada pessoa já tem medido e o saldo
   Demonstração: salva no navegador. App real: tabela ga_medicoes (supabase/010_medicoes.sql),
   só para o administrador. Link direto: /medicao abre o app nesta aba. */
(() => {

  const KEY = "ga-medicao-demo";
  const INSS = { nenhuma: "Sem retenção de INSS", empresa: "Retenção só da empresa (11% da nota)", prest: "Retenção da empresa e dos prestadores" };
  const MODELO = [["Hidráulica", 1], ["Esgoto chão", 1.5], ["Esgoto parede", 1], ["Acabamento", .5]];
  const GERAIS = ["Prumada de água fria", "Prumada de água quente", "Barrilete", "Instalação de aquecedor", "Instalação de pressurizador", "Teste de estanqueidade", "Ligação de louças e metais"];
  const ABAS = [["serv", "1 · Equipe e serviços"], ["orc", "2 · Orçamento"], ["av", "3 · Controle de avanço"], ["rel", "4 · Relatório por medição"], ["pre", "5 · Prestadores"]];

  let D = null, aberta = null, aba = "serv", vistaRel = "comodo", relAv = null, avG = "", avQ = "";
  const criadosL = [], criadosQ = [];
  // app real: guarda cada obra numa linha de ga_medicoes; só grava as que mudaram
  let falta010 = false, snap = {}, pend = 0;
  const linha = o => ({ nome: o.nome, cliente_id: o.cli || null, dados: o, atualizado_em: new Date().toISOString() });
  async function salvarReal() {
    for (const o of D.obras) {
      const j = JSON.stringify(o); if (snap[o.id] === j) continue;
      pend++;
      try { await live(sb.from("ga_medicoes").update(linha(o)).eq("id", o.id)); snap[o.id] = j }
      catch (e) { console.error(e); toast("Não foi possível salvar. " + friendly(e)) }
      finally { pend-- }
    }
  }
  // link público (/medicao → ?m=1): sem login, a pessoa só informa nome e WhatsApp
  const PUBM = typeof PUB !== "undefined" && PUB, PKEY = "ga-medicao-pessoa", CKEY = "ga-medicao-chave";
  let pessoa = null, falta011 = false, porTel = true; // porTel: SQL 012 rodado (obras achadas pelo WhatsApp)
  const chave = () => { let c = null; try { c = localStorage.getItem(CKEY) } catch (e) { } if (!c) { c = (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, x => (x ^ Math.random() * 16 >> x / 4).toString(16))); try { localStorage.setItem(CKEY, c) } catch (e) { } } return c };
  const rpcSalvar = o => live(porTel ? sb.rpc("ga_med_tel_salvar", { p_tel: pessoa.tel, p_id: o.id || null, p_nome: o.nome, p_autor: pessoa.nome, p_dados: o }) : sb.rpc("ga_med_pub_salvar", { p_chave: chave(), p_id: o.id || null, p_nome: o.nome, p_autor: pessoa.nome, p_tel: pessoa.tel, p_dados: o }));
  const soDig = t => { const d = String(t || "").replace(/\D/g, ""); return d.length >= 12 && d.startsWith("55") ? d.slice(2) : d };
  async function salvarPub() {
    for (const o of D.obras) {
      const j = JSON.stringify(o); if (snap[o.id] === j) continue;
      pend++;
      try { await rpcSalvar(o); snap[o.id] = j } catch (e) { console.error(e); toast("Não foi possível salvar. Confira a internet e tente de novo.") }
      finally { pend-- }
    }
  }
  const cliente = o => o.cliNome != null || !o.cli ? { name: o.cliNome || "Sem cliente", contact: "", city: "", phone: "" } : clientById(o.cli);
  const usaTexto = () => PUBM || !clients.length;
  const salvar = () => {
    if (PUBM && !DEMO) { salvarPub(); return }
    if (!DEMO) { salvarReal(); return }
    try { localStorage.setItem(PUBM ? KEY + "-pub" : KEY, JSON.stringify(D)) } catch (e) { }
  };
  const num = v => (+String(v).replace(",", ".")) || 0;
  const pct = v => (Math.round(v * 1000) / 10).toLocaleString("pt-BR") + "%";
  const dias = v => (+v).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  const nid = arr => arr.reduce((m, x) => Math.max(m, +String(x.id).replace(/\D/g, "") || 0), 0) + 1;

  function dados() {
    if (D) return D;
    if (PUBM) { try { D = DEMO ? JSON.parse(localStorage.getItem(KEY + "-pub") || "null") : null } catch (e) { } return (D = D || { obras: [] }) }
    if (!DEMO) return (D = { obras: [] });
    try { D = JSON.parse(localStorage.getItem(KEY) || "null") } catch (e) { D = null }
    if (!D || !D.obras) { D = { obras: [] }; semear(); salvar() }
    return D;
  }
  const recursosPadrao = () => staff.filter(e => e.active && e.access === "tec" && e.daily).slice(0, 4).map((e, i) => ({ id: e.id, nome: e.name, diaria: e.daily, inss: i > 1, resp: i === 0, padrao: i < 2 }));
  function novaObra(nome, cli) {
    return { id: nid(D.obras), nome, cli, d: HOJE, imp: 10, marg: 25, caucao: 5, inss: "nenhuma", diasSem: 5, diasMes: 20, fechada: false, rec: recursosPadrao(), serv: [], av: [], lanc: {} };
  }
  function addComodo(o, nome, quais) {
    const eq = o.rec.filter(r => r.padrao).map(r => r.id);
    MODELO.forEach(([s, d], i) => { if (!quais || quais[i]) o.serv.push({ id: "s" + nid(o.serv), grupo: nome, nome: s, forma: "diaria", dias: d, fixo: 0, equipe: [...eq] }) });
  }
  function addGeral(o, nome, d) { o.serv.push({ id: "s" + nid(o.serv), grupo: "Serviços gerais", nome, forma: "diaria", dias: d, fixo: 0, equipe: o.rec.filter(r => r.padrao).map(r => r.id) }) }
  function semear() {
    const c = clients[0]; if (!c) return;
    const o = novaObra("Torre Jardins · apto 152", c.id); D.obras.push(o); o.d = addDays(HOJE, -35); o.fechada = true; o.inss = "empresa";
    ["Banheiro suíte", "Banheiro social", "Lavabo", "Cozinha", "Área de serviço"].forEach(n => addComodo(o, n));
    addGeral(o, "Prumada de água quente", 2); addGeral(o, "Teste de estanqueidade", .5);
    const ult = o.serv.find(s => s.nome === "Teste de estanqueidade"); ult.forma = "fixo"; ult.fixo = 450;
    const p1 = {}, p2 = {};
    o.serv.forEach(s => { if (s.nome === "Hidráulica" || s.nome === "Esgoto chão") { p1[s.id] = 100; p2[s.id] = 100 } else if (s.nome === "Esgoto parede") { p1[s.id] = 50; p2[s.id] = 100 } else if (s.nome === "Prumada de água quente") { p1[s.id] = 30; p2[s.id] = 80 } });
    o.av = [{ id: "a1", nome: "Medição 1", d: addDays(HOJE, -20), pct: p1 }, { id: "a2", nome: "Medição 2", d: addDays(HOJE, -5), pct: p2 }];
    o.lanc = { a1: true };
    const o2 = novaObra("Casa Alto de Pinheiros · reforma", (clients[1] || c).id); D.obras.push(o2); o2.d = addDays(HOJE, -3);
    ["Banheiro master", "Cozinha gourmet"].forEach(n => addComodo(o2, n)); addGeral(o2, "Instalação de aquecedor", 1);
  }

  /* ---------- contas ---------- */
  const rec = (o, id) => o.rec.find(r => r.id === id);
  // o que cada pessoa recebe por um serviço (líquido)
  function partes(o, s) {
    const eq = s.equipe.map(id => rec(o, id)).filter(Boolean), out = {};
    if (s.forma === "fixo") { if (eq.length) eq.forEach(r => out[r.id] = num(s.fixo) / eq.length); else out._ = num(s.fixo) }
    else eq.forEach(r => out[r.id] = num(s.dias) * num(r.diaria));
    return out;
  }
  // custo da empresa: na retenção "da empresa e dos prestadores" soma 20% sobre quem tem "Retém INSS"
  function custo(o, s, cen = o.inss) { const p = partes(o, s); return Object.entries(p).reduce((t, [id, v]) => t + v * (cen === "prest" && (rec(o, id) || {}).inss ? 1.2 : 1), 0) }
  const fator = (o, cen = o.inss) => (1 + num(o.marg) / 100) / Math.max(.05, 1 - num(o.imp) / 100 - (cen === "nenhuma" ? 0 : .11));
  const valor = (o, s, cen = o.inss) => custo(o, s, cen) * fator(o, cen);
  const total = (o, cen = o.inss) => o.serv.reduce((t, s) => t + valor(o, s, cen), 0);
  const custoT = o => o.serv.reduce((t, s) => t + custo(o, s), 0);
  const pctEm = (o, s, k) => { for (let j = k; j >= 0; j--) { const v = o.av[j] && o.av[j].pct[s.id]; if (v != null && v !== "") return Math.min(100, num(v)) / 100 } return 0 };
  const medidoAte = (o, k) => k < 0 ? 0 : o.serv.reduce((t, s) => t + valor(o, s) * pctEm(o, s, k), 0);
  const grupos = o => [...new Set(o.serv.map(s => s.grupo))];
  const totalDias = o => o.serv.reduce((t, s) => t + num(s.dias), 0);

  /* ---------- estilos só desta parte ---------- */
  document.head.insertAdjacentHTML("beforeend", `<style>
  .pm-tabs{display:flex;gap:4px;overflow-x:auto;border-bottom:1px solid var(--line);margin:4px 0 16px;scrollbar-width:none}
  .pm-tabs button{background:none;border:0;border-bottom:3px solid transparent;padding:10px 12px;font-weight:700;color:var(--muted);white-space:nowrap}
  .pm-tabs button.on{color:var(--fg);border-bottom-color:#3A7BD5}
  .pm-card{border-top:3px solid #3A7BD5}
  .paper .escopo{display:grid;gap:10px}
  .paper .esc-h{font-weight:800;color:#0a3f8c;font-size:12.5px;display:flex;gap:8px;align-items:baseline;border-bottom:1px solid #e3e8ef;padding-bottom:3px}
  .paper .esc-h span{font-family:var(--f-display);color:#3a7bd5;font-size:11px}
  .paper .escopo ul{margin:6px 0 0;padding-left:18px;columns:2;column-gap:24px}
  .paper .escopo li{break-inside:avoid;margin:0 0 3px}
  .paper .escopo li::marker{color:#3a7bd5}
  .pm-sec{font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin:16px 0 8px}
  .pm-kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
  .pm-kv .k{border:1px solid var(--line);border-radius:12px;padding:12px}
  .pm-kv .k b{display:block;font-size:20px;margin-top:4px}
  .pm-t{width:100%;border-collapse:collapse}
  .pm-t th{font-size:11px;color:var(--muted);text-align:left;padding:8px 6px;border-bottom:2px solid var(--line);white-space:nowrap;vertical-align:bottom}
  .pm-t td{padding:6px;border-bottom:1px solid var(--line);vertical-align:middle}
  .pm-t .r{text-align:right} .pm-t .g td{background:var(--surface-2);font-weight:800}
  .pm-t .tot td{font-weight:800;border-top:2px solid var(--fg)}
  .pm-t input.input,.pm-t select.input{padding:8px 10px;border-radius:9px;min-width:64px}
  .pm-t input.pc{width:76px;text-align:right} .pm-t input.pc.carry{border-style:dashed}
  .pm-eq{display:flex;gap:4px;flex-wrap:wrap}
  .pm-eq button{border:1px solid var(--line);background:none;border-radius:99px;padding:3px 8px;font-size:11px;font-weight:700;color:var(--muted)}
  .pm-eq button.on{background:#3A7BD5;border-color:#3A7BD5;color:#fff}
  .pm-chk{display:flex;flex-wrap:wrap;gap:8px 16px;margin:10px 0}
  .pm-chk label{display:flex;align-items:center;gap:6px;font-weight:600}
  .pm-chk small{color:var(--muted)}
  .pm-seg{display:inline-flex;border:1px solid var(--line);border-radius:12px;overflow:hidden}
  .pm-seg button{background:none;border:0;padding:9px 14px;font-weight:700;color:var(--muted)}
  .pm-seg button.on{background:var(--fg);color:var(--bg)}
  .pm-bar{height:8px;border-radius:99px;background:var(--surface-2);overflow:hidden}
  .pm-bar i{display:block;height:100%;background:linear-gradient(90deg,#3A7BD5,#5AAEE6)}
  .pm-legend{display:flex;gap:14px;font-size:12px;color:var(--muted);margin-top:8px}
  .pm-legend span::before{content:"";display:inline-block;width:12px;height:12px;border:1px solid var(--muted);border-radius:3px;margin-right:5px;vertical-align:-2px}
  .pm-legend .c::before{border-style:dashed}
  </style>`);

  /* ---------- tela ---------- */
  VIEWS.prc = () => {
    dados();
    if (PUBM && !DEMO && falta011) { $("#main").innerHTML = `<div class="card" style="max-width:520px;margin:40px auto"><h2>Quase pronto</h2><p class="s" style="margin:6px 0 0">Esta ferramenta ainda está sendo preparada pelo Grupo Azul. Tente de novo mais tarde.</p></div>`; return }
    if (!DEMO && !PUBM && falta010) { $("#main").innerHTML = head("Precificação e medição", "Orçamento e medição das obras") + `<div class="card"><h2>Quase pronto</h2><p class="s" style="margin:6px 0 0">Para usar esta parte, rode o arquivo <b>010_medicoes.sql</b> no SQL Editor do Supabase.</p></div>`; return }
    // no link público não há tela de resumo: fica sempre dentro de uma obra (troca pelo seletor)
    if (PUBM && !(aberta && D.obras.find(x => x.id === aberta)) && D.obras.length) { aberta = D.obras[D.obras.length - 1].id; aba = "serv" }
    const o = aberta && D.obras.find(x => x.id === aberta);
    if (!o) { aberta = null; lista(); return }
    const acoesPub = PUBM ? `${D.obras.length > 1 ? `<select class="input" id="pmTroca" aria-label="Trocar de obra" style="max-width:220px">${D.obras.map(x => `<option value="${x.id}"${x.id === o.id ? " selected" : ""}>${esc(x.nome)}</option>`).join("")}</select>` : ""}<button class="btn primary" id="pmNova">+ Nova obra</button>` : "";
    $("#main").innerHTML = head(`${PUBM ? "" : `<button class="btn sm ghost" id="pmVolta" aria-label="Voltar para a lista" style="margin-right:6px">←</button>`}${esc(o.nome)}`, `${esc(cliente(o).name)} · ${o.fechada ? "Obra fechada" : "Ainda é orçamento"} · ${brl(total(o))}${!PUBM && o.autor ? ` · Feito por ${esc(o.autor)}${o.autorTel ? " · " + esc(o.autorTel) : ""}` : ""}`, acoesPub)
      + `<nav class="pm-tabs" id="pmAbas">${ABAS.map(([k, l]) => `<button data-a="${k}" class="${aba === k ? "on" : ""}">${l}</button>`).join("")}</nav><div id="pmBody"></div>`;
    if (PUBM) { $("#pmNova").onclick = novaForm; if ($("#pmTroca")) $("#pmTroca").onchange = e => { aberta = +e.target.value; aba = "serv"; relAv = null; avG = ""; avQ = ""; VIEWS.prc(); window.scrollTo(0, 0) } }
    else $("#pmVolta").onclick = () => { aberta = null; VIEWS.prc(); window.scrollTo(0, 0) };
    $$("#pmAbas button").forEach(b => b.onclick = () => { aba = b.dataset.a; VIEWS.prc() });
    ({ serv: tabServ, orc: tabOrc, av: tabAv, rel: tabRel, pre: tabPre })[aba](o);
  };
  const muda = fn => { fn(); salvar(); redesenhar() };

  function lista() {
    const ob = [...D.obras].sort((a, b) => b.d.localeCompare(a.d));
    const fech = ob.filter(o => o.fechada), orc = ob.filter(o => !o.fechada);
    const aMedir = fech.reduce((t, o) => t + total(o) - medidoAte(o, o.av.length - 1), 0);
    const naoLanc = fech.reduce((t, o) => t + o.av.reduce((s, a, i) => s + (o.lanc[a.id] ? 0 : medidoAte(o, i) - medidoAte(o, i - 1)), 0), 0);
    $("#main").innerHTML = head("Precificação e medição", PUBM ? `Olá, ${esc(firstName(pessoa.nome))}! Cada obra tem a sua equipe, os seus serviços e as suas medições.` : "Cada obra tem a sua equipe, os seus serviços e as suas medições.", `${PUBM ? "" : `<button class="btn" id="pmLink">🔗 Copiar link</button>`}<button class="btn primary" id="pmNova">+ Nova obra</button>`) + `
  <div class="grid kpis" style="margin-bottom:14px">
   <div class="card kpi"><div class="eyebrow">Obras fechadas</div><div class="v num">${fech.length}</div><div class="d">${brl0(fech.reduce((t, o) => t + total(o), 0))} contratados</div></div>
   <div class="card kpi"><div class="eyebrow">Orçamentos</div><div class="v num">${orc.length}</div><div class="d">${brl0(orc.reduce((t, o) => t + total(o), 0))} aguardando</div></div>
   <div class="card kpi"><div class="eyebrow">A medir</div><div class="v num">${brl0(aMedir)}</div><div class="d">falta executar nas obras fechadas</div></div>
   ${PUBM ? `<div class="card kpi"><div class="eyebrow">Medido</div><div class="v num">${brl0(fech.reduce((t, o) => t + medidoAte(o, o.av.length - 1), 0))}</div><div class="d">somando as obras fechadas</div></div>` : `<div class="card kpi"><div class="eyebrow">Medido e não lançado</div><div class="v num ${naoLanc > 1 ? "down" : ""}">${brl0(naoLanc)}</div><div class="d">lance no relatório da medição</div></div>`}
  </div>
  ${[["Obras", fech, "Nenhuma obra fechada ainda. Quando o cliente aprovar, marque “Sim, fechada” no orçamento da obra."], ["Orçamentos", orc, "Nenhum orçamento em aberto."]].map(([t, l, vazio]) => `<div class="pm-sec">${t} · ${l.length}</div>
  <div class="card"><div class="list">${l.map(o => { const tt = total(o), m = medidoAte(o, o.av.length - 1); return `<div class="row click" data-o="${o.id}"><span class="ev-ic">📐</span><div class="grow"><div class="t">${esc(o.nome)}</div><div class="s">${esc(cliente(o).name)}${!PUBM && o.autor ? ` · <b>Feito por ${esc(o.autor)}</b>${o.autorTel ? " · " + esc(o.autorTel) : ""}` : ""} · ${o.serv.length} serviços · ${dias(totalDias(o))} dias${o.av.length ? " · " + o.av.length + (o.av.length === 1 ? " medição" : " medições") : ""}</div>${o.fechada ? `<div class="pm-bar" style="margin-top:6px;max-width:260px"><i style="width:${tt ? m / tt * 100 : 0}%"></i></div>` : ""}</div><div style="text-align:right"><b class="num">${brl0(tt)}</b><div class="s">${o.fechada ? pct(tt ? m / tt : 0) + " medido" : o.serv.length ? "orçamento" : "comece em Equipe e serviços"}</div></div></div>` }).join("") || `<p class="s" style="margin:0">${vazio}</p>`}</div></div>`).join("")}`;
    $("#pmNova").onclick = novaForm;
    if ($("#pmLink")) $("#pmLink").onclick = async () => {
      const url = location.origin + "/medicao" + (DEMO ? "?demo=1" : "");
      try { await navigator.clipboard.writeText(url); toast("Link copiado: " + url) }
      catch (e) { const i = document.createElement("textarea"); i.value = url; document.body.appendChild(i); i.select(); try { document.execCommand("copy"); toast("Link copiado: " + url) } catch (e2) { toast(url) } i.remove() }
    };
    $$("#main [data-o]").forEach(r => r.onclick = () => { aberta = +r.dataset.o; aba = "serv"; relAv = null; avG = ""; avQ = ""; VIEWS.prc(); window.scrollTo(0, 0) });
  }
  function novaForm() {
    modal(`<div class="sheet-head"><div><div class="eyebrow">Precificação e medição</div><h2>Nova obra</h2></div><button class="x" data-close aria-label="Fechar">×</button></div>
  <div class="field"><label for="noN">Nome da obra</label><input class="input" id="noN" placeholder="Ex.: Edifício Aurora · apto 81"></div>
  <div class="field"><label for="noC">Cliente / construtora</label>${usaTexto() ? `<input class="input" id="noC" placeholder="Ex.: Construtora Horizonte">` : `<select class="input" id="noC">${clients.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select>`}</div>
  <p class="s" style="margin:0">${PUBM ? "Depois você monta a equipe, com a diária de cada um, e os serviços por cômodo." : "A equipe já começa com os funcionários de campo e a diária de cada um. Depois é só ajustar."}</p>
  <div style="display:flex;justify-content:flex-end;gap:8px"><button class="btn" data-close>Cancelar</button><button class="btn primary" id="noGo">Criar obra</button></div>`);
    $("#noGo").onclick = async () => {
      const n = $("#noN").value.trim() || "Obra " + String(D.obras.length + 1).padStart(2, "0"), o = novaObra(n, usaTexto() ? null : +$("#noC").value);
      if (usaTexto()) o.cliNome = $("#noC").value.trim();
      if (PUBM) { o.rec = []; o.autor = pessoa.nome; o.autorTel = pessoa.tel }
      if (DEMO) { D.obras.push(o); salvar() }
      else if (PUBM) {
        const b = $("#noGo"); b.disabled = true;
        try { o.id = null; o.id = await rpcSalvar(o); D.obras.push(o); snap[o.id] = JSON.stringify(o) }
        catch (e) { console.error(e); toast("Não foi possível criar. Confira a internet e tente de novo."); b.disabled = false; return }
      }
      else {
        const b = $("#noGo"); b.disabled = true;
        try { o.autor = me.name; const r = await live(sb.from("ga_medicoes").insert({ nome: o.nome, cliente_id: o.cli, dados: o, autor_nome: me.name }).select("id").single()); o.id = r.id; D.obras.push(o); snap[o.id] = ""; await salvarReal() }
        catch (e) { console.error(e); toast("Não foi possível criar. " + friendly(e)); b.disabled = false; return }
      }
      closeModal(); aberta = o.id; aba = "serv"; VIEWS.prc(); window.scrollTo(0, 0);
    };
  }

  /* ---------- 1 · Equipe e serviços ---------- */
  function tabServ(o) {
    const f = (id, l, v, step = "0.5") => `<div class="field"><label for="${id}">${l}</label><input class="input num" type="number" step="${step}" min="0" id="${id}" value="${v}"></div>`;
    const td = totalDias(o);
    $("#pmBody").innerHTML = `
  <div class="card pm-card"><h2 style="margin:0">Obra</h2>
   <div class="pm-sec">Identificação</div>
   <div class="form-grid"><div class="field"><label for="oN">Nome da obra</label><input class="input" id="oN" value="${esc(o.nome)}"></div><div class="field"><label for="oC">Cliente / construtora</label>${usaTexto() || o.cliNome != null ? `<input class="input" id="oC" value="${esc(o.cliNome || "")}">` : `<select class="input" id="oC">${clients.map(c => `<option value="${c.id}" ${c.id === o.cli ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>`}</div></div>
   <div class="pm-sec">Preço e retenções</div>
   <div class="form-grid">${f("oI", "Imposto sobre a nota (%)", o.imp)}${f("oM", "Margem de lucro sobre o custo (%)", o.marg)}${f("oCa", "Caução por medição (%)", o.caucao)}<div class="field"><label for="oR">Retenção de INSS exigida pela construtora</label><select class="input" id="oR">${Object.entries({ nenhuma: "Nenhuma", empresa: "Só da empresa (11% da nota)", prest: "Da empresa e dos prestadores" }).map(([k, l]) => `<option value="${k}" ${k === o.inss ? "selected" : ""}>${l}</option>`).join("")}</select></div></div>
  </div>
  <div class="card pm-card" style="margin-top:14px"><h2 style="margin:0">Prazo previsto</h2>
   <div class="form-grid" style="margin-top:10px">${f("oS", "Dias de trabalho por semana", o.diasSem, "1")}${f("oMe", "Dias de trabalho por mês", o.diasMes, "1")}</div>
   <div class="pm-kv" style="margin-top:10px"><div class="k"><span class="s">Total de dias</span><b>${dias(td)} dias</b></div><div class="k"><span class="s">Em semanas</span><b>${dias(td / (num(o.diasSem) || 5))}</b></div><div class="k"><span class="s">Em meses</span><b>≈ ${dias(td / (num(o.diasMes) || 20))}</b></div></div>
   <p class="s" style="margin:10px 0 0">É a soma dos dias de todos os serviços, um depois do outro. Com frentes trabalhando ao mesmo tempo, o prazo real fica menor.</p>
  </div>
  <div class="card pm-card" style="margin-top:14px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h2 style="margin:0">Recursos</h2><button class="btn sm" id="rNovo">+ Novo recurso</button></div>
   <div class="table-wrap" style="margin-top:10px"><table class="pm-t"><thead><tr><th>Profissional</th><th>Diária (R$)</th><th>Retém INSS</th><th>Responsável</th><th>Equipe padrão</th><th></th></tr></thead><tbody>
   ${o.rec.map(r => `<tr><td><b>${esc(r.nome)}</b></td><td><input class="input num" type="number" min="0" step="10" data-rd="${r.id}" value="${r.diaria}" style="width:110px"></td><td><input type="checkbox" data-ri="${r.id}" ${r.inss ? "checked" : ""} aria-label="Retém INSS"></td><td><input type="radio" name="rResp" data-rr="${r.id}" ${r.resp ? "checked" : ""} aria-label="Responsável"></td><td><input type="checkbox" data-rp="${r.id}" ${r.padrao ? "checked" : ""} aria-label="Equipe padrão"></td><td><button class="btn sm ghost" data-rx="${r.id}">Tirar</button></td></tr>`).join("") || `<tr><td colspan="6" class="s">Nenhum recurso. Adicione quem vai trabalhar na obra.</td></tr>`}
   </tbody></table></div>
   <p class="s" style="margin:10px 0 0">“Equipe padrão” entra sozinha em cada serviço novo. <b>Retém INSS</b> só conta quando a retenção da construtora está em “Da empresa e dos prestadores”: soma 20% ao custo do que a pessoa recebe.</p>
  </div>
  <div class="card pm-card" style="margin-top:14px"><h2 style="margin:0">Modelos de serviço</h2>
   <div class="pm-sec">Cômodo</div>
   <input class="input" id="mN" placeholder="Nome do cômodo (ex.: Banheiro suíte)" style="max-width:360px">
   <div class="pm-chk">${MODELO.map(([s, d], i) => `<label><input type="checkbox" data-mc="${i}" checked> ${s} <small>${dias(d)} d</small></label>`).join("")}</div>
   <button class="btn primary" id="mAdd">Adicionar cômodo</button>
   <div class="pm-sec">Serviço geral</div>
   <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><input class="input" id="gN" list="gLista" placeholder="Escolha da lista ou escreva um novo" style="max-width:360px"><datalist id="gLista">${GERAIS.map(g => `<option value="${esc(g)}">`).join("")}</datalist><label class="s" for="gD">Dias</label><input class="input num" id="gD" type="number" min="0" step="0.5" value="1" style="width:80px"><button class="btn" id="gAdd">Adicionar</button></div>
   <p class="s" style="margin:10px 0 0">Cria os serviços já com nome, dias previstos e a equipe padrão. Depois é só ajustar na tabela abaixo.</p>
  </div>
  <div class="card pm-card" style="margin-top:14px"><h2 style="margin:0">Serviços</h2>
   <div class="table-wrap" style="margin-top:10px"><table class="pm-t"><thead><tr><th>Serviço</th><th>Forma</th><th>Dias</th><th>Equipe</th><th class="r">Custo</th><th class="r">Valor ao cliente</th><th></th></tr></thead><tbody>
   ${grupos(o).map(g => `<tr class="g"><td colspan="7"><input class="input" data-gn="${esc(g)}" value="${esc(g)}" aria-label="Nome do grupo" style="font-weight:800;max-width:280px"></td></tr>` + o.serv.filter(s => s.grupo === g).map(s => `<tr>
    <td><input class="input" data-sn="${s.id}" value="${esc(s.nome)}" aria-label="Serviço" style="min-width:150px"></td>
    <td><select class="input" data-sf="${s.id}" aria-label="Forma"><option value="diaria" ${s.forma === "diaria" ? "selected" : ""}>Diárias</option><option value="fixo" ${s.forma === "fixo" ? "selected" : ""}>Empreitada</option></select>${s.forma === "fixo" ? `<input class="input num" type="number" min="0" step="10" data-sx="${s.id}" value="${s.fixo}" aria-label="Valor da empreitada" title="Valor da empreitada (R$)" style="width:110px;margin-top:4px">` : ""}</td>
    <td><input class="input num" type="number" min="0" step="0.5" data-sd="${s.id}" value="${s.dias}" aria-label="Dias" style="width:76px"></td>
    <td><div class="pm-eq">${o.rec.map(r => `<button data-se="${s.id}|${r.id}" class="${s.equipe.includes(r.id) ? "on" : ""}" title="${esc(r.nome)}">${esc(firstName(r.nome))}</button>`).join("")}</div></td>
    <td class="r num">${brl(custo(o, s))}</td><td class="r num"><b>${brl(valor(o, s))}</b></td><td><button class="x" data-sr="${s.id}" aria-label="Remover serviço">×</button></td></tr>`).join("")).join("") || `<tr><td colspan="7" class="s">Nenhum serviço ainda. Adicione um cômodo ou um serviço geral acima.</td></tr>`}
   ${o.serv.length ? `<tr class="tot"><td colspan="4">Total · ${dias(totalDias(o))} dias</td><td class="r num">${brl(custoT(o))}</td><td class="r num">${brl(total(o))}</td><td></td></tr>` : ""}
   </tbody></table></div>
   <p class="s" style="margin:10px 0 0">Diárias: dias × diária de cada pessoa da equipe. Empreitada: valor fechado, dividido entre a equipe. Valor ao cliente = custo + ${o.marg}% de margem, com ${o.imp}% de imposto${o.inss === "nenhuma" ? "" : " e os 11% de INSS retido"} já embutidos.</p>
  </div>
  <div style="display:flex;justify-content:flex-end;margin-top:14px"><button class="btn ghost" id="oDel">🗑 Excluir esta obra</button></div>`;
    const on = (sel, ev, fn) => $$(sel).forEach(el => el[ev] = () => muda(() => fn(el)));
    on("#oN", "onchange", el => o.nome = el.value.trim() || o.nome); on("#oC", "onchange", el => { if (el.tagName === "INPUT") o.cliNome = el.value.trim(); else o.cli = +el.value });
    [["#oI", "imp"], ["#oM", "marg"], ["#oCa", "caucao"], ["#oS", "diasSem"], ["#oMe", "diasMes"]].forEach(([s, k]) => on(s, "onchange", el => o[k] = num(el.value)));
    on("#oR", "onchange", el => o.inss = el.value);
    on("[data-rd]", "onchange", el => rec(o, el.dataset.rd).diaria = num(el.value));
    on("[data-ri]", "onchange", el => rec(o, el.dataset.ri).inss = el.checked);
    on("[data-rp]", "onchange", el => rec(o, el.dataset.rp).padrao = el.checked);
    on("[data-rr]", "onchange", el => o.rec.forEach(r => r.resp = r.id === el.dataset.rr));
    $$("[data-rx]").forEach(b => twoStep(b, "Tirar mesmo?", () => muda(() => { const id = b.dataset.rx; o.rec = o.rec.filter(r => r.id !== id); o.serv.forEach(s => s.equipe = s.equipe.filter(x => x !== id)) })));
    $("#rNovo").onclick = () => recForm(o);
    twoStep($("#oDel"), "Toque de novo para excluir a obra e as medições", async () => {
      if (!DEMO) { try { await live(PUBM ? (porTel ? sb.rpc("ga_med_tel_excluir", { p_tel: pessoa.tel, p_id: o.id }) : sb.rpc("ga_med_pub_excluir", { p_chave: chave(), p_id: o.id })) : sb.from("ga_medicoes").delete().eq("id", o.id)) } catch (e) { toast("Não foi possível excluir. " + friendly(e)); return } }
      D.obras = D.obras.filter(x => x.id !== o.id); delete snap[o.id]; if (DEMO) salvar(); aberta = null; VIEWS.prc(); toast("Obra excluída");
    });
    $("#mAdd").onclick = () => { const n = $("#mN").value.trim(); if (!n) { toast("Escreva o nome do cômodo."); $("#mN").focus(); return } const q = MODELO.map((_, i) => $(`[data-mc="${i}"]`).checked); if (!q.some(Boolean)) { toast("Marque pelo menos um serviço."); return } muda(() => addComodo(o, n, q)); toast(`${n} adicionado`) };
    $("#gAdd").onclick = () => { const n = $("#gN").value.trim(); if (!n) { toast("Escolha ou escreva o serviço."); $("#gN").focus(); return } muda(() => addGeral(o, n, num($("#gD").value))) };
    on("[data-gn]", "onchange", el => { const novo = el.value.trim(); if (novo) o.serv.forEach(s => { if (s.grupo === el.dataset.gn) s.grupo = novo }) });
    const sv = id => o.serv.find(s => s.id === id);
    on("[data-sn]", "onchange", el => sv(el.dataset.sn).nome = el.value.trim() || sv(el.dataset.sn).nome);
    on("[data-sf]", "onchange", el => sv(el.dataset.sf).forma = el.value);
    on("[data-sx]", "onchange", el => sv(el.dataset.sx).fixo = num(el.value));
    on("[data-sd]", "onchange", el => sv(el.dataset.sd).dias = num(el.value));
    on("[data-se]", "onclick", el => { const [sid, rid] = el.dataset.se.split("|"), s = sv(sid); s.equipe = s.equipe.includes(rid) ? s.equipe.filter(x => x !== rid) : [...s.equipe, rid] });
    $$("[data-sr]").forEach(b => b.onclick = () => muda(() => { o.serv = o.serv.filter(s => s.id !== b.dataset.sr); o.av.forEach(a => delete a.pct[b.dataset.sr]) }));
  }
  function recForm(o) {
    const livres = staff.filter(e => e.active && e.access !== "admin" && !o.rec.some(r => r.id === e.id));
    modal(`<div class="sheet-head"><div><div class="eyebrow">Recursos da obra</div><h2>Novo recurso</h2></div><button class="x" data-close aria-label="Fechar">×</button></div>
  ${livres.length ? `<div class="field"><label for="nrF">Da equipe do Grupo Azul</label><select class="input" id="nrF"><option value="">Escolha…</option>${livres.map(e => `<option value="${e.id}">${esc(e.name)} · ${esc(e.role)}${e.daily ? " · " + brl0(e.daily) + "/dia" : ""}</option>`).join("")}</select></div><p class="s" style="margin:0;text-align:center">ou um prestador de fora</p>` : ""}
  <div class="form-grid"><div class="field"><label for="nrN">Nome</label><input class="input" id="nrN" placeholder="Ex.: João (ajudante)"></div><div class="field"><label for="nrD">Diária (R$)</label><input class="input num" id="nrD" type="number" min="0" step="10" value="250"></div></div>
  <div style="display:flex;justify-content:flex-end;gap:8px"><button class="btn" data-close>Cancelar</button><button class="btn primary" id="nrGo">Adicionar</button></div>`);
    const f = $("#nrF"); if (f) f.onchange = () => { const e = staff.find(x => x.id === f.value); if (e) { $("#nrN").value = e.name; $("#nrD").value = e.daily || 0 } };
    $("#nrGo").onclick = () => {
      const nome = $("#nrN").value.trim(); if (!nome) { toast("Escolha alguém da equipe ou escreva o nome."); return }
      const e = f && staff.find(x => x.id === f.value && x.name === nome), id = e ? e.id : "x" + Date.now().toString(36);
      o.rec.push({ id, nome, diaria: num($("#nrD").value), inss: false, resp: !o.rec.length, padrao: false }); salvar(); closeModal(); redesenhar();
    };
  }

  /* ---------- papel (PDF) com a marca ---------- */
  function papel(o, titulo, corpo, extra) {
    const c = cliente(o);
    return `<div class="paper">
  <div class="ph"><div class="lines bp-one" aria-hidden="true"></div><img src="${LOGO_DARK}" alt="${esc(EMPRESA.nome)}"><div class="doc"><b>${titulo}</b>${esc(o.nome)}<br>Emitido em ${fd(HOJE)}</div></div>
  <div class="pb">
   <div class="cols"><div><div class="lbl">Cliente</div><b>${esc(c.name)}</b>${c.contact ? "<br>" + esc(c.contact) : ""}${c.city ? "<br>" + esc(c.city) : ""}</div><div><div class="lbl">Obra</div><b>${esc(o.nome)}</b></div></div>
   ${corpo}
   ${extra || ""}
   <div class="sign">${esc(EMPRESA.nome)}</div>
  </div>${paperFoot(o.nome)}</div>`;
  }
  function imprimir(html, nome) {
    const root = $("#printRoot"), old = document.title; root.innerHTML = html; document.title = nome;
    document.body.classList.add("printing");
    const done = () => { document.body.classList.remove("printing"); root.innerHTML = ""; document.title = old; window.removeEventListener("afterprint", done) };
    window.addEventListener("afterprint", done);
    setTimeout(() => { window.print(); setTimeout(() => { if (document.body.classList.contains("printing")) done() }, 1500) }, 50);
    toast('Na janela que abrir, escolha "Salvar como PDF".');
  }
  const zap = (o, html, nome, texto) => { const c = cliente(o); if (window.gaEnviarPdfWhats) gaEnviarPdfWhats(html, nome, c.phone, texto); else imprimir(html, nome) };
  const seg = (id, val, ops) => `<div class="pm-seg" id="${id}">${ops.map(([k, l]) => `<button data-v="${k}" class="${val === k ? "on" : ""}">${l}</button>`).join("")}</div>`;

  /* ---------- 2 · Orçamento ---------- */
  // proposta comercial: só o escopo (etapas), o valor global e as condições. Nada de dias, diárias, custos, margem ou valor por item.
  function escopo(o) {
    return grupos(o).map(g => ({ g, itens: [...new Set(o.serv.filter(s => s.grupo === g).map(s => String(s.nome || "").trim()).filter(Boolean))] })).filter(x => x.itens.length);
  }
  const escopoTexto = o => { const E = escopo(o), um = E.length === 1; return E.map((x, i) => (um ? "" : `${i + 1}. ${x.g}\n`) + x.itens.map(n => `${um ? "" : "   "}• ${n}`).join("\n")).join("\n") };
  const condObs = o => `Valores de mão de obra de execução, com impostos inclusos. Prazo estimado de ${dias(Math.ceil(totalDias(o)))} dias de trabalho.${num(o.caucao) ? ` Caução contratual de ${o.caucao}% por medição, devolvida após o aceite final.` : ""}`;
  function papelOrc(o) {
    const E = escopo(o), um = E.length === 1, c = cliente(o);
    const lista = E.map((x, i) => `<div class="esc-g">${um ? "" : `<div class="esc-h"><span>${String(i + 1).padStart(2, "0")}</span>${esc(x.g)}</div>`}<ul>${x.itens.map(n => `<li>${esc(n)}</li>`).join("")}</ul></div>`).join("");
    return `<div class="paper">
  <div class="ph"><div class="lines bp-one" aria-hidden="true"></div><img src="${LOGO_DARK}" alt="${esc(EMPRESA.nome)}"><div class="doc"><b>PROPOSTA COMERCIAL</b>${esc(o.nome)}<br>Emitida em ${fd(HOJE)}<br>Válida por ${EMPRESA.validade} dias</div></div>
  <div class="pb">
   <div class="cols"><div><div class="lbl">Cliente</div><b>${esc(c.name)}</b>${c.contact ? "<br>" + esc(c.contact) : ""}${c.city ? "<br>" + esc(c.city) : ""}</div><div><div class="lbl">Obra</div><b>${esc(o.nome)}</b></div></div>
   <div><div class="lbl">Escopo dos serviços</div><div class="escopo">${lista}</div></div>
   <div class="tot num"><div class="g"><span>Valor global</span><span>${brl(total(o))}</span></div></div>
   <div><div class="lbl">Condições comerciais</div>
    <div class="cols"><div><b>Pagamento</b><br>${esc(EMPRESA.pagamento)}</div><div><b>Garantia</b><br>${esc(EMPRESA.garantia)}</div></div>
    <p style="margin:10px 0 0">${esc(condObs(o))} Proposta válida por ${EMPRESA.validade} dias.</p></div>
   ${EMPRESA.frase ? `<div class="frase">${esc(EMPRESA.frase)}</div>` : ""}
   <div class="sign">${esc(EMPRESA.nome)}</div>
  </div>${paperFoot(o.nome)}</div>`;
  }
  function tabOrc(o) {
    const base = total(o, "nenhuma");
    $("#pmBody").innerHTML = `<p class="s" style="margin:0 0 12px">A proposta que vai para o cliente ou a construtora: todas as etapas como escopo, o valor global e as condições. Dias, diárias, custos, margem e valores por serviço não aparecem.</p>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px"><span style="flex:1"></span>${PUBM ? "" : `<button class="btn" id="oQ">Salvar em Orçamentos</button>`}<button class="btn" id="oZ">📲 Enviar no WhatsApp</button><button class="btn primary" id="oP">Baixar PDF</button></div>
  <div class="card pm-card"><h2 style="margin:0 0 8px">Valor conforme a retenção da construtora</h2>
   <div class="table-wrap"><table class="pm-t"><thead><tr><th>Cenário</th><th class="r">Valor da nota</th><th class="r">Diferença</th><th></th></tr></thead><tbody>
   ${Object.entries(INSS).map(([k, l]) => { const v = total(o, k); return `<tr><td>${l}</td><td class="r num">${o.serv.length ? brl(v) : "—"}</td><td class="r num">${k === "nenhuma" || !o.serv.length ? "—" : "+ " + brl(v - base)}</td><td class="r">${o.inss === k ? `<b>No orçamento</b>` : `<button class="btn sm" data-cen="${k}">Usar este</button>`}</td></tr>` }).join("")}
   </tbody></table></div>
   <div class="pm-sec">Essa obra foi fechada?</div>
   ${seg("oF", o.fechada ? "s" : "n", [["n", "Não, ainda é orçamento"], ["s", "Sim, fechada"]])}
   <p class="s" style="margin:10px 0 0">Só para você, não sai no PDF. Com retenção, a nota sobe para você receber o mesmo líquido. Em “da empresa e dos prestadores” soma também 20% sobre o que recebe cada pessoa marcada em “Retém INSS”.</p>
  </div>
  <div class="paper-wrap" style="margin-top:14px">${o.serv.length ? papelOrc(o) : `<div class="card"><p class="s" style="margin:0">Obra sem serviços. Comece em Equipe e serviços.</p></div>`}</div>`;
    $$("[data-cen]").forEach(b => b.onclick = () => muda(() => o.inss = b.dataset.cen));
    $$("#oF button").forEach(b => b.onclick = () => muda(() => o.fechada = b.dataset.v === "s"));
    const semServ = () => { if (!o.serv.length) { toast("Adicione os serviços primeiro."); return true } return false };
    $("#oP").onclick = () => { if (!semServ()) imprimir(papelOrc(o), `Orcamento - ${o.nome}`) };
    $("#oZ").onclick = () => { if (!semServ()) zap(o, papelOrc(o), `Orcamento - ${o.nome}`, `Olá, tudo bem? Segue o orçamento do Grupo Azul para a obra ${o.nome}: total de ${brl(total(o))}. Qualquer dúvida estou à disposição.`) };
    if ($("#oQ")) $("#oQ").onclick = () => {
      if (semServ()) return;
      const q = { id: nextId(quotes), n: nextQuoteNumber(), client: o.cli, date: HOJE, status: o.fechada ? "Aprovado" : "Rascunho", title: o.nome, items: [["Execução das instalações hidráulicas conforme escopo", 1, Math.round(total(o) * 100) / 100]], note: `Escopo dos serviços:\n${escopoTexto(o)}\n\n${condObs(o)}` };
      if (DEMO) { quotes.unshift(q); criadosQ.push(q); toast(`Orçamento ${q.n} criado`); pdfPreview(q); return }
      act(async () => { await live(sb.from("ga_orcamentos").insert({ numero: q.n, cliente_id: q.client, data: q.date, status: q.status, titulo: q.title, itens: q.items, nota: q.note })) }, `Orçamento ${q.n} criado`)
        .then(ok => { if (ok) pdfPreview(quotes.find(x => x.n === q.n)) });
    };
  }

  /* ---------- 3 · Controle de avanço ---------- */
  function tabAv(o) {
    const k = o.av.length - 1, T = total(o), M = medidoAte(o, k), td = totalDias(o), fis = td ? o.serv.reduce((t, s) => t + num(s.dias) * pctEm(o, s, k), 0) / td : 0;
    $("#pmBody").innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px"><p class="s" style="margin:0">Lance o % acumulado de cada serviço em cada medição.</p><button class="btn primary" id="avN">+ Nova medição</button></div>
  ${o.fechada ? "" : `<div class="card note-warn" style="margin-bottom:14px">Essa obra ainda está como orçamento. Quando fechar, marque “Sim, fechada” na aba Orçamento.</div>`}
  <div class="card pm-card"><div class="pm-kv"><div class="k"><span class="s">Valor total</span><b class="num">${brl(T)}</b></div><div class="k"><span class="s">Medido</span><b class="num">${brl(M)}</b></div><div class="k"><span class="s">A medir</span><b class="num">${brl(T - M)}</b></div><div class="k"><span class="s">Avanço físico</span><b>${pct(fis)}</b><div class="pm-bar" style="margin-top:6px"><i style="width:${fis * 100}%"></i></div></div></div></div>
  <div class="card pm-card" style="margin-top:14px">
   <div style="display:flex;gap:8px;flex-wrap:wrap"><select class="input" id="avG" style="max-width:220px" aria-label="Grupo"><option value="">Todos os grupos</option>${grupos(o).map(g => `<option ${g === avG ? "selected" : ""}>${esc(g)}</option>`).join("")}</select><input class="input" id="avQ" placeholder="Filtrar serviço" value="${esc(avQ)}" style="max-width:260px"></div>
   <div class="table-wrap" style="margin-top:10px"><table class="pm-t"><thead><tr><th>Serviço</th><th class="r">Valor</th>${o.av.map((a, i) => `<th class="r"><input class="input" data-an="${i}" value="${esc(a.nome)}" aria-label="Nome da medição" style="width:110px;font-weight:700"><div style="font-weight:500;margin-top:2px">${fd(a.d)}</div></th>`).join("")}</tr></thead><tbody>
   ${grupos(o).filter(g => !avG || g === avG).map(g => { const ss = o.serv.filter(s => s.grupo === g && (!avQ || s.nome.toLowerCase().includes(avQ.toLowerCase()))); return ss.length ? `<tr class="g"><td colspan="${2 + o.av.length}">${esc(g)}</td></tr>` + ss.map(s => `<tr><td>${esc(s.nome)}</td><td class="r num">${brl(valor(o, s))}</td>${o.av.map((a, i) => { const dig = a.pct[s.id] != null && a.pct[s.id] !== ""; return `<td class="r"><input class="input num pc ${dig ? "" : "carry"}" type="number" min="0" max="100" step="5" data-p="${i}|${s.id}" value="${dig ? a.pct[s.id] : ""}" placeholder="${Math.round(pctEm(o, s, i - 1) * 100)}" aria-label="% acumulado de ${esc(s.nome)}"></td>` }).join("")}</tr>`).join("") : "" }).join("")}
   <tr class="tot"><td>Total medido</td><td class="r num">${brl(T)}</td>${o.av.map((a, i) => `<td class="r num">${brl(medidoAte(o, i))}<div class="s">${pct(T ? medidoAte(o, i) / T : 0)}</div></td>`).join("")}</tr>
   </tbody></table></div>
   ${o.av.length ? `<div class="pm-legend"><span>Você digita (%)</span><span class="c">Vazio: repete a medição anterior</span></div>` : `<p class="s" style="margin:10px 0 0">Nenhuma medição ainda. Toque em “+ Nova medição” quando for medir a obra.</p>`}
  </div>`;
    $("#avN").onclick = () => muda(() => o.av.push({ id: "a" + nid(o.av), nome: "Medição " + (o.av.length + 1), d: HOJE, pct: {} }));
    $("#avG").onchange = e => { avG = e.target.value; redesenhar() };
    $("#avQ").oninput = e => { avQ = e.target.value; const p = e.target.selectionStart; redesenhar(); const i = $("#avQ"); i.focus(); i.setSelectionRange(p, p) };
    $$("[data-an]").forEach(el => el.onchange = () => muda(() => o.av[+el.dataset.an].nome = el.value.trim() || o.av[+el.dataset.an].nome));
    $$("[data-p]").forEach(el => el.onchange = () => muda(() => { const [i, sid] = el.dataset.p.split("|"); if (el.value === "") delete o.av[+i].pct[sid]; else o.av[+i].pct[sid] = Math.max(0, Math.min(100, num(el.value))) }));
  }

  /* ---------- 4 · Relatório por medição ---------- */
  function contasRel(o, k) {
    const linhas = [];
    const item = (nome, ss) => { const ct = ss.reduce((t, s) => t + valor(o, s), 0), ant = ss.reduce((t, s) => t + valor(o, s) * pctEm(o, s, k - 1), 0), ac = ss.reduce((t, s) => t + valor(o, s) * pctEm(o, s, k), 0); return { nome, ct, ant, nesta: ac - ant, ac, p: ct ? ac / ct : 0 } };
    if (vistaRel === "comodo") grupos(o).forEach(g => linhas.push(item(g, o.serv.filter(s => s.grupo === g))));
    else grupos(o).forEach(g => o.serv.filter(s => s.grupo === g).forEach(s => linhas.push(item(`${g} · ${s.nome}`, [s]))));
    const nesta = linhas.reduce((t, l) => t + l.nesta, 0), cau = nesta * num(o.caucao) / 100;
    return { linhas, nesta, imp: nesta * num(o.imp) / 100, cau, receber: nesta - cau, ret: o.inss === "nenhuma" ? 0 : nesta * .11 };
  }
  function papelRel(o, k) {
    const a = o.av[k], R = contasRel(o, k), T = total(o);
    return papel(o, "MEDIÇÃO DE OBRA", `<div class="cols"><div><div class="lbl">Medição</div><b>${esc(a.nome)}</b> · ${fd(a.d)}</div><div><div class="lbl">Avanço acumulado</div><b>${pct(T ? medidoAte(o, k) / T : 0)}</b> do contrato</div></div>
   <table><thead><tr><th>Item</th><th class="r">Contratado</th><th class="r">Medido até a anterior</th><th class="r">Nesta medição</th><th class="r">% acum.</th><th class="r">Medido acum.</th></tr></thead><tbody>
   ${R.linhas.filter(l => l.ct).map(l => `<tr><td>${esc(l.nome)}</td><td class="r num">${brl(l.ct)}</td><td class="r num">${brl(l.ant)}</td><td class="r num"><b>${brl(l.nesta)}</b></td><td class="r num">${pct(l.p)}</td><td class="r num">${brl(l.ac)}</td></tr>`).join("")}
   </tbody></table>
   <div class="tot num"><div><span>Total desta medição</span><span>${brl(R.nesta)}</span></div>${R.cau ? `<div><span>Caução (${o.caucao}%)</span><span>− ${brl(R.cau)}</span></div>` : ""}<div class="g"><span>A receber</span><span>${brl(R.receber)}</span></div></div>`,
      R.cau || o.inss !== "nenhuma" ? `<div><div class="lbl">Observações</div>${R.cau ? `Caução contratual de ${o.caucao}% retida nesta medição, devolvida após o aceite final.` : ""}${o.inss !== "nenhuma" ? " Sujeito à retenção de INSS de 11% sobre a nota." : ""}</div>` : "");
  }
  function tabRel(o) {
    if (!o.av.length) { $("#pmBody").innerHTML = `<div class="card"><p class="s" style="margin:0">Nada lançado. Crie a primeira medição em Controle de avanço.</p></div>`; return }
    if (relAv == null || relAv >= o.av.length) relAv = o.av.length - 1;
    const k = relAv, a = o.av[k], R = contasRel(o, k), jaLancado = o.lanc[a.id], T = total(o);
    $("#pmBody").innerHTML = `<p class="s" style="margin:0 0 12px">O valor medido em uma medição, pronto para enviar.</p>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px"><select class="input" id="rA" style="width:auto" aria-label="Medição">${o.av.map((x, i) => `<option value="${i}" ${i === k ? "selected" : ""}>${esc(x.nome)}</option>`).join("")}</select>${seg("rV", vistaRel, [["comodo", "Por cômodo"], ["det", "Detalhado"]])}<span style="flex:1"></span><button class="btn" id="rZ">📲 Enviar no WhatsApp</button><button class="btn primary" id="rP">PDF para o cliente</button></div>
  <div class="card pm-card"><div class="pm-kv"><div class="k"><span class="s">Medição completa</span><b class="num">${brl(R.nesta)}</b></div><div class="k"><span class="s">Imposto (${o.imp}%)</span><b class="num">${brl(R.imp)}</b></div>${o.inss !== "nenhuma" ? `<div class="k"><span class="s">INSS retido (11%)</span><b class="num">${brl(R.ret)}</b></div>` : ""}<div class="k"><span class="s">Caução (${o.caucao}%)</span><b class="num">${brl(R.cau)}</b></div><div class="k"><span class="s">A receber nesta medição</span><b class="num">${brl(R.receber)}</b></div></div>
   <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px"><span class="s">${PUBM ? "" : jaLancado ? "✓ Já lançado a receber no Financeiro." : "Ainda não lançado no Financeiro."}</span>${PUBM || jaLancado || R.receber < .5 ? "" : `<button class="btn" id="rL">Lançar ${brl(R.receber)} a receber</button>`}</div>
  </div>
  <div class="card pm-card" style="margin-top:14px"><div class="table-wrap"><table class="pm-t"><thead><tr><th>Item</th><th class="r">Contratado</th><th class="r">Medido até</th><th class="r">Nesta medição</th><th class="r">% acum.</th><th class="r">Medido acum.</th></tr></thead><tbody>
   ${R.linhas.map(l => `<tr><td>${esc(l.nome)}</td><td class="r num">${brl(l.ct)}</td><td class="r num">${brl(l.ant)}</td><td class="r num"><b>${brl(l.nesta)}</b></td><td class="r num">${pct(l.p)}</td><td class="r num">${brl(l.ac)}</td></tr>`).join("")}
   <tr class="tot"><td>Total</td><td class="r num">${brl(T)}</td><td class="r num">${brl(medidoAte(o, k - 1))}</td><td class="r num">${brl(R.nesta)}</td><td class="r num">${pct(T ? medidoAte(o, k) / T : 0)}</td><td class="r num">${brl(medidoAte(o, k))}</td></tr>
   </tbody></table></div></div>`;
    $("#rA").onchange = e => { relAv = +e.target.value; redesenhar() };
    $$("#rV button").forEach(b => b.onclick = () => { vistaRel = b.dataset.v; redesenhar() });
    $("#rP").onclick = () => imprimir(papelRel(o, k), `${a.nome} - ${o.nome}`);
    $("#rZ").onclick = () => zap(o, papelRel(o, k), `${a.nome} - ${o.nome}`, `Olá, tudo bem? Segue a ${a.nome.toLowerCase()} da obra ${o.nome}: ${brl(R.nesta)} medidos, ${brl(R.receber)} a receber.`);
    const bl = $("#rL"); if (bl) bl.onclick = () => {
      const c = cliente(o), ob = obras.find(x => x.client === o.cli);
      const L = { id: nextId(lanc), type: "in", d: HOJE, desc: `${a.nome} · ${o.nome}`, cat: "Obra", who: c.contact || c.name, obra: ob ? ob.id : null, pay: "Boleto", v: Math.round(R.receber * 100) / 100, paid: false };
      if (DEMO) { lanc.push(L); criadosL.push(L); muda(() => o.lanc[a.id] = true); toast(`${brl(L.v)} lançado a receber no Financeiro`); return }
      bl.disabled = true;
      act(async () => { await live(sb.from("ga_lancamentos").insert({ tipo: "in", data: L.d, descricao: L.desc, categoria: L.cat, quem: L.who, obra_id: L.obra, forma: L.pay, valor: L.v, pago: false })); o.lanc[a.id] = true; await salvarReal() }, `${brl(L.v)} lançado a receber no Financeiro`);
    };
  }

  /* ---------- 5 · Prestadores ---------- */
  function porPessoa(o, k = o.av.length - 1) {
    return o.rec.map(r => {
      let prev = 0, med = 0; const porAv = o.av.map(() => 0);
      o.serv.forEach(s => { const v = partes(o, s)[r.id] || 0; prev += v; med += v * pctEm(o, s, k); o.av.forEach((_, i) => porAv[i] += v * (pctEm(o, s, i) - pctEm(o, s, i - 1))) });
      return { r, prev, med, porAv, p: prev ? med / prev : 0 };
    });
  }
  function tabPre(o) {
    const P = porPessoa(o), tp = P.reduce((t, x) => t + x.prev, 0), tm = P.reduce((t, x) => t + x.med, 0);
    $("#pmBody").innerHTML = `<p class="s" style="margin:0 0 12px">O que cada pessoa já tem medido e o que falta receber pelo escopo de hoje.</p>
  <div class="card pm-card"><div class="table-wrap"><table class="pm-t"><thead><tr><th>Pessoa</th><th class="r">Previsto</th><th class="r">Medido até agora</th><th class="r">% medido</th><th class="r">Saldo</th></tr></thead><tbody>
   ${P.map(x => `<tr data-pr="${x.r.id}" style="cursor:pointer"><td><b style="text-decoration:underline">${esc(x.r.nome)}</b>${x.r.resp ? ` <span class="chip c-info">Responsável</span>` : ""}</td><td class="r num">${brl(x.prev)}</td><td class="r num">${brl(x.med)}</td><td class="r num">${pct(x.p)}</td><td class="r num"><b>${brl(x.prev - x.med)}</b></td></tr>`).join("")}
   <tr class="tot"><td>Equipe inteira (líquido)</td><td class="r num">${brl(tp)}</td><td class="r num">${brl(tm)}</td><td class="r num">${pct(tp ? tm / tp : 0)}</td><td class="r num">${brl(tp - tm)}</td></tr>
   </tbody></table></div></div>
  <p class="s" style="margin:12px 0 0">Valores líquidos: o que cada pessoa recebe. Toque no nome para abrir o extrato da pessoa, que é o documento que sai para a mão dela.</p>`;
    $$("[data-pr]").forEach(t => t.onclick = () => extrato(o, P.find(x => x.r.id === t.dataset.pr)));
  }
  function extrato(o, x) {
    const html = `<div class="paper"><div class="ph"><div class="lines bp-one" aria-hidden="true"></div><img src="${LOGO_DARK}" alt="${esc(EMPRESA.nome)}"><div class="doc"><b>EXTRATO</b>${esc(x.r.nome)}<br>${fd(HOJE)}</div></div>
   <div class="pb"><div class="cols"><div><div class="lbl">Prestador</div><b>${esc(x.r.nome)}</b><br>Diária ${brl(x.r.diaria)}</div><div><div class="lbl">Obra</div><b>${esc(o.nome)}</b><br>${esc(cliente(o).name)}</div></div>
   <table><thead><tr><th>Medição</th><th>Data</th><th class="r">Valor medido</th></tr></thead><tbody>${o.av.map((a, i) => `<tr><td>${esc(a.nome)}</td><td>${fd(a.d)}</td><td class="r num">${brl(x.porAv[i])}</td></tr>`).join("") || `<tr><td colspan="3">Nenhuma medição ainda.</td></tr>`}</tbody></table>
   <div class="tot num"><div><span>Previsto na obra</span><span>${brl(x.prev)}</span></div><div><span>Medido até agora</span><span>${brl(x.med)}</span></div><div class="g"><span>Saldo</span><span>${brl(x.prev - x.med)}</span></div></div>
   <div class="sign">${esc(x.r.nome)}</div></div>${paperFoot(o.nome)}</div>`;
    modal(`<div class="sheet-head"><div><div class="eyebrow">Extrato do prestador</div><h2>${esc(x.r.nome)}</h2></div><button class="x" data-close aria-label="Fechar">×</button></div>
  <div class="paper-wrap">${html}</div>
  <div style="display:flex;justify-content:flex-end;gap:8px"><button class="btn" data-close>Fechar</button><button class="btn primary" id="exP">Baixar PDF</button></div>`, true);
    $("#exP").onclick = () => imprimir(html, `Extrato ${x.r.nome} - ${o.nome}`);
  }

  // lançamentos e orçamentos criados aqui continuam depois de trocar de perfil na demo
  const _loadDemo = loadDemo;
  loadDemo = () => { _loadDemo(); dados(); criadosL.forEach(l => { l.id = nextId(lanc); lanc.push(l) }); criadosQ.forEach(q => { q.id = nextId(quotes); quotes.unshift(q) }) };

  // app real: carrega as obras medidas junto com o resto (só admin)
  const _reload = reload;
  reload = async () => {
    await _reload();
    if (DEMO || me.role !== "admin" || pend) return;
    try {
      const rows = await sel("ga_medicoes");
      D = { obras: rows.map(r => Object.assign({ av: [], serv: [], rec: [], lanc: {} }, r.dados || {}, { id: r.id, nome: r.nome, cli: r.cliente_id, autor: r.autor_nome || (r.dados || {}).autor || "", autorTel: r.autor_tel || "" })) };
      snap = {}; D.obras.forEach(o => snap[o.id] = JSON.stringify(o)); falta010 = false;
    } catch (e) { console.warn("010 ainda não rodou?", e); falta010 = true; D = { obras: [] } }
  };

  /* ---------- link público ---------- */
  function iniciarPub() {
    document.body.classList.add("pub");
    document.head.insertAdjacentHTML("beforeend", `<style>body.pub .drawer,body.pub #menuBtn,body.pub .scrim{display:none!important}body.pub #app{padding-left:0!important}@media (min-width:1000px){body.pub .topbar img.logo-d{display:var(--show-dark)!important}body.pub .topbar img.logo-l{display:var(--show-light)!important}}body.pub .topbar img{height:34px;width:auto}</style>`);
    me = { id: "pub", name: "", ini: "", role: "pub", funcao: "" }; ALLOWED.pub = ["prc"];
    $("#login").hidden = true; $("#app").hidden = false;
    $("#today").textContent = `${DIA[TODAY.getDay()].slice(0, 3)}, ${TODAY.getDate()} ${MES3[TODAY.getMonth()].toLowerCase()}`;
    try { pessoa = JSON.parse(localStorage.getItem(PKEY) || "null") } catch (e) { pessoa = null }
    if (pessoa && pessoa.nome && pessoa.tel) entrarPub(); else telaPessoa();
  }
  function telaPessoa() {
    const p = pessoa || {};
    $("#topAvatar").textContent = "";
    $("#main").innerHTML = `${DEMO ? banner() : ""}<div class="card pm-card" style="max-width:460px;margin:24px auto;display:grid;gap:14px">
   <div><div class="eyebrow">Grupo Azul</div><h1 style="margin:4px 0 0;font-family:var(--f-display)">Precificação e medição de obra</h1><p class="s" style="margin:6px 0 0">Orçamento por cômodo, controle de avanço e relatório de cada medição. Para começar, diga quem está usando: fica registrado em cada obra.</p></div>
   <div class="field"><label for="ppN">Seu nome</label><input class="input" id="ppN" autocomplete="name" value="${esc(p.nome || "")}" placeholder="Nome e sobrenome"></div>
   <div class="field"><label for="ppT">WhatsApp com DDD</label><input class="input" id="ppT" type="tel" autocomplete="tel" value="${esc(p.tel || "")}" placeholder="(11) 99999-9999"></div>
   <p class="s form-err" id="ppErr" hidden></p>
   <button class="btn primary" id="ppGo">Começar</button>
   <p class="s" style="margin:0">Suas obras ficam salvas no seu WhatsApp: em outro celular, é só digitar o mesmo número para ver tudo de novo. O Grupo Azul vê o seu nome e WhatsApp junto das obras que você criar.</p></div>`;
    const go_ = () => {
      const nome = $("#ppN").value.trim().replace(/\s+/g, " "), tel = $("#ppT").value.trim(), dig = tel.replace(/\D/g, "");
      const err = m => { $("#ppErr").textContent = m; $("#ppErr").hidden = false };
      if (nome.length < 2) return err("Escreva o seu nome.");
      if (dig.length < 10 || dig.length > 13) return err("Escreva o WhatsApp com DDD.");
      const mesmoTel = pessoa && soDig(pessoa.tel) === soDig(tel), trocouNome = mesmoTel && pessoa.nome !== nome && D && D.obras.length;
      pessoa = { nome, tel }; try { localStorage.setItem(PKEY, JSON.stringify(pessoa)) } catch (e) { }
      entrarPub().then(() => { if (trocouNome && !DEMO) { D.obras.forEach(o => { o.autor = nome; o.autorTel = tel; snap[o.id] = "" }); salvarPub() } });
    };
    $("#ppGo").onclick = go_; $("#ppT").onkeydown = e => { if (e.key === "Enter") go_() };
  }
  async function entrarPub() {
    me.name = pessoa.nome; me.ini = initials(pessoa.nome);
    const av = $("#topAvatar"); av.textContent = me.ini; av.title = `${pessoa.nome} · trocar`; av.style.cursor = "pointer"; av.onclick = telaPessoa;
    if (!DEMO) {
      splashShow();
      try {
        let rows;
        try { rows = await live(sb.rpc("ga_med_tel_listar", { p_tel: pessoa.tel })); porTel = true }
        catch (e) { console.warn("012 ainda não rodou?", e); porTel = false; rows = await live(sb.rpc("ga_med_pub_listar", { p_chave: chave() })) }
        D = { obras: (rows || []).map(r => Object.assign({ av: [], serv: [], rec: [], lanc: {} }, r.dados || {}, { id: r.id, nome: r.nome })) }; snap = {}; D.obras.forEach(o => snap[o.id] = JSON.stringify(o)); falta011 = false }
      catch (e) { console.warn("011 ainda não rodou?", e); falta011 = true; D = { obras: [] } }
      splashHide();
    } else dados();
    // como no modelo: o link já abre dentro da obra (a mais recente), na aba Equipe e serviços
    if (!falta011) {
      if (!D.obras.length) {
        const o = novaObra("Obra 01", null); o.cliNome = ""; o.rec = []; o.autor = pessoa.nome; o.autorTel = pessoa.tel;
        if (DEMO) { D.obras.push(o); salvar() }
        else { try { o.id = null; o.id = await rpcSalvar(o); D.obras.push(o); snap[o.id] = JSON.stringify(o) } catch (e) { console.error(e) } }
      }
      const ult = D.obras[D.obras.length - 1];
      if (ult) { aberta = ult.id; aba = "serv" }
    }
    go("prc");
  }

  /* ---------- menu ---------- */
  ICON.prc = '<path d="M3 17 17 3l4 4L7 21H3z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>';
  PAGES.splice(PAGES.findIndex(p => p[0] === "orc"), 0, ["prc", "Precificação e medição"]);
  if (PUBM) setTimeout(iniciarPub, 0);
  ALLOWED.admin.push("prc"); if (DEMO) ALLOWED.fin.push("prc"); // no app real só o administrador (tem as diárias)
})();
