import { describe, expect, it } from 'vitest';
import { PREMISSAS_REFERENCIA } from './fixtures/premissasReferencia';
import type { LinhaFluxoMensal, Premissas } from '../Site/dados/tipos';
import { simularProjeto } from '../Site/motor';
import {
  calcularCurvaLucroPorAlunos,
  calcularCurvaMargemContribuicao,
  calcularMargemContribuicaoRegime,
} from '../Site/cenarios/comparador';

/** v3.1 — gráficos 7 (margem de contribuição × custos fixos) e 8 (evolução dos custos fixos). */
const sim = (v: Partial<Premissas> = {}) => simularProjeto({ ...PREMISSAS_REFERENCIA, ...v });

const VARIANTES: [string, Partial<Premissas>][] = [
  ['padrão', {}],
  ['equipamentos financiados', { modeloEquipamentos: 'financiado' }],
  ['luvas parceladas', { luvasParcelas: 12, luvasEntradaPct: 20, luvasTaxaMensal: 1.5 }],
  ['carência de aluguel', { carenciaAluguelMeses: 4 }],
];

const fixosDoMes = (l: LinhaFluxoMensal) =>
  l.custoFixoImovel +
  l.custoFixoEquipe +
  l.custoFixoOutras +
  l.parcelaEquipamentos +
  l.vrgLeasing +
  l.parcelaLuvas;

describe('Margem de contribuição × custos fixos (gráfico 7)', () => {
  it.each(VARIANTES)('%s: MC − fixos = retirada dos sócios em cada ponto', (_n, v) => {
    const res = sim(v);
    const mc = calcularCurvaMargemContribuicao(res);
    const lucro = new Map(calcularCurvaLucroPorAlunos(res).map((pt) => [pt.alunos, pt.lucro]));
    for (const pt of mc) {
      expect(pt.mcTotal).toBeCloseTo(pt.mcEstudio + pt.mcSalas, 6);
      expect(pt.sobra).toBeCloseTo(pt.mcTotal - pt.custosFixos, 6);
      if (lucro.has(pt.alunos)) expect(pt.sobra).toBeCloseTo(lucro.get(pt.alunos)!, 4);
    }
  });

  it('cruza os custos fixos no ponto de equilíbrio do motor', () => {
    const res = sim();
    const pe = res.pontoEquilibrioAlunos!;
    const mc = calcularCurvaMargemContribuicao(res);
    const noPe = mc.find((pt) => pt.alunos === pe)!;
    expect(noPe.sobra).toBeGreaterThanOrEqual(0);
    expect(mc.filter((pt) => pt.alunos < pe).every((pt) => pt.sobra < 0)).toBe(true);
  });

  it('no regime maduro a sobra é a retirada mensal dos sócios', () => {
    const res = sim();
    const m = calcularMargemContribuicaoRegime(res.regime);
    expect(m.sobra).toBeCloseTo(res.regime.retiradaTotalSociosMensal, 4);
    expect(m.custosFixos).toBeCloseTo(res.regime.opexFixoMensal, 6);
  });
});

describe('Evolução dos custos fixos (gráfico 8)', () => {
  it.each(VARIANTES)('%s: faixas + variáveis + impostos fecham os custos do mês', (_n, v) => {
    const res = sim(v);
    for (const l of res.fluxoMensal) {
      expect(l.custoFixoImovel).toBeGreaterThanOrEqual(0);
      // custosOperacionais = predial + equipe + outras + reposição + variáveis (aluguel separado)
      const variaveis =
        l.custosOperacionais -
        (l.custoFixoImovel - l.aluguelPago) -
        l.custoFixoEquipe -
        l.custoFixoOutras;
      if (l.fase === 'Obra') expect(variaveis).toBeCloseTo(0, 6);
      else expect(variaveis).toBeGreaterThanOrEqual(-1e-6);
      expect(l.custosTotaisComImpostos).toBeCloseTo(
        fixosDoMes(l) + variaveis + l.impostosETaxas,
        4
      );
    }
  });

  it('carência zera o aluguel nos primeiros meses e a reposição só entra no 2º ano de operação', () => {
    const res = sim({ carenciaAluguelMeses: 4 });
    const obra = Math.round(res.premissas.mesesObra);
    expect(res.fluxoMensal[0]!.aluguelPago).toBe(0);
    const k12 = res.fluxoMensal[obra + 11]!;
    const k13 = res.fluxoMensal[obra + 12]!;
    expect(k12.mesOperacao).toBe(12);
    if (res.premissas.reposicaoEquipAnual > 0) {
      expect(k13.custoFixoOutras).toBeGreaterThan(k12.custoFixoOutras);
    }
  });
});
