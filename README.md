# filipeborato.github.io

Página dos plugins de áudio da Borato Company: https://filipeborato.github.io/

HTML, CSS e JavaScript puros, sem build. O GitHub Pages publica a branch `production`.

```
index.html      conteúdo em inglês, versões conhecidas e links
styles.css      visual
script.js       últimas releases (API do GitHub) e textos em português
favicon.svg
assets/         prints das interfaces
tests/          teste de navegador, só para desenvolvimento
```

## Rodar localmente

```sh
uv run python -m http.server 8000
```

Abra http://localhost:8000. As releases ficam em cache por 1 hora; para consultar de novo, rode `localStorage.clear()` no console do navegador e recarregue.

## Prints

Para trocar um print, substitua o arquivo mantendo o nome: `assets/nt1.png`, `assets/borato-224.png` ou `assets/borato-eq.png`. Qualquer proporção funciona; o espaço é de 7:4. O `nt1.png` também é a imagem mostrada ao compartilhar o link.

## Releases

Versão, data e link de download vêm da última release de cada repositório, com cache de 1 hora no navegador. Os valores no HTML só aparecem se a API falhar.

## Acessos

Contados pelo GoatCounter: https://filipeborato.goatcounter.com. Acessos em `localhost` não entram na conta.

## Testes

```sh
cd tests
npm install
npx playwright install chromium
npm test
```
