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
    expect(res.regime.retiradaTotalSociosMensal).toBeCloseTo(11197.23, 1);
    expect(res.regime.resultadoCaixaPosQuitacao!).toBeCloseTo(18435.1, 1);
    expect(res.pontoEquilibrioAlunos).toBe(109);
    expect(res.alunosParaLucroDesejado).toBe(169);
  });

  it('caixa e retorno', () => {
    expect(res.mesPiorCaixa).toBe(10);
    expect(res.primeiroMesNoAzul).toBe(11);
    expect(res.exposicaoMaximaCaixa).toBeCloseTo(271761.35, 0);
    expect(res.capitalTotalRecomendado).toBeCloseTo(424124.95, 0);
    expect(res.paybackSociosOperacao).toBe(32);
    expect(res.paybackSociosAssinatura).toBe(34);
    expect(res.paybackDescontadoOperacao).toBe(38);
    expect(res.tirAnualSocios!).toBeCloseTo(0.4009, 3);
    expect(res.vplProjeto).toBeCloseTo(235215.3, 0);
    expect(res.vplRiscoEmpreendedor).toBeCloseTo(130726.71, 0);
    expect(res.caixaFinalLiquidoSocios).toBeCloseTo(416471.7, 0);
  });

  it('modo demanda-alvo usa a meta de 178 alunos', () => {
    const r = simularProjeto({ ...PADROES_CORE_ONE, modoMaturidade: 'demanda_alvo' });
    expect(r.regime.alunosAtivos).toBe(178);
  });
});
