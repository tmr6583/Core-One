import type { ChavePremissa, Premissas } from './tipos';

export const SCHEMA_VERSION = 2;
export const VERSAO_APP = '3.3.0';
export const DATA_PADROES = '22-12-2026';

/**
 * Valores padrão oficiais da Core One (v2.3.0 — Lista Calibrada Pesquisada RJ 2026),
 * balizados pelos documentos em `Dados/`, pelas regras confirmadas pelos sócios
 * e por parâmetros oficiais de 2026 (CCTs SINDACAD/SINPEF-RIO e SINDECLUBES,
 * Light B3 ANEEL 3.571/2026, Águas do Rio comercial e tabela UDA do ECAD).
 */
export const PADROES_CORE_ONE: Premissas = {
  // 1. Imóvel e Contrato (Planta Executiva R0 + RN-010, sem caução)
  areaTerreo: 114,
  areaPavSuperior: 90,
  areaUtilTreino: 93,
  aluguelMensal: 16850,
  condominioIptu: 0,
  taxasPrediais: 0,
  luvas: 50000,
  luvasParcelas: 5,
  luvasEntradaPct: 50,
  luvasTaxaMensal: 0,
  luvasInicioParcelas: 'assinatura',
  caucaoMeses: 0,
  carenciaAluguelMeses: 2,
  prazoContratoMeses: 60,
  mesesObra: 2,
  reajusteAluguelAnual: 4.5,

  // 2. Obra, Equipamentos e Pré-Operacional (Planta R0 + 15% contingência + MoveX 996 + RN-018)
  obraTerreo: 70000,
  obraPavSuperior: 50000,
  contingenciaObraPct: 15,
  modeloEquipamentos: 'financiado',
  equipMusculacaoAvista: 95000,
  equipMusculacaoPrazo: 95000,
  equipPilates: 22000,
  equipCardioPesos: 30000,
  equipSplits: 0,
  equipMobiliarioMacas: 20000,
  equipTiAcesso: 10000,
  freteLicencas: 10000,
  custosPreOperacionais: 5000,
  reposicaoEquipAnual: 3000,
  financEntradaPct: 30,
  financTaxaMensal: 1.5,
  financPrazoMeses: 6,
  leasingMensal: 5200,
  leasingPrazoMeses: 36,
  leasingVrgPct: 12,
  vidaUtilEquipAnos: 6,

  // 3. Horário e Capacidade Física (RN-012 + janela 12h p/ faltas efetivas de 8%)
  abreSemana: 7,
  fechaSemana: 20,
  diasUteisMes: 21,
  abreSabado: 7,
  fechaSabado: 12,
  sabadosMes: 4,
  abreDomingo: 0,
  fechaDomingo: 0,
  domingosMes: 0,
  alunosSimultaneos: 14,
  m2MinimoPorAluno: 6,
  aproveitamentoGradePct: 60,
  taxaFaltasPct: 8,

  // 4. Planos Integrados Força + Funcional + Pilates (teto R$ 380 a R$ 500)
  preco2x: 380,
  mix2xPct: 45,
  preco3x: 440,
  mix3xPct: 40,
  preco5x: 500,
  mix5xPct: 15,
  freqPlano5x: 4.5,
  pctAlunosPlanoLongo: 0,
  descontoPlanoLongoPct: 0,
  inadimplenciaPct: 2,
  taxaMatricula: 0,
  receitasExtrasStudio: 0,
  custoVariavelAluno: 0,
  cacAluno: 0,
  reajustePrecosAnual: 5.0,
  pctAlunosAgregadores: 0,
  repasseCheckinAgregador: 28,

  // 5. Crescimento e Maturidade (65% = 144 alunos sobre 222 vagas — RN-028)
  modoCrescimento: 'linear',
  modoMaturidade: 'pct_capacidade',
  pctOcupacaoMadura: 65, // RN-028 (07-12-2026): antes 75%
  metaDemandaAlunos: 178, // RN-029 (07-12-2026): 80% da lotação prática de 222; antes 167
  alunosInauguracao: 30,
  mesesRampa: 12,
  churnMensalPct: 5,
  novosAlunosMes: 15,
  limitarVagas: true,

  // 6. Sublocação Saúde e Reabilitação (grade própria 293 h/mês = mesma grade da academia; 30% ocupação)
  numSalas: 4,
  areaMediaSala: 7.5,
  abreSalasSemana: 7,
  fechaSalasSemana: 20,
  abreSalasSabado: 7,
  fechaSalasSabado: 12,
  precoHoraSala: 40,
  ocupacaoSalasPct: 30,
  mesesRampaSalas: 6,
  pctHorasAvulsa: 0,
  precoHoraAvulsa: 55,
  pctHorasTurno: 0,
  precoHoraTurno: 35,
  salasContratoMensal: 0,
  valorContratoMensalSala: 2400,
  custoVariavelHoraSala: 0,
  comissaoPlataformaSalasPct: 0,

  // 7. Equipe CLT + Pró-labore Dinâmico p/ Anexo III (CCTs RJ 2025/2026 + 31% encargos Simples)
  qtdResponsaveis: 2,
  custoResponsavel: 4800,
  vinculoResponsaveis: 'clt',
  qtdHoristasPico: 0,
  custoHoristaPico: 3550,
  qtdEstagiarios: 3,
  custoEstagiario: 1100,
  qtdRecepcionistas: 1,
  custoRecepcionista: 3300,
  vinculoRecepcionista: 'clt',
  qtdLimpeza: 1,
  custoLimpeza: 1200,
  vinculoLimpeza: 'pj',
  pctElegivelCltFatorR: 90,
  modoProLabore: 'automatico',
  metaFatorRPct: 30,
  proLaboreSocios: 0,
  numSocios: 3,
  sociosComOutraRendaPF: false,

  // 8. Outras Despesas Fixas Mensais (Light B3 2026 + Águas do Rio + UDA ECAD)
  energiaAguaInternet: 3200,
  marketingMensal: 2800,
  sistemaGestaoAcesso: 450,
  contabilidadeMensal: 700,
  manutencaoLimpezaMat: 950,
  seguroTaxasMensal: 400,
  ecadMensal: 550,
  outrasDespesas: 0,
  reajusteCustosAnual: 5.25,

  // 9. Impostos e Taxas (Simples Automático + COSIT 359/2014 / CNAE 8211-3/00 nas salas)
  modoSimples: 'auto',
  segregarSalasAnexoIII: true,
  aliquotaSimplesManualPct: 12.37,
  taxaCartaoStudioPct: 2.5,
  taxaCartaoSalasPct: 0,

  // 10. Capital, Empréstimo e Metas (CDI 13,75% + TMA de Risco Empreendedor 20%)
  capitalDisponivelSocios: 0,
  reservaSegurancaMeses: 3,
  emprestimoValor: 138000,
  emprestimoTaxaMensal: 1.5,
  emprestimoPrazoMeses: 48,
  emprestimoCarenciaMeses: 3,
  horizonteMeses: 60,
  taxaRendaFixaAnual: 13.75,
  taxaDescontoRiscoAnual: 20,
  lucroMensalDesejado: 18000,
  paybackDesejadoMeses: 30,
  multiploVendaNegocio: 0,
  revendaAparelhosPct: 50,
  multaAluguelMeses: 3,

  // 11. Parâmetros de Cenários e Risco
  varAlunosPct: 15,
  varOcupacaoSalasPct: 25,
  varPrecosPct: 5,
  varCustosPct: 10,
  varRampaPct: 35,
};

/**
 * Presets rápidos de CAPEX Complementar pesquisados.
 */
/** Campos do CAPEX complementar que os presets Otimista/Realista/Pessimista substituem. */
const CAMPOS_CAPEX_COMPLEMENTAR = [
  'equipPilates',
  'equipCardioPesos',
  'equipSplits',
  'equipMobiliarioMacas',
  'equipTiAcesso',
  'freteLicencas',
] as const;

type ValoresCapexComplementar = Pick<Premissas, (typeof CAMPOS_CAPEX_COMPLEMENTAR)[number]>;

/** Soma dos itens do CAPEX complementar de um preset. */
export function somarCapexComplementar(valores: ValoresCapexComplementar): number {
  return CAMPOS_CAPEX_COMPLEMENTAR.reduce((acc, k) => acc + valores[k], 0);
}

const rotuloCapex = (nome: string, valores: ValoresCapexComplementar): string =>
  `CAPEX ${nome} (R$ ${(somarCapexComplementar(valores) / 1000).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} mil)`;

const VALORES_CAPEX_OTIMISTA: ValoresCapexComplementar = {
  equipPilates: 15000,
  equipCardioPesos: 27000,
  equipSplits: 0,
  equipMobiliarioMacas: 7800,
  equipTiAcesso: 7000,
  freteLicencas: 6500,
};

/** O Realista é sempre o padrão oficial vigente (nunca fica desatualizado em relação a PADROES_CORE_ONE). */
const VALORES_CAPEX_REALISTA: ValoresCapexComplementar = Object.fromEntries(
  CAMPOS_CAPEX_COMPLEMENTAR.map((k) => [k, PADROES_CORE_ONE[k]])
) as unknown as ValoresCapexComplementar;

const VALORES_CAPEX_PESSIMISTA: ValoresCapexComplementar = {
  equipPilates: 33000,
  equipCardioPesos: 62000,
  equipSplits: 0,
  equipMobiliarioMacas: 36300,
  equipTiAcesso: 7000,
  freteLicencas: 14500,
};

export const PRESETS_CAPEX_COMPLEMENTAR = {
  otimista: {
    rotulo: rotuloCapex('Otimista', VALORES_CAPEX_OTIMISTA),
    descricao: 'Seminovos revisados no Pilates/Cardio e mobiliário/macas enxutos (ar-condicionado já existe no local)',
    valores: VALORES_CAPEX_OTIMISTA,
  },
  realista: {
    rotulo: rotuloCapex('Realista', VALORES_CAPEX_REALISTA),
    descricao: `Valores padrão oficiais de ${DATA_PADROES} (ar-condicionado já existe no local)`,
    valores: VALORES_CAPEX_REALISTA,
  },
  pessimista: {
    rotulo: rotuloCapex('Pessimista', VALORES_CAPEX_PESSIMISTA),
    descricao: 'Linha premium topo de gama com margem para extras (ar-condicionado já existe no local)',
    valores: VALORES_CAPEX_PESSIMISTA,
  },
} as const;

export function calcularHashPadroes(padroes: Premissas = PADROES_CORE_ONE): string {
  const chaves = (Object.keys(padroes) as ChavePremissa[]).sort();
  const texto = JSON.stringify(chaves.map((k) => [k, padroes[k]]));
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 6);
}

export const HASH_PADROES = calcularHashPadroes(PADROES_CORE_ONE);
