// Catálogo público: aplica a identidade da loja, lista produtos e monta o pedido pelo WhatsApp.
(function () {
  const V = window.Vitrine, { esc, moeda, temPreco } = V;
  const $ = id => document.getElementById(id);

  let dados = { loja: {}, categorias: [], produtos: [] };
  let catAtiva = "Todos", termo = "", whats = "";

  let carrinho = {};
  try { carrinho = JSON.parse(localStorage.getItem("vitrine_carrinho") || "{}"); } catch { carrinho = {}; }
  const guardar = () => { try { localStorage.setItem("vitrine_carrinho", JSON.stringify(carrinho)); } catch { } };

  const loja = () => dados.loja;
  const mostrarPrecos = () => loja().mostrarPrecos !== false;
  const pedidosAtivos = () => loja().pedidos !== false;
  const visiveis = () => dados.produtos.filter(p => !p.esgotado);
  const categorias = () => V.ordenarCategorias(dados, visiveis());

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

  // ---------- produtos ----------
  function controleQtd(p) {
    if (!pedidosAtivos()) return "";
    const q = carrinho[p.id] || 0;
    return q
      ? `<div class="qtd"><button data-menos="${esc(p.id)}" aria-label="Tirar um">−</button><span>${q}</span><button data-mais="${esc(p.id)}" aria-label="Pôr mais um">＋</button></div>`
      : `<button class="add" data-mais="${esc(p.id)}">＋ Adicionar</button>`;
  }
  function blocoPreco(p) {
    if (!mostrarPrecos()) return "<div></div>";
    if (!temPreco(p.preco)) return `<div class="precos"><span class="preco consulte">Consulte</span></div>`;
    const antigo = temPreco(p.precoAntigo) && p.precoAntigo > p.preco ? `<span class="antigo">${moeda(p.precoAntigo)}</span>` : "";
    return `<div class="precos">${antigo}<span class="preco">${moeda(p.preco)}</span></div>`;
  }
  function card(p) {
    const promo = mostrarPrecos() && temPreco(p.precoAntigo) && temPreco(p.preco) && p.precoAntigo > p.preco;
    const foto = p.imagem
      ? `<img src="${esc(p.imagem)}" alt="${esc(p.nome)}" loading="lazy" class="${/\.(png|webp)$/i.test(p.imagem) ? "transparente" : ""}">`
      : `<span class="sem">${V.iconeCategoria(dados, p.categoria)}</span>`;
    return `<article class="card">
      ${promo ? `<span class="selo-promo">-${Math.round((1 - p.preco / p.precoAntigo) * 100)}%</span>` : ""}
      <div class="foto">${foto}</div>
      <div class="info">
        <div class="nome">${esc(p.nome)}</div>
        ${p.descricao ? `<div class="desc">${esc(p.descricao)}</div>` : ""}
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

  // ---------- pedido ----------
  function totais() {
    const itens = Object.entries(carrinho)
      .map(([id, q]) => ({ p: dados.produtos.find(x => x.id === id && !x.esgotado), q }))
      .filter(i => i.p && i.q > 0);
    const qtd = itens.reduce((s, i) => s + i.q, 0);
    const precoOk = i => mostrarPrecos() && temPreco(i.p.preco);
    const total = itens.reduce((s, i) => s + (precoOk(i) ? i.p.preco * i.q : 0), 0);
    return { itens, qtd, total, semPreco: itens.some(i => !precoOk(i)) };
  }
  function desenharBarra() {
    const { qtd, total, semPreco } = totais();
    const ativo = pedidosAtivos() && qtd;
    $("barra-pedido").classList.toggle("oculto", !ativo);
    document.body.classList.toggle("com-barra", !!ativo);
    if (ativo) $("barra-resumo").textContent = `${qtd} ${qtd === 1 ? "item" : "itens"}` + (total ? ` · ${moeda(total)}${semPreco ? " +" : ""}` : "");
  }
  function desenharSacola() {
    const { itens, total, semPreco } = totais();
    if (!itens.length) { $("sacola").classList.remove("aberto"); return; }
    $("sacola-itens").innerHTML = itens.map(({ p, q }) => `
      <div class="linha-sacola">
        <div class="ls-nome"><b>${esc(p.nome)}</b><small>${mostrarPrecos() && temPreco(p.preco) ? moeda(p.preco) + " cada" : "preço a consultar"}</small></div>
        <div class="qtd"><button data-menos="${esc(p.id)}">−</button><span>${q}</span><button data-mais="${esc(p.id)}">＋</button></div>
      </div>`).join("");
    $("sacola-total").innerHTML = total ? `Total: <b>${moeda(total)}</b>${semPreco ? "<small> + itens a consultar</small>" : ""}` : "<small>Valores a confirmar pela loja</small>";
    atualizarPagamento();
  }
  function mudarQtd(id, delta) {
    carrinho[id] = Math.max(0, (carrinho[id] || 0) + delta);
    if (!carrinho[id]) delete carrinho[id];
    guardar(); desenhar();
    if ($("sacola").classList.contains("aberto")) desenharSacola();
  }
  function enviarPedido(pix) {
    const { itens, total, semPreco } = totais();
    if (!itens.length) return;
    const nome = $("cli-nome").value.trim(), obs = $("cli-obs").value.trim();
    const entrega = document.querySelector('input[name="entrega"]:checked')?.value || "";
    let msg = `Olá! Quero fazer um pedido na ${loja().nome || "loja"} 🛍️\n\n`;
    if (pix) msg += `*Pedido #${pix.codigo}*\n`;
    msg += itens.map(({ p, q }) => `• ${q}x ${p.nome}` + (mostrarPrecos() && temPreco(p.preco) ? ` (${moeda(p.preco * q)})` : "")).join("\n");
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

  // ---------- eventos ----------
  document.addEventListener("click", e => {
    const mais = e.target.closest("[data-mais]"), menos = e.target.closest("[data-menos]");
    if (mais) mudarQtd(mais.dataset.mais, 1);
    if (menos) mudarQtd(menos.dataset.menos, -1);
  });
  $("filtros").addEventListener("click", e => {
    const b = e.target.closest(".chip"); if (!b) return;
    catAtiva = b.dataset.c; desenharFiltros(); desenhar();
    window.scrollTo({ top: document.querySelector(".busca").offsetTop - 60, behavior: "smooth" });
  });
  $("busca").addEventListener("input", e => { termo = e.target.value; desenhar(); });
  $("barra-pedido").onclick = () => { desenharSacola(); $("sacola").classList.add("aberto"); };
  $("sacola").onclick = e => { if (e.target === $("sacola")) $("sacola").classList.remove("aberto"); };
  $("sacola-fechar").onclick = () => $("sacola").classList.remove("aberto");
  $("sacola-limpar").onclick = () => { if (confirm("Limpar o pedido?")) { carrinho = {}; guardar(); $("sacola").classList.remove("aberto"); desenhar(); } };
  $("sacola-enviar").onclick = () => {
    const pag = document.querySelector('input[name="pag"]:checked')?.value;
    if (pixDisponivel() && pag === "pix") abrirPix(); else enviarPedido(null);
  };
  $("barra-pedido").addEventListener("click", () => mostrarTela("pedido"));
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
  }).catch(() => { $("catalogo").innerHTML = `<p class="vazio">Não foi possível carregar os produtos.</p>`; });
})();
