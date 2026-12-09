# Core One — Simulador de viabilidade

Simulador do studio de movimento + salas de atendimento da Core One.

Site publicado: https://tmr6583.github.io/core-one-simulador/

## Código

- `Site/`: aplicação (React + TypeScript + Vite), com motor de cálculo em `Site/motor/`, premissas em `Site/dados/`, cenários em `Site/cenarios/` e interface em `Site/ui/`.
- `Testes/`: testes automatizados (Vitest).
- `Logo.jpg` e `og-core-one.jpg`: logo e imagem de compartilhamento.

## Comandos

```bash
npm install
npm run dev      # ambiente local
npm run verify   # TypeScript + testes + build
```

## Publicação

O conteúdo publicado no GitHub Pages é o build gerado por `npm run build` (arquivos `index.html`, `assets/`, `Logo.jpg`, `og-core-one.jpg` e `.nojekyll`).

Documentos internos do projeto não fazem parte deste repositório.
