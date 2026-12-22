import { describe, expect, it } from 'vitest';
import {
  HASH_PADROES,
  PADROES_CORE_ONE,
  PRESETS_CAPEX_COMPLEMENTAR,
  somarCapexComplementar,
} from '../Site/dados/padroesCoreOne';
import { GRUPOS_PREMISSAS, MAPA_CAMPOS, normalizarPremissas } from '../Site/dados/schemaPremissas';
import type { ChavePremissa } from '../Site/dados/tipos';
import { PRESETS_RAPIDOS } from '../Site/cenarios/comparador';

/**
 * Coerência dos valores padrão com o schema, as fontes e os presets.
 * Não fixa valores: continua válido quando os padrões mudam (os números vigentes ficam em valoresVigentes.test.ts).
 */
describe('Coerência dos padrões com schema, fontes e presets', () => {
  it('todos os campos possuem schema válido e os padrões estão dentro dos limites', () => {
    const chaves = Object.keys(PADROES_CORE_ONE) as ChavePremissa[];
    for (const k of chaves) {
      expect(MAPA_CAMPOS[k]).toBeDefined();
    }
    expect(normalizarPremissas(PADROES_CORE_ONE)).toEqual(PADROES_CORE_ONE);
    expect(HASH_PADROES).toMatch(/^[0-9a-f]{6}$/);
  });

  it('todo padrão numérico cai na grade do passo do campo (setas e slider não "pulam")', () => {
    const foraDaGrade: string[] = [];
    for (const grupo of GRUPOS_PREMISSAS) {
      for (const campo of grupo.campos) {
        const v = PADROES_CORE_ONE[campo.id];
        if (campo.tipo !== 'numero' || typeof v !== 'number' || !campo.passo) continue;
        const k = (v - (campo.min ?? 0)) / campo.passo;
        if (Math.abs(k - Math.round(k)) > 1e-6)
          foraDaGrade.push(`${campo.id}=${v} (passo ${campo.passo})`);
      }
    }
    expect(foraDaGrade).toEqual([]);
  });

  it('fontes "Definido pelos sócios" mostram o valor padrão vigente', () => {
    for (const grupo of GRUPOS_PREMISSAS) {
      for (const campo of grupo.campos) {
        expect(campo.fonte ?? '').not.toContain('{padrao}');
      }
    }
    expect(MAPA_CAMPOS.luvas!.fonte).toContain(
      `R$ ${PADROES_CORE_ONE.luvas.toLocaleString('pt-BR')}`
    );
    expect(MAPA_CAMPOS.equipMusculacaoAvista!.fonte).toContain(
      `R$ ${PADROES_CORE_ONE.equipMusculacaoAvista.toLocaleString('pt-BR')}`
    );
    expect(MAPA_CAMPOS.financPrazoMeses!.fonte).toContain(
      `${PADROES_CORE_ONE.financPrazoMeses} meses`
    );
  });

  it('preset CAPEX Realista é o padrão oficial e os rótulos mostram a soma real de cada preset', () => {
    for (const [k, v] of Object.entries(PRESETS_CAPEX_COMPLEMENTAR.realista.valores)) {
      expect(v).toBe(PADROES_CORE_ONE[k as ChavePremissa]);
    }
    for (const preset of Object.values(PRESETS_CAPEX_COMPLEMENTAR)) {
      const mil = (somarCapexComplementar(preset.valores) / 1000).toLocaleString('pt-BR', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      });
      expect(preset.rotulo).toContain(`R$ ${mil} mil`);
    }
    const otimista = somarCapexComplementar(PRESETS_CAPEX_COMPLEMENTAR.otimista.valores);
    const pessimista = somarCapexComplementar(PRESETS_CAPEX_COMPLEMENTAR.pessimista.valores);
    expect(otimista).toBe(63300);
    expect(pessimista).toBe(152800);
  });

  it('presets rápidos não citam prazos, descontos ou valores fixos desatualizados', () => {
    const textos = PRESETS_RAPIDOS.map((p) => `${p.rotulo} ${p.descricao}`).join(' | ');
    expect(textos).not.toMatch(/\b36x\b|12% de desconto/);
    expect(textos).toContain(`R$ ${PADROES_CORE_ONE.aluguelMensal.toLocaleString('pt-BR')}`);
    expect(textos).toContain(`padrão ${PADROES_CORE_ONE.ocupacaoSalasPct}%`);
  });
});
