import { describe, expect, it } from 'vitest';
import { PADROES_CORE_ONE, somarCapexComplementar } from '../Site/dados/padroesCoreOne';
import { simularProjeto } from '../Site/motor';

/**
 * ÚNICO arquivo com números presos aos valores padrão oficiais (PADROES_CORE_ONE).
 * Se um padrão mudar, este teste falha de propósito: atualize-o junto com Contexto.md §6.4.
 * Os demais testes usam a base congelada Testes/fixtures/premissasReferencia.ts e não dependem dos padrões.
 */
describe('Valores vigentes (padrões de 22-12-2026)', () => {
  const res = simularProjeto(PADROES_CORE_ONE);

  it('imóvel e obra: Planta R0 (204 m²) e reforma 70k + 50k com 15% de contingência', () => {
    expect(PADROES_CORE_ONE.areaTerreo).toBe(114);
    expect(PADROES_CORE_ONE.areaPavSuperior).toBe(90);
    expect(PADROES_CORE_ONE.obraTerreo).toBe(70000);
    expect(PADROES_CORE_ONE.obraPavSuperior).toBe(50000);
    expect(PADROES_CORE_ONE.contingenciaObraPct).toBe(15);
  });

  it('equipamentos 95k/22k/30k financiados em 6x a 1,50% a.m. com 30% de entrada', () => {
    expect(PADROES_CORE_ONE.equipMusculacaoAvista).toBe(95000);
    expect(PADROES_CORE_ONE.equipMusculacaoPrazo).toBe(95000);
    expect(PADROES_CORE_ONE.equipPilates).toBe(22000);
    expect(PADROES_CORE_ONE.equipCardioPesos).toBe(30000);
    expect(PADROES_CORE_ONE.modeloEquipamentos).toBe('financiado');
    expect(PADROES_CORE_ONE.financEntradaPct).toBe(30);
    expect(PADROES_CORE_ONE.financTaxaMensal).toBe(1.5);
    expect(PADROES_CORE_ONE.financPrazoMeses).toBe(6);
  });

  it('regras dos sócios: luvas 50k = 50% + 5x, carência 2m, planos R$ 380–500, 3 sócios', () => {
    expect(PADROES_CORE_ONE.aluguelMensal).toBe(16850);
    expect(PADROES_CORE_ONE.condominioIptu).toBe(0);
    expect(PADROES_CORE_ONE.caucaoMeses).toBe(0);
    expect(PADROES_CORE_ONE.luvas).toBe(50000);
    expect(PADROES_CORE_ONE.luvasEntradaPct).toBe(50);
    expect(PADROES_CORE_ONE.luvasParcelas).toBe(5);
    expect(PADROES_CORE_ONE.luvasTaxaMensal).toBe(0);
    expect(PADROES_CORE_ONE.carenciaAluguelMeses).toBe(2);
    expect(PADROES_CORE_ONE.prazoContratoMeses).toBe(60);
    expect(PADROES_CORE_ONE.mesesObra).toBe(2);
    expect(PADROES_CORE_ONE.preco2x).toBe(380);
    expect(PADROES_CORE_ONE.preco3x).toBe(440);
    expect(PADROES_CORE_ONE.preco5x).toBe(500);
    expect(PADROES_CORE_ONE.alunosInauguracao).toBe(30);
    expect(PADROES_CORE_ONE.numSalas).toBe(4);
    expect(PADROES_CORE_ONE.precoHoraSala).toBe(40);
    expect(PADROES_CORE_ONE.ocupacaoSalasPct).toBe(30);
    expect(PADROES_CORE_ONE.taxaRendaFixaAnual).toBe(13.75);
    expect(PADROES_CORE_ONE.taxaDescontoRiscoAnual).toBe(20);
    expect(PADROES_CORE_ONE.numSocios).toBe(3);
    expect(PADROES_CORE_ONE.emprestimoValor).toBe(138000);
  });

  it('CAPEX: complementar R$ 92.000 e abertura R$ 252.100 (obra +15%, CDC 30% e luvas 50% de entrada)', () => {
    expect(somarCapexComplementar(PADROES_CORE_ONE)).toBe(92000);
    // Obra 138.000 + entrada CDC/infra 74.100 + frete/lic 10.000 + pré-op 5.000 + entrada luvas 25.000 = 252.100
    expect(res.capex.capexImediatoAbertura).toBeCloseTo(252100, 2);
  });

  it('OPEX: equipe R$ 17.400, outras despesas R$ 9.300 e fixos maduros = 43.550 + parcelas', () => {
    expect(res.regime.custoEquipeSemProLabore).toBe(17400);
    expect(res.regime.custoOutrasDespesas).toBe(9300);
    expect(res.regime.opexFixoMensal).toBeCloseTo(
      43550 + res.regime.custoEquipMensal + res.regime.custoEmprestimoMensal,
      2
    );
  });

  it('premissas de maturidade (RN-028: 65% = 144 alunos; RN-029: meta 178)', () => {
    expect(PADROES_CORE_ONE.pctOcupacaoMadura).toBe(65);
    expect(PADROES_CORE_ONE.metaDemandaAlunos).toBe(178);
    expect(res.capacidade.lotacaoMaximaAlunos).toBe(222);
    expect(
      Math.round((PADROES_CORE_ONE.metaDemandaAlunos / res.capacidade.lotacaoMaximaAlunos) * 100)
    ).toBe(80);
    expect(res.regime.alunosAtivos).toBe(144);
  });

  it('regime maduro', () => {
    expect(res.regime.receitaBrutaTotal).toBeCloseTo(73616.64, 0);
    expect(res.regime.proLaboreAplicado).toBe(10500);
    expect(res.regime.anexoSimples).toBe('III');
    expect(res.regime.retiradaTotalSociosMensal).toBeCloseTo(14560.41, 1);
    expect(res.regime.resultadoCaixaPosQuitacao!).toBeCloseTo(18614.16, 1);
    expect(res.pontoEquilibrioAlunos).toBe(100);
    expect(res.alunosParaLucroDesejado).toBe(155);
  });

  it('caixa e retorno', () => {
    expect(res.mesPiorCaixa).toBe(9);
    expect(res.primeiroMesNoAzul).toBe(10);
    expect(res.exposicaoMaximaCaixa).toBeCloseTo(364886.66, 0);
    expect(res.capitalTotalRecomendado).toBeCloseTo(507697.91, 0);
    expect(res.paybackSociosOperacao).toBe(33);
    expect(res.paybackSociosAssinatura).toBe(35);
    expect(res.paybackDescontadoOperacao).toBe(38);
    expect(res.tirAnualSocios!).toBeCloseTo(0.3789, 3);
    // VPL dos sócios (com o empréstimo) = "acima da Renda Fixa" da tela e do PDF; o do projeto não tem o empréstimo
    expect(res.vplSocios).toBeCloseTo(246058.98, 0);
    expect(res.rendaFixa.ganhoAcimaRendaFixaHoje).toBeCloseTo(246058.98, 0);
    expect(res.vplProjeto).toBeCloseTo(265279.94, 0);
    expect(res.vplRiscoEmpreendedor).toBeCloseTo(144314.92, 0);
    expect(res.caixaFinalLiquidoSocios).toBeCloseTo(484016.86, 0);
  });

  it('modo demanda-alvo usa a meta de 178 alunos', () => {
    const r = simularProjeto({ ...PADROES_CORE_ONE, modoMaturidade: 'demanda_alvo' });
    expect(r.regime.alunosAtivos).toBe(178);
  });
});
