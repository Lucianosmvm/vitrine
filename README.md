# Vitrine – catálogo digital personalizável

Catálogo de produtos para qualquer ramo do varejo, que roda no celular e no PC e fica hospedado de graça no GitHub Pages.

- **Catálogo** (`index.html`): produtos por categoria, busca, preços, promoções e pedido pelo WhatsApp.
- **Cartaz** (`cartaz.html`): cartaz deitado (16:9) com duas faixas de produtos e QR Code do catálogo. Imprime em A3 ou fica numa TV (`cartaz.html?tv` se atualiza sozinho a cada 5 minutos).
- **Admin** (`admin.html`): tudo é editado por aqui e publicado direto no GitHub.
  - **Produtos**: adicionar, editar, excluir, foto, preço, preço promocional, esgotado e faixa do cartaz.
  - **Aparência**: modelo pronto por ramo, cor principal (13 opções), estilo das letras (6 opções), logo, banner e ícone padrão.
  - **Loja**: nome, slogan, WhatsApp, endereço, horário, Instagram, rodapé, mostrar preços, pedidos e textos do cartaz.
  - **Categorias**: ícone (emoji), nome e ordem.

Todos os dados ficam em `loja.json`; as imagens em `img/produtos` e `img/loja`.

## Primeiro acesso ao admin (uma vez por aparelho)
1. Crie um token em https://github.com/settings/personal-access-tokens/new
   - Repository access: *Only select repositories* → este repositório
   - Permissions › Contents: *Read and write*
2. Abra `admin.html`, cole o token e toque em **Conectar**. O repositório é detectado sozinho.

## Usar para outra loja
Crie um repositório novo, copie estes arquivos, ative o GitHub Pages (Settings → Pages → branch `main`) e personalize pelo admin.
