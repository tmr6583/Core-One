import type { Premissas } from '../dados/tipos';

/**
 * Grupos de premissas escalados juntos nos cenários (extremos, Monte Carlo e tornado).
 * Fonte única: incluir um campo novo aqui o leva a todas as análises de risco.
 */
export const CAMPOS_PRECO_PLANOS = ['preco2x', 'preco3x', 'preco5x'] as const;

export const CAMPOS_PRECO_SALAS = [
  'precoHoraSala',
  'precoHoraAvulsa',
  'precoHoraTurno',
  'valorContratoMensalSala',
] as const;

export const CAMPOS_CUSTO_EQUIPE = [
  'custoResponsavel',
  'custoHoristaPico',
  'custoEstagiario',
  'custoRecepcionista',
  'custoLimpeza',
] as const;

export const CAMPOS_CUSTO_DESPESAS = [
  'energiaAguaInternet',
  'marketingMensal',
  'sistemaGestaoAcesso',
  'contabilidadeMensal',
  'manutencaoLimpezaMat',
  'seguroTaxasMensal',
  'ecadMensal',
  'outrasDespesas',
  'reposicaoEquipAnual',
] as const;

type CampoNumerico = {
  [K in keyof Premissas]: Premissas[K] extends number ? K : never;
}[keyof Premissas];

/** Multiplica cada campo da lista pelo fator `f`. */
export function escalarCampos(
  p: Premissas,
  campos: readonly CampoNumerico[],
  f: number
): Partial<Premissas> {
  const saida: Partial<Record<CampoNumerico, number>> = {};
  for (const campo of campos) saida[campo] = p[campo] * f;
  return saida as Partial<Premissas>;
}

/** Demanda de alunos (ocupação madura, meta absoluta e captação) escalada por `f`. */
export function escalarDemandaAlunos(p: Premissas, f: number): Partial<Premissas> {
  return {
    pctOcupacaoMadura: Math.min(100, Math.max(10, p.pctOcupacaoMadura * f)),
    metaDemandaAlunos: Math.max(10, p.metaDemandaAlunos * f),
    novosAlunosMes: Math.max(0, p.novosAlunosMes * f),
  };
}

/** Prazo de rampa (alunos e salas) escalado por `f`; rampa 0 continua 0. */
export function escalarRampa(p: Premissas, f: number): Partial<Premissas> {
  return {
    mesesRampa: p.mesesRampa > 0 ? Math.max(1, Math.round(p.mesesRampa * f)) : 0,
    mesesRampaSalas: p.mesesRampaSalas > 0 ? Math.max(1, Math.round(p.mesesRampaSalas * f)) : 0,
  };
}

export interface FatoresCenario {
  /** Demanda de alunos (1 = base). */
  alunos?: number;
  /** Ocupação das salas por hora (1 = base). */
  ocupacaoSalas?: number;
  /** Preços dos planos e das salas (1 = base). */
  precos?: number;
  /** Equipe e despesas fixas (1 = base). */
  custos?: number;
  /** Prazo das rampas (1 = base; > 1 = rampa mais lenta). */
  rampa?: number;
  /** Churn mensal (1 = base). */
  churn?: number;
}

/**
 * Aplica um conjunto de fatores sobre as premissas. Campos inteiros (ex.: novosAlunosMes)
 * são arredondados depois por `normalizarPremissas`, dentro de `simularProjeto`.
 */
export function aplicarFatoresCenario(p: Premissas, fatores: FatoresCenario): Premissas {
  const { alunos = 1, ocupacaoSalas = 1, precos = 1, custos = 1, rampa = 1, churn = 1 } = fatores;
  return {
    ...p,
    ...escalarDemandaAlunos(p, alunos),
    ocupacaoSalasPct: Math.min(100, Math.max(0, p.ocupacaoSalasPct * ocupacaoSalas)),
    churnMensalPct:
      churn === 1 ? p.churnMensalPct : Math.min(25, Math.max(1, p.churnMensalPct * churn)),
    ...escalarCampos(p, CAMPOS_PRECO_PLANOS, precos),
    ...escalarCampos(p, CAMPOS_PRECO_SALAS, precos),
    ...escalarCampos(p, CAMPOS_CUSTO_EQUIPE, custos),
    ...escalarCampos(p, CAMPOS_CUSTO_DESPESAS, custos),
    ...escalarRampa(p, rampa),
  };
}
