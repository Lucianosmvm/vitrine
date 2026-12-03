// Painel de administração: grava loja.json e as imagens direto no GitHub (API) com um token pessoal.
(function () {
  const V = window.Vitrine, { esc, moeda, temPreco } = V;
  const ARQ = "loja.json";
  const $ = id => document.getElementById(id);

  // ================= Conexão =================
  function detectarRepo() {
    const h = location.hostname, partes = location.pathname.split("/").filter(Boolean);
    if (!partes.length || partes[partes.length - 1].includes(".")) partes.pop();
    if (!h.endsWith(".github.io")) return [];
    const dono = h.replace(".github.io", ""), op = [];
    if (partes.length) op.push({ dono, repo: partes[0], pasta: partes.slice(1).join("/") });
    op.push({ dono, repo: h, pasta: partes.join("/") });
    return op;
  }
  let cfg = null;
  try { cfg = JSON.parse(localStorage.getItem("vitrine_cfg") || "null"); } catch { }

  function mostrarConfig() {
    const d = detectarRepo()[0] || {};
    $("cfg-dono").value = cfg?.dono || d.dono || "";
    $("cfg-repo").value = cfg?.repo || d.repo || "";
    $("cfg-pasta").value = cfg?.pasta ?? d.pasta ?? "";
    $("cfg-branch").value = cfg?.branch || "main";
    if (!$("cfg-dono").value || !$("cfg-repo").value) $("det-avancado").open = true;
    $("tela-config").hidden = false; $("area").hidden = true; $("sair").classList.add("oculto");
  }

  $("cfg-salvar").onclick = async () => {
    const novo = {
      token: $("cfg-token").value.trim(), dono: $("cfg-dono").value.trim(), repo: $("cfg-repo").value.trim(),
      branch: $("cfg-branch").value.trim() || "main", pasta: $("cfg-pasta").value.trim().replace(/^\/+|\/+$/g, "")
    };
    if (!novo.token) return aviso("Cole o token do GitHub.", true);
    const b = $("cfg-salvar"); b.disabled = true; b.textContent = "Conectando...";
    try {
      const tentar = [novo, ...detectarRepo().map(o => ({ ...novo, ...o }))].filter(o => o.dono && o.repo);
      let erro = new Error("Informe o usuário e o repositório.");
      for (const t of tentar) {
        cfg = t;
        try { await carregar(); erro = null; break; } catch (e) { erro = e; if (e.status !== 404) break; }
      }
      if (erro) throw erro;
      localStorage.setItem("vitrine_cfg", JSON.stringify(cfg));
      entrar(); aviso("Conectado ✔");
    } catch (e) { cfg = null; aviso(e.message, true); }
    b.disabled = false; b.textContent = "Conectar";
  };
  $("sair").onclick = () => {
    if (!confirm("Desconectar este aparelho? Você vai precisar colar o token de novo.")) return;
    localStorage.removeItem("vitrine_cfg"); cfg = null; mostrarConfig();
  };

  // ================= API do GitHub =================
  const noRepo = c => (cfg.pasta ? cfg.pasta + "/" : "") + c;
  async function api(caminho, opts = {}) {
    const r = await fetch(`https://api.github.com/repos/${cfg.dono}/${cfg.repo}/contents/${noRepo(caminho)}`, {
      ...opts, headers: { "Authorization": "Bearer " + cfg.token, "Accept": "application/vnd.github+json", ...(opts.headers || {}) }
    });
    if (!r.ok) {
      let msg = (await r.json().catch(() => ({}))).message || r.statusText;
      if (r.status === 401) msg = "Token inválido ou expirado.";
      if (r.status === 403) msg = "O token não tem permissão de escrita (Contents: Read and write).";
      if (r.status === 404) msg = "Repositório ou arquivo não encontrado. Confira o repositório e se o token tem acesso a ele.";
      const e = new Error(msg); e.status = r.status; throw e;
    }
    return r.status === 204 ? null : r.json();
  }
  const b64Texto = t => { const b = new TextEncoder().encode(t); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
  const textoB64 = b => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\n/g, "")), c => c.charCodeAt(0)));

  let dados = null, sha = null;
  async function carregar() {
    const j = await api(`${ARQ}?ref=${encodeURIComponent(cfg.branch)}&t=${Date.now()}`, { cache: "no-store" });
    dados = JSON.parse(textoB64(j.content)); sha = j.sha;
    dados.loja ||= {}; dados.loja.cartaz ||= {}; dados.categorias ||= []; dados.produtos ||= [];
  }
  // Pega a versão mais nova, aplica a mudança e salva (não perde edições feitas em outro aparelho)
  async function salvarDados(mudar, msg, tent = 0) {
    await carregar(); mudar(dados);
    try {
      const r = await api(ARQ, { method: "PUT", body: JSON.stringify({ message: msg, content: b64Texto(JSON.stringify(dados, null, 2) + "\n"), sha, branch: cfg.branch }) });
      sha = r.content.sha;
    } catch (e) {
      if ((e.status === 409 || e.status === 422) && tent < 2) return salvarDados(mudar, msg, tent + 1);
      throw e;
    }
    V.aplicarTema(dados.loja);
  }
  const enviarArquivo = (caminho, dataUrl) =>
    api(caminho, { method: "PUT", body: JSON.stringify({ message: "Imagem: " + noRepo(caminho), content: dataUrl.split(",")[1], branch: cfg.branch }) });
  async function apagarArquivo(caminho) {
    if (!caminho || /^https?:/.test(caminho)) return;
    try {
      const j = await api(`${caminho}?ref=${encodeURIComponent(cfg.branch)}`);
      await api(caminho, { method: "DELETE", body: JSON.stringify({ message: "Remove " + noRepo(caminho), sha: j.sha, branch: cfg.branch }) });
    } catch { }
  }
  // Mostra a imagem direto do repositório (aparece antes do site atualizar)
  const urlImg = c => !c ? "" : /^(data:|https?:)/.test(c) ? c : `https://raw.githubusercontent.com/${cfg.dono}/${cfg.repo}/${cfg.branch}/${noRepo(c)}`;

  // Reduz imagens para o site ficar leve. Mantém transparência quando possível (WebP/PNG).
  async function reduzir(arq, max, alfa) {
    const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = URL.createObjectURL(arq); });
    const e = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = Math.round(img.width * e); c.height = Math.round(img.height * e);
    const ctx = c.getContext("2d");
    if (!alfa) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.drawImage(img, 0, 0, c.width, c.height);
    let url = c.toDataURL("image/webp", .85);
    if (url.startsWith("data:image/webp")) return { url, ext: "webp" };
    return alfa ? { url: c.toDataURL("image/png"), ext: "png" } : { url: c.toDataURL("image/jpeg", .85), ext: "jpg" };
  }
  const temAlfa = arq => /png|webp|gif|svg/i.test(arq.type);
  const slug = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  const lerPreco = t => {
    t = (t || "").trim().replace(/[R$\s]/g, "").replace(/\.(?=\d{3}(,|$))/g, "").replace(",", ".");
    if (!t) return null; if (isNaN(t)) return NaN; return Math.round(parseFloat(t) * 100) / 100;
  };

  // ================= Navegação =================
  function entrar() {
    $("tela-config").hidden = true; $("area").hidden = false; $("sair").classList.remove("oculto");
    V.aplicarTema(dados.loja);
    $("titulo-admin").textContent = "⚙️ " + (dados.loja.nome || "Administração");
    abrirAba(abaAtual);
  }
  let abaAtual = "produtos";
  function abrirAba(nome) {
    abaAtual = nome;
    document.querySelectorAll("#abas button").forEach(b => b.classList.toggle("ativa", b.dataset.aba === nome));
    document.querySelectorAll(".aba").forEach(a => a.hidden = a.id !== "aba-" + nome);
    ({ produtos: desenharLista, aparencia: abrirAparencia, loja: abrirLoja, categorias: abrirCategorias })[nome]();
    window.scrollTo(0, 0);
  }
  $("abas").onclick = e => { const b = e.target.closest("button"); if (b) abrirAba(b.dataset.aba); };

  // ================= Produtos =================
  const nomesCategorias = () => {
    const lista = dados.categorias.map(c => c.nome);
    dados.produtos.forEach(p => { if (!lista.includes(p.categoria)) lista.push(p.categoria); });
    return lista;
  };
  function desenharLista() {
    const t = $("filtro").value.trim().toLowerCase();
    const html = nomesCategorias().map(c => {
      const itens = dados.produtos.filter(p => p.categoria === c && (!t || (p.nome + " " + (p.descricao || "")).toLowerCase().includes(t)));
      if (!itens.length) return "";
      return `<div class="cat-admin">${V.iconeCategoria(dados, c)} ${esc(c)}</div>` + itens.map(p => `
        <div class="item ${p.esgotado ? "esgotado" : ""}">
          <div class="mini">${p.imagem ? `<img src="${esc(urlImg(p.imagem))}" alt="">` : V.iconeCategoria(dados, p.categoria)}</div>
          <div class="txt"><b>${esc(p.nome)}${p.esgotado ? '<span class="selo">ESGOTADO</span>' : ""}</b>
            <small>${temPreco(p.preco) ? moeda(p.preco) : "Consulte"}${temPreco(p.precoAntigo) ? " · promo" : ""}${p.descricao ? " · " + esc(p.descricao) : ""}</small></div>
          <div class="bts">
            <button data-esgotar="${esc(p.id)}" title="${p.esgotado ? "Voltar a vender" : "Marcar como esgotado"}">${p.esgotado ? "✅" : "🚫"}</button>
            <button data-editar="${esc(p.id)}" title="Editar">✏️</button>
            <button data-excluir="${esc(p.id)}" title="Excluir">🗑️</button>
          </div>
        </div>`).join("");
    }).join("");
    $("lista").innerHTML = html || `<p class="vazio">Nenhum produto. Toque em ＋ Novo produto.</p>`;
  }
  $("filtro").oninput = desenharLista;
  $("recarregar").onclick = async () => { try { await carregar(); desenharLista(); aviso("Lista atualizada"); } catch (e) { aviso(e.message, true); } };
  $("lista").onclick = e => {
    const ach = a => dados.produtos.find(p => p.id === e.target.closest(`[${a}]`)?.getAttribute(a));
    if (e.target.closest("[data-editar]")) abrirForm(ach("data-editar"));
    if (e.target.closest("[data-excluir]")) excluir(ach("data-excluir"));
    if (e.target.closest("[data-esgotar]")) alternarEsgotado(ach("data-esgotar"));
  };

  let editando = null, fotoNova = null, removerFoto = false;
  function abrirForm(p) {
    editando = p || null; fotoNova = null; removerFoto = false;
    $("form-titulo").textContent = p ? "Editar produto" : "Novo produto";
    const cats = nomesCategorias();
    $("f-cat").innerHTML = cats.map(c => `<option>${esc(c)}</option>`).join("") + `<option value="__nova">＋ Nova categoria...</option>`;
    $("f-cat").value = p?.categoria || cats[0] || "__nova";
    const cz = dados.loja.cartaz || {};
    $("f-cartaz").innerHTML = `<option value="1">Faixa 1${cz.titulo1 ? " – " + esc(cz.titulo1) : ""}</option><option value="2">Faixa 2${cz.titulo2 ? " – " + esc(cz.titulo2) : ""}</option><option value="">Não mostrar no cartaz</option>`;
    $("f-cartaz").value = p ? String(p.cartaz ?? "1") : "1";
    $("f-nome").value = p?.nome || "";
    $("f-preco").value = temPreco(p?.preco) ? String(p.preco).replace(".", ",") : "";
    $("f-antigo").value = temPreco(p?.precoAntigo) ? String(p.precoAntigo).replace(".", ",") : "";
    $("f-desc").value = p?.descricao || "";
    $("f-esgotado").checked = !!p?.esgotado;
    $("f-foto").value = "";
    preview(p?.imagem ? urlImg(p.imagem) : null);
    $("f-excluir").classList.toggle("oculto", !p);
    $("modal").classList.add("aberto");
  }
  function preview(src) {
    $("f-preview").innerHTML = src ? `<img src="${esc(src)}" alt="">` : (dados.loja.iconePadrao || "🛍️");
    $("f-tirar-foto").classList.toggle("oculto", !src);
  }
  const fecharForm = () => $("modal").classList.remove("aberto");
  $("novo").onclick = () => abrirForm(null);
  $("f-cancelar").onclick = fecharForm;
  $("modal").onclick = e => { if (e.target === $("modal")) fecharForm(); };
  $("f-excluir").onclick = () => { fecharForm(); excluir(editando); };
  $("f-tirar-foto").onclick = () => { fotoNova = null; removerFoto = true; $("f-foto").value = ""; preview(null); };
  $("f-cat").onchange = () => {
    if ($("f-cat").value !== "__nova") return;
    const n = (prompt("Nome da nova categoria:") || "").trim();
    if (!n) { $("f-cat").selectedIndex = 0; return; }
    const op = document.createElement("option"); op.textContent = n; $("f-cat").insertBefore(op, $("f-cat").lastElementChild); $("f-cat").value = n;
  };
  $("f-foto").onchange = async e => {
    const a = e.target.files[0]; if (!a) return;
    try { fotoNova = await reduzir(a, 900, temAlfa(a)); removerFoto = false; preview(fotoNova.url); }
    catch { aviso("Não consegui abrir essa imagem. Tente outra (JPG ou PNG).", true); }
  };

  $("form").onsubmit = async e => {
    e.preventDefault();
    const nome = $("f-nome").value.trim(), categoria = $("f-cat").value;
    const preco = lerPreco($("f-preco").value), precoAntigo = lerPreco($("f-antigo").value);
    if (!nome || !categoria || categoria === "__nova") return aviso("Preencha nome e categoria.", true);
    if (Number.isNaN(preco) || Number.isNaN(precoAntigo)) return aviso("Preço inválido. Use por exemplo 12,90", true);
    const b = $("f-salvar"); b.disabled = true; b.textContent = "Publicando...";
    try {
      const id = editando?.id || "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      const antiga = editando?.imagem || "";
      let imagem = removerFoto ? "" : antiga;
      if (fotoNova) { imagem = `img/produtos/${slug(nome) || "produto"}-${Date.now().toString(36)}.${fotoNova.ext}`; await enviarArquivo(imagem, fotoNova.url); }
      const prod = { id, nome, categoria, descricao: $("f-desc").value.trim(), preco, precoAntigo, imagem, cartaz: $("f-cartaz").value };
      if ($("f-esgotado").checked) prod.esgotado = true;
      await salvarDados(d => {
        const i = d.produtos.findIndex(p => p.id === id);
        if (i >= 0) d.produtos[i] = prod; else d.produtos.push(prod);
        if (!d.categorias.some(c => c.nome === categoria)) d.categorias.push({ nome: categoria, icone: "" });
      }, (editando ? "Edita: " : "Adiciona: ") + nome);
      if (antiga && antiga !== imagem) apagarArquivo(antiga);
      fecharForm(); desenharLista(); aviso("Publicado ✔ O site atualiza em ~1 minuto");
    } catch (err) { aviso("Erro: " + err.message, true); }
    b.disabled = false; b.textContent = "Salvar e publicar";
  };
  async function excluir(p) {
    if (!p || !confirm(`Excluir "${p.nome}"?`)) return;
    aviso("Excluindo...");
    try {
      await salvarDados(d => { d.produtos = d.produtos.filter(x => x.id !== p.id); }, "Remove: " + p.nome);
      apagarArquivo(p.imagem); desenharLista(); aviso("Excluído ✔");
    } catch (e) { aviso("Erro: " + e.message, true); }
  }
  async function alternarEsgotado(p) {
    if (!p) return; const novo = !p.esgotado;
    try {
      await salvarDados(d => { const x = d.produtos.find(y => y.id === p.id); if (x) { if (novo) x.esgotado = true; else delete x.esgotado; } },
        (novo ? "Esgotado: " : "Disponível: ") + p.nome);
      desenharLista(); aviso(novo ? "Esgotado ✔" : "Disponível ✔");
    } catch (e) { aviso("Erro: " + e.message, true); }
  }

  // ================= Aparência =================
  let ap = null; // rascunho
  function abrirAparencia() {
    const l = dados.loja;
    ap = { tema: l.tema || "azul", fonte: l.fonte || "moderna", ramo: l.ramo || "geral", iconePadrao: l.iconePadrao || "🛍️",
      logo: l.logo || "", banner: l.banner || "", logoNovo: null, bannerNovo: null };
    $("ap-ramo").innerHTML = Object.entries(V.RAMOS).map(([k, r]) => `<option value="${k}">${r.icone} ${esc(r.nome)}</option>`).join("");
    $("ap-ramo").value = ap.ramo;
    $("ap-icone").value = ap.iconePadrao;
    desenharAparencia();
  }
  function desenharAparencia() {
    $("ap-temas").innerHTML = Object.entries(V.TEMAS).map(([k, t]) =>
      `<button class="tema ${k === ap.tema ? "ativo" : ""}" data-tema="${k}"><div class="bola" style="background:${t.cor}"></div>${esc(t.nome)}</button>`).join("");
    Object.values(V.FONTES).forEach(f => { if (f.familia) V.aplicarTema({ tema: ap.tema, fonte: Object.keys(V.FONTES).find(k => V.FONTES[k] === f) }); });
    V.aplicarTema({ tema: ap.tema, fonte: ap.fonte });
    $("ap-fontes").innerHTML = Object.entries(V.FONTES).map(([k, f]) =>
      `<button class="fonte-op ${k === ap.fonte ? "ativo" : ""}" data-fonte="${k}"><b style="font-family:${f.css}">Aa Bb</b><small>${esc(f.nome)}</small></button>`).join("");
    const logo = ap.logoNovo?.url || urlImg(ap.logo), banner = ap.bannerNovo?.url || urlImg(ap.banner);
    $("ap-logo-prev").innerHTML = logo ? `<img src="${esc(logo)}" alt="">` : `<span style="color:#fff;font-size:.8rem;padding:8px;text-align:center">sem logo</span>`;
    $("ap-logo-tirar").classList.toggle("oculto", !logo);
    $("ap-banner-prev").style.backgroundImage = banner ? `url("${banner}")` : "";
    $("ap-banner-prev").textContent = banner ? "" : "sem banner";
    $("ap-banner-tirar").classList.toggle("oculto", !banner);
    const l = dados.loja, ic = $("ap-icone").value || "🛍️";
    $("ap-preview").innerHTML = `
      <div class="topo ${banner ? "com-banner" : ""}" style="${banner ? `background-image:url('${banner}')` : ""}"><div class="conteudo">
        ${logo ? `<img class="logo" src="${esc(logo)}" alt="">` : `<h1 class="nome-loja">${esc(l.nome || "Minha Loja")}</h1>`}
        ${l.slogan ? `<div class="slogan">${esc(l.slogan)}</div>` : ""}</div></div>
      <div class="filtros" style="position:static"><span class="chip ativo">Todos</span><span class="chip">${ic} Categoria</span></div>
      <div style="padding:12px"><div class="card"><div class="foto"><span class="sem">${ic}</span></div>
        <div class="info"><div class="nome">Produto de exemplo</div><div class="desc">Assim os produtos vão aparecer</div>
        <div class="rodape-card"><div class="precos"><span class="preco">R$ 19,90</span></div><span class="add">＋ Adicionar</span></div></div></div></div>`;
  }
  $("ap-temas").onclick = e => { const b = e.target.closest("[data-tema]"); if (b) { ap.tema = b.dataset.tema; desenharAparencia(); } };
  $("ap-fontes").onclick = e => { const b = e.target.closest("[data-fonte]"); if (b) { ap.fonte = b.dataset.fonte; desenharAparencia(); } };
  $("ap-icone").oninput = desenharAparencia;
  $("ap-aplicar-ramo").onclick = () => {
    const r = V.RAMOS[$("ap-ramo").value]; if (!r) return;
    ap.ramo = $("ap-ramo").value; ap.tema = r.tema; ap.fonte = r.fonte; $("ap-icone").value = r.icone;
    desenharAparencia(); aviso(`Modelo "${r.nome}" aplicado. Toque em Salvar para publicar.`);
  };
  $("ap-logo").onchange = async e => {
    const a = e.target.files[0]; if (!a) return;
    try { ap.logoNovo = await reduzir(a, 700, true); desenharAparencia(); } catch { aviso("Não consegui abrir essa imagem.", true); }
  };
  $("ap-banner").onchange = async e => {
    const a = e.target.files[0]; if (!a) return;
    try { ap.bannerNovo = await reduzir(a, 1800, false); desenharAparencia(); } catch { aviso("Não consegui abrir essa imagem.", true); }
  };
  $("ap-logo-tirar").onclick = () => { ap.logo = ""; ap.logoNovo = null; $("ap-logo").value = ""; desenharAparencia(); };
  $("ap-banner-tirar").onclick = () => { ap.banner = ""; ap.bannerNovo = null; $("ap-banner").value = ""; desenharAparencia(); };
  $("ap-salvar").onclick = async () => {
    const b = $("ap-salvar"); b.disabled = true; b.textContent = "Publicando...";
    try {
      const antigos = { logo: dados.loja.logo, banner: dados.loja.banner };
      let logo = ap.logo, banner = ap.banner; const t = Date.now().toString(36);
      if (ap.logoNovo) { logo = `img/loja/logo-${t}.${ap.logoNovo.ext}`; await enviarArquivo(logo, ap.logoNovo.url); }
      if (ap.bannerNovo) { banner = `img/loja/banner-${t}.${ap.bannerNovo.ext}`; await enviarArquivo(banner, ap.bannerNovo.url); }
      await salvarDados(d => Object.assign(d.loja, { tema: ap.tema, fonte: ap.fonte, ramo: ap.ramo, iconePadrao: $("ap-icone").value.trim() || "🛍️", logo, banner }), "Atualiza aparência");
      if (antigos.logo && antigos.logo !== logo) apagarArquivo(antigos.logo);
      if (antigos.banner && antigos.banner !== banner) apagarArquivo(antigos.banner);
      abrirAparencia(); aviso("Aparência publicada ✔ O site atualiza em ~1 minuto");
    } catch (e) { aviso("Erro: " + e.message, true); }
    b.disabled = false; b.textContent = "Salvar e publicar aparência";
  };

  // ================= Loja =================
  function abrirLoja() {
    const l = dados.loja, cz = l.cartaz || {};
    $("lj-nome").value = l.nome || ""; $("lj-slogan").value = l.slogan || ""; $("lj-whats").value = l.whatsapp || "";
    $("lj-end").value = l.endereco || ""; $("lj-hora").value = l.horario || ""; $("lj-insta").value = l.instagram || "";
    $("lj-rodape").value = l.rodape || "";
    $("lj-precos").checked = l.mostrarPrecos !== false; $("lj-pedidos").checked = l.pedidos !== false;
    const px = (dados.loja || {}).pix || {};
    $("px-tipo").value = px.tipo || "celular"; $("px-chave").value = px.chave || "";
    $("px-nome").value = px.nome || ""; $("px-cidade").value = px.cidade || "";
    $("px-teste").classList.add("oculto");
    $("lj-chamada").value = cz.chamada || ""; $("lj-t1").value = cz.titulo1 || ""; $("lj-t2").value = cz.titulo2 || "";
  }
  $("lj-salvar").onclick = async () => {
    const nome = $("lj-nome").value.trim(); if (!nome) return aviso("Informe o nome da loja.", true);
    const w = $("lj-whats").value.trim(), dig = w.replace(/\D/g, "");
    if (w && (dig.length < 10 || dig.length > 13)) return aviso("WhatsApp inválido. Use DDD + número, ex: (51) 99999-9999", true);
    const pixNovo = { tipo: $("px-tipo").value, chave: $("px-chave").value.trim(), nome: $("px-nome").value.trim(), cidade: $("px-cidade").value.trim() };
    if (pixNovo.chave) {
      const erroPix = Pix.validarChave(pixNovo.chave, pixNovo.tipo);
      if (erroPix) return aviso("Pix: " + erroPix, true);
      if (!pixNovo.nome || !pixNovo.cidade) return aviso("Pix: preencha o nome do recebedor e a cidade.", true);
    }
    const b = $("lj-salvar"); b.disabled = true; b.textContent = "Publicando...";
    try {
      await salvarDados(d => Object.assign(d.loja, {
        nome, slogan: $("lj-slogan").value.trim(), whatsapp: w, endereco: $("lj-end").value.trim(), horario: $("lj-hora").value.trim(),
        instagram: $("lj-insta").value.trim(), rodape: $("lj-rodape").value.trim(),
        mostrarPrecos: $("lj-precos").checked, pedidos: $("lj-pedidos").checked,
        pix: pixNovo.chave ? { ...pixNovo, chave: Pix.normalizarChave(pixNovo.chave, pixNovo.tipo) } : null,
        cartaz: { chamada: $("lj-chamada").value.trim(), titulo1: $("lj-t1").value.trim(), titulo2: $("lj-t2").value.trim() }
      }), "Atualiza dados da loja");
      $("titulo-admin").textContent = "⚙️ " + nome; aviso("Publicado ✔ O site atualiza em ~1 minuto");
    } catch (e) { aviso("Erro: " + e.message, true); }
    b.disabled = false; b.textContent = "Salvar e publicar dados da loja";
  };


  // Gera um Pix de R$ 0,01 para o lojista conferir se a chave está certa
  $("px-testar").onclick = () => {
    const t = { tipo: $("px-tipo").value, chave: $("px-chave").value.trim(), nome: $("px-nome").value.trim(), cidade: $("px-cidade").value.trim() };
    const erro = Pix.validarChave(t.chave, t.tipo) || (!t.nome || !t.cidade ? "Preencha o nome do recebedor e a cidade." : "");
    if (erro) return aviso("Pix: " + erro, true);
    const cod = Pix.payload({ ...t, valor: 0.01, txid: "TESTE", descricao: "Teste" });
    const q = qrcode(0, "M"); q.addData(cod); q.make();
    $("px-teste").innerHTML = `<div style="width:180px;margin:0 auto">${q.createSvgTag({ cellSize: 4, margin: 2, scalable: true })}</div>
      <p class="ajuda" style="color:var(--suave);font-size:.82rem">Pague R$ 0,01 com outro celular ou conta. Se aparecer o nome certo e o dinheiro cair, está tudo ok.</p>
      <textarea readonly rows="3" style="width:100%;font-size:.7rem;font-family:monospace">${cod}</textarea>`;
    $("px-teste").classList.remove("oculto");
  };

  // ================= Categorias =================
  let cats = [];
  function abrirCategorias() {
    cats = nomesCategorias().map(n => { const c = dados.categorias.find(x => x.nome === n); return { nome: n, icone: c?.icone || "", orig: n }; });
    desenharCats();
  }
  function desenharCats() {
    $("cats").innerHTML = cats.map((c, i) => {
      const n = dados.produtos.filter(p => p.categoria === c.orig).length;
      return `<div class="cat-linha" data-i="${i}">
        <input class="icone" value="${esc(c.icone)}" placeholder="${esc(dados.loja.iconePadrao || "🛍️")}" maxlength="4" data-campo="icone">
        <input class="nome-cat" type="text" value="${esc(c.nome)}" data-campo="nome">
        <small>${n} prod.</small>
        <button data-acao="sobe" ${i === 0 ? "disabled" : ""}>↑</button>
        <button data-acao="desce" ${i === cats.length - 1 ? "disabled" : ""}>↓</button>
        <button data-acao="apaga">🗑️</button>
      </div>`;
    }).join("") || `<p class="vazio">Nenhuma categoria.</p>`;
  }
  $("cats").oninput = e => { const l = e.target.closest("[data-i]"); if (l && e.target.dataset.campo) cats[l.dataset.i][e.target.dataset.campo] = e.target.value; };
  $("cats").onclick = e => {
    const b = e.target.closest("[data-acao]"); if (!b) return;
    const i = +b.closest("[data-i]").dataset.i;
    if (b.dataset.acao === "sobe" && i > 0) [cats[i - 1], cats[i]] = [cats[i], cats[i - 1]];
    if (b.dataset.acao === "desce" && i < cats.length - 1) [cats[i + 1], cats[i]] = [cats[i], cats[i + 1]];
    if (b.dataset.acao === "apaga") {
      const n = dados.produtos.filter(p => p.categoria === cats[i].orig).length;
      if (n) return aviso(`Essa categoria tem ${n} produto(s). Mude ou exclua os produtos antes.`, true);
      cats.splice(i, 1);
    }
    desenharCats();
  };
  $("cat-nova").onclick = () => { cats.push({ nome: "Nova categoria", icone: "", orig: null }); desenharCats(); $("cats").lastElementChild?.querySelector(".nome-cat")?.select(); };
  $("cat-salvar").onclick = async () => {
    const nomes = cats.map(c => c.nome.trim());
    if (nomes.some(n => !n)) return aviso("Toda categoria precisa de nome.", true);
    if (new Set(nomes).size !== nomes.length) return aviso("Existem categorias com o mesmo nome.", true);
    const b = $("cat-salvar"); b.disabled = true; b.textContent = "Publicando...";
    try {
      await salvarDados(d => {
        cats.forEach(c => { if (c.orig && c.orig !== c.nome.trim()) d.produtos.forEach(p => { if (p.categoria === c.orig) p.categoria = c.nome.trim(); }); });
        d.categorias = cats.map(c => ({ nome: c.nome.trim(), icone: c.icone.trim() }));
      }, "Atualiza categorias");
      abrirCategorias(); aviso("Categorias publicadas ✔");
    } catch (e) { aviso("Erro: " + e.message, true); }
    b.disabled = false; b.textContent = "Salvar e publicar categorias";
  };

  // ================= Avisos e início =================
  let tA;
  function aviso(m, erro) {
    const a = $("aviso"); a.textContent = m; a.classList.toggle("erro", !!erro); a.classList.add("mostrar");
    clearTimeout(tA); tA = setTimeout(() => a.classList.remove("mostrar"), erro ? 6000 : 3200);
  }

  // Cores da loja já no carregamento (antes de conectar)
  V.carregarDados().then(d => V.aplicarTema(d.loja)).catch(() => { });
  if (cfg?.token) carregar().then(entrar).catch(e => { aviso(e.message, true); mostrarConfig(); });
  else mostrarConfig();
})();
