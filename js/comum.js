// Código compartilhado entre o catálogo, o cartaz e o admin.
window.Vitrine = (function () {
  // Paletas prontas: o lojista só escolhe uma
  const TEMAS = {
    vermelho: { nome: "Vermelho", cor: "#e53935", fundo: "#fff7f6" },
    rosa:     { nome: "Rosa",     cor: "#e91e63", fundo: "#fff5f9" },
    laranja:  { nome: "Laranja",  cor: "#f4511e", fundo: "#fff8f3" },
    dourado:  { nome: "Dourado",  cor: "#c28a00", fundo: "#fffbf0" },
    verde:    { nome: "Verde",    cor: "#2e7d32", fundo: "#f5fbf5" },
    menta:    { nome: "Menta",    cor: "#00897b", fundo: "#f2fbfa" },
    azul:     { nome: "Azul",     cor: "#004cff", fundo: "#f3f6ff" },
    marinho:  { nome: "Marinho",  cor: "#1f2d6b", fundo: "#f5f6fb" },
    roxo:     { nome: "Roxo",     cor: "#7b1fa2", fundo: "#faf5fc" },
    lilas:    { nome: "Lilás",    cor: "#8e6cc9", fundo: "#f8f5fd" },
    cafe:     { nome: "Café",     cor: "#6d4c41", fundo: "#fbf7f4" },
    grafite:  { nome: "Grafite",  cor: "#37474f", fundo: "#f5f7f8" },
    preto:    { nome: "Preto",    cor: "#161616", fundo: "#f6f6f6" }
  };

  const FONTES = {
    shoppe:     { nome: "Shoppe",     familia: ["Raleway", "Nunito Sans"], css: "'Raleway', system-ui, sans-serif", texto: "'Nunito Sans', system-ui, sans-serif" },
    moderna:    { nome: "Moderna",    familia: "Poppins",          css: "'Poppins', system-ui, sans-serif" },
    arredondada:{ nome: "Arredondada",familia: "Nunito",           css: "'Nunito', system-ui, sans-serif" },
    elegante:   { nome: "Elegante",   familia: "Playfair Display", css: "'Playfair Display', Georgia, serif", soTitulo: true },
    classica:   { nome: "Clássica",   familia: "Lora",             css: "'Lora', Georgia, serif", soTitulo: true },
    impacto:    { nome: "Impacto",    familia: "Oswald",           css: "'Oswald', Impact, sans-serif", soTitulo: true },
    simples:    { nome: "Simples",    familia: "",                 css: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" }
  };

  // Modelos por ramo: aplicam cores, fonte e ícone padrão de uma vez
  const RAMOS = {
    geral:      { nome: "Loja em geral", tema: "azul",     fonte: "shoppe",      icone: "🛍️" },
    sorveteria: { nome: "Sorveteria",    tema: "rosa",     fonte: "arredondada", icone: "🍦" },
    padaria:    { nome: "Padaria / Confeitaria", tema: "cafe", fonte: "classica", icone: "🥐" },
    lanchonete: { nome: "Lanchonete",    tema: "vermelho", fonte: "impacto",     icone: "🍔" },
    pizzaria:   { nome: "Pizzaria",      tema: "laranja",  fonte: "impacto",     icone: "🍕" },
    acougue:    { nome: "Açougue",       tema: "vermelho", fonte: "impacto",     icone: "🥩" },
    hortifruti: { nome: "Hortifrúti",    tema: "verde",    fonte: "arredondada", icone: "🥬" },
    mercado:    { nome: "Mercado",       tema: "verde",    fonte: "moderna",     icone: "🛒" },
    bebidas:    { nome: "Bebidas / Adega", tema: "marinho", fonte: "impacto",    icone: "🍺" },
    roupas:     { nome: "Roupas / Moda", tema: "azul",     fonte: "shoppe",      icone: "👗" },
    calcados:   { nome: "Calçados",      tema: "grafite",  fonte: "moderna",     icone: "👟" },
    beleza:     { nome: "Beleza / Cosméticos", tema: "lilas", fonte: "elegante", icone: "💄" },
    farmacia:   { nome: "Farmácia",      tema: "menta",    fonte: "moderna",     icone: "💊" },
    pet:        { nome: "Pet shop",      tema: "laranja",  fonte: "arredondada", icone: "🐾" },
    papelaria:  { nome: "Papelaria / Presentes", tema: "roxo", fonte: "arredondada", icone: "🎁" },
    eletronicos:{ nome: "Eletrônicos / Celulares", tema: "grafite", fonte: "moderna", icone: "📱" },
    construcao: { nome: "Material de construção", tema: "dourado", fonte: "impacto", icone: "🔨" },
    flores:     { nome: "Floricultura",  tema: "verde",    fonte: "elegante",    icone: "💐" }
  };

  const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  const temPreco = v => v !== null && v !== "" && v !== undefined && !isNaN(v);
  const moeda = v => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  function hexParaRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function misturar(h, alvo, t) { // t=0 cor original, t=1 alvo
    const a = hexParaRgb(h), b = hexParaRgb(alvo);
    return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join("");
  }

  const fontesCarregadas = new Set();
  function carregarFonte(f) {
    [].concat(f.familia || []).forEach(fam => {
      if (fontesCarregadas.has(fam)) return;
      fontesCarregadas.add(fam);
      const l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fam)}:wght@300;400;500;600;700;800&display=swap`;
      document.head.appendChild(l);
    });
  }

  // Aplica cores e fonte da loja na página (variáveis CSS)
  function aplicarTema(loja) {
    const t = TEMAS[loja?.tema] || TEMAS.azul;
    const f = FONTES[loja?.fonte] || FONTES.shoppe;
    carregarFonte(f);
    const r = document.documentElement.style;
    r.setProperty("--cor", t.cor);
    r.setProperty("--cor-esc", misturar(t.cor, "#000000", .22));
    r.setProperty("--cor-clara", misturar(t.cor, "#ffffff", .88));
    r.setProperty("--cor-borda", misturar(t.cor, "#ffffff", .8));
    r.setProperty("--fundo", t.fundo);
    r.setProperty("--fonte-titulo", f.css);
    r.setProperty("--fonte-texto", f.texto || (f.soTitulo ? FONTES.shoppe.texto : f.css));
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) { meta = document.createElement("meta"); meta.name = "theme-color"; document.head.appendChild(meta); }
    meta.content = t.cor;
  }

  function aplicarIdentidade(loja, sufixo) {
    document.title = (loja?.nome || "Minha Loja") + (sufixo ? " – " + sufixo : "");
    if (loja?.logo) {
      let ic = document.querySelector('link[rel="icon"]');
      if (ic) ic.href = loja.logo;
    }
  }

  function ordenarCategorias(dados, produtos) {
    const usadas = [...new Set(produtos.map(p => p.categoria))];
    const ordem = (dados.categorias || []).map(c => c.nome).filter(c => usadas.includes(c));
    return ordem.concat(usadas.filter(c => !ordem.includes(c)));
  }
  function iconeCategoria(dados, nome) {
    const c = (dados.categorias || []).find(x => x.nome === nome);
    return c?.icone || dados.loja?.iconePadrao || "🛍️";
  }

  function carregarDados() {
    return fetch("loja.json?v=" + Date.now(), { cache: "no-store" }).then(r => r.json()).then(d => {
      d.loja ||= {}; d.categorias ||= []; d.produtos ||= [];
      d.loja.cartaz ||= {};
      return d;
    });
  }

  return { TEMAS, FONTES, RAMOS, esc, temPreco, moeda, aplicarTema, aplicarIdentidade, ordenarCategorias, iconeCategoria, carregarDados, misturar };
})();
