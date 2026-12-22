import { describe, expect, it } from 'vitest';
import {
  ANDARES,
  AREA_SALAS_1_A_4_PLANTA_R0,
  COTAS_DIVERGENTES,
  PROPOSTA_4_SALAS,
} from '../Site/dados/metragem';
import { PADROES_CORE_ONE } from '../Site/dados/padroesCoreOne';

describe('Metragem do imóvel (página Planta)', () => {
  it('ambientes somam a área total de cada andar (114 m² e 90 m²)', () => {
    for (const andar of ANDARES) {
      const soma = andar.ambientes.reduce((a, b) => a + b.area, 0);
      expect(soma).toBeCloseTo(andar.areaTotal, 6);
    }
    expect(ANDARES.find((a) => a.id === 'terreo')!.areaTotal).toBe(PADROES_CORE_ONE.areaTerreo);
    expect(ANDARES.find((a) => a.id === 'superior')!.areaTotal).toBe(
      PADROES_CORE_ONE.areaPavSuperior
    );
  });

  it('salas 1 a 4 somam 21,25 m² e a área útil de treino bate com a premissa (93 m²)', () => {
    const sup = ANDARES.find((a) => a.id === 'superior')!;
    const s14 = sup.ambientes
      .filter((a) => /^Sala [1-4]$/.test(a.nome))
      .reduce((a, b) => a + b.area, 0);
    expect(s14).toBeCloseTo(AREA_SALAS_1_A_4_PLANTA_R0, 6);
    const ter = ANDARES.find((a) => a.id === 'terreo')!;
    const treino = ter.ambientes
      .filter((a) => a.categoria === 'treino' || a.categoria === 'pilates')
      .reduce((a, b) => a + b.area, 0);
    expect(treino).toBe(PADROES_CORE_ONE.areaUtilTreino);
  });

  it('proposta: 4 salas com pelo menos 7,5 m² cada, total 30,17 m²', () => {
    expect(PROPOSTA_4_SALAS).toHaveLength(4);
    for (const s of PROPOSTA_4_SALAS) expect(s.largura * s.comprimento).toBeGreaterThanOrEqual(7.5);
    const total = PROPOSTA_4_SALAS.reduce((a, s) => a + s.largura * s.comprimento, 0);
    expect(total).toBeCloseTo(30.17, 2);
  });

  it('cotas divergentes: área pelas cotas = largura × comprimento escritos', () => {
    for (const c of COTAS_DIVERGENTES) {
      const [l, comp] = c.cotas
        .replace(' m', '')
        .split(' × ')
        .map((v) => Number(v.replace(',', '.')));
      expect(l! * comp!).toBeCloseTo(c.areaPelasCotas, 1);
    }
  });

  it('aviso do 1º pavimento bate com as salas 1 a 4 e com a proposta de 4 × 7,5 m²', () => {
    const sup = ANDARES.find((a) => a.id === 'superior')!;
    const falta = 4 * 7.5 - AREA_SALAS_1_A_4_PLANTA_R0;
    expect(sup.aviso).toContain('21,25 m²');
    expect(sup.aviso).toContain(`${falta.toFixed(2).replace('.', ',')} m²`);
  });
});
