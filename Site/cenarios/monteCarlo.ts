import type { Premissas } from '../dados/tipos';
import { simularProjeto } from '../motor';
import { aplicarFatoresCenario } from './fatoresCenario';

function criarPrng(semente: number): () => number {
  let s = semente | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Número de sorteios usado no painel, no PDF e no botão de nova amostra (mesma precisão em todos). */
export const ITERACOES_MONTE_CARLO = 300;
/** Semente fixa da amostra padrão: o mesmo cenário sempre produz as mesmas probabilidades. */
export const SEMENTE_MONTE_CARLO = 20261203;

/**
 * Meia-largura do intervalo de confiança de 95% de uma proporção estimada com `n` sorteios,
 * no pior caso (p = 50%): 1,96 × √(0,25 / n). Ex.: 300 sorteios → ±5,7 p.p.
 */
export function margemErro95Proporcao(n: number): number {
  return n > 0 ? 1.96 * Math.sqrt(0.25 / n) : 1;
}

export interface ResultadoMonteCarlo {
  iteracoes: number;
  /** Semente do gerador pseudoaleatório usada nesta amostra. */
  semente: number;
  /** Meia-largura do IC 95% das probabilidades (fração; pior caso). */
  margemErro95: number;
  probPaybackNoPrazo: number;
  probPaybackNoHorizonte: number;
  probBateRendaFixa: number;
  probPrejuizoMaduro: number;
  faixaLucroMensal: [number, number, number]; // P10, P50, P90
  faixaExposicao: [number, number, number]; // P10 (melhor), P50, P90 (pior)
  faixaPayback: [number, number, number]; // P10 (melhor), P50, P90 (pior; Infinity se não volta)
  histogramaPayback: Array<{ faixa: string; pct: number; min: number; max: number }>;
}

/**
 * Simulação Monte Carlo v2.3.0 com correlação comercial realista:
 * - Um fator latente de mercado (`zMerc`) correlaciona demanda madura, ocupação das salas,
 *   preço realizável, velocidade da rampa e churn (cenários fracos atrasam rampa e sobem churn juntos).
 * - Sorteia também desvios de obra (contingência), possível atraso de 1 mês na reforma e desvios de OPEX/equipe.
 */
export function rodarMonteCarlo(
  p: Premissas,
  iteracoes: number = ITERACOES_MONTE_CARLO,
  semente: number = SEMENTE_MONTE_CARLO
): ResultadoMonteCarlo {
  const rand = criarPrng(semente);
  // Distribuição triangular simétrica em [-1, +1] (mais realista que uniforme pura)
  const tri = () => rand() + rand() - 1;
  const combinar = (zComum: number, pesoComum: number = 0.65) =>
    pesoComum * zComum + (1 - pesoComum) * tri();

  const amostras: Array<{
    lucro: number;
    exposicao: number;
    payback: number;
    bateRF: boolean;
  }> = [];

  for (let i = 0; i < iteracoes; i++) {
    const zMerc = tri(); // > 0 mercado aquecido; < 0 mercado adverso
    const zCusto = tri(); // > 0 inflação/desvio de custos acima do previsto

    const fa = 1 + (p.varAlunosPct / 100) * combinar(zMerc, 0.7);
    const fo = 1 + (p.varOcupacaoSalasPct / 100) * combinar(zMerc, 0.55);
    const fp = 1 + (p.varPrecosPct / 100) * combinar(zMerc, 0.5);
    // Quando zMerc < 0 (mercado fraco), rampa demora mais (fr > 1) e churn sobe (fChurn > 1)
    const fr = 1 - (p.varRampaPct / 100) * combinar(zMerc, 0.65);
    const fChurn = 1 - 0.25 * combinar(zMerc, 0.5);
    const fc = 1 + (p.varCustosPct / 100) * combinar(zCusto, 0.7);

    // Choque de obra: ±10 p.p. sobre a contingência + chance de +1 mês de obra:
    // 35% quando a pressão de custos é alta (zCusto > 0,2) e 15% nos demais casos (~21% na média).
    const deltaContingencia = 10 * combinar(zCusto, 0.6);
    const atrasoObra = rand() < (zCusto > 0.2 ? 0.35 : 0.15) ? 1 : 0;

    const res = simularProjeto({
      ...aplicarFatoresCenario(p, {
        alunos: fa,
        ocupacaoSalas: fo,
        precos: fp,
        custos: fc,
        rampa: fr,
        churn: fChurn,
      }),
      contingenciaObraPct: Math.max(0, p.contingenciaObraPct + deltaContingencia),
      mesesObra: Math.min(12, p.mesesObra + atrasoObra),
    });

    amostras.push({
      lucro: res.regime.retiradaTotalSociosMensal,
      exposicao: res.exposicaoMaximaCaixa,
      payback: res.paybackSociosOperacao ?? Infinity,
      bateRF: res.rendaFixa.ganhoAcimaRendaFixaHoje > 0,
    });
  }

  const quantis = (valores: number[]): [number, number, number] => {
    const ord = [...valores].sort((a, b) => a - b);
    const pegar = (q: number) => ord[Math.min(ord.length - 1, Math.floor(q * ord.length))] ?? 0;
    return [pegar(0.1), pegar(0.5), pegar(0.9)];
  };

  const fracao = (pred: (a: (typeof amostras)[number]) => boolean) =>
    amostras.filter(pred).length / Math.max(1, amostras.length);

  // Faixas de payback (meses de operação) até o fim do horizonte simulado
  const maxOperacao = Math.max(
    1,
    Math.round(p.horizonteMeses) - Math.max(0, Math.round(p.mesesObra))
  );
  const limites = [18, 24, 36, 48, 60, 72, 84, 96, 108, 120].filter((x) => x < maxOperacao);
  limites.push(maxOperacao);
  const faixas: Array<[string, number, number]> = limites.map((fim, i) => {
    const ini = i === 0 ? 0 : limites[i - 1]! + 1;
    return [i === 0 ? `Até ${fim} meses` : `${ini} a ${fim} meses`, ini, fim];
  });

  const histogramaPayback = faixas
    .map(([faixa, min, max]) => ({
      faixa,
      min,
      max,
      pct: fracao((a) => Number.isFinite(a.payback) && a.payback >= min && a.payback <= max),
    }))
    .concat([
      {
        faixa: 'Não retorna no período',
        min: Infinity,
        max: Infinity,
        pct: fracao((a) => !Number.isFinite(a.payback)),
      },
    ]);

  return {
    iteracoes,
    semente,
    margemErro95: margemErro95Proporcao(iteracoes),
    probPaybackNoPrazo: fracao((a) => a.payback <= p.paybackDesejadoMeses),
    probPaybackNoHorizonte: fracao((a) => Number.isFinite(a.payback)),
    probBateRendaFixa: fracao((a) => a.bateRF),
    probPrejuizoMaduro: fracao((a) => a.lucro < 0),
    faixaLucroMensal: quantis(amostras.map((a) => a.lucro)),
    faixaExposicao: quantis(amostras.map((a) => a.exposicao)),
    faixaPayback: quantis(amostras.map((a) => a.payback)),
    histogramaPayback,
  };
}
