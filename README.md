# Cirúrgica Maricá

Site da Cirúrgica Maricá: vitrine de produtos médicos, cirúrgicos, ortopédicos,
odontológicos e descartáveis de lojas parceiras.

## Estrutura

```
index.html        página do site
css/style.css     todo o visual (cores, layout, responsividade)
js/dados.js       configuração (WhatsApp, e-mail, data dos preços), lojas, categorias
                  e uma cópia de segurança da lista de produtos
js/app.js         funcionamento: busca, filtros, vitrine, modal, cupom, banner, menu
produtos.csv      LISTA DE PRODUTOS (fonte principal)
img/              fotos dos produtos
```

## Como alterar produtos

Edite o `produtos.csv` (separado por ponto e vírgula):

`nome;categoria;loja;descricao;foto;preco;link`

- **categoria**: medicos, ortopedicos, odontologicos, pecas, cirurgicos ou descartaveis
- **loja**: Mercado Livre, GS Eletrônicos, Amazon ou Shopee
- **preco**: com vírgula (ex.: 89,90). Deixe vazio para mostrar "Preço atualizado no site da loja"
- **foto**: caminho da imagem (ex.: img/p00.webp) ou endereço da foto

Depois de alterar o CSV, atualize também a data em `precosEm` no arquivo `js/dados.js`.

Observação: no GitHub Pages o site lê o `produtos.csv`. Se você abrir o `index.html`
direto do computador (sem servidor), o navegador bloqueia a leitura do CSV e o site
usa a cópia de segurança que está em `js/dados.js`.
