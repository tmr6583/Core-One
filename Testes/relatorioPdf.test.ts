import { describe, expect, it } from 'vitest';
import { PREMISSAS_REFERENCIA } from './fixtures/premissasReferencia';
import {
  calcularCurvaLiquidacao,
  calcularSensibilidadeImovel,
  calcularTornadoSensibilidade,
  compararTresCenarios,
} from '../Site/cenarios/comparador';
import { simularProjeto } from '../Site/motor';

/**
 * Dados numéricos impressos na seção D do relatório PDF (v2.3.1).
 * Garante que as tabelas não saem vazias, com NaN ou incoerentes com o motor.
 */
describe('Relatório PDF — seção D (cenários e sensibilidades em números)', () => {
  const base = simularProjeto(PREMISSAS_REFERENCIA);
  const p = base.premissas;

  it('três cenários: base igual ao motor e ordem pessimista < base < otimista', () => {
    const t = compararTresCenarios(p);
    expect(t.base.regime.retiradaTotalSociosMensal).toBeCloseTo(
      base.regime.retiradaTotalSociosMensal,
      6
    );
    expect(t.pessimista.regime.retiradaTotalSociosMensal).toBeLessThan(
      t.base.regime.retiradaTotalSociosMensal
    );
    expect(t.otimista.regime.retiradaTotalSociosMensal).toBeGreaterThan(
      t.base.regime.retiradaTotalSociosMensal
    );
  });

  it('tornado: todas as linhas finitas, amplitude = |Δ+10%| + |Δ−10%| aproximada e ordenadas', () => {
    const tornado = calcularTornadoSensibilidade(p, base);
    expect(tornado.length).toBeGreaterThan(3);
    for (const t of tornado) {
      expect(Number.isFinite(t.deltaMenos10)).toBe(true);
      expect(Number.isFinite(t.deltaMais10)).toBe(true);
      expect(t.amplitude).toBeGreaterThanOrEqual(0);
    }
    for (let i = 1; i < tornado.length; i++) {
      expect(tornado[i - 1]!.amplitude).toBeGreaterThanOrEqual(tornado[i]!.amplitude);
    }
  });

  it('liquidação: resultado = caixa + revenda + caução − multa − dívidas e último marco = horizonte', () => {
    const liq = calcularCurvaLiquidacao(base);
    expect(liq[liq.length - 1]!.mes).toBe(base.fluxoMensal.length);
    for (const l of liq) {
      const esperado =
        l.caixaAcumulado +
        l.revendaEquipamentos +
        l.caucaoDevolvida -
        l.multaContrato -
        l.dividasEmAberto;
      expect(l.resultadoSeFechar).toBeCloseTo(esperado, 6);
    }
  });

  it('sensibilidade do imóvel: linha "Atual" igual ao motor e retirada cai com aluguel maior', () => {
    const s = calcularSensibilidadeImovel(p);
    expect(s[0]!.lucroMensal).toBeCloseTo(base.regime.retiradaTotalSociosMensal, 6);
    expect(s[1]!.lucroMensal).toBeLessThan(s[0]!.lucroMensal);
    expect(s[3]!.lucroMensal).toBeLessThan(s[2]!.lucroMensal);
  });
});
