# Core One — Simulador de viabilidade

Simulador do studio de movimento + salas de atendimento da Core One.

Site publicado: <https://tmr6583.github.io/Core-One/>

## Código

- `Site/`: aplicação (React + TypeScript + Vite). O motor de cálculo fica em `Site/motor/`, as premissas em `Site/dados/`, os cenários em `Site/cenarios/` e a interface em `Site/ui/`.
- `public/`: arquivos copiados como estão para a raiz do site (logo otimizado, favicons e imagem de compartilhamento `og-core-one.jpg`).
- `Testes/`: testes automatizados (Vitest; componentes com jsdom).
  - `Testes/valoresVigentes.test.ts` é o **único** arquivo com números presos aos valores padrão. Ao mudar um padrão em `Site/dados/padroesCoreOne.ts`, atualize só esse arquivo.
  - Os demais testes usam a base congelada `Testes/fixtures/premissasReferencia.ts`, que não deve ser atualizada quando os padrões mudarem.
- `Logo.jpg`, `Logo_Pequeno.jpeg` e `Logo_Só.jpeg`: arquivos originais do logo (alta resolução), usados para gerar as versões de `public/`.

## Comandos

Requer Node 22.12 ou superior (versão de referência em `.nvmrc`).

```bash
npm install
npm run dev           # ambiente local
npm run lint          # ESLint
npm run format        # Prettier (formata)
npm run verify        # TypeScript + ESLint + Prettier + testes + build
```

O GitHub Actions (`.github/workflows/verificar.yml`) roda `npm run verify` a cada push e pull request.

## Publicação

O conteúdo publicado no GitHub Pages é o build gerado por `npm run build` (`index.html`, `assets/` e os arquivos de `public/`), mais o `.nojekyll`. O script `Scripts/publicar-site.ps1` roda `npm run verify`, limpa a publicação anterior e copia o código, este README e o build novo para a `main`, para não deixar arquivos antigos no site. Depois do envio, o script espera o GitHub Pages servir o build novo e confere a versão, os arquivos essenciais (HTTP 200) e o resultado da CI na `main`. Se algo não bater, ele termina com erro.

Documentos internos do projeto não fazem parte deste repositório.

## Histórico de versões

A versão aparece no rodapé do site e no PDF (`VERSAO_APP` em `Site/dados/padroesCoreOne.ts`, igual a `version` do `package.json`). Cada versão tem uma tag `vX.Y.Z` no Git.

### 3.3.1 (22-12-2026)

Correções da revisão do site no ar:

- **Números digitados:** nos campos em R$ e de quantidade, "17.000" passou a ser dezessete mil (antes virava 17). Também são aceitos "R$ 18.500" e "17.000,50". Os campos mostram o separador de milhar ("16.850"). Taxas com casas decimais continuam aceitando "1.5" e "1,5".
- **VPL igual na tela e no PDF:** o PDF passou a mostrar o VPL dos sócios (R$ 246.059 nos padrões), o mesmo "acima da Renda Fixa" da tela. Quando há empréstimo, o VPL do projeto sem o empréstimo aparece numa linha separada.
- **Arquivo ou link com valor inválido:** o campo volta ao valor padrão, em vez de ir para o limite (aluguel negativo não vira aluguel zero). O aviso lista os campos pelo nome, inclusive os que vieram com texto no lugar de número.
- **Arquivo que não é JSON:** mensagem em português, sem o erro técnico do navegador.
- **Celular:** o cabeçalho deixou de ficar fixo e ficou mais compacto; as abas grudam no topo da tela. No tablet, as abas e o painel ficam logo abaixo do cabeçalho, mesmo quando os botões ocupam duas linhas.
- **Textos:** o comparativo de formas de compra mostra as parcelas dos aparelhos (ex.: "6x de R$ 18.062 (M3 a M8) · quitado antes da maturidade") em vez de "R$ 0"; a DRE separa o Simples do estúdio e o das salas; a nota sobre venda do negócio e caução só aparece quando elas existem.
- **Publicação:** o script confere o site no ar e a CI depois de publicar.

### 3.3.0 (22-12-2026)

- **3 sócios:** campo novo "Número de sócios" (padrão 3). O pró-labore é dividido entre eles para calcular INSS e IRRF por sócio.
- **Motor:** meta mínima do Fator R sem erro de arredondamento; alerta do teto do Simples ligado ao limite oficial; explicação quando a TIR não pode ser calculada.
- **Cenários:** cenários extremos, tornado, matriz de preços e Monte Carlo variam o mesmo conjunto de premissas. O Monte Carlo mostra a margem de erro e permite sortear nova amostra. Os rótulos dos presets de CAPEX são calculados a partir dos valores.
- **Entrada de dados:** números aceitos em formato brasileiro ou com ponto decimal. Links e arquivos JSON de versões mais novas são recusados, e arquivos de versões anteriores mostram avisos.
- **Tela e PDF:** coluna de saídas com o empréstimo; "Retirada" no lugar de "Lucro" onde o valor é a retirada dos sócios; DRE com pró-labore bruto e encargos; definição única do ponto de equilíbrio.
- **Acessibilidade:** abas navegáveis pelo teclado, gráficos com resumo em texto, rótulos nos campos e contraste maior na cor de destaque.
- **Ferramentas:** Vite 8, Vitest 5, ESLint, Prettier, CI no GitHub Actions, testes com base congelada e testes de componentes. Total de 136 testes.
- **Publicação:** pasta `public/` (logo otimizado e ícones novos). O build antigo foi removido do código-fonte.

### 3.2.0 (07-12-2026)

- Meta de demanda em 80% da lotação prática, revisão de robustez dos textos e cálculos em cenários extremos, e testes dos valores vigentes.
- Atualizações de 22-12-2026 publicadas sobre a 3.2.0: valores padrão novos (luvas, obra, equipamentos, empréstimo), cards executivos com visão de investidor e desembolso do bolso no Dia 0.

### 3.1.0 (07-12-2026)

- Gráficos de margem de contribuição e de evolução dos custos fixos, e card de retirada mensal dos sócios.
