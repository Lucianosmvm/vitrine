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
  // Cada loja guarda a própria conexão (várias lojas podem estar no mesmo endereço *.github.io)
  const SITE = location.pathname.replace(/[^/]*$/, "");
  const CHAVE_CFG = "vitrine_cfg:" + SITE;
  const confere = c => { const op = detectarRepo(); return !op.length || op.some(o => o.dono.toLowerCase() === (c.dono || "").toLowerCase() && o.repo.toLowerCase() === (c.repo || "").toLowerCase() && (o.pasta || "") === (c.pasta || "")); };
  let cfg = null, tokenReaproveitado = "";
  try {
    cfg = JSON.parse(localStorage.getItem(CHAVE_CFG) || "null");
    if (cfg && !confere(cfg)) { tokenReaproveitado = cfg.token; cfg = null; }
    if (!cfg) {
      // Token salvo por outra loja neste navegador: reaproveita só o token, nunca o repositório
      const outro = JSON.parse(localStorage.getItem("vitrine_cfg") || "null")
        || Object.keys(localStorage).filter(k => k.startsWith("vitrine_cfg:")).map(k => JSON.parse(localStorage.getItem(k) || "null")).find(Boolean);
      if (outro?.token) tokenReaproveitado = outro.token;
    }
  } catch { cfg = null; }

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
      localStorage.setItem(CHAVE_CFG, JSON.stringify(cfg));
      entrar(); aviso("Conectado ✔");
    } catch (e) { cfg = null; aviso(e.message, true); }
    b.disabled = false; b.textContent = "Conectar";
  };
  $("sair").onclick = () => {
    if (!confirm("Desconectar este aparelho? Você vai precisar colar o token de novo.")) return;
    localStorage.removeItem(CHAVE_CFG); localStorage.removeItem("vitrine_cfg"); cfg = null; mostrarConfig();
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
      if (r.status === 403) msg = `O token não pode gravar no repositório "${cfg.repo}". No GitHub, edite o token: em Repository access marque "${cfg.repo}" e em Contents escolha "Read and write".`;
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
            <small>${temPreco(p.preco) ? moeda(p.preco) : "Consulte"}${temPreco(p.precoAntigo) ? " · promo" : ""}${(p.opcoes || []).length ? " · " + p.opcoes.map(g => g.valores.length + " " + esc(g.nome.toLowerCase())).join(", ") : ""}${(p.imagens || []).length > 1 ? " · " + p.imagens.length + " fotos" : ""}${p.descricao ? " · " + esc(p.descricao) : ""}</small></div>
          <div class="bts">
            <button data-esgotar="${esc(p.id)}" title="${p.esgotado ? "Voltar a vender" : "Marcar como esgotado"}">${p.esgotado ? "✅" : "🚫"}</button>
            <button data-duplicar="${esc(p.id)}" title="Duplicar">📄</button>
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
    if (e.target.closest("[data-duplicar]")) duplicar(ach("data-duplicar"));
  };

  // ----- estado do formulário: fotos e variações -----
  const MAX_FOTOS = 6;
  const fotosDe = p => (p?.imagens && p.imagens.length) ? [...p.imagens] : (p?.imagem ? [p.imagem] : []);
  let editando = null, fotosEst = [], gruposEst = [], duplicando = false;

  function abrirForm(p, comoCopia) {
    editando = comoCopia ? null : (p || null); duplicando = !!comoCopia; if (!comoCopia) origemCopia = null;
    $("form-titulo").textContent = comoCopia ? "Novo produto (cópia)" : p ? "Editar produto" : "Novo produto";
    const cats = nomesCategorias();
    $("f-cat").innerHTML = cats.map(c => `<option>${esc(c)}</option>`).join("") + `<option value="__nova">＋ Nova categoria...</option>`;
    $("f-cat").value = p?.categoria || cats[0] || "__nova";
    const cz = dados.loja.cartaz || {};
    $("f-cartaz").innerHTML = `<option value="1">Faixa 1${cz.titulo1 ? " – " + esc(cz.titulo1) : ""}</option><option value="2">Faixa 2${cz.titulo2 ? " – " + esc(cz.titulo2) : ""}</option><option value="">Não mostrar no cartaz</option>`;
    $("f-cartaz").value = p ? String(p.cartaz ?? "1") : "1";
    $("f-nome").value = p ? p.nome + (comoCopia ? " (cópia)" : "") : "";
    $("f-preco").value = temPreco(p?.preco) ? String(p.preco).replace(".", ",") : "";
    $("f-antigo").value = temPreco(p?.precoAntigo) ? String(p.precoAntigo).replace(".", ",") : "";
    $("f-desc").value = p?.descricao || "";
    $("f-esgotado").checked = !comoCopia && !!p?.esgotado;
    $("f-foto").value = "";
    fotosEst = fotosDe(p).map(c => ({ caminho: c }));
    gruposEst = JSON.parse(JSON.stringify(p?.opcoes || [])).map(g => ({ nome: g.nome || "", valores: (g.valores || []).map(v => ({ nome: v.nome || "", preco: temPreco(v.preco) ? String(v.preco).replace(".", ",") : "", esgotado: !!v.esgotado })) }));
    desenharFotos(); desenharGrupos();
    $("f-var-det").open = gruposEst.length > 0;
    $("f-excluir").classList.toggle("oculto", !editando);
    $("modal").classList.add("aberto");
    $("form").scrollTop = 0;
  }
  const duplicar = p => { if (p) { origemCopia = p.id; abrirForm(p, true); } };

  function desenharFotos() {
    $("f-fotos").innerHTML = fotosEst.map((f, i) => `
      <div class="foto-admin ${i === 0 ? "capa" : ""}">
        <img src="${esc(f.novo ? f.novo.url : urlImg(f.caminho))}" alt="">
        ${i === 0 ? '<span class="tag-capa">capa</span>' : `<button type="button" data-capa="${i}" title="Usar como capa">⭐</button>`}
        <button type="button" data-tirar="${i}" title="Remover" class="tirar">✕</button>
      </div>`).join("") || `<div class="foto-admin vazia">${dados.loja.iconePadrao || "🛍️"}</div>`;
    $("f-foto-label").classList.toggle("oculto", fotosEst.length >= MAX_FOTOS);
  }
  $("f-fotos").onclick = e => {
    const t = e.target.closest("[data-tirar]"), c = e.target.closest("[data-capa]");
    if (t) fotosEst.splice(+t.dataset.tirar, 1);
    if (c) { const [f] = fotosEst.splice(+c.dataset.capa, 1); fotosEst.unshift(f); }
    desenharFotos();
  };
  $("f-foto").onchange = async e => {
    const arqs = [...e.target.files].slice(0, MAX_FOTOS - fotosEst.length);
    for (const a of arqs) {
      try { const r = await reduzir(a, 1200, temAlfa(a)); r.alfa = temAlfa(a); fotosEst.push({ novo: r }); }
      catch { aviso("Não consegui abrir uma das imagens. Tente JPG ou PNG.", true); }
    }
    $("f-foto").value = ""; desenharFotos();
  };

  // ----- variações -----
  function desenharGrupos() {
    $("f-grupos").innerHTML = gruposEst.map((g, gi) => `
      <div class="grupo-admin" data-gi="${gi}">
        <div class="ga-topo">
          <input type="text" list="sug-grupos" placeholder="${gi === 0 ? "Ex: Tamanho" : "Ex: Cor"}" value="${esc(g.nome)}" data-campo="gnome">
          <button type="button" data-acao="tirar-grupo" title="Remover variação">🗑️</button>
        </div>
        ${g.valores.map((v, vi) => `
          <div class="va" data-vi="${vi}">
            <input type="text" value="${esc(v.nome)}" placeholder="Opção" data-campo="vnome">
            ${gi === 0 ? `<input type="text" inputmode="decimal" value="${esc(v.preco)}" placeholder="R$" data-campo="vpreco" class="va-preco">` : ""}
            <label class="va-esg" title="Esgotado"><input type="checkbox" ${v.esgotado ? "checked" : ""} data-campo="vesg"> esgot.</label>
            <button type="button" data-acao="tirar-valor" title="Remover opção">✕</button>
          </div>`).join("")}
        <div class="va-add">
          <input type="text" placeholder="Digite as opções separadas por vírgula. Ex: P, M, G" data-campo="lote">
          <button type="button" data-acao="add-valores" class="btn sec">Adicionar</button>
        </div>
      </div>`).join("");
    $("f-add-grupo").classList.toggle("oculto", gruposEst.length >= 2);
  }
  $("f-add-grupo").onclick = () => { gruposEst.push({ nome: gruposEst.length ? "Cor" : "Tamanho", valores: [] }); desenharGrupos(); };
  $("f-grupos").oninput = e => {
    const gEl = e.target.closest("[data-gi]"); if (!gEl) return;
    const g = gruposEst[+gEl.dataset.gi], vEl = e.target.closest("[data-vi]"), campo = e.target.dataset.campo;
    if (campo === "gnome") g.nome = e.target.value;
    if (vEl) {
      const v = g.valores[+vEl.dataset.vi];
      if (campo === "vnome") v.nome = e.target.value;
      if (campo === "vpreco") v.preco = e.target.value;
      if (campo === "vesg") v.esgotado = e.target.checked;
    }
  };
  $("f-grupos").onchange = $("f-grupos").oninput;
  $("f-grupos").onclick = e => {
    const b = e.target.closest("[data-acao]"); if (!b) return;
    const gi = +b.closest("[data-gi]").dataset.gi, g = gruposEst[gi];
    if (b.dataset.acao === "tirar-grupo") gruposEst.splice(gi, 1);
    if (b.dataset.acao === "tirar-valor") g.valores.splice(+b.closest("[data-vi]").dataset.vi, 1);
    if (b.dataset.acao === "add-valores") {
      const inp = b.closest(".va-add").querySelector("input");
      inp.value.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean)
        .forEach(n => { if (!g.valores.some(v => v.nome.toLowerCase() === n.toLowerCase())) g.valores.push({ nome: n, preco: "", esgotado: false }); });
    }
    desenharGrupos();
  };
  $("f-grupos").addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target.dataset.campo === "lote") { e.preventDefault(); e.target.closest(".va-add").querySelector("button").click(); }
  });

  const fecharForm = () => $("modal").classList.remove("aberto");
  $("novo").onclick = () => abrirForm(null);
  $("f-cancelar").onclick = fecharForm;
  $("modal").onclick = e => { if (e.target === $("modal")) fecharForm(); };
  $("f-excluir").onclick = () => { fecharForm(); excluir(editando); };
  $("f-cat").onchange = () => {
    if ($("f-cat").value !== "__nova") return;
    const n = (prompt("Nome da nova categoria:") || "").trim();
    if (!n) { $("f-cat").selectedIndex = 0; return; }
    const op = document.createElement("option"); op.textContent = n; $("f-cat").insertBefore(op, $("f-cat").lastElementChild); $("f-cat").value = n;
  };

  // Apaga do repositório as fotos que nenhum produto usa mais
  function apagarSemUso(caminhos) {
    const usadas = new Set(dados.produtos.flatMap(p => fotosDe(p)));
    [...new Set(caminhos)].filter(c => c && !usadas.has(c)).forEach(apagarArquivo);
  }

  $("form").onsubmit = async e => {
    e.preventDefault();
    const nome = $("f-nome").value.trim(), categoria = $("f-cat").value;
    const preco = lerPreco($("f-preco").value), precoAntigo = lerPreco($("f-antigo").value);
    if (!nome || !categoria || categoria === "__nova") return aviso("Preencha nome e categoria.", true);
    if (Number.isNaN(preco) || Number.isNaN(precoAntigo)) return aviso("Preço inválido. Use por exemplo 12,90", true);
    // variações
    const opcoes = [];
    for (const [gi, g] of gruposEst.entries()) {
      const valores = g.valores.filter(v => v.nome.trim()).map(v => {
        const pv = gi === 0 ? lerPreco(v.preco) : null;
        const o = { nome: v.nome.trim() };
        if (temPreco(pv)) o.preco = pv;
        if (Number.isNaN(pv)) o.erro = true;
        if (v.esgotado) o.esgotado = true;
        return o;
      });
      if (!valores.length) continue;
      if (!g.nome.trim()) return aviso("Dê um nome para a variação (ex: Tamanho, Cor).", true);
      if (valores.some(v => v.erro)) return aviso(`Preço inválido em "${g.nome}". Use por exemplo 12,90`, true);
      opcoes.push({ nome: g.nome.trim(), valores });
    }
    if (opcoes.length === 2 && opcoes[0].nome.toLowerCase() === opcoes[1].nome.toLowerCase()) return aviso("As duas variações têm o mesmo nome.", true);

    const b = $("f-salvar"); b.disabled = true; b.textContent = "Publicando...";
    try {
      const id = editando?.id || "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      const antigas = editando ? fotosDe(editando) : [];
      const imagens = [];
      for (const [i, f] of fotosEst.entries()) {
        if (f.novo) {
          b.textContent = `Enviando foto ${i + 1}...`;
          const c = `img/produtos/${slug(nome) || "produto"}-${Date.now().toString(36)}${i}${f.novo.alfa ? "-t" : ""}.${f.novo.ext}`;
          await enviarArquivo(c, f.novo.url); imagens.push(c);
        } else imagens.push(f.caminho);
      }
      b.textContent = "Publicando...";
      const prod = { id, nome, categoria, descricao: $("f-desc").value.trim(), preco, precoAntigo, imagem: imagens[0] || "", imagens, cartaz: $("f-cartaz").value };
      if (opcoes.length) prod.opcoes = opcoes;
      if ($("f-esgotado").checked) prod.esgotado = true;
      await salvarDados(d => {
        const i = d.produtos.findIndex(p => p.id === id);
        if (i >= 0) d.produtos[i] = prod;
        else if (duplicando && editandoOrigem()) d.produtos.splice(d.produtos.findIndex(p => p.id === editandoOrigem()) + 1, 0, prod);
        else d.produtos.push(prod);
        if (!d.categorias.some(c => c.nome === categoria)) d.categorias.push({ nome: categoria, icone: "" });
      }, (editando ? "Edita: " : "Adiciona: ") + nome);
      apagarSemUso(antigas.filter(c => !imagens.includes(c)));
      fecharForm(); desenharLista(); aviso("Publicado ✔ O site atualiza em ~1 minuto");
    } catch (err) { aviso("Erro: " + err.message, true); }
    b.disabled = false; b.textContent = "Salvar e publicar";
  };
  let origemCopia = null;
  const editandoOrigem = () => origemCopia;
  async function excluir(p) {
    if (!p || !confirm(`Excluir "${p.nome}"?`)) return;
    aviso("Excluindo...");
    try {
      await salvarDados(d => { d.produtos = d.produtos.filter(x => x.id !== p.id); }, "Remove: " + p.nome);
      apagarSemUso(fotosDe(p)); desenharLista(); aviso("Excluído ✔");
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
    // Prévia no estilo do catálogo (layout Shoppe): fundo branco, cor da loja nos detalhes
    const t = V.TEMAS[ap.tema] || V.TEMAS.azul, fo = V.FONTES[ap.fonte] || V.FONTES.shoppe;
    const cor = t.cor, clara = V.misturar(cor, "#ffffff", .88), ft = fo.css, fx = fo.texto || (fo.soTitulo ? V.FONTES.shoppe.texto : fo.css);
    const bola = `<span style="width:22px;height:22px;border-radius:50%;background:${cor};display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:12px">→</span>`;
    const ico = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="${cor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
    $("ap-preview").innerHTML = `
      <div style="background:${t.fundo};font-family:${fx};color:#000">
        <div style="display:flex;align-items:center;gap:10px;background:${cor};padding:12px 14px 46px;margin-bottom:-36px">
          ${logo ? `<img src="${esc(logo)}" alt="" style="height:30px;max-width:40%;object-fit:contain">` : `<b style="font-family:${ft};font-size:20px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:55%">${esc(l.nome || "Minha Loja")}</b>`}
          <span style="flex:1;background:#fff;border-radius:14px;height:28px;display:flex;align-items:center;padding:0 10px;color:#bbb;font-size:12px">Buscar</span>
        </div>
        <div style="padding:0 14px"><div style="position:relative;border-radius:8px;box-shadow:0 6px 14px rgba(0,0,0,.12);aspect-ratio:335/150;background:${banner ? `url('${banner}') center/cover` : cor};display:flex;align-items:flex-end;padding:10px;color:#fff;font-family:${ft};font-weight:700;font-size:17px">${l.slogan || !banner ? esc(l.slogan || l.nome || "") : ""}</div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin:14px 0 8px"><b style="font-family:${ft};font-size:16px">Categorias</b><span style="font-family:${ft};font-weight:700;font-size:12px;display:flex;align-items:center;gap:6px">Ver tudo ${bola}</span></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          ${[0, 1].map(() => `<div style="background:#fff;border-radius:8px;box-shadow:0 4px 8px rgba(0,0,0,.1);padding:5px"><div style="aspect-ratio:2/1.3;background:#f9f9f9;border-radius:4px;display:flex;align-items:center;justify-content:center;font-size:22px">${ic}</div><div style="display:flex;justify-content:space-between;align-items:center;margin-top:5px"><b style="font-family:${ft};font-size:13px">Categoria</b><small style="background:${clara};border-radius:5px;padding:1px 6px;font-weight:700;font-size:10px">4</small></div></div>`).join("")}
        </div>
        <div style="display:flex;gap:8px;margin:14px 0 12px">
          <span style="flex:1;height:30px;border-radius:9px;background:#202020;color:#f3f3f3;display:flex;align-items:center;justify-content:center;font-size:12px">Adicionar</span>
          <span style="flex:1;height:30px;border-radius:9px;background:${cor};color:#f3f3f3;display:flex;align-items:center;justify-content:center;font-size:12px">Comprar agora</span>
        </div>
        </div>
        <div style="display:flex;justify-content:space-around;border-top:1px solid #eee;padding:10px 0;background:#fff">
          ${ico('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9v11h14V9"/>')}${ico('<path d="M12 20s-7.5-4.6-9.3-9.2C1.5 7.6 3.6 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.5 3.1 4.3 6.3C19.5 15.4 12 20 12 20z"/>')}${ico('<rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M8 9h8M8 13h8"/>')}${ico('<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>')}
        </div>
      </div>
      <p class="ajuda" style="padding:8px 4px 0">A cor escolhida pinta o topo, o fundo (em tom claro), os botões e os ícones.</p>`;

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
      atualizarPrevia();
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
      atualizarPrevia();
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


  // ================= Prévia do link (WhatsApp, Instagram, Facebook) =================
  // Atualiza as etiquetas do index.html para o link do site mostrar nome, frase e imagem da loja.
  const escAttr = s => String(s ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  async function atualizarPrevia() {
    try {
      const l = dados.loja, base = location.origin + location.pathname.replace(/[^/]*$/, "");
      const img = l.banner || l.logo || "img/icone.png";
      const desc = l.slogan || "Veja nossos produtos e faça seu pedido pelo WhatsApp";
      const bloco = `<!--PREVIA-->
<meta name="description" content="${escAttr(desc)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escAttr(l.nome || "Catálogo")}">
<meta property="og:description" content="${escAttr(desc)}">
<meta property="og:image" content="${escAttr(base + img)}">
<meta property="og:url" content="${escAttr(base)}">
<!--/PREVIA-->`;
      const j = await api(`index.html?ref=${encodeURIComponent(cfg.branch)}&t=${Date.now()}`, { cache: "no-store" });
      const atual = textoB64(j.content);
      if (!atual.includes("<!--PREVIA-->")) return;
      let novo = atual.replace(/<!--PREVIA-->[\s\S]*?<!--\/PREVIA-->/, bloco)
        .replace(/<title>[^<]*<\/title>/, `<title>${escAttr(l.nome || "Catálogo")}</title>`);
      if (novo === atual) return;
      await api("index.html", { method: "PUT", body: JSON.stringify({ message: "Atualiza prévia do link", content: b64Texto(novo), sha: j.sha, branch: cfg.branch }) });
    } catch (e) { console.warn("Prévia do link não atualizada:", e.message); }
  }

  // ================= Avisos e início =================
  let tA;
  function aviso(m, erro) {
    const a = $("aviso"); a.textContent = m; a.classList.toggle("erro", !!erro); a.classList.add("mostrar");
    clearTimeout(tA); tA = setTimeout(() => a.classList.remove("mostrar"), erro ? 6000 : 3200);
  }

  // Cores da loja já no carregamento (antes de conectar)
  V.carregarDados().then(d => V.aplicarTema(d.loja)).catch(() => { });
  if (cfg?.token) carregar().then(entrar).catch(e => { aviso(e.message, true); mostrarConfig(); });
  else {
    mostrarConfig();
    if (tokenReaproveitado && detectarRepo().length) { $("cfg-token").value = tokenReaproveitado; $("cfg-salvar").click(); }
  }
})();
