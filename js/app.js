/* =========================================================
   Cirúrgica Maricá — funcionamento do site
   (pesquisa, filtros, vitrine, modal, cupom, banner, menu)
   ========================================================= */
(function(){
"use strict";

const $  = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const norm = s => String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
const esc  = s => String(s??"").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const brl  = v => v.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let PRODUTOS = [];
let state = { cat:"todos", q:"", sort:"rel" };

/* ---------- leitura do produtos.csv ---------- */
function parseCSV(txt){
  txt = txt.replace(/^﻿/,"");
  const rows = []; let row = [], cell = "", q = false;
  for (let i=0;i<txt.length;i++){
    const c = txt[i];
    if (q){
      if (c === '"'){ if (txt[i+1] === '"'){ cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ";"){ row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r"){
      if (c === "\r" && txt[i+1] === "\n") i++;
      row.push(cell); cell = ""; if (row.some(v=>v.trim())) rows.push(row); row = [];
    } else cell += c;
  }
  row.push(cell); if (row.some(v=>v.trim())) rows.push(row);
  const head = rows.shift().map(h=>norm(h).trim());
  return rows.map(r => Object.fromEntries(head.map((h,i)=>[h,(r[i]||"").trim()])));
}
function lojaKey(nome){
  const n = norm(nome).trim();
  return Object.keys(STORES).find(k => k===n || STORES[k].nomes.includes(n)) || null;
}
function preco(v){
  if (!v) return null;
  const n = parseFloat(String(v).replace(/[^\d,.-]/g,"").replace(/\.(?=\d{3}(\D|$))/g,"").replace(",","."));
  return isFinite(n) && n > 0 ? n : null;
}
function doCSV(linhas){
  return linhas.map(r => ({
    nome: r.nome, cat: norm(r.categoria).trim(), loja: lojaKey(r.loja),
    desc: r.descricao || "", foto: r.foto || "", preco: preco(r.preco), link: r.link || "", busca: r.busca || r.nome
  })).filter(p => p.nome && CATS[p.cat] && p.loja);
}
async function carregarProdutos(){
  try{
    const r = await fetch(CONFIG.csv, {cache:"no-cache"});
    if (!r.ok) throw new Error(r.status);
    const lista = doCSV(parseCSV(await r.text()));
    if (!lista.length) throw new Error("CSV vazio");
    return lista;
  }catch(err){
    console.info("[Cirúrgica Maricá] usando a lista reserva de produtos:", err.message || err);
    return PRODUTOS_RESERVA.map(p => ({...p, busca:p.nome}));
  }
}

/* ---------- links ---------- */
function urlDoProduto(p){
  if (p.link) return p.link;
  const q = encodeURIComponent(p.busca || p.nome);
  if (p.loja === "amazon") return `https://www.amazon.com.br/s?k=${q}&tag=${encodeURIComponent(CONFIG.amazonTag)}`;
  if (p.loja === "ml") return `https://lista.mercadolivre.com.br/${norm(p.busca||p.nome).trim().replace(/\s+/g,"-")}`;
  if (p.loja === "shopee") return `https://shopee.com.br/search?keyword=${q}`;
  return "#";
}
const waLink = msg => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`;
const prepStore = k => (k==="ml" ? "no" : "na");

/* ---------- categorias ---------- */
function renderCats(){
  const keys = Object.keys(CATS);
  const n = k => PRODUTOS.filter(p=>p.cat===k).length;
  $("#navCats").innerHTML = `<a href="#produtos" data-cat="todos">Todos os produtos</a>` +
    keys.map(k=>`<a href="#${k}" data-cat="${k}">${CATS[k].nome}</a>`).join("");
  $("#drawerCats").innerHTML = `<li><a href="#produtos" data-cat="todos"><span class="dc-ico">${gridIco}</span>Todos os produtos<em>${PRODUTOS.length}</em></a></li>` +
    keys.map(k=>`<li><a href="#${k}" data-cat="${k}"><span class="dc-ico">${CATS[k].ico}</span>${CATS[k].nome}<em>${n(k)}</em></a></li>`).join("");
  $("#catGrid").innerHTML = keys.map(k=>{
    const c = CATS[k];
    return `<a class="cat-card" href="#${k}" data-cat="${k}">
      <span class="cat-ico">${c.ico}</span>
      <span class="cat-txt"><b>${c.nome}</b><span>${c.sub}</span></span>
      <span class="cat-n">${n(k)} ${n(k)===1?"item":"itens"}</span>
    </a>`;
  }).join("");
  $("#chips").innerHTML = `<button type="button" class="chip" data-cat="todos">Todos</button>` +
    keys.map(k=>`<button type="button" class="chip" data-cat="${k}">${CATS[k].nome}</button>`).join("");
  $("#footCats").innerHTML = keys.map(k=>`<li><a href="#${k}" data-cat="${k}">${CATS[k].nome}</a></li>`).join("");
}
const gridIco = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>';

/* ---------- vitrine ---------- */
function listaFiltrada(){
  const q = norm(state.q.trim());
  const termos = q.split(/\s+/).filter(Boolean);
  let list = PRODUTOS.filter(p => {
    if (state.cat !== "todos" && p.cat !== state.cat) return false;
    if (!termos.length) return true;
    const alvo = norm(p.nome+" "+p.desc+" "+CATS[p.cat].nome+" "+STORES[p.loja].nome);
    return termos.every(t => alvo.includes(t));
  });
  if (state.sort === "menor") list = [...list].sort((a,b)=>(a.preco??Infinity)-(b.preco??Infinity));
  if (state.sort === "maior") list = [...list].sort((a,b)=>(b.preco??-1)-(a.preco??-1));
  if (state.sort === "az")    list = [...list].sort((a,b)=>a.nome.localeCompare(b.nome,"pt-BR"));
  return list;
}

function cardHTML(p){
  const c = CATS[p.cat], s = STORES[p.loja], i = PRODUTOS.indexOf(p);
  const img = p.foto
    ? `<img src="${esc(p.foto)}" alt="${esc(p.nome)}" loading="lazy" decoding="async" width="170" height="170">`
    : `<span class="ph">${c.ico}</span>`;
  return `<article class="card">
    <div class="thumb">${img}<span class="store-badge"><i class="dot" style="background:${s.cor}"></i>${esc(s.nome)}</span></div>
    <div class="body">
      <span class="cat">${esc(c.nome)}</span>
      <h3>${esc(p.nome)}</h3>
      <p class="desc">${esc(p.desc)}</p>
      <div class="price-box">${p.preco
        ? `<small>a partir de</small><strong>${brl(p.preco)}</strong><span class="price-note">Consultado em ${esc(CONFIG.precosEm)}. Confirme na loja.</span>`
        : `<span class="price-note">Preço atualizado no site da loja</span>`}</div>
      <button type="button" class="buy" data-i="${i}" aria-label="Ver oferta de ${esc(p.nome)} ${prepStore(p.loja)} ${esc(s.nome)}">
        Ver oferta<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
    </div></article>`;
}

function renderGrid(){
  const list = listaFiltrada();
  $$("[data-cat]").forEach(el=>{
    if (el.classList.contains("chip") || el.closest("#navCats") || el.closest("#drawerCats") || el.classList.contains("cat-card")){
      const on = el.dataset.cat === state.cat;
      el.classList.toggle("on", on);
      if (el.classList.contains("chip")) el.setAttribute("aria-pressed", on);
      else if (on) el.setAttribute("aria-current","true"); else el.removeAttribute("aria-current");
    }
  });
  $("#prodTitle").textContent = state.cat==="todos" ? "Nossos produtos" : CATS[state.cat].nome;
  const q = state.q.trim();
  $("#resultInfo").innerHTML = (q ? `Resultados para “<b>${esc(q)}</b>”: ` : "") +
    `${list.length} produto${list.length!==1?"s":""}` +
    (q || state.cat!=="todos" ? ` <button type="button" class="clear" id="clearAll">Limpar filtros</button>` : "");
  if (!list.length){
    $("#grid").innerHTML = `<div class="empty">
      <b>Nenhum produto encontrado${q ? ` para “${esc(q)}”` : ""}.</b>
      <p>Confira a grafia, tente um termo mais curto ou veja todas as categorias. Se preferir, a gente procura para você.</p>
      <div class="empty-act"><button type="button" class="btn btn-ghost-dark" id="clearAll2">Ver todos os produtos</button>
      <a class="btn btn-wa" href="${waLink("Olá! Estou procurando: "+q)}" target="_blank" rel="noopener">Pedir ajuda no WhatsApp</a></div></div>`;
    return;
  }
  $("#grid").innerHTML = list.map(cardHTML).join("");
}

function setCat(cat, scroll){
  state.cat = cat; renderGrid();
  if (scroll) $("#produtos").scrollIntoView({behavior: reduz ? "auto" : "smooth"});
}
function limparFiltros(){
  state.q = ""; $("#q").value = ""; state.cat = "todos";
  try{ history.replaceState(null,"","#produtos"); }catch(_){}
  renderGrid();
}

/* ---------- modal de confirmação ---------- */
let ultimo = null, focoAntes = null;
function openModal(p){
  const s = STORES[p.loja], c = CATS[p.cat];
  ultimo = p; focoAntes = document.activeElement;
  $("#mStore").innerHTML = `<i class="dot" style="background:${s.cor}"></i>${esc(s.nome)}`;
  $("#mTitle").textContent = p.nome;
  $("#mThumb").innerHTML = p.foto ? `<img src="${esc(p.foto)}" alt="">` : `<span class="ph">${c.ico}</span>`;
  $("#mPrice").innerHTML = p.preco ? `a partir de <b>${brl(p.preco)}</b> <span>(consultado em ${esc(CONFIG.precosEm)})</span>` : "";
  $("#mList").innerHTML = s.especializada
    ? "<li>Pagamento feito direto na loja</li><li>Entrega, nota fiscal e garantia pela loja</li><li>Atendimento técnico especializado em equipamentos odontológicos</li>"
    : "<li>Pagamento feito direto na loja</li><li>Entrega, nota fiscal e garantia pelo vendedor</li><li>Proteção ao comprador do marketplace</li>";
  $("#mCoupon").style.display = s.semCupom ? "none" : "";
  $("#mGo").href = urlDoProduto(p);
  $("#mGo").innerHTML = `Continuar para ${esc(s.nome)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const ovl = $("#ovl"); ovl.hidden = false;
  requestAnimationFrame(()=>ovl.classList.add("on"));
  document.body.classList.add("lock");
  $("#mGo").focus();
}
function closeModal(){
  const ovl = $("#ovl"); if (ovl.hidden) return;
  ovl.classList.remove("on"); document.body.classList.remove("lock");
  setTimeout(()=>{ ovl.hidden = true; }, reduz ? 0 : 220);
  if (focoAntes && focoAntes.focus) focoAntes.focus();
}
function prenderFoco(e, raiz){
  if (e.key !== "Tab") return;
  const f = [...raiz.querySelectorAll("a[href],button:not([disabled]),input,select")].filter(el=>el.offsetParent!==null);
  if (!f.length) return;
  const a = f[0], z = f[f.length-1];
  if (e.shiftKey && document.activeElement === a){ e.preventDefault(); z.focus(); }
  else if (!e.shiftKey && document.activeElement === z){ e.preventDefault(); a.focus(); }
}

/* ---------- lembrete do cupom ao voltar ---------- */
const CHAVE = "cm_saida";
function msgCupom(nome){ return "Olá, Cirúrgica Maricá! Concluí minha compra" + (nome ? " do produto \""+nome+"\"" : "") + " pelo site e quero meu cupom de 3%. Segue o comprovante:"; }
function marcarSaida(p){
  if (!p || STORES[p.loja].semCupom) return;
  try{ localStorage.setItem(CHAVE, JSON.stringify({ nome:p.nome, t:Date.now() })); }catch(_){}
}
function lerSaida(){
  try{ const v = JSON.parse(localStorage.getItem(CHAVE)||"null"); if (v && Date.now()-v.t < 7*864e5) return v; }catch(_){}
  return null;
}
function limparSaida(){ try{ localStorage.removeItem(CHAVE); }catch(_){} }
function mostrarVolta(){
  const v = lerSaida(); if (!v || Date.now()-v.t < 15000) return;
  $("#bbProd").textContent = "(" + v.nome + ")";
  $("#bbGo").href = waLink(msgCupom(v.nome));
  $("#backBar").classList.add("on"); document.body.classList.add("bb-on");
}
function esconderVolta(){ $("#backBar").classList.remove("on"); document.body.classList.remove("bb-on"); limparSaida(); }
document.addEventListener("visibilitychange", ()=>{ if (document.visibilityState==="visible") mostrarVolta(); });
window.addEventListener("focus", mostrarVolta);

/* ---------- menu lateral ---------- */
function openDrawer(){
  const d = $("#drawer"), o = $("#drawerOvl");
  d.hidden = false; o.hidden = false; focoAntes = document.activeElement;
  requestAnimationFrame(()=>{ d.classList.add("on"); o.classList.add("on"); });
  $("#menuBtn").setAttribute("aria-expanded","true");
  document.body.classList.add("lock");
  $("#drawerClose").focus();
}
function closeDrawer(){
  const d = $("#drawer"), o = $("#drawerOvl"); if (d.hidden) return;
  d.classList.remove("on"); o.classList.remove("on");
  $("#menuBtn").setAttribute("aria-expanded","false");
  document.body.classList.remove("lock");
  setTimeout(()=>{ d.hidden = true; o.hidden = true; }, reduz ? 0 : 260);
}

/* ---------- eventos ---------- */
document.addEventListener("click", e=>{
  const catEl = e.target.closest("[data-cat]");
  if (catEl){
    e.preventDefault();
    const cat = catEl.dataset.cat;
    if (catEl.closest("#drawer")) closeDrawer();
    try{ history.replaceState(null,"", cat==="todos" ? "#produtos" : "#"+cat); }catch(_){}
    setCat(cat, !catEl.classList.contains("chip"));
    return;
  }
  const buy = e.target.closest(".buy");
  if (buy){ openModal(PRODUTOS[+buy.dataset.i]); return; }
  if (e.target.id==="ovl" || e.target.closest("#mClose")) closeModal();
  if (e.target.closest("#mGo")){ marcarSaida(ultimo); setTimeout(closeModal, 300); }
  if (e.target.closest("#bbX")) esconderVolta();
  if (e.target.closest("#bbGo")) setTimeout(esconderVolta, 300);
  if (e.target.closest("#clearAll") || e.target.closest("#clearAll2")) limparFiltros();
  if (e.target.closest("#menuBtn")) openDrawer();
  if (e.target.closest("#drawerClose") || e.target.id==="drawerOvl" || e.target.closest("[data-close]")) closeDrawer();
});
document.addEventListener("keydown", e=>{
  if (e.key==="Escape"){ closeModal(); closeDrawer(); }
  if (!$("#ovl").hidden) prenderFoco(e, $("#ovl .modal"));
  else if (!$("#drawer").hidden) prenderFoco(e, $("#drawer"));
});

$("#searchForm").addEventListener("submit", e=>{
  e.preventDefault(); state.q = $("#q").value; state.cat = "todos";
  setCat("todos", true); $("#q").blur();
});
let tBusca;
$("#q").addEventListener("input", e=>{
  clearTimeout(tBusca);
  tBusca = setTimeout(()=>{ state.q = e.target.value; renderGrid(); }, 120);
});
$("#sort").addEventListener("change", e=>{ state.sort = e.target.value; renderGrid(); });

/* ---------- cabeçalho: sombra e recolher no celular ---------- */
let ultY = 0;
const head = $("#siteHead");
window.addEventListener("scroll", ()=>{
  const y = window.scrollY;
  head.classList.toggle("scrolled", y > 8);
  const mobile = window.innerWidth < 900;
  if (mobile && y > 260 && y > ultY + 6 && document.activeElement !== $("#q")) head.classList.add("hide");
  else if (y < ultY - 6 || y < 260) head.classList.remove("hide");
  ultY = y;
}, {passive:true});

/* ---------- banner rotativo ---------- */
const slides = $$(".slide");
let cur = 0, timer, pausado = false, pausaUsuario = reduz;
$("#dots").innerHTML = slides.map((_,i)=>`<button type="button" aria-label="Mostrar banner ${i+1}"></button>`).join("");
const dots = $$("#dots button");
function go(n){
  slides[cur].classList.remove("on"); dots[cur].classList.remove("on"); dots[cur].removeAttribute("aria-current");
  slides[cur].setAttribute("aria-hidden","true"); slides[cur].inert = true;
  cur = (n+slides.length)%slides.length;
  slides[cur].classList.add("on"); dots[cur].classList.add("on"); dots[cur].setAttribute("aria-current","true");
  slides[cur].removeAttribute("aria-hidden"); slides[cur].inert = false;
  agendar();
}
function agendar(){
  clearTimeout(timer);
  if (pausado || pausaUsuario) return;
  const longo = slides[cur].classList.contains("s-main") || slides[cur].classList.contains("s-cupom");
  timer = setTimeout(()=>go(cur+1), longo ? 12000 : 7000);
}
function atualizaPausa(){
  $("#slider").classList.toggle("paused", pausaUsuario);
  $("#pause").setAttribute("aria-label", pausaUsuario ? "Retomar a troca automática dos banners" : "Pausar a troca automática dos banners");
}
const slider = $("#slider");
slider.addEventListener("mouseenter", ()=>{ pausado = true; clearTimeout(timer); });
slider.addEventListener("mouseleave", ()=>{ pausado = false; agendar(); });
slider.addEventListener("focusin", ()=>{ pausado = true; clearTimeout(timer); });
slider.addEventListener("focusout", ()=>{ pausado = false; agendar(); });
/* deslizar com o dedo */
let x0 = null, y0 = null;
slider.addEventListener("touchstart", e=>{ x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; pausado = true; clearTimeout(timer); }, {passive:true});
slider.addEventListener("touchend", e=>{
  if (x0 !== null){
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(cur + (dx < 0 ? 1 : -1));
  }
  x0 = null; setTimeout(()=>{ pausado = false; agendar(); }, 6000);
}, {passive:true});
dots.forEach((d,i)=>d.addEventListener("click", ()=>go(i)));
$("#prev").addEventListener("click", ()=>go(cur-1));
$("#next").addEventListener("click", ()=>go(cur+1));
$("#pause").addEventListener("click", ()=>{ pausaUsuario = !pausaUsuario; atualizaPausa(); agendar(); });
document.addEventListener("visibilitychange", ()=>{ if (document.hidden) clearTimeout(timer); else agendar(); });

/* ---------- revelar seções ao rolar ---------- */
if (!reduz && "IntersectionObserver" in window){
  document.documentElement.classList.add("js-reveal");
  const io = new IntersectionObserver(ents=>ents.forEach(en=>{
    if (en.isIntersecting){ en.target.classList.add("in"); io.unobserve(en.target); }
  }), {rootMargin:"0px 0px -8% 0px"});
  $$(".reveal").forEach(el=>io.observe(el));
}

/* ---------- contatos ---------- */
const waAjuda = waLink("Olá, Cirúrgica Maricá! Preciso de ajuda para escolher um produto.");
["#waTop","#waFloat","#waDrawer","#waFoot"].forEach(s=>{ const el=$(s); if (el) el.href = waAjuda; });
$("#waBanner").href = waLink("Olá! Quero receber as ofertas da Cirúrgica Maricá.");
$("#waCupom").href = waLink(msgCupom(""));
$("#waText").textContent = CONFIG.whatsappTexto;
$("#mailText").textContent = CONFIG.email;
$("#yr").textContent = new Date().getFullYear();

/* ---------- início ---------- */
slides.forEach((s,i)=>{ if (i){ s.setAttribute("aria-hidden","true"); s.inert = true; } });
atualizaPausa(); go(0);
(async ()=>{
  PRODUTOS = await carregarProdutos();
  renderCats();
  const h = location.hash.slice(1);
  state.cat = CATS[h] ? h : "todos";
  renderGrid();
  if (CATS[h]) $("#produtos").scrollIntoView();
  setTimeout(mostrarVolta, 1200);
})();
window.addEventListener("hashchange", ()=>{ const k = location.hash.slice(1); if (CATS[k]) setCat(k,false); });

})();
