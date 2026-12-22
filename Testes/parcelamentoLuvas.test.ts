import { describe, expect, it } from 'vitest';
import { PREMISSAS_REFERENCIA } from './fixtures/premissasReferencia';
import { normalizarPremissas } from '../Site/dados/schemaPremissas';
import type { Premissas } from '../Site/dados/tipos';
import { simularProjeto } from '../Site/motor';
import {
  calcularPMT,
  calcularSaldoDevedorLuvasNoMes,
  calcularSaldoDevedorPrice,
  resumirParcelamentoEquip,
  resumirParcelamentoLuvas,
} from '../Site/motor/capexFinanciamento';
import { calcularCurvaLiquidacao } from '../Site/cenarios/comparador';

/** v3.0.0 — parcelamento das luvas (RN-026), testado sobre base à vista explícita. */
const BASE_AVISTA: Premissas = {
  ...PREMISSAS_REFERENCIA,
  luvas: 70000,
  luvasParcelas: 0,
  luvasEntradaPct: 0,
  luvasTaxaMensal: 0,
  luvasInicioParcelas: 'assinatura',
  carenciaAluguelMeses: 3,
  obraTerreo: 55000,
  obraPavSuperior: 65000,
  equipMusculacaoAvista: 74527.2,
  equipMusculacaoPrazo: 84690,
  equipPilates: 24000,
  equipCardioPesos: 46000,
  equipMobiliarioMacas: 14200,
  equipTiAcesso: 7000,
  modeloEquipamentos: 'avista',
  emprestimoValor: 0,
  emprestimoTaxaMensal: 1.8,
  emprestimoPrazoMeses: 36,
};
const sim = (v: Partial<Premissas>) => simularProjeto({ ...BASE_AVISTA, ...v });

describe('Parcelamento das luvas (v3.0)', () => {
  const base = simularProjeto(BASE_AVISTA);

  it('base à vista: números da v2.4.0 fecham', () => {
    expect(base.premissas.luvasParcelas).toBe(0);
    expect(base.capex.luvasEntradaOuAvista).toBe(70000);
    expect(base.capex.luvasParcelado).toBe(0);
    expect(base.capex.capexImediatoAbertura).toBeCloseTo(388727.2, 2);
    expect(base.fluxoMensal.every((l) => l.parcelaLuvas === 0)).toBe(true);
    expect(base.capex.jurosMediosMensaisLuvas).toBe(0);
  });

  it('entrada, juros e início só valem com parcelas > 0', () => {
    const s = sim({ luvasEntradaPct: 50, luvasTaxaMensal: 2, luvasInicioParcelas: 'abertura' });
    expect(s.capex.capexImediatoAbertura).toBeCloseTo(388727.2, 2);
    expect(s.vplProjeto).toBeCloseTo(base.vplProjeto, 6);
  });

  it('10x sem juros na assinatura: parcelas iguais nos meses 1 a 10', () => {
    const s = sim({ luvasParcelas: 10 });
    expect(s.capex.capexImediatoAbertura).toBeCloseTo(388727.2 - 70000, 2);
    expect(s.capex.parcelaLuvasMensal).toBeCloseTo(7000, 6);
    const parcelas = s.fluxoMensal.map((l) => l.parcelaLuvas);
    expect(parcelas.slice(0, 10).every((v) => Math.abs(v - 7000) < 1e-6)).toBe(true);
    expect(parcelas.slice(10).every((v) => v === 0)).toBe(true);
    // Meses de obra também pagam a parcela
    expect(s.fluxoMensal[0]!.custosTotaisComImpostos).toBeCloseTo(7000, 6);
    // Sem juros: o caixa final é igual ao à vista e a amortização contábil é a mesma
    expect(s.caixaFinalLiquidoSocios).toBeCloseTo(base.caixaFinalLiquidoSocios, 4);
    expect(s.capex.amortizacaoMensalLuvas).toBeCloseTo(base.capex.amortizacaoMensalLuvas, 6);
    expect(s.regime.lucroContabilMensal).toBeCloseTo(base.regime.lucroContabilMensal, 6);
    // Pagar depois melhora o VPL e não aumenta a exposição máxima
    expect(s.vplProjeto).toBeGreaterThan(base.vplProjeto);
    expect(s.exposicaoMaximaCaixa).toBeLessThanOrEqual(base.exposicaoMaximaCaixa + 1e-6);
  });

  it('entrada + juros + início na abertura: Price, mês certo e juros na DRE', () => {
    const s = sim({
      luvasParcelas: 12,
      luvasEntradaPct: 30,
      luvasTaxaMensal: 1.5,
      luvasInicioParcelas: 'abertura',
    });
    const financiado = 70000 * 0.7;
    const pmt = calcularPMT(financiado, 0.015, 12);
    expect(s.capex.luvasEntradaOuAvista).toBeCloseTo(21000, 6);
    expect(s.capex.luvasParcelado).toBeCloseTo(financiado, 6);
    expect(s.capex.parcelaLuvasMensal).toBeCloseTo(pmt, 6);
    expect(s.capex.mesPrimeiraParcelaLuvas).toBe(PREMISSAS_REFERENCIA.mesesObra + 1);
    const ini = PREMISSAS_REFERENCIA.mesesObra; // índice do 1º mês de operação
    expect(s.fluxoMensal.slice(0, ini).every((l) => l.parcelaLuvas === 0)).toBe(true);
    expect(s.fluxoMensal[ini]!.parcelaLuvas).toBeCloseTo(pmt, 6);
    expect(s.fluxoMensal[ini + 11]!.parcelaLuvas).toBeCloseTo(pmt, 6);
    expect(s.fluxoMensal[ini + 12]!.parcelaLuvas).toBe(0);
    const totalPago = s.fluxoMensal.reduce((a, l) => a + l.parcelaLuvas, 0);
    expect(totalPago).toBeCloseTo(pmt * 12, 4);
    const juros = pmt * 12 - financiado;
    expect(s.capex.jurosMediosMensaisLuvas).toBeCloseTo(juros / 12, 6);
    // Competência: no mês maduro (contrato 14 = 2 de obra + 12 de rampa) incorre só o juro da última parcela
    expect(s.regime.mesReferenciaMaduro).toBe(14);
    const jurosUltima = (pmt / 1.015) * 0.015; // saldo antes da última parcela = PMT/(1+i)
    expect(s.regime.jurosFinanceirosMesMaduro).toBeCloseTo(jurosUltima, 6);
    expect(s.regime.lucroContabilMensal).toBeCloseTo(
      base.regime.lucroContabilMensal - jurosUltima,
      6
    );
    // Caixa final: à vista − juros pagos
    expect(s.caixaFinalLiquidoSocios).toBeCloseTo(base.caixaFinalLiquidoSocios - juros, 4);
    // Quitado dentro do horizonte
    expect(s.dividasFinaisEmAberto).toBe(0);
  });

  it('parcelas além do horizonte: saldo devedor sai no mês final e na liquidação', () => {
    const s = sim({ luvasParcelas: 60, luvasInicioParcelas: 'abertura' });
    const saldo = calcularSaldoDevedorLuvasNoMes(s.premissas, s.capex, s.premissas.horizonteMeses);
    expect(saldo).toBeCloseTo((70000 / 60) * PREMISSAS_REFERENCIA.mesesObra, 4);
    expect(s.dividasFinaisEmAberto).toBeCloseTo(saldo, 4);
    // Sem juros: pagar o saldo no fim deixa o caixa final igual ao à vista
    expect(s.caixaFinalLiquidoSocios).toBeCloseTo(base.caixaFinalLiquidoSocios, 4);
    const pt = calcularCurvaLiquidacao(s).find((x) => x.mes === 12)!;
    expect(pt.dividasEmAberto).toBeCloseTo(
      70000 - (70000 / 60) * (12 - PREMISSAS_REFERENCIA.mesesObra),
      4
    );
  });

  it('normalização: limites e opções válidas', () => {
    const n = normalizarPremissas({
      luvasParcelas: 7.6,
      luvasEntradaPct: 150,
      luvasInicioParcelas: 'xyz',
    });
    expect(n.luvasParcelas).toBe(8);
    expect(n.luvasEntradaPct).toBe(100);
    expect(n.luvasInicioParcelas).toBe('assinatura');
    // 100% de entrada = à vista
    const s = sim({ luvasParcelas: 10, luvasEntradaPct: 100 });
    expect(s.capex.capexImediatoAbertura).toBeCloseTo(388727.2, 2);
    expect(s.fluxoMensal.every((l) => l.parcelaLuvas === 0)).toBe(true);
  });

  it('valor final: luvas = entrada + parcelas; à vista = preço', () => {
    expect(resumirParcelamentoLuvas(base.premissas, base.capex)).toMatchObject({
      ativo: false,
      valorFinal: 70000,
    });
    const s = sim({ luvasParcelas: 12, luvasEntradaPct: 30, luvasTaxaMensal: 1.5 });
    const r = resumirParcelamentoLuvas(s.premissas, s.capex);
    const pmt = calcularPMT(49000, 0.015, 12);
    expect(r.entrada).toBeCloseTo(21000, 6);
    expect(r.valorFinal).toBeCloseTo(21000 + 12 * pmt, 6);
    expect(r.juros).toBeCloseTo(12 * pmt - 49000, 6);
    expect(r.acrescimoSobreAVista).toBeCloseTo(r.juros, 6);
    // o valor final é exatamente o que sai do caixa pelas luvas
    const pagoNoFluxo =
      s.capex.luvasEntradaOuAvista + s.fluxoMensal.reduce((a, l) => a + l.parcelaLuvas, 0);
    expect(pagoNoFluxo).toBeCloseTo(r.valorFinal, 4);
  });

  it('valor final: equipamentos no CDC (com juros usa preço à vista; sem juros, tabela a prazo)', () => {
    expect(resumirParcelamentoEquip(base.premissas, base.capex).ativo).toBe(false);
    const p = BASE_AVISTA;
    const aVista = p.equipMusculacaoAvista + p.equipPilates + p.equipCardioPesos;
    const s = sim({ modeloEquipamentos: 'financiado' });
    const r = resumirParcelamentoEquip(s.premissas, s.capex);
    expect(r.ativo).toBe(true);
    expect(r.valorAVista).toBeCloseTo(aVista, 6);
    expect(r.entrada).toBeCloseTo(aVista * (p.financEntradaPct / 100), 6);
    const pmt = calcularPMT(
      aVista * (1 - p.financEntradaPct / 100),
      p.financTaxaMensal / 100,
      p.financPrazoMeses
    );
    expect(r.valorFinal).toBeCloseTo(r.entrada + p.financPrazoMeses * pmt, 4);
    const s0 = sim({ modeloEquipamentos: 'financiado', financTaxaMensal: 0 });
    const r0 = resumirParcelamentoEquip(s0.premissas, s0.capex);
    const prazo = p.equipMusculacaoPrazo + p.equipPilates + p.equipCardioPesos;
    expect(r0.valorFinal).toBeCloseTo(prazo, 4);
    expect(r0.juros).toBeCloseTo(0, 6);
    expect(r0.acrescimoSobreAVista).toBeCloseTo(prazo - aVista, 4);
  });

  it('DRE madura: juros por competência no mês de referência (luvas, empréstimo e CDC)', () => {
    // Luvas quitadas antes da maturidade não pesam no lucro maduro
    const l = sim({ luvasParcelas: 10, luvasTaxaMensal: 2 });
    expect(l.regime.jurosFinanceirosMesMaduro).toBe(0);
    expect(l.regime.lucroContabilMensal).toBeCloseTo(base.regime.lucroContabilMensal, 6);
    // Empréstimo de 100 mil, 3 de carência, 36x a 1,8%: mês 14 = 11 parcelas pagas
    const e = sim({ emprestimoValor: 100000 });
    const saldo = calcularSaldoDevedorPrice(100000, 0.018, 36, 14 - 3 - 1);
    expect(e.regime.jurosFinanceirosMesMaduro).toBeCloseTo(saldo * 0.018, 6);
    expect(e.regime.lucroContabilMensal).toBeCloseTo(
      base.regime.lucroContabilMensal - saldo * 0.018,
      6
    );
    // CDC: a parcela sai do caixa maduro, mas só os juros do mês 12 de operação são despesa
    const f = sim({ modeloEquipamentos: 'financiado' });
    const p = f.premissas;
    const jurosCdc =
      calcularSaldoDevedorPrice(
        f.capex.equipamentosFinanciado,
        p.financTaxaMensal / 100,
        p.financPrazoMeses,
        11
      ) *
      (p.financTaxaMensal / 100);
    expect(f.regime.jurosFinanceirosMesMaduro).toBeCloseTo(jurosCdc, 6);
    expect(f.regime.lucroContabilMensal).toBeCloseTo(
      f.regime.resultadoCaixaMensal -
        f.capex.depreciacaoMensalTotal -
        f.capex.amortizacaoMensalLuvas -
        f.capex.amortizacaoMensalPreOp +
        f.regime.custoEquipMensal -
        jurosCdc,
      6
    );
  });

  it('rampa: 1º mês de operação = alunos da inauguração; meta no mês da rampa', () => {
    const ops = base.fluxoMensal.filter((x) => x.mesOperacao !== null);
    expect(ops[0]!.alunos).toBe(PREMISSAS_REFERENCIA.alunosInauguracao);
    expect(ops[PREMISSAS_REFERENCIA.mesesRampa - 1]!.alunos).toBe(base.regime.alunosAtivos);
    expect(ops[PREMISSAS_REFERENCIA.mesesRampa - 2]!.alunos).toBeLessThan(base.regime.alunosAtivos);
  });
});
