export type OrigemBalizador = 'documento' | 'socios' | 'pesquisa';

export type ModeloAquisicao = 'avista' | 'financiado' | 'leasing';
export type ModoCrescimento = 'linear' | 'curvaS' | 'captacao';
export type ModoMaturidade = 'pct_capacidade' | 'demanda_alvo';
export type ModoSimples = 'auto' | 'manual';
export type ModoProLabore = 'automatico' | 'fixo';
export type VinculoEquipe = 'clt' | 'pj';
export type InicioParcelas = 'assinatura' | 'abertura';

export interface Premissas {
  // 1. Imóvel e Contrato
  areaTerreo: number;
  areaPavSuperior: number;
  areaUtilTreino: number;
  aluguelMensal: number;
  condominioIptu: number;
  taxasPrediais: number;
  luvas: number;
  luvasParcelas: number;
  luvasEntradaPct: number;
  luvasTaxaMensal: number;
  luvasInicioParcelas: InicioParcelas;
  caucaoMeses: number;
  carenciaAluguelMeses: number;
  prazoContratoMeses: number;
  mesesObra: number;
  reajusteAluguelAnual: number;

  // 2. Obra e Equipamentos (CAPEX)
  obraTerreo: number;
  obraPavSuperior: number;
  contingenciaObraPct: number;
  modeloEquipamentos: ModeloAquisicao;
  equipMusculacaoAvista: number;
  equipMusculacaoPrazo: number;
  equipPilates: number;
  equipCardioPesos: number;
  equipSplits: number;
  equipMobiliarioMacas: number;
  equipTiAcesso: number;
  freteLicencas: number;
  custosPreOperacionais: number;
  reposicaoEquipAnual: number;
  financEntradaPct: number;
  financTaxaMensal: number;
  financPrazoMeses: number;
  leasingMensal: number;
  leasingPrazoMeses: number;
  leasingVrgPct: number;
  vidaUtilEquipAnos: number;

  // 3. Horário e Capacidade Física
  abreSemana: number;
  fechaSemana: number;
  diasUteisMes: number;
  abreSabado: number;
  fechaSabado: number;
  sabadosMes: number;
  abreDomingo: number;
  fechaDomingo: number;
  domingosMes: number;
  alunosSimultaneos: number;
  m2MinimoPorAluno: number;
  aproveitamentoGradePct: number;
  taxaFaltasPct: number;

  // 4. Planos Integrados (Força + Funcional + Pilates)
  preco2x: number;
  mix2xPct: number;
  preco3x: number;
  mix3xPct: number;
  preco5x: number;
  mix5xPct: number;
  freqPlano5x: number;
  pctAlunosPlanoLongo: number;
  descontoPlanoLongoPct: number;
  inadimplenciaPct: number;
  taxaMatricula: number;
  receitasExtrasStudio: number;
  custoVariavelAluno: number;
  cacAluno: number;
  reajustePrecosAnual: number;
  pctAlunosAgregadores: number;
  repasseCheckinAgregador: number;

  // 5. Crescimento e Maturidade
  modoCrescimento: ModoCrescimento;
  modoMaturidade: ModoMaturidade;
  pctOcupacaoMadura: number;
  metaDemandaAlunos: number;
  alunosInauguracao: number;
  mesesRampa: number;
  churnMensalPct: number;
  novosAlunosMes: number;
  limitarVagas: boolean;

  // 6. Sublocação de Saúde e Reabilitação (1º Andar)
  numSalas: number;
  areaMediaSala: number;
  abreSalasSemana: number;
  fechaSalasSemana: number;
  abreSalasSabado: number;
  fechaSalasSabado: number;
  precoHoraSala: number;
  ocupacaoSalasPct: number;
  mesesRampaSalas: number;
  pctHorasAvulsa: number;
  precoHoraAvulsa: number;
  pctHorasTurno: number;
  precoHoraTurno: number;
  salasContratoMensal: number;
  valorContratoMensalSala: number;
  custoVariavelHoraSala: number;
  comissaoPlataformaSalasPct: number;

  // 7. Equipe
  qtdResponsaveis: number;
  custoResponsavel: number;
  vinculoResponsaveis: VinculoEquipe;
  qtdHoristasPico: number;
  custoHoristaPico: number;
  qtdEstagiarios: number;
  custoEstagiario: number;
  qtdRecepcionistas: number;
  custoRecepcionista: number;
  vinculoRecepcionista: VinculoEquipe;
  qtdLimpeza: number;
  custoLimpeza: number;
  vinculoLimpeza: VinculoEquipe;
  pctElegivelCltFatorR: number;
  modoProLabore: ModoProLabore;
  metaFatorRPct: number;
  proLaboreSocios: number;
  /** Sócios que dividem o pró-labore (INSS/IRRF calculados por sócio). */
  numSocios: number;
  sociosComOutraRendaPF: boolean;

  // 8. Outras Despesas Mensais (OPEX)
  energiaAguaInternet: number;
  marketingMensal: number;
  sistemaGestaoAcesso: number;
  contabilidadeMensal: number;
  manutencaoLimpezaMat: number;
  seguroTaxasMensal: number;
  ecadMensal: number;
  outrasDespesas: number;
  reajusteCustosAnual: number;

  // 9. Impostos e Taxas
  modoSimples: ModoSimples;
  segregarSalasAnexoIII: boolean;
  aliquotaSimplesManualPct: number;
  taxaCartaoStudioPct: number;
  taxaCartaoSalasPct: number;

  // 10. Capital, Empréstimo e Metas
  capitalDisponivelSocios: number;
  reservaSegurancaMeses: number;
  emprestimoValor: number;
  emprestimoTaxaMensal: number;
  emprestimoPrazoMeses: number;
  emprestimoCarenciaMeses: number;
  horizonteMeses: number;
  taxaRendaFixaAnual: number;
  taxaDescontoRiscoAnual: number;
  lucroMensalDesejado: number;
  paybackDesejadoMeses: number;
  multiploVendaNegocio: number;
  revendaAparelhosPct: number;
  multaAluguelMeses: number;

  // 11. Sensibilidade e Cenários
  varAlunosPct: number;
  varOcupacaoSalasPct: number;
  varPrecosPct: number;
  varCustosPct: number;
  varRampaPct: number;
}

export type ChavePremissa = keyof Premissas;

export interface OpcaoSelect {
  valor: string | boolean;
  rotulo: string;
}

export interface CampoSchema {
  id: ChavePremissa;
  rotulo: string;
  unidade: string;
  tipo: 'numero' | 'select' | 'booleano';
  passo?: number;
  min?: number;
  max?: number;
  inteiro?: boolean;
  opcoes?: OpcaoSelect[];
  ajuda: string;
  essencial: boolean;
  origem: OrigemBalizador;
  fonte: string;
}

export interface GrupoSchema {
  id: string;
  titulo: string;
  descricao: string;
  campos: CampoSchema[];
}

export interface CapacidadeCalculada {
  horasAbertasMes: number;
  vagasBrutasMes: number;
  mixSomaPct: number;
  freqSemanalMedia: number;
  aulasContratadasMes: number;
  aulasReaisMes: number;
  lotacaoFisicaAlunos: number;
  lotacaoMaximaAlunos: number;
  alunosMadurosAlvo: number;
  ticketMedioBruto: number;
  ticketMedioLiquido: number;
  areaNecessariaTreino: number;
  capacidadePelaArea: number;
  horasDisponiveisPorSala: number;
}

export interface DetalheSublocacao {
  salasPorHora: number;
  salasMensais: number;
  horasVendidasPorSala: number;
  horasVendidasTotal: number;
  precoMedioHora: number;
  receitaPorHora: number;
  receitaContratoMensal: number;
  receitaBrutaTotal: number;
  impostoSalas: number;
  taxaCartaoSalas: number;
  comissaoPlataforma: number;
  custoVariavelTotal: number;
  receitaLiquidaSalas: number;
}

export interface DetalheCapex {
  obraTotal: number;
  equipamentosTotalLista: number;
  equipamentosEntradaOuAvista: number;
  equipamentosFinanciado: number;
  parcelaEquipMensal: number;
  freteLicencas: number;
  custosPreOperacionais: number;
  luvas: number;
  luvasEntradaOuAvista: number;
  luvasParcelado: number;
  parcelaLuvasMensal: number;
  mesPrimeiraParcelaLuvas: number | null;
  jurosMediosMensaisLuvas: number;
  caucaoValor: number;
  capexImediatoAbertura: number;
  depreciacaoMensalObra: number;
  depreciacaoMensalEquip: number;
  depreciacaoMensalTotal: number;
  amortizacaoMensalLuvas: number;
  amortizacaoMensalPreOp: number;
  jurosMediosMensaisEquip: number;
  principalMedioMensalEquip: number;
}

export interface ResultadoRegime {
  alunosAtivos: number;
  novosAlunosMes: number;
  receitaPlanosContratada: number;
  perdaInadimplenciaStudio: number;
  receitaPlanos: number;
  receitaAgregadores: number;
  receitaMatriculas: number;
  receitaExtrasStudio: number;
  receitaBrutaStudio: number;
  sublocacao: DetalheSublocacao;
  receitaBrutaTotal: number;
  anexoSimples: 'III' | 'V' | 'manual';
  anexoSalas: 'III' | 'V' | 'manual';
  fatorR: number;
  folhaElegivelFatorR: number;
  /** Folha CLT elegível ao Fator R, sem o pró-labore (nunca negativa). */
  folhaCltElegivel: number;
  proLaboreAplicado: number;
  aliquotaSimplesEfetiva: number;
  aliquotaSimplesSalas: number;
  impostoStudio: number;
  taxaCartaoStudio: number;
  custoVariavelStudio: number;
  custoEquipeSemProLabore: number;
  custoEquipeTotal: number;
  custoImovelTotal: number;
  custoOutrasDespesas: number;
  custoReposicaoMensal: number;
  custoEquipMensal: number;
  custoEmprestimoMensal: number;
  opexFixoMensal: number;
  custosTotaisMensal: number;
  resultadoCaixaMensal: number;
  encargosProLaboreMensal: number;
  retiradaTotalSociosMensal: number;
  margemRetiradaSociosPct: number;
  resultadoCaixaPosQuitacao: number | null;
  mesPosQuitacao: number | null;
  /** Mês do contrato usado como referência da DRE madura (fim da rampa). */
  mesReferenciaMaduro: number;
  /** Juros incorridos no mês maduro (CDC + empréstimo + luvas), por competência. */
  jurosFinanceirosMesMaduro: number;
  lucroContabilMensal: number;
  margemCaixaPct: number;
  coberturaAluguelPelasSalasPct: number;
}

export interface LinhaFluxoMensal {
  mesContrato: number;
  mesOperacao: number | null;
  fase: 'Obra' | 'Operação';
  alunos: number;
  ocupacaoSalasPct: number;
  receitaStudio: number;
  receitaSalas: number;
  receitaTotal: number;
  impostosETaxas: number;
  aluguelPago: number;
  custosOperacionais: number;
  /** Custos fixos do mês sem pró-labore (gráfico de custos fixos): aluguel pago + condomínio/IPTU/taxas. */
  custoFixoImovel: number;
  /** Equipe sem pró-labore (CLT + encargos + autônomos), já reajustada. */
  custoFixoEquipe: number;
  /** Outras despesas fixas + reposição de equipamentos (a partir do 13º mês de operação). */
  custoFixoOutras: number;
  parcelaEquipamentos: number;
  vrgLeasing: number;
  parcelaLuvas: number;
  custosTotaisComImpostos: number;
  resultadoProjeto: number;
  parcelaEmprestimo: number;
  resultadoSocios: number;
  caixaAcumuladoProjeto: number;
  caixaAcumuladoSocios: number;
  aliquotaSimples: number;
  anexoSimples: 'III' | 'V' | 'manual';
  fatorR: number;
}

export interface ResumoAnual {
  ano: number;
  mesInicio: number;
  mesFim: number;
  mesesAbertos: number;
  alunosMedia: number;
  alunosFim: number;
  receitaStudio: number;
  receitaSalas: number;
  receitaTotal: number;
  custosTotais: number;
  resultadoSocios: number;
  caixaFinalSocios: number;
}

export interface ComparativoRendaFixa {
  taxaBrutaAnual: number;
  taxaLiquidaEquivalenteAnual: number;
  aliquotaIrMediaPonderada: number;
  totalAportadoSocios: number;
  patrimonioFinalRendaFixa: number;
  patrimonioFinalNegocio: number;
  ganhoAcimaRendaFixaFinal: number;
  ganhoAcimaRendaFixaHoje: number;
  curvaMensal: Array<{
    mes: number;
    patrimonioNegocio: number;
    patrimonioRendaFixa: number;
  }>;
}

export interface BalancoUnidade {
  nome: string;
  receita: number;
  custosDiretos: number;
  custosComunsRateados: number;
  resultado: number;
  margemContribuicaoPct: number;
  margemLiquidaPct: number;
}

export interface SugestaoOtimizacaoFatorR {
  ativa: boolean;
  anexoAtual: 'III' | 'V' | 'manual';
  fatorRAtual: number;
  proLaboreSugerido: number;
  economiaImpostoMensal: number;
  custoInssProLaboreMensal: number;
  custoIrpfProLaboreMensal: number;
  numSociosAssumido: number;
  ganhoLiquidoMensalSocios: number;
  motivoNaoAtiva?: string;
}

export interface AlertaModelo {
  nivel: 'critico' | 'atencao' | 'positivo';
  titulo: string;
  mensagem: string;
}

export interface ResultadoCompleto {
  premissas: Premissas;
  capacidade: CapacidadeCalculada;
  capex: DetalheCapex;
  regime: ResultadoRegime;
  pontoEquilibrioAlunos: number | null;
  pontoEquilibrioPctVagas: number | null;
  alunosParaLucroDesejado: number | null;
  armadilhaFatorRAcimaEquilibrio: boolean;
  otimizacaoFatorR: SugestaoOtimizacaoFatorR;
  fluxoMensal: LinhaFluxoMensal[];
  resumoAnual: ResumoAnual[];
  exposicaoMaximaCaixa: number;
  mesPiorCaixa: number;
  capitalGiroNecessario: number;
  reservaSegurancaValor: number;
  capitalTotalRecomendado: number;
  primeiroMesNoAzul: number | null;
  paybackSimplesOperacao: number | null;
  paybackSimplesAssinatura: number | null;
  paybackSociosOperacao: number | null;
  paybackSociosAssinatura: number | null;
  paybackDescontadoOperacao: number | null;
  /** VPL do projeto (fluxos sem o empréstimo) à taxa líquida da renda fixa. */
  vplProjeto: number;
  /**
   * VPL dos sócios (fluxos com o empréstimo) à taxa líquida da renda fixa: é o "acima da Renda
   * Fixa" mostrado na tela. Igual a `vplProjeto` quando não há empréstimo.
   */
  vplSocios: number;
  vplRiscoEmpreendedor: number;
  tirAnualProjeto: number | null;
  tirAnualSocios: number | null;
  /** Motivo de a TIR do projeto não estar definida (null quando há TIR). */
  observacaoTirProjeto: string | null;
  /** Motivo de a TIR dos sócios não estar definida (null quando há TIR). */
  observacaoTirSocios: string | null;
  moicSocios: number | null;
  valorVendaFinal: number;
  dividasFinaisEmAberto: number;
  caixaFinalLiquidoSocios: number;
  mesesNoAnexoV: number;
  rendaFixa: ComparativoRendaFixa;
  balancoUnidades: {
    percentualAreaTerreo: number;
    percentualAreaSuperior: number;
    custosComunsTotal: number;
    unidades: [BalancoUnidade, BalancoUnidade, BalancoUnidade];
  };
  maturidadeDados: {
    capexDocumentadoPct: number;
    camposConfirmados: number;
    camposEstimados: number;
    camposEditados: number;
  };
  aluguelPorM2: number;
  metricasOperacionais: {
    horasTecnicasSemanais: number;
    horasAbertasSemanais: number;
    picoNovosAlunosBrutosMes: number;
    cacImplicitoPico: number;
    cacImplicitoMaduro: number;
  };
  alertas: AlertaModelo[];
}

export interface DiagnosticoTendencia {
  id: string;
  categoria: 'viabilidade' | 'caixa' | 'hibrido' | 'tributario' | 'oportunidade' | 'risco';
  status: 'positivo' | 'atencao' | 'critico';
  titulo: string;
  resumo: string;
  detalhe: string;
}

export interface CenarioSalvo {
  id: string;
  nome: string;
  dataIso: string;
  overrides: Partial<Premissas>;
}
