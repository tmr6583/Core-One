import { describe, expect, it } from 'vitest';
import { gerarTendenciasResumidas, gerarVeredito } from '../Site/cenarios/geradorTendencias';
import { rodarMonteCarlo } from '../Site/cenarios/monteCarlo';
import { PREMISSAS_REFERENCIA } from './fixtures/premissasReferencia';
import { MAPA_CAMPOS, normalizarPremissas } from '../Site/dados/schemaPremissas';
import type { ChavePremissa } from '../Site/dados/tipos';
import { simularProjeto } from '../Site/motor';

function prng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Fuzzing e Robustez (200 cenários extremos e aleatórios)', () => {
  it('suporta 200 combinações aleatórias/extremas sem NaN, Infinity ou exceções', () => {
    const rand = prng(20261202);
    const chaves = Object.keys(PREMISSAS_REFERENCIA) as ChavePremissa[];

    for (let i = 0; i < 200; i++) {
      const candidato: Record<string, unknown> = { ...PREMISSAS_REFERENCIA };
      for (const k of chaves) {
        const schema = MAPA_CAMPOS[k];
        if (!schema || rand() > 0.35) continue;

        if (schema.tipo === 'booleano') {
          candidato[k] = rand() > 0.5;
        } else if (schema.tipo === 'select' && schema.opcoes?.length) {
          const idx = Math.floor(rand() * schema.opcoes.length);
          candidato[k] = schema.opcoes[idx]!.valor;
        } else {
          const mn = schema.min ?? 0;
          const mx = Math.min(
            schema.max ?? 1e6,
            Math.max((PREMISSAS_REFERENCIA[k] as number) * 4, 100)
          );
          const r = rand();
          candidato[k] = r < 0.2 ? mn : r < 0.3 ? mx : mn + rand() * (mx - mn);
        }
      }

      const limpo = normalizarPremissas(candidato);
      const res = simularProjeto(limpo);
      const veredito = gerarVeredito(res);
      const tendencias = gerarTendenciasResumidas(res);

      expect(Number.isFinite(res.regime.resultadoCaixaMensal)).toBe(true);
      expect(Number.isFinite(res.exposicaoMaximaCaixa)).toBe(true);
      expect(Number.isFinite(res.vplProjeto)).toBe(true);
      expect(Number.isFinite(res.rendaFixa.ganhoAcimaRendaFixaFinal)).toBe(true);
      expect(res.fluxoMensal.every((r) => Number.isFinite(r.caixaAcumuladoSocios))).toBe(true);
      expect(veredito.resumo).not.toMatch(/NaN|Infinity|undefined/);
      expect(tendencias.every((t) => !/NaN|Infinity|undefined/.test(t.resumo + t.detalhe))).toBe(
        true
      );
    }
  });

  it('Monte Carlo é determinístico e probabilidades somam 100%', () => {
    const mc1 = rodarMonteCarlo(PREMISSAS_REFERENCIA, 100, 999);
    const mc2 = rodarMonteCarlo(PREMISSAS_REFERENCIA, 100, 999);
    expect(mc1).toEqual(mc2);
    const somaHist = mc1.histogramaPayback.reduce((a, b) => a + b.pct, 0);
    expect(somaHist).toBeCloseTo(1, 6);
  });
});
