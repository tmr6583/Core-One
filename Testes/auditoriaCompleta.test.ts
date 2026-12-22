import { describe, expect, it } from 'vitest';
import {
  calcularCurvaLiquidacao,
  calcularCurvaLucroPorAlunos,
  calcularCurvaOcupacaoSalas,
  calcularMatrizAlunosPreco,
  calcularSensibilidadeImovel,
  compararModalidadesEquipamentos,
  compararTresCenarios,
} from '../Site/cenarios/comparador';
import { gerarTendenciasResumidas, gerarVeredito } from '../Site/cenarios/geradorTendencias';
import { PREMISSAS_REFERENCIA } from './fixtures/premissasReferencia';
import { simularProjeto } from '../Site/motor';

describe('Auditoria Financeira Minuciosa v2.3.0 — Conferência Manual e Contábil', () => {
  it('confere manualmente todos os números do cenário oficial v2.3.0 (Lista Calibrada RJ 2026)', () => {
    // Conferência manual feita com maturidade em 75% (RN-019) e base à vista pré-22/12/2026.
    const res = simularProjeto({
      ...PREMISSAS_REFERENCIA,
      ...PREMISSAS_REFERENCIA,
      pctOcupacaoMadura: 75,
      luvas: 70000,
      luvasParcelas: 0,
      equipMusculacaoAvista: 74527.2,
      equipMusculacaoPrazo: 84690,
      equipPilates: 24000,
      equipCardioPesos: 46000,
      equipMobiliarioMacas: 14200,
      equipTiAcesso: 7000,
      modeloEquipamentos: 'avista',
      emprestimoValor: 0,
    });

    // 1. Horas abertas estúdio (293h) = mesma grade das salas (293h) desde v2.3.3:
    expect(res.capacidade.horasAbertasMes).toBe(293);
    expect(res.capacidade.horasDisponiveisPorSala).toBe(293);
    expect(res.capacidade.vagasBrutasMes).toBe(293 * 14); // 4.102 vagas-treino/mês

    // 2. Frequência e aulas c/ 8% de faltas não repostas:
    expect(res.capacidade.freqSemanalMedia).toBeCloseTo(2.775, 6);
    expect(res.capacidade.aulasContratadasMes).toBeCloseTo(12.025, 6);
    expect(res.capacidade.aulasReaisMes).toBeCloseTo(12.025 * 0.92, 6);

    // 3. Lotação máxima (222) e maturidade a 75% (167 alunos):
    const lotEsperada = Math.floor((4102 / (12.025 * 0.92)) * 0.6); // 222 alunos
    expect(res.capacidade.lotacaoMaximaAlunos).toBe(222);
    expect(res.capacidade.lotacaoMaximaAlunos).toBe(lotEsperada);
    expect(res.capacidade.alunosMadurosAlvo).toBe(167);

    // 4. Ticket médio bruto (380/440/500 = R$ 422,00) e líquido (2% inadimplência = R$ 413,56):
    const ticketBruto = 0.45 * 380 + 0.4 * 440 + 0.15 * 500;
    expect(ticketBruto).toBeCloseTo(422, 6);
    expect(res.capacidade.ticketMedioBruto).toBeCloseTo(422, 6);
    expect(res.capacidade.ticketMedioLiquido).toBeCloseTo(422 * 0.98, 6);

    // 5. Sublocação (4 salas, 293h, 30% ocupação, R$ 40/h = R$ 14.064,00):
    expect(res.regime.sublocacao.horasVendidasPorSala).toBeCloseTo(293 * 0.3, 6);
    expect(res.regime.sublocacao.receitaBrutaTotal).toBeCloseTo(14064, 6);

    // 6. Receita total madura (R$ 69.064,52 + R$ 14.064 = R$ 83.128,52):
    expect(res.regime.receitaBrutaTotal).toBeCloseTo(167 * 422 * 0.98 + 14064, 4);

    // 7. CAPEX de abertura (R$ 388.727,20), aluguel/m² e VPL a 20% positivo:
    expect(res.capex.capexImediatoAbertura).toBeCloseTo(388727.2, 2);
    expect(res.aluguelPorM2).toBeCloseTo(16850 / 204, 4);
    expect(res.vplProjeto).toBeGreaterThan(240000);
    expect(res.vplRiscoEmpreendedor).toBeGreaterThan(100000);

    // 8. Desacoplamento real: ampliar horário do estúdio p/ 6h–21h NÃO altera receita das salas!
    const estendido = simularProjeto({ ...PREMISSAS_REFERENCIA, abreSemana: 6, fechaSemana: 21 });
    expect(estendido.regime.sublocacao.receitaBrutaTotal).toBeCloseTo(
      res.regime.sublocacao.receitaBrutaTotal,
      6
    );

    // 9. Modo demanda_alvo: ampliar horário NÃO multiplica alunos na maturidade!
    const porDemanda = simularProjeto({
      ...PREMISSAS_REFERENCIA,
      ...PREMISSAS_REFERENCIA,
      modoMaturidade: 'demanda_alvo',
      metaDemandaAlunos: 167,
      abreSemana: 6,
      fechaSemana: 21,
    });
    expect(porDemanda.regime.alunosAtivos).toBe(167);

    // 10. Veredito e tendências consistentes
    const veredito = gerarVeredito(res);
    const tendencias = gerarTendenciasResumidas(res);
    expect(veredito.status).toBe('viavel');
    expect(tendencias.length).toBe(5);
  });

  it('matriz alunos × preço mantém exatidão mesmo quando equilíbrio ultrapassa a lotação', () => {
    const caro = { ...PREMISSAS_REFERENCIA, aluguelMensal: 85000 };
    const resCaro = simularProjeto(caro);
    expect(resCaro.pontoEquilibrioAlunos).toBeGreaterThan(resCaro.capacidade.lotacaoMaximaAlunos);

    const matriz = calcularMatrizAlunosPreco(caro, resCaro);
    const linhaBE = matriz.linhas.find((l) => l.ehEquilibrio);
    if (linhaBE) {
      const idxAtual = matriz.fatoresPreco.indexOf(1);
      expect(linhaBE.lucros[idxAtual]!).toBeGreaterThanOrEqual(-1e-6);
    }
  });

  it('comparativo de modalidades, 3 cenários, liquidação e sensibilidade imóvel fecham sem discrepâncias', () => {
    const res = simularProjeto(PREMISSAS_REFERENCIA);
    const mods = compararModalidadesEquipamentos(PREMISSAS_REFERENCIA);
    expect(mods).toHaveLength(3);
    expect(
      mods.find((m) => m.modelo === 'financiado')!.resultado.regime.retiradaTotalSociosMensal
    ).toBeCloseTo(res.regime.retiradaTotalSociosMensal, 6);

    const cen = compararTresCenarios(PREMISSAS_REFERENCIA);
    expect(cen.otimista.regime.retiradaTotalSociosMensal).toBeGreaterThan(
      cen.base.regime.retiradaTotalSociosMensal
    );
    expect(cen.base.regime.retiradaTotalSociosMensal).toBeGreaterThan(
      cen.pessimista.regime.retiradaTotalSociosMensal
    );

    const curvaAlunos = calcularCurvaLucroPorAlunos(res);
    const ptMaduro = curvaAlunos.find((pt) => pt.alunos === Math.round(res.regime.alunosAtivos));
    expect(ptMaduro?.lucro).toBeCloseTo(res.regime.retiradaTotalSociosMensal, 2);

    const curvaSalas = calcularCurvaOcupacaoSalas(PREMISSAS_REFERENCIA);
    const pt30 = curvaSalas.find((pt) => pt.ocupacaoPct === 30)!;
    expect(pt30.lucroMensal).toBeCloseTo(res.regime.retiradaTotalSociosMensal, 2);

    const liq = calcularCurvaLiquidacao(res);
    const ultimoLiq = liq[liq.length - 1]!;
    expect(ultimoLiq.resultadoSeFechar).toBeCloseTo(
      res.caixaFinalLiquidoSocios + ultimoLiq.revendaEquipamentos,
      2
    );

    const sens = calcularSensibilidadeImovel(PREMISSAS_REFERENCIA);
    expect(sens[0]!.lucroMensal).toBeCloseTo(res.regime.retiradaTotalSociosMensal, 2);
  });

  it('conciliação contábil pós-v2.3.0: luvas + pré-op (CPC 04), inadimplência, agregadores, VPL líquido e payback com empréstimo', () => {
    const baseAvista = {
      ...PREMISSAS_REFERENCIA,
      luvas: 70000,
      luvasParcelas: 0,
      modeloEquipamentos: 'avista' as const,
      emprestimoValor: 0,
    };
    const res = simularProjeto(baseAvista);

    expect(res.capex.amortizacaoMensalLuvas).toBeCloseTo(70000 / 60, 4);
    expect(res.capex.amortizacaoMensalPreOp).toBeCloseTo(5000 / 60, 4);
    expect(res.regime.lucroContabilMensal).toBeCloseTo(
      res.regime.resultadoCaixaMensal -
        res.capex.depreciacaoMensalTotal -
        res.capex.amortizacaoMensalLuvas -
        res.capex.amortizacaoMensalPreOp,
      4
    );

    expect(res.regime.receitaPlanosContratada - res.regime.perdaInadimplenciaStudio).toBeCloseTo(
      res.regime.receitaPlanos,
      4
    );

    // Teste de agregadores (Wellhub/TotalPass) e alerta de cobertura técnica
    const comAgreg = simularProjeto({
      ...PREMISSAS_REFERENCIA,
      pctAlunosAgregadores: 20,
      repasseCheckinAgregador: 25,
    });
    expect(comAgreg.regime.receitaAgregadores).toBeGreaterThan(0);

    const semEquipe = simularProjeto({
      ...PREMISSAS_REFERENCIA,
      qtdResponsaveis: 1,
      qtdHoristasPico: 0,
    });
    expect(semEquipe.alertas.some((a) => /Equipe técnica não cobre/.test(a.titulo))).toBe(true);

    // Consistência VPL vs. ganho Renda Fixa hoje
    expect(res.vplProjeto).toBeCloseTo(res.rendaFixa.ganhoAcimaRendaFixaHoje, 0);

    // Payback dos sócios com empréstimo
    const comEmp = simularProjeto({ ...PREMISSAS_REFERENCIA, emprestimoValor: 150000 });
    expect(comEmp.paybackSociosAssinatura).not.toBeNull();
    const mRet = comEmp.paybackSociosAssinatura!;
    expect(comEmp.fluxoMensal[mRet - 1]!.caixaAcumuladoSocios).toBeGreaterThanOrEqual(0);
    expect(comEmp.fluxoMensal[mRet - 2]!.caixaAcumuladoSocios).toBeLessThan(0);

    // Fechamento econômico completo com financiamento, outra renda PF e outrasDespesas > 0
    const misto = simularProjeto({
      ...PREMISSAS_REFERENCIA,
      ...PREMISSAS_REFERENCIA,
      modeloEquipamentos: 'financiado',
      sociosComOutraRendaPF: true,
      outrasDespesas: 1200,
    });
    expect(misto.balancoUnidades.unidades[2].resultado).toBeCloseTo(
      misto.regime.retiradaTotalSociosMensal,
      4
    );

    // Cobertura integral de custos em gerarCenarioExtremo (-1 = pessimista sobe custos)
    const cenMisto = compararTresCenarios({ ...PREMISSAS_REFERENCIA, outrasDespesas: 1000 });
    expect(cenMisto.pessimista.premissas.sistemaGestaoAcesso).toBeGreaterThan(
      PREMISSAS_REFERENCIA.sistemaGestaoAcesso
    );
    expect(cenMisto.pessimista.premissas.contabilidadeMensal).toBeGreaterThan(
      PREMISSAS_REFERENCIA.contabilidadeMensal
    );
    expect(cenMisto.pessimista.premissas.seguroTaxasMensal).toBeGreaterThan(
      PREMISSAS_REFERENCIA.seguroTaxasMensal
    );
    expect(cenMisto.pessimista.premissas.outrasDespesas).toBeGreaterThan(1000);

    // Coerência entre vplProjeto >= 0 e paybackDescontadoOperacao quando há saída/venda no mês H
    const comVenda = simularProjeto({
      ...PREMISSAS_REFERENCIA,
      ...PREMISSAS_REFERENCIA,
      aluguelMensal: 31000,
      multiploVendaNegocio: 3,
    });
    if (comVenda.vplProjeto >= 0) {
      expect(comVenda.paybackDescontadoOperacao).not.toBeNull();
    }
  });
});
