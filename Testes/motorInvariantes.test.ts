import { describe, expect, it } from 'vitest';
import { PREMISSAS_REFERENCIA } from './fixtures/premissasReferencia';
import type { Premissas } from '../Site/dados/tipos';
import {
  calcularCurvaLiquidacao,
  calcularCurvaLucroPorAlunos,
  calcularCurvaOcupacaoSalas,
  calcularSensibilidadeImovel,
} from '../Site/cenarios/comparador';
import { calcularRegimeComAlunos, simularProjeto } from '../Site/motor';

describe('Invariantes matemáticas e contábeis do motor', () => {
  const cenarios: Array<Partial<Premissas>> = [
    {},
    { numSalas: 0 },
    { numSalas: 6, ocupacaoSalasPct: 35 },
    { modeloEquipamentos: 'financiado', financPrazoMeses: 36 },
    { modeloEquipamentos: 'leasing', leasingPrazoMeses: 24, leasingVrgPct: 12 },
    { modoCrescimento: 'captacao', novosAlunosMes: 14, churnMensalPct: 5 },
    { modoCrescimento: 'curvaS', taxaMatricula: 150, receitasExtrasStudio: 2000 },
    { proLaboreSocios: 18000, emprestimoValor: 100000, emprestimoPrazoMeses: 36 },
  ];

  it('DRE fecha exatamente (Receita Total − Custos Totais = Resultado Caixa) em todos os cenários', () => {
    for (const c of cenarios) {
      const res = simularProjeto(c);
      const dif =
        res.regime.receitaBrutaTotal -
        res.regime.custosTotaisMensal -
        res.regime.resultadoCaixaMensal;
      expect(Math.abs(dif)).toBeLessThan(1e-6);
    }
  });

  it('ponto de equilíbrio é exato: com N alunos lucro >= 0 e com N-1 lucro < 0', () => {
    for (const c of cenarios) {
      const res = simularProjeto(c);
      if (res.pontoEquilibrioAlunos === null || res.pontoEquilibrioAlunos === 0) continue;
      const comN = calcularRegimeComAlunos(
        res.premissas,
        res.capacidade,
        res.capex,
        res.pontoEquilibrioAlunos
      ).retiradaTotalSociosMensal;
      const comNMenos1 = calcularRegimeComAlunos(
        res.premissas,
        res.capacidade,
        res.capex,
        res.pontoEquilibrioAlunos - 1
      ).retiradaTotalSociosMensal;
      expect(comN).toBeGreaterThanOrEqual(-1e-6);
      expect(comNMenos1).toBeLessThan(0);
    }
  });

  it('balanço por unidade (Estúdio + Salas) soma exatamente o consolidado', () => {
    for (const c of cenarios) {
      const res = simularProjeto(c);
      const [studio, salas, consolidado] = res.balancoUnidades.unidades;
      expect(studio.receita + salas.receita).toBeCloseTo(consolidado.receita, 6);
      expect(studio.resultado + salas.resultado).toBeCloseTo(
        res.regime.retiradaTotalSociosMensal,
        6
      );
      expect(consolidado.resultado).toBeCloseTo(res.regime.retiradaTotalSociosMensal, 6);
    }
  });

  it('resumo anual soma exatamente os fluxos mensais', () => {
    const res = simularProjeto(PREMISSAS_REFERENCIA);
    const somaMensalRec = res.fluxoMensal.reduce((a, r) => a + r.receitaTotal, 0);
    const somaAnualRec = res.resumoAnual.reduce((a, y) => a + y.receitaTotal, 0);
    expect(somaAnualRec).toBeCloseTo(somaMensalRec, 4);

    const somaMensalSoc = res.fluxoMensal.reduce((a, r) => a + r.resultadoSocios, 0);
    const somaAnualSoc = res.resumoAnual.reduce((a, y) => a + y.resultadoSocios, 0);
    expect(somaAnualSoc).toBeCloseTo(somaMensalSoc, 4);
  });

  it('carência de 2 meses com 2 meses de obra zera o aluguel nos meses 1 e 2 e cobra a partir do mês 3', () => {
    const res = simularProjeto(PREMISSAS_REFERENCIA);
    expect(res.fluxoMensal[0]!.aluguelPago).toBe(0);
    expect(res.fluxoMensal[1]!.aluguelPago).toBe(0);
    expect(res.fluxoMensal[2]!.fase).toBe('Operação');
    expect(res.fluxoMensal[2]!.aluguelPago).toBe(PREMISSAS_REFERENCIA.aluguelMensal);
  });

  it('com 0 salas toda a receita de sublocação zera sem erro', () => {
    const res = simularProjeto({ ...PREMISSAS_REFERENCIA, numSalas: 0 });
    expect(res.regime.sublocacao.receitaBrutaTotal).toBe(0);
    expect(res.regime.sublocacao.receitaLiquidaSalas).toBe(0);
    expect(res.balancoUnidades.percentualAreaSuperior).toBe(0);
    expect(res.fluxoMensal.every((r) => r.receitaSalas === 0)).toBe(true);
  });

  it('mix fora de 100% normaliza proporcionalmente sem distorcer ticket ou vagas', () => {
    const base = simularProjeto(PREMISSAS_REFERENCIA);
    const dobro = simularProjeto({
      ...PREMISSAS_REFERENCIA,
      mix2xPct: 90,
      mix3xPct: 80,
      mix5xPct: 30,
    });
    expect(dobro.capacidade.ticketMedioLiquido).toBeCloseTo(base.capacidade.ticketMedioLiquido, 6);
    expect(dobro.capacidade.lotacaoMaximaAlunos).toBe(base.capacidade.lotacaoMaximaAlunos);
    expect(dobro.alertas.some((a) => /não soma 100%/.test(a.titulo))).toBe(true);
  });

  it('novos gráficos de investidor (curva lucro, salas, liquidação e sensibilidade imóvel) geram pontos finitos e consistentes', () => {
    const base = simularProjeto(PREMISSAS_REFERENCIA);
    const curvaAlunos = calcularCurvaLucroPorAlunos(base);
    expect(curvaAlunos.length).toBeGreaterThan(10);
    expect(curvaAlunos[0]!.alunos).toBe(0);
    expect(curvaAlunos.every((pt) => Number.isFinite(pt.lucro))).toBe(true);

    const curvaSalas = calcularCurvaOcupacaoSalas(PREMISSAS_REFERENCIA);
    expect(curvaSalas.length).toBeGreaterThanOrEqual(11);
    expect(curvaSalas[curvaSalas.length - 1]!.lucroMensal).toBeGreaterThan(
      curvaSalas[0]!.lucroMensal
    );

    const liq = calcularCurvaLiquidacao(base);
    expect(liq.length).toBeGreaterThanOrEqual(6);
    expect(liq.every((pt) => Number.isFinite(pt.resultadoSeFechar))).toBe(true);
    // No mês 60 (fim do contrato), multa contratual deve ser 0
    const m60 = liq.find((pt) => pt.mes === 60)!;
    expect(m60.multaContrato).toBe(0);

    const sensImovel = calcularSensibilidadeImovel(PREMISSAS_REFERENCIA);
    expect(sensImovel.length).toBe(5);
    expect(sensImovel[0]!.lucroMensal).toBeGreaterThan(sensImovel[3]!.lucroMensal);
  });
});
