import { describe, expect, it } from 'vitest';
import { PREMISSAS_REFERENCIA } from './fixtures/premissasReferencia';
import { simularProjeto } from '../Site/motor';
import { calcularVPL } from '../Site/motor/rendaFixa';
import {
  calcularCurvaLucroPorAlunos,
  calcularCurvaLiquidacao,
  compararTresCenarios,
} from '../Site/cenarios/comparador';

/**
 * Revisão de entrega final: confere as contas por caminhos independentes
 * (identidades contábeis), e não apenas valores fixos.
 */
describe('Consistência das contas (revisão final)', () => {
  const res = simularProjeto(PREMISSAS_REFERENCIA);
  const p = res.premissas;
  const r = res.regime;

  it('CAPEX de abertura recalculado item a item', () => {
    const obra = (p.obraTerreo + p.obraPavSuperior) * (1 + p.contingenciaObraPct / 100);
    const total =
      obra +
      res.capex.equipamentosEntradaOuAvista +
      p.freteLicencas +
      p.custosPreOperacionais +
      res.capex.luvasEntradaOuAvista +
      p.caucaoMeses * p.aluguelMensal;
    expect(res.capex.capexImediatoAbertura).toBeCloseTo(total, 6);
    expect(res.capex.capexImediatoAbertura).toBeCloseTo(252100, 2);
  });

  it('capacidade: grade, vagas, física e prática', () => {
    const c = res.capacidade;
    const horas =
      (p.fechaSemana - p.abreSemana) * p.diasUteisMes +
      (p.fechaSabado - p.abreSabado) * p.sabadosMes;
    expect(c.horasAbertasMes).toBe(horas);
    expect(c.vagasBrutasMes).toBe(horas * p.alunosSimultaneos);
    const freq = (p.mix2xPct * 2 + p.mix3xPct * 3 + p.mix5xPct * p.freqPlano5x) / 100;
    const aulasReais = freq * (52 / 12) * (1 - p.taxaFaltasPct / 100);
    expect(c.lotacaoFisicaAlunos).toBe(Math.floor(c.vagasBrutasMes / aulasReais));
    expect(c.lotacaoMaximaAlunos).toBe(
      Math.floor((c.lotacaoFisicaAlunos * p.aproveitamentoGradePct) / 100)
    );
    const ticket = (p.mix2xPct * p.preco2x + p.mix3xPct * p.preco3x + p.mix5xPct * p.preco5x) / 100;
    expect(c.ticketMedioBruto).toBeCloseTo(ticket, 9);
    expect(c.ticketMedioLiquido).toBeCloseTo(ticket * (1 - p.inadimplenciaPct / 100), 9);
  });

  it('regime maduro: receita das salas e do estúdio recalculadas', () => {
    const horasSalas =
      (p.fechaSalasSemana - p.abreSalasSemana) * p.diasUteisMes +
      (p.fechaSalasSabado - p.abreSalasSabado) * p.sabadosMes;
    expect(r.sublocacao.receitaBrutaTotal).toBeCloseTo(
      p.numSalas * horasSalas * (p.ocupacaoSalasPct / 100) * p.precoHoraSala,
      6
    );
    expect(r.receitaBrutaStudio).toBeCloseTo(r.alunosAtivos * res.capacidade.ticketMedioLiquido, 6);
    expect(r.receitaBrutaTotal).toBeCloseTo(
      r.receitaBrutaStudio + r.sublocacao.receitaBrutaTotal,
      6
    );
  });

  it('retirada dos sócios = cascata do gráfico "Para onde vai cada real"', () => {
    const impostos =
      r.impostoStudio +
      r.taxaCartaoStudio +
      r.sublocacao.impostoSalas +
      r.sublocacao.taxaCartaoSalas +
      r.encargosProLaboreMensal;
    const variaveis =
      r.custoVariavelStudio + r.sublocacao.comissaoPlataforma + r.sublocacao.custoVariavelTotal;
    const cascata =
      r.receitaBrutaTotal -
      impostos -
      r.custoImovelTotal -
      r.custoEquipeSemProLabore -
      (r.custoOutrasDespesas + variaveis) -
      r.custoEquipMensal -
      r.custoEmprestimoMensal;
    expect(cascata).toBeCloseTo(r.retiradaTotalSociosMensal, 6);
  });

  it('balanço por unidade: consolidado = retirada; estúdio + salas = consolidado', () => {
    const [st, sa, co] = res.balancoUnidades.unidades;
    expect(co!.resultado).toBeCloseTo(r.retiradaTotalSociosMensal, 6);
    expect(st!.resultado + sa!.resultado).toBeCloseTo(co!.resultado, 6);
    expect(st!.receita + sa!.receita).toBeCloseTo(co!.receita, 6);
  });

  it('Fator R ≥ 28% em todos os meses de operação (Anexo III)', () => {
    expect(res.mesesNoAnexoV).toBe(0);
    for (const l of res.fluxoMensal) {
      if (l.mesOperacao !== null) expect(l.fatorR).toBeGreaterThanOrEqual(0.28);
    }
  });

  it('fluxo mensal: cada linha fecha e os acumulados batem', () => {
    let cumProj = -res.capex.capexImediatoAbertura;
    let cumSoc = -res.capex.capexImediatoAbertura + p.emprestimoValor;
    let min = cumSoc;
    for (const l of res.fluxoMensal) {
      const custos =
        l.impostosETaxas +
        l.aluguelPago +
        l.custosOperacionais +
        l.parcelaEquipamentos +
        l.vrgLeasing +
        l.parcelaLuvas;
      expect(l.custosTotaisComImpostos).toBeCloseTo(custos, 6);
      expect(l.receitaTotal).toBeCloseTo(l.receitaStudio + l.receitaSalas, 6);
      expect(l.resultadoProjeto).toBeCloseTo(l.receitaTotal - l.custosTotaisComImpostos, 6);
      expect(l.resultadoSocios).toBeCloseTo(l.resultadoProjeto - l.parcelaEmprestimo, 6);
      cumProj += l.resultadoProjeto;
      cumSoc += l.resultadoSocios;
      min = Math.min(min, cumSoc);
      expect(l.caixaAcumuladoProjeto).toBeCloseTo(cumProj, 4);
      expect(l.caixaAcumuladoSocios).toBeCloseTo(cumSoc, 4);
    }
    expect(res.exposicaoMaximaCaixa).toBeCloseTo(Math.max(0, -min), 4);
    // Carência: aluguel zero nos 2 primeiros meses; reajuste de 4,5% a cada 12 meses de contrato
    expect(res.fluxoMensal[1]!.aluguelPago).toBe(0);
    expect(res.fluxoMensal[2]!.aluguelPago).toBeCloseTo(p.aluguelMensal, 6);
    expect(res.fluxoMensal[12]!.aluguelPago).toBeCloseTo(p.aluguelMensal * 1.045, 6);
  });

  it('resumo anual = soma dos meses', () => {
    const somaMeses = res.fluxoMensal.reduce((a, l) => a + l.resultadoSocios, 0);
    const somaAnos = res.resumoAnual.reduce((a, y) => a + y.resultadoSocios, 0);
    expect(somaAnos).toBeCloseTo(somaMeses, 4);
    const recMeses = res.fluxoMensal.reduce((a, l) => a + l.receitaTotal, 0);
    expect(res.resumoAnual.reduce((a, y) => a + y.receitaTotal, 0)).toBeCloseTo(recMeses, 4);
  });

  it('payback: acumulado cruza zero exatamente no mês informado', () => {
    const pb = res.paybackSimplesAssinatura;
    expect(pb).not.toBeNull();
    const linhas = res.fluxoMensal;
    expect(linhas[pb! - 1]!.caixaAcumuladoProjeto).toBeGreaterThanOrEqual(0);
    expect(linhas[pb! - 2]!.caixaAcumuladoProjeto).toBeLessThan(0);
    const pbs = res.paybackSociosAssinatura!;
    expect(linhas[pbs - 1]!.caixaAcumuladoSocios).toBeGreaterThanOrEqual(0);
    expect(linhas[pbs - 2]!.caixaAcumuladoSocios).toBeLessThan(0);
  });

  it('TIR zera o VPL e o VPL a 20% a.a. (visão sócios) confere', () => {
    const fluxosProj = [
      -res.capex.capexImediatoAbertura,
      ...res.fluxoMensal.map((l) => l.resultadoProjeto),
    ];
    const fluxosSoc = [
      -res.capex.capexImediatoAbertura + p.emprestimoValor,
      ...res.fluxoMensal.map((l) => l.resultadoSocios),
    ];
    // sem venda, caução ou dívida em aberto no padrão, o fluxo final não muda
    expect(res.valorVendaFinal + res.capex.caucaoValor + res.dividasFinaisEmAberto).toBe(0);
    const im = Math.pow(1.2, 1 / 12) - 1;
    const vpl20Soc = fluxosSoc.reduce((a, f, i) => a + f / Math.pow(1 + im, i), 0);
    expect(res.vplRiscoEmpreendedor).toBeCloseTo(vpl20Soc, 4);
    expect(res.tirAnualProjeto).not.toBeNull();
    expect(Math.abs(calcularVPL(fluxosProj, res.tirAnualProjeto! * 100))).toBeLessThan(1);
    expect(res.tirAnualSocios).not.toBeNull();
    expect(Math.abs(calcularVPL(fluxosSoc, res.tirAnualSocios! * 100))).toBeLessThan(1);
  });

  it('motor mensal reconcilia com o regime maduro (sem reajustes, rampa ou carência)', () => {
    const s = simularProjeto({
      ...PREMISSAS_REFERENCIA,
      ...PREMISSAS_REFERENCIA,
      mesesObra: 0,
      carenciaAluguelMeses: 0,
      mesesRampa: 0,
      mesesRampaSalas: 0,
      reajusteAluguelAnual: 0,
      reajustePrecosAnual: 0,
      reajusteCustosAnual: 0,
      reposicaoEquipAnual: 0,
      churnMensalPct: 0,
      luvasParcelas: 0,
      modeloEquipamentos: 'avista',
      emprestimoValor: 0,
      horizonteMeses: 24,
    });
    // mês 13: janela de 12 meses cheia e estável
    const l = s.fluxoMensal[12]!;
    expect(l.receitaTotal).toBeCloseTo(s.regime.receitaBrutaTotal, 4);
    expect(l.resultadoSocios).toBeCloseTo(s.regime.retiradaTotalSociosMensal, 4);
  });

  it('cenários: pessimista ≤ base ≤ otimista; curva de lucro cresce com alunos', () => {
    const c = compararTresCenarios(PREMISSAS_REFERENCIA);
    expect(c.pessimista.regime.retiradaTotalSociosMensal).toBeLessThan(
      c.base.regime.retiradaTotalSociosMensal
    );
    expect(c.otimista.regime.retiradaTotalSociosMensal).toBeGreaterThan(
      c.base.regime.retiradaTotalSociosMensal
    );
    const curva = calcularCurvaLucroPorAlunos(res);
    for (let i = 1; i < curva.length; i++) {
      expect(curva[i]!.lucro).toBeGreaterThanOrEqual(curva[i - 1]!.lucro - 1e-6);
    }
    const be = res.pontoEquilibrioAlunos!;
    expect(curva.find((pt) => pt.alunos === be)!.lucro).toBeGreaterThanOrEqual(0);
    const antes = curva.filter((pt) => pt.alunos < be).pop();
    if (antes) expect(antes.lucro).toBeLessThan(0);
  });

  it('identidades valem também com financiamento, leasing, empréstimo e custos variáveis', () => {
    const variantes: Array<Partial<typeof PREMISSAS_REFERENCIA>> = [
      {
        modeloEquipamentos: 'financiado',
        emprestimoValor: 100000,
        custoVariavelAluno: 15,
        cacAluno: 80,
      },
      {
        modeloEquipamentos: 'leasing',
        comissaoPlataformaSalasPct: 10,
        custoVariavelHoraSala: 5,
        caucaoMeses: 3,
      },
      {
        modoCrescimento: 'captacao',
        pctAlunosAgregadores: 20,
        taxaMatricula: 100,
        multiploVendaNegocio: 2,
      },
      {
        luvasParcelas: 12,
        luvasEntradaPct: 20,
        luvasTaxaMensal: 1.5,
        luvasInicioParcelas: 'abertura',
        emprestimoValor: 50000,
      },
    ];
    for (const v of variantes) {
      const s = simularProjeto({ ...PREMISSAS_REFERENCIA, ...v });
      const g = s.regime;
      const impostos =
        g.impostoStudio +
        g.taxaCartaoStudio +
        g.sublocacao.impostoSalas +
        g.sublocacao.taxaCartaoSalas +
        g.encargosProLaboreMensal;
      const variaveis =
        g.custoVariavelStudio + g.sublocacao.comissaoPlataforma + g.sublocacao.custoVariavelTotal;
      expect(
        g.receitaBrutaTotal -
          impostos -
          g.custoImovelTotal -
          g.custoEquipeSemProLabore -
          (g.custoOutrasDespesas + variaveis) -
          g.custoEquipMensal -
          g.custoEmprestimoMensal
      ).toBeCloseTo(g.retiradaTotalSociosMensal, 6);
      expect(s.balancoUnidades.unidades[2]!.resultado).toBeCloseTo(g.retiradaTotalSociosMensal, 6);
      let cum = -s.capex.capexImediatoAbertura + s.premissas.emprestimoValor;
      for (const l of s.fluxoMensal) {
        expect(l.resultadoProjeto).toBeCloseTo(l.receitaTotal - l.custosTotaisComImpostos, 6);
        cum += l.resultadoSocios;
        expect(l.caixaAcumuladoSocios).toBeCloseTo(cum, 4);
      }
      expect(Number.isFinite(s.vplProjeto)).toBe(true);
    }
  });

  it('liquidação: resultado se fechar = caixa + revenda + caução − multa − dívidas', () => {
    for (const pt of calcularCurvaLiquidacao(res)) {
      expect(pt.resultadoSeFechar).toBeCloseTo(
        pt.caixaAcumulado +
          pt.revendaEquipamentos +
          pt.caucaoDevolvida -
          pt.multaContrato -
          pt.dividasEmAberto,
        6
      );
      expect(pt.caixaAcumulado).toBeCloseTo(res.fluxoMensal[pt.mes - 1]!.caixaAcumuladoSocios, 6);
    }
  });
});
