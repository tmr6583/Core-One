import { describe, expect, it } from 'vitest';
import { PREMISSAS_REFERENCIA } from './fixtures/premissasReferencia';
import type { Premissas } from '../Site/dados/tipos';
import { simularProjeto } from '../Site/motor';
import { resumirParcelamentoEquip } from '../Site/motor/capexFinanciamento';
import {
  calcularCurvaLiquidacao,
  gerarCenarioExtremo,
  PRESETS_RAPIDOS,
} from '../Site/cenarios/comparador';
import { gerarTendenciasResumidas } from '../Site/cenarios/geradorTendencias';
import { brl, brlCurto } from '../Site/ui/formatadores';

/** v3.0.0 — correções da revisão geral de 05-12-2026. */
const sim = (v: Partial<Premissas>) => simularProjeto({ ...PREMISSAS_REFERENCIA, ...v });

describe('Revisão v3.1 — liquidação mês a mês', () => {
  it('curva completa cobre 1..H e contém o pior mês, que pode cair entre os marcos', () => {
    const res = simularProjeto(PREMISSAS_REFERENCIA);
    const mensal = calcularCurvaLiquidacao(res, { todosOsMeses: true });
    expect(mensal.map((x) => x.mes)).toEqual(res.fluxoMensal.map((l) => l.mesContrato));
    const marcos = calcularCurvaLiquidacao(res);
    for (const m of marcos) {
      expect(mensal[m.mes - 1]!.resultadoSeFechar).toBeCloseTo(m.resultadoSeFechar, 6);
    }
    const piorMensal = Math.min(...mensal.map((x) => x.resultadoSeFechar));
    expect(piorMensal).toBeLessThanOrEqual(Math.min(...marcos.map((x) => x.resultadoSeFechar)));
  });
});

describe('Revisão v3.0 — correções', () => {
  it('preset "água inclusa" reduz R$ 850 do valor atual', () => {
    const preset = PRESETS_RAPIDOS.find((x) => x.id === 'agua-no-pacote')!;
    const p = { ...PREMISSAS_REFERENCIA, energiaAguaInternet: 4000 };
    expect(preset.aplicar(p, simularProjeto(p)).energiaAguaInternet).toBe(3150);
  });

  it('cenários extremos aceitam 0 novos alunos/mês', () => {
    const p = { ...PREMISSAS_REFERENCIA, novosAlunosMes: 0 };
    expect(gerarCenarioExtremo(p, -1).novosAlunosMes).toBe(0);
    expect(gerarCenarioExtremo(p, 1).novosAlunosMes).toBe(0);
  });

  it('salas com contrato mensal seguem a rampa das salas', () => {
    const s = sim({ salasContratoMensal: 2, valorContratoMensalSala: 2000 });
    const ops = s.fluxoMensal.filter((l) => l.mesOperacao !== null);
    const rampa = PREMISSAS_REFERENCIA.mesesRampaSalas;
    const semHoras = sim({ salasContratoMensal: 4, valorContratoMensalSala: 2000 });
    const opsC = semHoras.fluxoMensal.filter((l) => l.mesOperacao !== null);
    expect(opsC[0]!.receitaSalas).toBeCloseTo(4 * 2000 * (1 / rampa), 6);
    expect(opsC[rampa - 1]!.receitaSalas).toBeCloseTo(4 * 2000, 6);
    expect(ops[rampa]!.receitaSalas).toBeGreaterThan(ops[0]!.receitaSalas);
  });

  it('valor final do leasing = parcelas + VRG', () => {
    const s = sim({ modeloEquipamentos: 'leasing' });
    const r = resumirParcelamentoEquip(s.premissas, s.capex);
    const p = PREMISSAS_REFERENCIA;
    const vrg =
      (p.equipMusculacaoPrazo + p.equipPilates + p.equipCardioPesos) * (p.leasingVrgPct / 100);
    expect(r.tipo).toBe('leasing');
    expect(r.ativo).toBe(true);
    expect(r.valorFinal).toBeCloseTo(p.leasingMensal * p.leasingPrazoMeses + vrg, 6);
    // o que sai no fluxo mensal pelo leasing é o mesmo valor final
    const pago = s.fluxoMensal.reduce((a, l) => a + l.parcelaEquipamentos + l.vrgLeasing, 0);
    expect(pago).toBeCloseTo(r.valorFinal, 4);
  });

  it('texto das salas não diz "cairia" quando não muda', () => {
    const t = gerarTendenciasResumidas(sim({ ocupacaoSalasPct: 0 }));
    const card = t.find((c) => c.id === 'sinergia-salas')!;
    expect(card.detalhe).not.toMatch(/cairia/);
  });

  it('formatadores: sem "-R$ 0" e mil arredondado', () => {
    expect(brl(-0.4)).not.toContain('-');
    expect(brlCurto(999.6)).toBe('R$ 1,0 mil');
  });
});
