// Catálogo público: identidade da loja, produtos com variações e galeria, compartilhamento,
// pedido pelo WhatsApp e Pix com QR Code.
(function () {
  const V = window.Vitrine, { esc, moeda, temPreco } = V;
  const $ = id => document.getElementById(id);

  let dados = { loja: {}, categorias: [], produtos: [] };
  let catAtiva = "Todos", termo = "", whats = "";

  // ---------- carrinho: { chave: { id, sel: {grupo: valor}, q } } ----------
  let carrinho = {};
  try {
    const bruto = JSON.parse(localStorage.getItem("vitrine_carrinho:" + location.pathname) || "{}");
    for (const [k, v] of Object.entries(bruto)) carrinho[k] = typeof v === "number" ? { id: k, sel: {}, q: v } : v;
  } catch { carrinho = {}; }
  const guardar = () => { try { localStorage.setItem("vitrine_carrinho:" + location.pathname, JSON.stringify(carrinho)); } catch { } };

  const loja = () => dados.loja;
  const mostrarPrecos = () => loja().mostrarPrecos !== false;
  const pedidosAtivos = () => loja().pedidos !== false;
  const visiveis = () => dados.produtos.filter(p => !p.esgotado);
  const categorias = () => V.ordenarCategorias(dados, visiveis());
  const produto = id => dados.produtos.find(p => p.id === id);

  // ---------- produto: fotos, variações e preço ----------
  const fotos = p => (p.imagens && p.imagens.length) ? p.imagens : (p.imagem ? [p.imagem] : []);
  const grupos = p => (p.opcoes || []).filter(g => g && g.nome && g.valores && g.valores.length);
  const temOpcoes = p => grupos(p).length > 0;
  function precoItem(p, sel) {
    const g = grupos(p)[0];
    if (g && sel && sel[g.nome]) {
      const v = g.valores.find(x => x.nome === sel[g.nome]);
      if (v && temPreco(v.preco)) return v.preco;
    }
    return p.preco;
  }
  function faixaPreco(p) {
    const g = grupos(p)[0];
    const lista = g ? g.valores.filter(v => !v.esgotado).map(v => temPreco(v.preco) ? v.preco : p.preco) : [p.preco];
    const nums = lista.filter(temPreco);
    if (!nums.length) return null;
    return { min: Math.min(...nums), max: Math.max(...nums), algumSemPreco: nums.length < lista.length };
  }
  const chaveDe = (p, sel) => temOpcoes(p) ? p.id + "|" + grupos(p).map(g => sel[g.nome] || "").join("|") : p.id;
  const textoSel = (p, sel) => grupos(p).map(g => sel && sel[g.nome] ? `${g.nome}: ${sel[g.nome]}` : "").filter(Boolean).join(", ");
  const qtdDoProduto = id => Object.values(carrinho).filter(i => i.id === id).reduce((s, i) => s + i.q, 0);
  // Recortes com fundo transparente terminam em "-t" (ou são PNG): aparecem inteiros, sem cortar
  const ehTransparente = f => /(-t\.(webp|png)|\.png)$/i.test(f || "");

  // ---------- cabeçalho ----------
  function desenharTopo() {
    const l = loja(), topo = $("topo");
    if (l.banner) { topo.style.backgroundImage = `url("${l.banner}")`; topo.classList.add("com-banner"); }
    $("topo-conteudo").innerHTML =
      (l.logo ? `<img class="logo" src="${esc(l.logo)}" alt="${esc(l.nome)}">` : `<h1 class="nome-loja">${esc(l.nome || "Minha Loja")}</h1>`) +
      (l.slogan ? `<div class="slogan">${esc(l.slogan)}</div>` : "");
  }
  function desenharFiltros() {
    $("filtros").innerHTML = ["Todos", ...categorias()].map(c =>
      `<button class="chip ${c === catAtiva ? "ativo" : ""}" data-c="${esc(c)}">${c === "Todos" ? "Todos" : V.iconeCategoria(dados, c) + " " + esc(c)}</button>`).join("");
  }

  // ---------- lista de produtos ----------
  function controleQtd(p) {
    if (!pedidosAtivos()) return "";
    if (temOpcoes(p)) {
      const q = qtdDoProduto(p.id);
      return `<button class="add" data-abrir="${esc(p.id)}">${q ? `✔ ${q} no pedido` : "Escolher"}</button>`;
    }
    const q = carrinho[p.id]?.q || 0;
    return q
      ? `<div class="qtd"><button data-menos="${esc(p.id)}" aria-label="Tirar um">−</button><span>${q}</span><button data-mais="${esc(p.id)}" aria-label="Pôr mais um">＋</button></div>`
      : `<button class="add" data-mais="${esc(p.id)}">＋ Adicionar</button>`;
  }
  function blocoPreco(p) {
    if (!mostrarPrecos()) return "<div></div>";
    const f = faixaPreco(p);
    if (!f) return `<div class="precos"><span class="preco consulte">Consulte</span></div>`;
    if (f.min !== f.max) return `<div class="precos"><span class="antigo" style="text-decoration:none">a partir de</span><span class="preco">${moeda(f.min)}</span></div>`;
    const antigo = temPreco(p.precoAntigo) && p.precoAntigo > f.min ? `<span class="antigo">${moeda(p.precoAntigo)}</span>` : "";
    return `<div class="precos">${antigo}<span class="preco">${moeda(f.min)}</span></div>`;
  }
  function card(p) {
    const promo = mostrarPrecos() && temPreco(p.precoAntigo) && temPreco(p.preco) && p.precoAntigo > p.preco;
    const f = fotos(p)[0];
    const foto = f
      ? `<img src="${esc(f)}" alt="${esc(p.nome)}" loading="lazy" class="${ehTransparente(f) ? "transparente" : ""}">`
      : `<span class="sem">${V.iconeCategoria(dados, p.categoria)}</span>`;
    const nFotos = fotos(p).length;
    return `<article class="card" data-abrir="${esc(p.id)}">
      ${promo ? `<span class="selo-promo">-${Math.round((1 - p.preco / p.precoAntigo) * 100)}%</span>` : ""}
      <div class="foto">${foto}${nFotos > 1 ? `<span class="n-fotos">📷 ${nFotos}</span>` : ""}</div>
      <div class="info">
        <div class="nome">${esc(p.nome)}</div>
        ${p.descricao ? `<div class="desc">${esc(p.descricao)}</div>` : ""}
        ${temOpcoes(p) ? `<div class="desc-op">${grupos(p).map(g => esc(g.valores.map(v => v.nome).join(" · "))).join(" | ")}</div>` : ""}
        <div class="rodape-card">${blocoPreco(p)}${controleQtd(p)}</div>
      </div>
    </article>`;
  }
  function desenhar() {
    const t = termo.trim().toLowerCase();
    const lista = visiveis().filter(p =>
      (catAtiva === "Todos" || p.categoria === catAtiva) &&
      (!t || (p.nome + " " + (p.descricao || "") + " " + p.categoria).toLowerCase().includes(t)));
    $("catalogo").innerHTML = !lista.length ? `<p class="vazio">Nenhum produto encontrado.</p>` :
      categorias().map(c => {
        const itens = lista.filter(p => p.categoria === c);
        return itens.length ? `<section class="secao"><h2>${V.iconeCategoria(dados, c)} ${esc(c)}</h2><div class="grade">${itens.map(card).join("")}</div></section>` : "";
      }).join("");
    desenharBarra();
  }

  // ---------- página do produto ----------
  let det = null; // { p, sel, q, foto }
  function abrirDetalhe(id) {
    const p = produto(id); if (!p || p.esgotado) return;
    const sel = {};
    // Se só existe uma opção disponível no grupo, já vem escolhida
    grupos(p).forEach(g => { const disp = g.valores.filter(v => !v.esgotado); if (disp.length === 1) sel[g.nome] = disp[0].nome; });
    det = { p, sel, q: 1, foto: 0 };
    desenharDetalhe();
    $("detalhe").classList.add("aberto");
    $("detalhe").querySelector(".modal").scrollTop = 0;
    try { history.replaceState(null, "", "?p=" + encodeURIComponent(id)); } catch { }
  }
  function fecharDetalhe() {
    $("detalhe").classList.remove("aberto"); det = null;
    try { history.replaceState(null, "", location.pathname); } catch { }
  }
  function desenharDetalhe() {
    const { p, sel, q } = det, fs = fotos(p);
    $("d-galeria").innerHTML = fs.length
      ? fs.map((f, i) => `<div class="slide"><img src="${esc(f)}" alt="${esc(p.nome)} – foto ${i + 1}" class="${ehTransparente(f) ? "transparente" : ""}"></div>`).join("")
      : `<div class="slide"><span class="sem">${V.iconeCategoria(dados, p.categoria)}</span></div>`;
    $("d-mini").innerHTML = fs.length > 1 ? fs.map((f, i) => `<button data-foto="${i}" class="${i === det.foto ? "ativa" : ""}"><img src="${esc(f)}" alt=""></button>`).join("") : "";
    $("d-nome").textContent = p.nome;
    $("d-desc").textContent = p.descricao || "";
    $("d-desc").classList.toggle("oculto", !p.descricao);

    $("d-opcoes").innerHTML = grupos(p).map((g, gi) => `
      <div class="grupo-op"><div class="g-nome">${esc(g.nome)}${sel[g.nome] ? `: <b>${esc(sel[g.nome])}</b>` : ""}</div>
      <div class="ops">${g.valores.map(v => `<button class="op ${sel[g.nome] === v.nome ? "sel" : ""}" data-g="${gi}" data-v="${esc(v.nome)}" ${v.esgotado ? "disabled" : ""}>${esc(v.nome)}${v.esgotado ? " <small>esgotado</small>" : ""}${gi === 0 && mostrarPrecos() && temPreco(v.preco) && faixaPreco(p) && faixaPreco(p).min !== faixaPreco(p).max ? `<small>${moeda(v.preco)}</small>` : ""}</button>`).join("")}</div></div>`).join("");

    // preço
    const faltando = grupos(p).filter(g => !sel[g.nome]);
    let precoHtml = "";
    if (mostrarPrecos()) {
      const f = faixaPreco(p), pr = precoItem(p, sel);
      if (faltando.length && f && f.min !== f.max) precoHtml = `<span class="d-a-partir">a partir de</span> <span class="d-preco">${moeda(f.min)}</span>`;
      else if (temPreco(pr)) {
        const antigo = temPreco(p.precoAntigo) && p.precoAntigo > pr ? `<span class="antigo">${moeda(p.precoAntigo)}</span> ` : "";
        precoHtml = `${antigo}<span class="d-preco">${moeda(pr)}</span>`;
      } else precoHtml = `<span class="preco consulte">Preço sob consulta</span>`;
    }
    $("d-preco").innerHTML = precoHtml;

    $("d-comprar").classList.toggle("oculto", !pedidosAtivos());
    $("d-qtd").textContent = q;
    const b = $("d-adicionar");
    b.disabled = faltando.length > 0;
    b.textContent = faltando.length ? `Escolha ${faltando.map(g => g.nome.toLowerCase()).join(" e ")}` : `＋ Adicionar ao pedido`;
    irParaFoto(det.foto, false);
  }
  function irParaFoto(i, suave = true) {
    const g = $("d-galeria"); if (!g.children[i]) return;
    g.scrollTo({ left: g.clientWidth * i, behavior: suave ? "smooth" : "auto" });
  }
  function adicionarDoDetalhe() {
    const { p, sel, q } = det;
    if (grupos(p).some(g => !sel[g.nome])) return;
    const k = chaveDe(p, sel);
    carrinho[k] = { id: p.id, sel: { ...sel }, q: (carrinho[k]?.q || 0) + q };
    guardar(); fecharDetalhe(); desenhar();
    aviso(`✔ ${q}x ${p.nome}${textoSel(p, sel) ? " (" + textoSel(p, sel) + ")" : ""} no pedido`);
  }
  async function compartilhar() {
    const p = det.p;
    const url = location.origin + location.pathname + "?p=" + encodeURIComponent(p.id);
    const f = faixaPreco(p);
    const texto = `${p.nome}${mostrarPrecos() && f ? (f.min !== f.max ? " – a partir de " : " – ") + moeda(f.min) : ""} | ${loja().nome || ""}`;
    if (navigator.share) {
      try { await navigator.share({ title: p.nome, text: texto, url }); return; } catch (e) { if (e && e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(texto + "\n" + url); aviso("🔗 Link copiado! Cole no WhatsApp ou no Instagram."); }
    catch { window.open("https://wa.me/?text=" + encodeURIComponent(texto + "\n" + url), "_blank"); }
  }

  // ---------- pedido ----------
  function totais() {
    const itens = Object.entries(carrinho)
      .map(([k, i]) => ({ k, p: produto(i.id), sel: i.sel || {}, q: i.q }))
      .filter(i => i.p && !i.p.esgotado && i.q > 0);
    const qtd = itens.reduce((s, i) => s + i.q, 0);
    const preco = i => mostrarPrecos() && temPreco(precoItem(i.p, i.sel)) ? precoItem(i.p, i.sel) : null;
    const total = itens.reduce((s, i) => s + (preco(i) !== null ? preco(i) * i.q : 0), 0);
    return { itens, qtd, total, semPreco: itens.some(i => preco(i) === null), preco };
  }
  function desenharBarra() {
    const { qtd, total, semPreco } = totais();
    const ativo = pedidosAtivos() && qtd;
    $("barra-pedido").classList.toggle("oculto", !ativo);
    document.body.classList.toggle("com-barra", !!ativo);
    if (ativo) $("barra-resumo").textContent = `${qtd} ${qtd === 1 ? "item" : "itens"}` + (total ? ` · ${moeda(total)}${semPreco ? " +" : ""}` : "");
  }
  function desenharSacola() {
    const { itens, total, semPreco, preco } = totais();
    if (!itens.length) { $("sacola").classList.remove("aberto"); return; }
    $("sacola-itens").innerHTML = itens.map(i => `
      <div class="linha-sacola">
        <div class="ls-nome"><b>${esc(i.p.nome)}</b>${textoSel(i.p, i.sel) ? `<small class="ls-var">${esc(textoSel(i.p, i.sel))}</small>` : ""}<small>${preco(i) !== null ? moeda(preco(i)) + " cada" : "preço a consultar"}</small></div>
        <div class="qtd"><button data-menos="${esc(i.k)}">−</button><span>${i.q}</span><button data-mais="${esc(i.k)}">＋</button></div>
      </div>`).join("");
    $("sacola-total").innerHTML = total ? `Total: <b>${moeda(total)}</b>${semPreco ? "<small> + itens a consultar</small>" : ""}` : "<small>Valores a confirmar pela loja</small>";
    atualizarPagamento();
  }
  function mudarQtd(k, delta) {
    if (!carrinho[k]) { const p = produto(k); if (!p || delta < 0) return; carrinho[k] = { id: k, sel: {}, q: 0 }; }
    carrinho[k].q = Math.max(0, carrinho[k].q + delta);
    if (!carrinho[k].q) delete carrinho[k];
    guardar(); desenhar();
    if ($("sacola").classList.contains("aberto")) desenharSacola();
  }
  function enviarPedido(pix) {
    const { itens, total, semPreco, preco } = totais();
    if (!itens.length) return;
    const nome = $("cli-nome").value.trim(), obs = $("cli-obs").value.trim();
    const entrega = document.querySelector('input[name="entrega"]:checked')?.value || "";
    let msg = `Olá! Quero fazer um pedido na ${loja().nome || "loja"} 🛍️\n\n`;
    if (pix) msg += `*Pedido #${pix.codigo}*\n`;
    msg += itens.map(i => `• ${i.q}x ${i.p.nome}` + (textoSel(i.p, i.sel) ? ` (${textoSel(i.p, i.sel)})` : "") + (preco(i) !== null ? ` – ${moeda(preco(i) * i.q)}` : "")).join("\n");
    if (total) msg += `\n\n*Total: ${moeda(total)}*${semPreco ? " + itens a consultar" : ""}`;
    if (pix) msg += `\n💠 Pagamento: Pix de ${moeda(total)} – já paguei, envio o comprovante`;
    else if (pixDisponivel()) msg += `\nPagamento: na retirada / entrega`;
    if (entrega) msg += `\n${entrega}`;
    if (nome) msg += `\nNome: ${nome}`;
    if (obs) msg += `\nObs.: ${obs}`;
    try { localStorage.setItem("vitrine_cliente", nome); } catch { }
    // Sem número cadastrado, o WhatsApp abre para escolher o contato
    window.open(`https://wa.me/${whats}?text=${encodeURIComponent(msg)}`, "_blank");
  }

  // ---------- Pix (QR Code estático com valor; sem custo e sem servidor) ----------
  let codigoPedido = "";
  const pixLoja = () => (dados.loja || {}).pix;
  function pixDisponivel() {
    const { total, semPreco } = totais();
    return !!(window.Pix && Pix.configurado(pixLoja()) && total > 0 && !semPreco);
  }
  function atualizarPagamento() {
    const ok = pixDisponivel();
    $("pagamento").classList.toggle("oculto", !ok);
    const pag = document.querySelector('input[name="pag"]:checked')?.value;
    $("sacola-enviar").textContent = ok && pag === "pix" ? "💠 Pagar com Pix" : "💬 Enviar pedido pelo WhatsApp";
  }
  function mostrarTela(t) {
    $("tela-pedido").classList.toggle("oculto", t !== "pedido");
    $("tela-pix").classList.toggle("oculto", t !== "pix");
  }
  function abrirPix() {
    const { total } = totais(), px = pixLoja();
    const letras = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    codigoPedido = Array.from({ length: 5 }, () => letras[Math.floor(Math.random() * letras.length)]).join("");
    const codigo = Pix.payload({ chave: px.chave, tipo: px.tipo, nome: px.nome, cidade: px.cidade, valor: total, txid: "PED" + codigoPedido, descricao: "Pedido " + codigoPedido });
    $("pix-valor").textContent = moeda(total);
    $("pix-codigo").textContent = "#" + codigoPedido;
    $("pix-copia").value = codigo;
    $("pix-recebedor").textContent = "Recebedor: " + px.nome;
    const q = qrcode(0, "M"); q.addData(codigo); q.make();
    $("pix-qr").innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    mostrarTela("pix");
    $("sacola").querySelector(".modal").scrollTop = 0;
  }

  // ---------- rodapé ----------
  function desenharLoja() {
    const l = loja(), partes = [];
    if (l.endereco) partes.push(`<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.endereco)}" target="_blank" rel="noopener">📍 ${esc(l.endereco)}</a>`);
    if (l.horario) partes.push(`<span>🕒 ${esc(l.horario)}</span>`);
    if (whats) partes.push(`<a href="https://wa.me/${whats}" target="_blank" rel="noopener">💬 WhatsApp</a>`);
    const insta = (l.instagram || "").replace(/^@|https?:\/\/(www\.)?instagram\.com\//g, "").replace(/\/$/, "");
    if (insta) partes.push(`<a href="https://instagram.com/${encodeURIComponent(insta)}" target="_blank" rel="noopener">📷 @${esc(insta)}</a>`);
    $("loja-info").innerHTML = partes.join("");
    $("loja-info").classList.toggle("oculto", !partes.length);
    $("rodape-texto").textContent = l.rodape || "";
  }

  let tAviso;
  function aviso(m) {
    const a = $("aviso"); a.textContent = m; a.classList.add("mostrar");
    clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove("mostrar"), 2800);
  }

  // ---------- eventos ----------
  document.addEventListener("click", e => {
    const mais = e.target.closest("[data-mais]"), menos = e.target.closest("[data-menos]");
    if (mais) { mudarQtd(mais.dataset.mais, 1); return; }
    if (menos) { mudarQtd(menos.dataset.menos, -1); return; }
    const abrir = e.target.closest("[data-abrir]");
    if (abrir && !e.target.closest("#detalhe")) abrirDetalhe(abrir.dataset.abrir);
  });
  $("filtros").addEventListener("click", e => {
    const b = e.target.closest(".chip"); if (!b) return;
    catAtiva = b.dataset.c; desenharFiltros(); desenhar();
    window.scrollTo({ top: document.querySelector(".busca").offsetTop - 60, behavior: "smooth" });
  });
  $("busca").addEventListener("input", e => { termo = e.target.value; desenhar(); });

  // página do produto
  $("detalhe").onclick = e => { if (e.target === $("detalhe")) fecharDetalhe(); };
  $("d-fechar").onclick = fecharDetalhe;
  $("d-opcoes").onclick = e => {
    const b = e.target.closest(".op"); if (!b || b.disabled) return;
    const g = grupos(det.p)[+b.dataset.g];
    det.sel[g.nome] = det.sel[g.nome] === b.dataset.v ? undefined : b.dataset.v;
    if (!det.sel[g.nome]) delete det.sel[g.nome];
    desenharDetalhe();
  };
  $("d-menos").onclick = () => { det.q = Math.max(1, det.q - 1); $("d-qtd").textContent = det.q; };
  $("d-mais").onclick = () => { det.q = Math.min(99, det.q + 1); $("d-qtd").textContent = det.q; };
  $("d-adicionar").onclick = adicionarDoDetalhe;
  $("d-compartilhar").onclick = compartilhar;
  $("d-mini").onclick = e => { const b = e.target.closest("[data-foto]"); if (b) { det.foto = +b.dataset.foto; irParaFoto(det.foto); marcarMini(); } };
  $("d-galeria").addEventListener("scroll", () => {
    if (!det) return;
    const i = Math.round($("d-galeria").scrollLeft / Math.max(1, $("d-galeria").clientWidth));
    if (i !== det.foto) { det.foto = i; marcarMini(); }
  }, { passive: true });
  function marcarMini() { [...$("d-mini").children].forEach((b, i) => b.classList.toggle("ativa", i === det.foto)); }
  document.addEventListener("keydown", e => { if (e.key === "Escape" && det) fecharDetalhe(); });

  // sacola e Pix
  $("barra-pedido").onclick = () => { mostrarTela("pedido"); desenharSacola(); $("sacola").classList.add("aberto"); };
  $("sacola").onclick = e => { if (e.target === $("sacola")) $("sacola").classList.remove("aberto"); };
  $("sacola-fechar").onclick = () => $("sacola").classList.remove("aberto");
  $("sacola-limpar").onclick = () => { if (confirm("Limpar o pedido?")) { carrinho = {}; guardar(); $("sacola").classList.remove("aberto"); desenhar(); } };
  $("sacola-enviar").onclick = () => {
    const pag = document.querySelector('input[name="pag"]:checked')?.value;
    if (pixDisponivel() && pag === "pix") abrirPix(); else enviarPedido(null);
  };
  $("pagamento").addEventListener("change", atualizarPagamento);
  $("pix-voltar").onclick = () => mostrarTela("pedido");
  $("pix-fechar").onclick = () => { $("sacola").classList.remove("aberto"); mostrarTela("pedido"); };
  $("pix-paguei").onclick = () => enviarPedido({ codigo: codigoPedido });
  $("pix-copiar").onclick = () => {
    const t = $("pix-copia").value;
    const ok = () => { $("pix-copiar").textContent = "✔ Código copiado!"; setTimeout(() => $("pix-copiar").textContent = "📋 Copiar código Pix", 2500); };
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(ok).catch(() => {
      $("pix-copia").select(); try { document.execCommand("copy"); ok(); } catch { }
    });
  };
  try { $("cli-nome").value = localStorage.getItem("vitrine_cliente") || ""; } catch { }

  V.carregarDados().then(d => {
    dados = d;
    V.aplicarTema(d.loja); V.aplicarIdentidade(d.loja);
    whats = (d.loja.whatsapp || "").replace(/\D/g, "");
    if (whats && whats.length <= 11) whats = "55" + whats;
    desenharTopo(); desenharLoja(); desenharFiltros(); desenhar();
    // Link compartilhado de um produto: ?p=ID abre direto a página dele
    const pid = new URLSearchParams(location.search).get("p");
    if (pid) abrirDetalhe(pid);
  }).catch(() => { $("catalogo").innerHTML = `<p class="vazio">Não foi possível carregar os produtos.</p>`; });
})();
