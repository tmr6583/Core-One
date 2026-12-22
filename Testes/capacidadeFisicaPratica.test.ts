import { describe, expect, it } from 'vitest';
import { PREMISSAS_REFERENCIA } from './fixtures/premissasReferencia';
import { simularProjeto } from '../Site/motor';

describe('Capacidade: lotação física (100%) e prática (aproveitamento da grade)', () => {
  it('com os padrões: física = 370 alunos e prática = 222 alunos (60%)', () => {
    const res = simularProjeto(PREMISSAS_REFERENCIA);
    // 293 h × 14 = 4.102 vagas-aula/mês ÷ 11,06 aulas reais por aluno ≈ 370,8 → 370
    expect(res.capacidade.lotacaoFisicaAlunos).toBe(370);
    // 370 × 60% = 222
    expect(res.capacidade.lotacaoMaximaAlunos).toBe(222);
    expect(res.capacidade.lotacaoMaximaAlunos).toBeLessThanOrEqual(
      res.capacidade.lotacaoFisicaAlunos
    );
  });

  it('a lotação prática acompanha o aproveitamento da grade', () => {
    const res = simularProjeto({ ...PREMISSAS_REFERENCIA, aproveitamentoGradePct: 100 });
    expect(res.capacidade.lotacaoMaximaAlunos).toBe(res.capacidade.lotacaoFisicaAlunos);
  });
});
