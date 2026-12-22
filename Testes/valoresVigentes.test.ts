import { describe, expect, it } from 'vitest';
import { PADROES_CORE_ONE } from '../Site/dados/padroesCoreOne';
import { simularProjeto } from '../Site/motor';

/**
 * Valores vigentes com os padrões atuais (RN-028: maturidade 65% = 144 alunos; RN-029: meta de demanda 178).
 * Se um padrão mudar, este teste falha de propósito: atualize-o junto com Contexto.md §6.4.
 */
describe('Valores vigentes (padrões de 22-12-2026)', () => {
  const res = simularProjeto(PADROES_CORE_ONE);

  it('premissas de maturidade', () => {
    expect(PADROES_CORE_ONE.pctOcupacaoMadura).toBe(65);
    expect(PADROES_CORE_ONE.metaDemandaAlunos).toBe(178);
    expect(res.capacidade.lotacaoMaximaAlunos).toBe(222);
    expect(Math.round(PADROES_CORE_ONE.metaDemandaAlunos / res.capacidade.lotacaoMaximaAlunos * 100)).toBe(80);
    expect(res.regime.alunosAtivos).toBe(144);
  });

  it('regime maduro', () => {
    expect(res.regime.receitaBrutaTotal).toBeCloseTo(73616.64, 0);
    expect(res.regime.proLaboreAplicado).toBe(10500);
    expect(res.regime.anexoSimples).toBe('III');
    expect(res.regime.retiradaTotalSociosMensal).toBeCloseTo(14381.35, 1);
    expect(res.regime.resultadoCaixaPosQuitacao!).toBeCloseTo(18435.1, 1);
    expect(res.pontoEquilibrioAlunos).toBe(100);
    expect(res.alunosParaLucroDesejado).toBe(158);
  });

  it('caixa e retorno', () => {
    expect(res.mesPiorCaixa).toBe(9);
    expect(res.primeiroMesNoAzul).toBe(10);
    expect(res.exposicaoMaximaCaixa).toBeCloseTo(364886.66, 0);
    expect(res.capitalTotalRecomendado).toBeCloseTo(507697.91, 0);
    expect(res.paybackSociosOperacao).toBe(33);
    expect(res.paybackSociosAssinatura).toBe(35);
    expect(res.paybackDescontadoOperacao).toBe(39);
    expect(res.tirAnualSocios!).toBeCloseTo(0.3602, 3);
    expect(res.vplProjeto).toBeCloseTo(244224.18, 0);
    expect(res.vplRiscoEmpreendedor).toBeCloseTo(127503.21, 0);
    expect(res.caixaFinalLiquidoSocios).toBeCloseTo(452971.74, 0);
  });

  it('modo demanda-alvo usa a meta de 178 alunos', () => {
    const r = simularProjeto({ ...PADROES_CORE_ONE, modoMaturidade: 'demanda_alvo' });
    expect(r.regime.alunosAtivos).toBe(178);
  });
});
