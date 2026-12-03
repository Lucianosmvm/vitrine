// Catálogo público no layout "Shoppe": telas Início, Categoria, Produto, Favoritos, Pedido,
// Finalizar, Pix e Loja. Navegação pelo endereço (#tela) para o botão "voltar" do celular funcionar.
(function () {
  const V = window.Vitrine, { esc, moeda, temPreco } = V;
  const $ = id => document.getElementById(id);
  const app = $("app");

  // ---------- ícones (traço, no estilo do design) ----------
  const svg = (d, extra = "") => `<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
  const IC = {
    inicio: svg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9v11h14V9"/><path d="M10 20v-6h4v6"/>'),
    coracao: svg('<path d="M12 20s-7.5-4.6-9.3-9.2C1.5 7.6 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.5 3.1 4.3 6.3C19.5 15.4 12 20 12 20z"/>'),
    lista: svg('<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/>'),
    sacola: svg('<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/><path d="M9 12a3 3 0 0 0 6 0"/>'),
    loja: svg('<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5c0 1.4 1.1 2.5 2.7 2.5S9.3 10.9 9.3 9.5c0 1.4 1.2 2.5 2.7 2.5s2.7-1.1 2.7-2.5c0 1.4 1.1 2.5 2.6 2.5S20 10.9 20 9.5"/><path d="M5.5 12v8h13v-8"/><path d="M10 20v-4.5h4V20"/>'),
    busca: svg('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'),
    seta: svg('<path d="M5 12h14M13 6l6 6-6 6"/>', 'stroke-width="2.4"'),
    voltar: svg('<path d="M19 12H5M11 6l-6 6 6 6"/>', 'stroke-width="2.2"'),
    compartilhar: svg('<path d="M14 5l6 6-6 6"/><path d="M20 11h-7c-5 0-8 3-9 8 2-3 5-4 9-4h7"/>'),
    menos: svg('<path d="M5 12h14"/>', 'stroke-width="2.6"'),
    mais: svg('<path d="M12 5v14M5 12h14"/>', 'stroke-width="2.6"'),
    lixo: svg('<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>'),
    lapis: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>', 'stroke-width="2.2"'),
    check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>', 'stroke-width="3"'),
    x: svg('<path d="M6 6l12 12M18 6 6 18"/>', 'stroke-width="2.4"'),
    estrela: svg('<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="currentColor"/>', 'style="color:var(--cor);stroke:var(--cor);width:16px;height:16px"'),
    pin: svg('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
    relogio: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    whats: svg('<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c.3 2.4 2.5 4.6 5 5l1.2-1.3 2 1-.5 1.6c-3.6.6-8.6-4.2-8-8l1.6-.5 1 2z"/>', 'stroke-width="1.5"'),
    insta: svg('<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><circle cx="17" cy="7" r=".6" fill="#fff"/>'),
    cartaz: svg('<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>')
  };

  // ---------- estado ----------
  let dados = { loja: {}, categorias: [], produtos: [] };
  let whats = "", termo = "";
  const chaveLocal = n => "vitrine_" + n + ":" + location.pathname;
  const ler = (n, padrao) => { try { return JSON.parse(localStorage.getItem(chaveLocal(n)) || "null") ?? padrao; } catch { return padrao; } };
  const gravar = (n, v) => { try { localStorage.setItem(chaveLocal(n), JSON.stringify(v)); } catch { } };
  let carrinho = ler("carrinho", {});           // { chave: { id, sel, q } }
  for (const [k, v] of Object.entries(carrinho)) if (typeof v === "number") carrinho[k] = { id: k, sel: {}, q: v };
  let favoritos = ler("favoritos", []);          // [id]
  const checkout = Object.assign({ entrega: "retirar", pag: "pix", nome: "", obs: "" }, ler("checkout", {}));
  const guardar = () => { gravar("carrinho", carrinho); gravar("favoritos", favoritos); gravar("checkout", checkout); };

  const loja = () => dados.loja;
  const mostrarPrecos = () => loja().mostrarPrecos !== false;
  const pedidosAtivos = () => loja().pedidos !== false;
  const visiveis = () => dados.produtos.filter(p => !p.esgotado);
  const categorias = () => V.ordenarCategorias(dados, visiveis());
  const produto = id => dados.produtos.find(p => p.id === id);
  const icCat = c => esc(V.iconeCategoria(dados, c));

  // ---------- produto: fotos, variações e preço ----------
  const fotos = p => (p.imagens && p.imagens.length) ? p.imagens : (p.imagem ? [p.imagem] : []);
  const grupos = p => (p.opcoes || []).filter(g => g && g.nome && g.valores && g.valores.length);
  const temOpcoes = p => grupos(p).length > 0;
  const ehTransparente = f => /(-t\.(webp|png)|\.png)$/i.test(f || "");
  function precoItem(p, sel) {
    const g = grupos(p)[0];
    if (g && sel && sel[g.nome]) { const v = g.valores.find(x => x.nome === sel[g.nome]); if (v && temPreco(v.preco)) return v.preco; }
    return p.preco;
  }
  function faixaPreco(p) {
    const g = grupos(p)[0];
    const lista = g ? g.valores.filter(v => !v.esgotado).map(v => temPreco(v.preco) ? v.preco : p.preco) : [p.preco];
    const nums = lista.filter(temPreco);
    return nums.length ? { min: Math.min(...nums), max: Math.max(...nums) } : null;
  }
  const emPromo = p => mostrarPrecos() && temPreco(p.precoAntigo) && temPreco(p.preco) && p.precoAntigo > p.preco;
  const desconto = p => Math.round((1 - p.preco / p.precoAntigo) * 100);
  const chaveDe = (p, sel) => temOpcoes(p) ? p.id + "|" + grupos(p).map(g => sel[g.nome] || "").join("|") : p.id;
  const textoSel = (p, sel) => grupos(p).map(g => sel && sel[g.nome] ? `${g.nome}: ${sel[g.nome]}` : "").filter(Boolean).join(", ");
  const imgTag = (f, alt) => f ? `<img src="${esc(f)}" alt="${esc(alt || "")}" loading="lazy" class="${ehTransparente(f) ? "transparente" : ""}">` : "";
  const bg = f => f ? `style="background-image:url('${esc(f)}')"` : "";

  // ---------- pedaços de tela ----------
  function precoCard(p) {
    if (!mostrarPrecos()) return "";
    const f = faixaPreco(p);
    if (!f) return `<p class="ppreco"><small>Consulte</small></p>`;
    if (f.min !== f.max) return `<p class="ppreco"><small>a partir de</small>${moeda(f.min)}</p>`;
    return `<p class="ppreco">${moeda(f.min)}${emPromo(p) ? `<s>${moeda(p.precoAntigo)}</s>` : ""}</p>`;
  }
  function card(p, comFav = true) {
    const f = fotos(p)[0], fav = favoritos.includes(p.id);
    return `<div class="pcard" role="button" tabindex="0" data-abrir="${esc(p.id)}">
      ${emPromo(p) ? `<span class="badge">-${desconto(p)}%</span>` : ""}
      ${comFav ? `<button class="fav-mini ${fav ? "on" : ""}" data-fav="${esc(p.id)}" aria-label="Favoritar">${IC.coracao}</button>` : ""}
      <div class="pcard-img"><div class="im">${f ? imgTag(f, p.nome) : icCat(p.categoria)}</div></div>
      <p class="pdesc">${esc(p.nome)}</p>
      ${precoCard(p)}
    </div>`;
  }
  const cardCompacto = p => card(p, false);
  const cabecalhoSecao = (titulo, destino, extra = "") => `<div class="secao-topo"><h2 class="t-secao">${titulo}${extra}</h2>${destino ? `<button class="ver-todos" data-ir="${destino}">Ver tudo <span class="bola-seta">${IC.seta}</span></button>` : ""}</div>`;
  function cardCategoria(c) {
    const prods = visiveis().filter(p => p.categoria === c);
    const fs = prods.map(p => fotos(p)[0]).filter(Boolean).slice(0, 4);
    const quadros = [0, 1, 2, 3].map(i => fs[i] ? `<span ${bg(fs[i])}></span>` : `<span>${i === 0 && !fs.length ? icCat(c) : ""}</span>`).join("");
    return `<button class="cat-card" data-ir="categoria/${encodeURIComponent(c)}"><div class="cat-fotos">${quadros}</div><div class="cat-rodape"><b>${esc(c)}</b><small>${prods.length}</small></div></button>`;
  }
  function busca(valor, filtroCat) {
    return `<label class="busca">${filtroCat
      ? `<span class="chip-filtro">${esc(filtroCat)} <button data-ir="inicio" aria-label="Tirar filtro">${IC.x}</button></span>`
      : `<input id="campo-busca" type="search" placeholder="Buscar" value="${esc(valor)}" enterkeyhint="search">`}${IC.busca}</label>`;
  }
  function topo(filtroCat) {
    const l = loja();
    return `<header class="topo">${l.logo ? `<img class="logo" src="${esc(l.logo)}" alt="${esc(l.nome)}">` : `<h1 class="marca ${(l.nome || "").length > 11 ? "longo" : ""}">${esc(l.nome || "Loja")}</h1>`}${busca(termo, filtroCat)}</header>`;
  }
  function rodape() {
    const l = loja();
    return `<footer class="rodape">${l.rodape ? esc(l.rodape) + "<br>" : ""}<a href="cartaz.html">ver cartaz</a></footer>`;
  }

  // ---------- telas ----------
  function telaInicio() {
    const l = loja(), cats = categorias(), vis = visiveis();
    if (termo.trim()) return telaBusca();
    const destaques = vis.filter(p => String(p.cartaz ?? "1") === "1").slice(0, 10);
    const novidades = vis.slice(-8).reverse();
    const promos = vis.filter(emPromo).slice(0, 6);
    let h = topo();
    // Com banner, o texto só aparece se houver frase (o banner costuma já trazer o nome da loja)
    const txtBanner = l.slogan || !l.banner ? `<div class="txt"><h2>${esc(l.slogan || l.nome || "Bem-vindo!")}</h2>${l.slogan && l.nome && !l.banner ? `<p>${esc(l.nome)}</p>` : ""}</div>` : "";
    h += `<div class="banner ${l.banner ? (txtBanner ? "" : "so-imagem") : "sem-imagem"}" ${bg(l.banner)}>${txtBanner}</div>`;
    h += `<div class="tela">`;
    if (cats.length) h += `<section class="secao">${cabecalhoSecao("Categorias", "categorias")}<div class="grade-cat">${cats.slice(0, 6).map(cardCategoria).join("")}</div></section>`;
    if (destaques.length) h += `<section class="secao"><div class="secao-topo"><h2 class="t-secao">${esc(l.cartaz?.titulo1 || "Destaques")}</h2></div><div class="linha-scroll">${destaques.map(p => `<button class="bolinha" data-abrir="${esc(p.id)}" ${bg(fotos(p)[0])} aria-label="${esc(p.nome)}">${fotos(p)[0] ? "" : icCat(p.categoria)}</button>`).join("")}</div></section>`;
    if (novidades.length > 2) h += `<section class="secao">${cabecalhoSecao("Novidades", "")}<div class="linha-scroll">${novidades.map(cardCompacto).join("")}</div></section>`;
    if (promos.length) h += `<section class="secao">${cabecalhoSecao("Promoções", "")}<div class="grade-promo">${promos.map(cardCompacto).join("")}</div></section>`;
    h += `<section class="secao">${cabecalhoSecao("Para você", "", IC.estrela)}<div class="grade-prod">${vis.map(p => card(p)).join("") || `<p class="vazio">Nenhum produto ainda.</p>`}</div></section>`;
    return h + `</div>` + rodape();
  }
  function telaBusca() {
    const t = termo.trim().toLowerCase();
    const res = visiveis().filter(p => (p.nome + " " + (p.descricao || "") + " " + p.categoria + " " + grupos(p).map(g => g.valores.map(v => v.nome).join(" ")).join(" ")).toLowerCase().includes(t));
    return topo() + `<div class="tela"><section class="secao">${cabecalhoSecao(`Resultados <span class="contador">${res.length}</span>`, "")}<div class="grade-prod">${res.map(p => card(p)).join("") || `<p class="vazio" style="grid-column:1/-1">Nada encontrado para “${esc(termo)}”.</p>`}</div></section></div>`;
  }
  function telaCategoria(c) {
    const cats = categorias(), prods = visiveis().filter(p => p.categoria === c);
    const circ = cats.map(x => { const f = visiveis().find(p => p.categoria === x && fotos(p)[0]); return `<button class="circulo ${x === c ? "sel" : ""}" data-ir="categoria/${encodeURIComponent(x)}"><span ${bg(f && fotos(f)[0])}>${f ? "" : icCat(x)}</span><b>${esc(x)}</b></button>`; }).join("");
    return topo(c) + `<div class="tela"><div class="circulos">${circ}</div><section class="secao">${cabecalhoSecao("Todos os itens", "")}<div class="grade-prod">${prods.map(p => card(p)).join("") || `<p class="vazio" style="grid-column:1/-1">Nenhum produto nesta categoria.</p>`}</div></section></div>`;
  }
  function telaCategorias() {
    return `<div class="tela"><div class="cab-tela"><h1 class="t-tela">Categorias</h1></div><div class="grade-cat" style="margin-top:18px">${categorias().map(cardCategoria).join("")}</div></div>`;
  }
  function telaFavoritos() {
    const prods = favoritos.map(produto).filter(p => p && !p.esgotado);
    return `<div class="tela"><div class="cab-tela"><h1 class="t-tela">Favoritos</h1>${prods.length ? `<span class="contador">${prods.length}</span>` : ""}</div>` +
      (prods.length ? `<div class="grade-prod" style="margin-top:18px">${prods.map(p => card(p)).join("")}</div>`
        : `<div class="vazio"><div class="icone-grande">${IC.coracao}</div><b>Nenhum favorito ainda</b>Toque no ♡ dos produtos para guardar aqui.</div>`) + `</div>`;
  }

  // ----- produto -----
  let det = null;
  function telaProduto(id) {
    const p = produto(id);
    if (!p || p.esgotado) return `<div class="tela"><p class="vazio">Este produto não está mais disponível.</p><button class="btn largo" data-ir="inicio">Ver a loja</button></div>`;
    if (!det || det.p.id !== id) {
      const sel = {};
      grupos(p).forEach(g => { const d = g.valores.filter(v => !v.esgotado); if (d.length === 1) sel[g.nome] = d[0].nome; });
      det = { p, sel, q: 1, foto: 0, alerta: false };
    }
    const { sel, q } = det, fs = fotos(p);
    let preco = "";
    if (mostrarPrecos()) {
      const f = faixaPreco(p), faltando = grupos(p).some(g => !sel[g.nome]), pr = precoItem(p, sel);
      if (faltando && f && f.min !== f.max) preco = `<small>a partir de</small>${moeda(f.min)}`;
      else if (temPreco(pr)) preco = `${moeda(pr)}${emPromo(p) ? `<s>${moeda(p.precoAntigo)}</s>` : ""}`;
      else preco = `<small>Preço sob consulta</small>`;
    }
    const varia = faixaPreco(p) && faixaPreco(p).min !== faixaPreco(p).max;
    const grs = grupos(p).map((g, gi) => `
      <div class="grupo ${det.alerta && !sel[g.nome] ? "faltando" : ""}" id="grupo-${gi}"><h3>${esc(g.nome)}${sel[g.nome] ? `<em>${esc(sel[g.nome])}</em>` : ""}</h3>
      <div class="opcoes">${g.valores.map(v => `<button class="op ${sel[g.nome] === v.nome ? "sel" : ""}" data-g="${gi}" data-v="${esc(v.nome)}" ${v.esgotado ? "disabled" : ""}>${esc(v.nome)}${gi === 0 && mostrarPrecos() && varia && temPreco(v.preco) ? `<small>${moeda(v.preco)}</small>` : ""}</button>`).join("")}</div></div>`).join("");
    const parecidos = visiveis().filter(x => x.categoria === p.categoria && x.id !== p.id).slice(0, 6);
    const fav = favoritos.includes(p.id);
    return `<div class="produto">
      <button class="btn-voltar" data-voltar aria-label="Voltar">${IC.voltar}</button>
      <div class="galeria"><div class="trilho" id="trilho">${fs.length ? fs.map(f => `<div class="slide">${imgTag(f, p.nome)}</div>`).join("") : `<div class="slide">${icCat(p.categoria)}</div>`}</div>
        ${fs.length > 1 ? `<div class="pontos" id="pontos">${fs.map((_, i) => `<i class="${i === det.foto ? "ativo" : ""}"></i>`).join("")}</div>` : ""}</div>
      <div class="prod-info">
        <div class="prod-topo"><div class="prod-preco">${preco}</div><button class="btn-circ" data-compartilhar aria-label="Compartilhar">${IC.compartilhar}</button></div>
        <h1 class="prod-nome">${esc(p.nome)}</h1>
        ${p.descricao ? `<p class="prod-desc">${esc(p.descricao)}</p>` : ""}
        ${grs}
        ${pedidosAtivos() ? `<div class="quantidade"><h3>Quantidade</h3><div class="qtd-grande"><button data-dq="-1" aria-label="Menos">${IC.menos}</button><span>${q}</span><button data-dq="1" aria-label="Mais">${IC.mais}</button></div></div>` : ""}
        ${parecidos.length ? `<section class="secao">${cabecalhoSecao("Você também pode gostar", "")}<div class="grade-prod">${parecidos.map(x => card(x)).join("")}</div></section>` : ""}
      </div>
      <div class="barra-compra"><div class="dentro">
        <button class="b-fav ${fav ? "on" : ""}" data-fav="${esc(p.id)}" aria-label="Favoritar">${IC.coracao}</button>
        ${pedidosAtivos() ? `<button class="btn escuro" data-add>Adicionar</button><button class="btn" data-add="comprar">Comprar agora</button>` : `<button class="btn" data-compartilhar>Compartilhar</button>`}
      </div></div>
    </div>`;
  }
  function adicionar(comprar) {
    const { p, sel, q } = det;
    const faltando = grupos(p).findIndex(g => !sel[g.nome]);
    if (faltando >= 0) {
      det.alerta = true; const y = window.scrollY; render(); window.scrollTo(0, y);
      document.getElementById("grupo-" + faltando)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return aviso(`Escolha ${grupos(p)[faltando].nome.toLowerCase()}`);
    }
    const k = chaveDe(p, sel);
    carrinho[k] = { id: p.id, sel: { ...sel }, q: (carrinho[k]?.q || 0) + q };
    guardar(); atualizarNav();
    if (comprar) { ir("pedido"); window.scrollTo(0, 0); }
    else aviso(`✔ ${q}x ${p.nome}${textoSel(p, sel) ? " (" + textoSel(p, sel) + ")" : ""} no pedido`);
  }
  async function compartilhar() {
    const p = det.p, url = location.origin + location.pathname + "?p=" + encodeURIComponent(p.id), f = faixaPreco(p);
    const texto = `${p.nome}${mostrarPrecos() && f ? (f.min !== f.max ? " – a partir de " : " – ") + moeda(f.min) : ""} | ${loja().nome || ""}`;
    if (navigator.share) { try { await navigator.share({ title: p.nome, text: texto, url }); return; } catch (e) { if (e?.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(texto + "\n" + url); aviso("🔗 Link copiado! Cole no WhatsApp ou no Instagram."); }
    catch { window.open("https://wa.me/?text=" + encodeURIComponent(texto + "\n" + url), "_blank"); }
  }

  // ----- pedido -----
  function totais() {
    const itens = Object.entries(carrinho).map(([k, i]) => ({ k, p: produto(i.id), sel: i.sel || {}, q: i.q })).filter(i => i.p && !i.p.esgotado && i.q > 0);
    const preco = i => mostrarPrecos() && temPreco(precoItem(i.p, i.sel)) ? precoItem(i.p, i.sel) : null;
    const total = itens.reduce((s, i) => s + (preco(i) !== null ? preco(i) * i.q : 0), 0);
    return { itens, qtd: itens.reduce((s, i) => s + i.q, 0), total, semPreco: itens.some(i => preco(i) === null), preco };
  }
  const textoEntrega = () => checkout.entrega === "entrega" ? "Entrega no endereço" : "Retirar na loja";
  function barraTotal(rotuloBotao, acao, escuro) {
    const { total, semPreco } = totais();
    return `<div class="barra-total"><div class="dentro"><span class="rot">Total</span><span class="val">${total ? moeda(total) : "—"}${semPreco ? "<small>+ itens a consultar</small>" : ""}</span><button class="btn ${escuro ? "escuro" : ""}" data-acao="${acao}">${rotuloBotao}</button></div></div>`;
  }
  function telaPedido() {
    const { itens, qtd, preco } = totais();
    let h = `<div class="tela com-total"><div class="cab-tela"><h1 class="t-tela">Pedido</h1>${itens.length ? `<span class="contador">${qtd}</span>` : ""}</div>`;
    if (!itens.length) return `<div class="tela"><div class="cab-tela"><h1 class="t-tela">Pedido</h1></div><div class="vazio"><div class="icone-grande">${IC.sacola}</div><b>Seu pedido está vazio</b>Escolha os produtos e toque em “Adicionar”.<br><br><button class="btn" data-ir="inicio">Ver produtos</button></div></div>`;
    const l = loja();
    h += `<div class="caixa-info"><div><b>${esc(textoEntrega())}</b><p>${checkout.entrega === "entrega" ? esc(checkout.obs || "Informe o endereço ao finalizar") : esc(l.endereco || "Combine a retirada pelo WhatsApp")}</p></div><button class="btn-lapis" data-ir="finalizar" aria-label="Alterar">${IC.lapis}</button></div>`;
    h += itens.map(i => {
      const f = fotos(i.p)[0], pr = preco(i);
      return `<div class="item-car"><div class="foto"><div class="im" data-abrir="${esc(i.p.id)}">${f ? imgTag(f, i.p.nome) : icCat(i.p.categoria)}</div><button class="btn-lixo" data-tirar="${esc(i.k)}" aria-label="Remover">${IC.lixo}</button></div>
        <div class="dados"><p class="nome">${esc(i.p.nome)}</p>${textoSel(i.p, i.sel) ? `<div class="var">${esc(textoSel(i.p, i.sel))}</div>` : ""}
        <div class="rodape"><span class="preco">${pr !== null ? moeda(pr * i.q) : "Consulte"}</span><div class="qtd"><button data-menos="${esc(i.k)}" aria-label="Menos">${IC.menos}</button><span>${i.q}</span><button data-mais="${esc(i.k)}" aria-label="Mais">${IC.mais}</button></div></div></div></div>`;
    }).join("");
    return h + `</div>` + barraTotal("Finalizar", "finalizar");
  }
  function telaFinalizar() {
    const { itens, qtd, preco } = totais();
    if (!itens.length) return telaPedido();
    const pixOk = pixDisponivel(), l = loja();
    if (!pixOk && checkout.pag === "pix") checkout.pag = "local";
    let h = `<div class="tela com-total"><div class="cab-tela"><h1 class="t-tela">Finalizar pedido</h1></div>`;
    h += `<div class="caixa-info" style="display:block"><b>Seus dados</b>
      <input class="campo" id="cli-nome" type="text" placeholder="Seu nome" autocomplete="name" value="${esc(checkout.nome)}">
      <textarea class="campo" id="cli-obs" placeholder="${checkout.entrega === "entrega" ? "Endereço para entrega e observações" : "Observações (opcional)"}">${esc(checkout.obs)}</textarea></div>`;
    h += `<section class="secao itens-resumo"><div class="secao-topo"><h2 class="t-secao">Itens <span class="contador">${qtd}</span></h2><button class="btn claro" data-ir="pedido" style="height:32px;font-size:14px">Editar</button></div>`;
    h += itens.map(i => `<div class="linha-it"><span class="thumb-red" ${bg(fotos(i.p)[0])}>${fotos(i.p)[0] ? "" : icCat(i.p.categoria)}<i>${i.q}</i></span><div class="txt">${esc(i.p.nome)}${textoSel(i.p, i.sel) ? `<small>${esc(textoSel(i.p, i.sel))}</small>` : ""}</div><span class="preco">${preco(i) !== null ? moeda(preco(i) * i.q) : "—"}</span></div>`).join("") + `</section>`;
    const op = (v, nome) => `<button class="opcao-envio ${checkout.entrega === v ? "sel" : ""}" data-entrega="${v}"><span class="marca-op">${IC.check}</span><b>${nome}</b></button>`;
    h += `<section class="secao"><h2 class="t-secao">Entrega</h2>${op("retirar", "Retirar na loja")}${op("entrega", "Entrega")}${l.endereco && checkout.entrega === "retirar" ? `<p class="nota">📍 ${esc(l.endereco)}${l.horario ? " · " + esc(l.horario) : ""}</p>` : ""}${checkout.entrega === "entrega" ? `<p class="nota">Escreva o endereço em “Seus dados”. A taxa de entrega é combinada pelo WhatsApp.</p>` : ""}</section>`;
    h += `<section class="secao"><h2 class="t-secao">Pagamento</h2><div class="chips-pag">${pixOk ? `<button class="chip-pag ${checkout.pag === "pix" ? "sel" : ""}" data-pag="pix">Pix agora</button>` : ""}<button class="chip-pag ${checkout.pag === "local" ? "sel" : ""}" data-pag="local">${checkout.entrega === "entrega" ? "Na entrega" : "Na retirada"}</button></div>${pixOk && checkout.pag === "pix" ? `<p class="nota">Você verá o QR Code do Pix com o valor exato do pedido.</p>` : ""}</section>`;
    h += `</div>`;
    return h + barraTotal(pixOk && checkout.pag === "pix" ? "Pagar com Pix" : "Enviar pedido", "enviar", true);
  }

  // ----- Pix -----
  let codigoPedido = "";
  const pixLoja = () => loja().pix;
  function pixDisponivel() { const { total, semPreco } = totais(); return !!(window.Pix && Pix.configurado(pixLoja()) && total > 0 && !semPreco); }
  function telaPix() {
    const { total } = totais(), px = pixLoja();
    if (!pixDisponivel()) return telaFinalizar();
    if (!codigoPedido) { const L = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; codigoPedido = Array.from({ length: 5 }, () => L[Math.floor(Math.random() * L.length)]).join(""); }
    const codigo = Pix.payload({ chave: px.chave, tipo: px.tipo, nome: px.nome, cidade: px.cidade, valor: total, txid: "PED" + codigoPedido, descricao: "Pedido " + codigoPedido });
    const q = qrcode(0, "M"); q.addData(codigo); q.make();
    return `<div class="tela pix-caixa"><div class="cab-tela"><h1 class="t-tela">Pagar com Pix</h1></div>
      <div class="pix-valor">${moeda(total)}</div><p class="nota" style="margin:0">Pedido <b>#${codigoPedido}</b> · Recebedor: ${esc(px.nome)}</p>
      <div class="pix-qr">${q.createSvgTag({ cellSize: 4, margin: 2, scalable: true })}</div>
      <p class="nota">Abra o app do banco, escolha <b>Pix → Ler QR Code</b> ou use o <b>Pix copia e cola</b>:</p>
      <textarea class="pix-copia" id="pix-copia" readonly rows="3">${esc(codigo)}</textarea>
      <button class="btn claro" data-acao="copiar">Copiar código Pix</button>
      <button class="btn" data-acao="paguei" style="background:#25a35a">✅ Já paguei – enviar pedido no WhatsApp</button>
      <button class="link" data-voltar>← Voltar</button></div>`;
  }
  function enviarPedido(comPix) {
    const { itens, total, semPreco, preco } = totais();
    if (!itens.length) return;
    let msg = `Olá! Quero fazer um pedido na ${loja().nome || "loja"} 🛍️\n\n`;
    if (comPix) msg += `*Pedido #${codigoPedido}*\n`;
    msg += itens.map(i => `• ${i.q}x ${i.p.nome}` + (textoSel(i.p, i.sel) ? ` (${textoSel(i.p, i.sel)})` : "") + (preco(i) !== null ? ` – ${moeda(preco(i) * i.q)}` : "")).join("\n");
    if (total) msg += `\n\n*Total: ${moeda(total)}*${semPreco ? " + itens a consultar" : ""}`;
    if (comPix) msg += `\n💠 Pagamento: Pix de ${moeda(total)} – já paguei, envio o comprovante`;
    else msg += `\nPagamento: ${checkout.entrega === "entrega" ? "na entrega" : "na retirada"}`;
    msg += `\n${checkout.entrega === "entrega" ? "Quero entrega" : "Vou retirar na loja"}`;
    if (checkout.nome) msg += `\nNome: ${checkout.nome}`;
    if (checkout.obs) msg += `\n${checkout.entrega === "entrega" ? "Endereço/obs." : "Obs."}: ${checkout.obs}`;
    // Sem número cadastrado, o WhatsApp abre para escolher o contato
    window.open(`https://wa.me/${whats}?text=${encodeURIComponent(msg)}`, "_blank");
  }

  // ----- loja -----
  function telaLoja() {
    const l = loja(), insta = (l.instagram || "").replace(/^@|https?:\/\/(www\.)?instagram\.com\//g, "").replace(/\/$/, "");
    const linha = (ic, t, s, href) => `<a class="linha-loja" ${href ? `href="${esc(href)}" ${/^https?:/.test(href) ? 'target="_blank" rel="noopener"' : ""}` : ""}><span class="ic">${ic}</span><div><b>${t}</b><span>${s}</span></div></a>`;
    let h = `<div class="tela"><div class="loja-topo"><div class="logo-g" ${l.logo ? `style="background-image:url('${esc(l.logo)}')"` : ""}>${l.logo ? "" : esc(l.iconePadrao || "🛍️")}</div><h1>${esc(l.nome || "Loja")}</h1>${l.slogan ? `<p>${esc(l.slogan)}</p>` : ""}</div>`;
    if (whats) h += linha(IC.whats, "WhatsApp", "Fale com a gente", `https://wa.me/${whats}`);
    if (l.endereco) h += linha(IC.pin, "Endereço", esc(l.endereco), `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.endereco)}`);
    if (l.horario) h += linha(IC.relogio, "Horário", esc(l.horario));
    if (insta) h += linha(IC.insta, "Instagram", "@" + esc(insta), `https://instagram.com/${encodeURIComponent(insta)}`);
    h += linha(IC.cartaz, "Cartaz", "Ver o cartaz de produtos", "cartaz.html");
    return h + `</div>` + rodape();
  }

  // ---------- navegação ----------
  const telaAtual = () => decodeURIComponent((location.hash || "#inicio").slice(1));
  const ir = t => { if (telaAtual() === t) render(); else location.hash = t; };
  function render() {
    const t = telaAtual(), nome = t.split("/")[0], arg = t.split("/").slice(1).join("/");
    if (nome !== "produto") det = null;
    if (nome !== "pix") codigoPedido = "";
    const telas = { inicio: telaInicio, categoria: () => telaCategoria(arg), categorias: telaCategorias, favoritos: telaFavoritos, produto: () => telaProduto(arg), pedido: telaPedido, finalizar: telaFinalizar, pix: telaPix, loja: telaLoja };
    app.innerHTML = (telas[nome] || telaInicio)();
    document.body.classList.toggle("ocultar-nav", nome === "produto" || nome === "pix");
    atualizarNav(nome);
    if (nome === "produto") ligarGaleria();
  }
  function atualizarNav(nome = telaAtual().split("/")[0]) {
    const mapa = { inicio: "inicio", categoria: "categorias", categorias: "categorias", favoritos: "favoritos", pedido: "pedido", finalizar: "pedido", pix: "pedido", loja: "loja" };
    const icones = { inicio: IC.inicio, favoritos: IC.coracao, categorias: IC.lista, pedido: IC.sacola, loja: IC.loja };
    const { qtd } = totais();
    document.querySelectorAll("#nav [data-ir]").forEach(b => {
      b.innerHTML = icones[b.dataset.ir] + (b.dataset.ir === "pedido" && qtd ? `<span class="ponto">${qtd}</span>` : "");
      b.classList.toggle("ativo", mapa[nome] === b.dataset.ir);
    });
    // Sem pedidos: some o botão do pedido
    const bp = document.querySelector('#nav [data-ir="pedido"]'); if (bp) bp.classList.toggle("oculto", !pedidosAtivos());
  }
  function ligarGaleria() {
    const tr = $("trilho"); if (!tr) return;
    tr.addEventListener("scroll", () => {
      const i = Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth));
      if (det && i !== det.foto) { det.foto = i; document.querySelectorAll("#pontos i").forEach((el, j) => el.classList.toggle("ativo", j === i)); }
    }, { passive: true });
    if (det?.foto) tr.scrollLeft = tr.clientWidth * det.foto;
  }

  let tAviso;
  function aviso(m) { const a = $("aviso"); a.textContent = m; a.classList.add("mostrar"); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove("mostrar"), 2600); }
  const reRender = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };

  // ---------- eventos ----------
  document.addEventListener("click", e => {
    const alvo = s => e.target.closest(s);
    let el;
    if ((el = alvo("[data-fav]"))) {
      e.stopPropagation();
      const id = el.dataset.fav, i = favoritos.indexOf(id);
      if (i >= 0) favoritos.splice(i, 1); else favoritos.push(id);
      guardar(); aviso(i >= 0 ? "Removido dos favoritos" : "♥ Salvo nos favoritos"); reRender(); return;
    }
    if (alvo("[data-voltar]")) { if (history.length > 1) history.back(); else ir("inicio"); return; }
    if ((el = alvo("[data-ir]"))) { e.preventDefault(); if (el.dataset.ir === "inicio") termo = ""; ir(el.dataset.ir); window.scrollTo(0, 0); return; }
    if ((el = alvo("[data-abrir]"))) { ir("produto/" + el.dataset.abrir); window.scrollTo(0, 0); return; }
    if ((el = alvo(".op"))) {
      if (el.disabled) return;
      const g = grupos(det.p)[+el.dataset.g];
      if (det.sel[g.nome] === el.dataset.v) delete det.sel[g.nome]; else det.sel[g.nome] = el.dataset.v;
      reRender(); return;
    }
    if ((el = alvo("[data-dq]"))) { det.q = Math.min(99, Math.max(1, det.q + +el.dataset.dq)); el.parentElement.querySelector("span").textContent = det.q; return; }
    if ((el = alvo("[data-add]"))) { adicionar(el.dataset.add === "comprar"); return; }
    if (alvo("[data-compartilhar]")) { compartilhar(); return; }
    const mudar = (k, d) => { if (!carrinho[k]) return; carrinho[k].q += d; if (carrinho[k].q <= 0) delete carrinho[k]; guardar(); reRender(); };
    if ((el = alvo("[data-mais]"))) { mudar(el.dataset.mais, 1); return; }
    if ((el = alvo("[data-menos]"))) { mudar(el.dataset.menos, -1); return; }
    if ((el = alvo("[data-tirar]"))) { mudar(el.dataset.tirar, -999); aviso("Item removido"); return; }
    if ((el = alvo("[data-entrega]"))) { checkout.entrega = el.dataset.entrega; guardar(); reRender(); return; }
    if ((el = alvo("[data-pag]"))) { checkout.pag = el.dataset.pag; guardar(); reRender(); return; }
    if ((el = alvo("[data-acao]"))) {
      const a = el.dataset.acao;
      if (a === "finalizar") { ir("finalizar"); window.scrollTo(0, 0); }
      if (a === "enviar") {
        if (checkout.entrega === "entrega" && !checkout.obs.trim()) { aviso("Escreva o endereço para a entrega"); $("cli-obs")?.focus(); return; }
        if (pixDisponivel() && checkout.pag === "pix") { ir("pix"); window.scrollTo(0, 0); }
        else enviarPedido(false);
      }
      if (a === "paguei") enviarPedido(true);
      if (a === "copiar") {
        const t = $("pix-copia").value;
        (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => aviso("✔ Código Pix copiado"))
          .catch(() => { $("pix-copia").select(); try { document.execCommand("copy"); aviso("✔ Código Pix copiado"); } catch { } });
      }
    }
  });
  document.addEventListener("keydown", e => {
    const c = e.target.closest?.("[data-abrir]");
    if (e.key === "Enter" && c && !e.target.closest("button")) ir("produto/" + c.dataset.abrir);
  });
  // A busca atualiza só a lista, sem redesenhar o campo (o teclado do celular não fecha)
  let tBusca;
  document.addEventListener("input", e => {
    if (e.target.id === "campo-busca") {
      termo = e.target.value; clearTimeout(tBusca);
      tBusca = setTimeout(() => {
        const cb = $("campo-busca"), pos = cb?.selectionStart;
        render();
        const n = $("campo-busca"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch { } }
      }, 250);
    }
    if (e.target.id === "cli-nome") { checkout.nome = e.target.value; guardar(); }
    if (e.target.id === "cli-obs") { checkout.obs = e.target.value; guardar(); }
  });
  window.addEventListener("hashchange", render);

  V.carregarDados().then(d => {
    dados = d;
    V.aplicarTema(d.loja); V.aplicarIdentidade(d.loja);
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = "#ffffff";
    whats = (d.loja.whatsapp || "").replace(/\D/g, "");
    if (whats && whats.length <= 11) whats = "55" + whats;
    // Link compartilhado de um produto: ?p=ID abre direto a página dele
    const pid = new URLSearchParams(location.search).get("p");
    if (pid) history.replaceState(null, "", location.pathname + "#produto/" + encodeURIComponent(pid));
    render();
  }).catch(() => { app.innerHTML = `<p class="vazio">Não foi possível carregar os produtos.</p>`; });
})();
