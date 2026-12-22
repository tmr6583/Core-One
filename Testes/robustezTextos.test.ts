import { describe, expect, it } from 'vitest';
import { PREMISSAS_REFERENCIA } from './fixtures/premissasReferencia';
import type { Premissas } from '../Site/dados/tipos';
import { simularProjeto } from '../Site/motor';
import {
  calcularCurvaLucroPorAlunos,
  calcularCurvaMargemContribuicao,
} from '../Site/cenarios/comparador';
import { gerarTendenciasResumidas, gerarVeredito } from '../Site/cenarios/geradorTendencias';
import { rodarMonteCarlo } from '../Site/cenarios/monteCarlo';
import { brlCurto } from '../Site/ui/formatadores';

/** Textos do veredito e das tendências não podem vazar valores inválidos nem afirmar o oposto do cenário. */
const sim = (v: Partial<Premissas>) => simularProjeto({ ...PREMISSAS_REFERENCIA, ...v });

const CENARIOS: [string, Partial<Premissas>][] = [
  ['padrão', {}],
  ['inviável (aluguel 60 mil)', { aluguelMensal: 60000 }],
  ['sem salas', { numSalas: 0 }],
  ['salas todas em contrato', { salasContratoMensal: 4 }],
  ['maturidade abaixo do empate', { pctOcupacaoMadura: 30 }],
  ['maturidade 100% sem limite', { pctOcupacaoMadura: 100, limitarVagas: false }],
  ['demanda-alvo acima da lotação', { modoMaturidade: 'demanda_alvo', metaDemandaAlunos: 900 }],
  ['sem carência, obra 0, rampa 1', { carenciaAluguelMeses: 0, mesesObra: 0, mesesRampa: 1 }],
  ['inauguração 0', { alunosInauguracao: 0 }],
  ['CDC', { modeloEquipamentos: 'financiado' }],
  ['leasing prazo 0', { modeloEquipamentos: 'leasing', leasingPrazoMeses: 0 }],
  ['luvas na abertura', { luvasParcelas: 12, luvasInicioParcelas: 'abertura' }],
  ['empréstimo alto', { emprestimoValor: 300000 }],
  ['horizonte 24', { horizonteMeses: 24 }],
  ['horizonte 12', { horizonteMeses: 12 }],
  ['horizonte 120', { horizonteMeses: 120 }],
  ['imóvel zero', { aluguelMensal: 0, condominioIptu: 0, taxasPrediais: 0 }],
];

const PROIBIDOS =
  /NaN|undefined|null|Infinity|R\$\s?-0\b|−R\$ 0\b|\b1 anos\b|\b1 meses\b|\b1 matrículas\b|— alunos|em —/;

describe('Robustez dos textos gerados', () => {
  it.each(CENARIOS)('%s: veredito e tendências sem valores inválidos', (_n, v) => {
    const res = sim(v);
    const textos = [gerarVeredito(res), ...gerarTendenciasResumidas(res)].flatMap((c) =>
      Object.values(c).filter((x): x is string => typeof x === 'string')
    );
    for (const t of textos) expect(t).not.toMatch(PROIBIDOS);
  });

  it('sem ponto de equilíbrio: card de margem diz que não há empate e fica crítico', () => {
    const res = sim({ custoVariavelAluno: 2000 });
    expect(res.pontoEquilibrioAlunos).toBeNull();
    const card = gerarTendenciasResumidas(res).find((c) => c.id === 'capacidade-escala')!;
    expect(card.resumo).toMatch(/Não há empate/);
    expect(card.status).toBe('critico');
    expect(gerarVeredito(res).status).toBe('inviavel');
  });

  it('maduro abaixo do empate: não fala em folga e fica crítico', () => {
    const res = sim({ pctOcupacaoMadura: 30 });
    const card = gerarTendenciasResumidas(res).find((c) => c.id === 'capacidade-escala')!;
    expect(card.status).toBe('critico');
    expect(card.detalhe).toMatch(/abaixo do empate/);
    expect(card.detalhe).not.toMatch(/folga/);
  });

  it('imóvel zero: salas não citam "% do imóvel"', () => {
    const card = gerarTendenciasResumidas(
      sim({ aluguelMensal: 0, condominioIptu: 0, taxasPrediais: 0 })
    ).find((c) => c.id === 'sinergia-salas')!;
    expect(card.resumo).toMatch(/sem custo de imóvel/);
  });

  it('salas só em contrato mensal: não citam ocupação por hora', () => {
    const card = gerarTendenciasResumidas(sim({ salasContratoMensal: 4 })).find(
      (c) => c.id === 'sinergia-salas'
    )!;
    expect(card.resumo).toMatch(/contrato mensal fixo/);
    expect(card.resumo).not.toMatch(/h vendidas/);
  });

  it('curvas por alunos sempre contêm o empate e o maduro (marcadores visíveis)', () => {
    for (const v of [
      {},
      { aluguelMensal: 40000 },
      { pctOcupacaoMadura: 100, limitarVagas: false },
    ] as Partial<Premissas>[]) {
      const res = sim(v);
      for (const curva of [
        calcularCurvaLucroPorAlunos(res),
        calcularCurvaMargemContribuicao(res),
      ]) {
        const xs = curva.map((pt) => pt.alunos);
        if (
          res.pontoEquilibrioAlunos !== null &&
          res.pontoEquilibrioAlunos <= res.capacidade.lotacaoFisicaAlunos * 1.2
        )
          expect(xs).toContain(res.pontoEquilibrioAlunos);
        expect(Math.max(...xs)).toBeGreaterThanOrEqual(Math.round(res.regime.alunosAtivos));
      }
    }
  });

  it('histograma do Monte Carlo acompanha o horizonte e soma 100%', () => {
    for (const h of [24, 60, 120]) {
      const mc = rodarMonteCarlo({ ...PREMISSAS_REFERENCIA, horizonteMeses: h }, 60);
      const ultimaFaixa = mc.histogramaPayback[mc.histogramaPayback.length - 2]!;
      expect(ultimaFaixa.max).toBe(h - PREMISSAS_REFERENCIA.mesesObra);
      expect(mc.histogramaPayback.reduce((a, b) => a + b.pct, 0)).toBeCloseTo(1, 6);
    }
  });

  it('brlCurto sem "−R$ 0" nem "1000 mil"', () => {
    expect(brlCurto(-0.3)).toBe('R$ 0');
    expect(brlCurto(999_600)).toBe('R$ 1,00 mi');
    expect(brlCurto(9_960)).toBe('R$ 10 mil');
    expect(brlCurto(-25_000)).toBe('−R$ 25 mil');
  });
});
