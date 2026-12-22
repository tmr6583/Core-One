import { AREA_SALAS_1_A_4_PLANTA_R0 } from '../dados/metragem';
import { PADROES_CORE_ONE } from '../dados/padroesCoreOne';
import { extrairOverrides, GRUPOS_PREMISSAS, normalizarPremissas } from '../dados/schemaPremissas';
import type {
  AlertaModelo,
  BalancoUnidade,
  CapacidadeCalculada,
  DetalheCapex,
  LinhaFluxoMensal,
  Premissas,
  ResultadoCompleto,
  ResultadoRegime,
  ResumoAnual,
} from '../dados/tipos';
import {
  calcularAlunosEmRegime,
  calcularAlunosNoMes,
  calcularCapacidade,
  calcularHorasAbertasSemana,
} from './capacidade';
import {
  calcularCapex,
  calcularJurosEmprestimoNoMes,
  calcularJurosEquipNoMes,
  calcularJurosLuvasNoMes,
  calcularParcelaEmprestimoNoMes,
  calcularParcelaEquipNoMes,
  calcularParcelaLuvasNoMes,
  calcularSaldoDevedorEmprestimoNoMes,
  calcularSaldoDevedorEquipNoMes,
  calcularSaldoDevedorLuvasNoMes,
  calcularVrgLeasingNoMes,
  mesContratoReferenciaMaduro,
} from './capexFinanciamento';
import {
  calcularCustoEquipeSemProLabore,
  calcularEncargosProLaborePF,
  calcularFolhaCltElegivelBase,
  calcularOtimizacaoFatorR,
  calcularProLaboreEfetivo,
  calcularTributacao,
  LIMITE_SIMPLES_ANUAL,
} from './impostosFatorR';
import { calcularSublocacao } from './receitas';
import {
  calcularComparativoRendaFixa,
  calcularTIRAnual,
  calcularVPL,
  taxaMensalEquivalente,
} from './rendaFixa';

const dec1 = (v: number): string => v.toFixed(1).replace('.', ',');
const brlInteiro = (v: number): string => `R$ ${Math.round(v).toLocaleString('pt-BR')}`;

/**
 * Explica por que a TIR não existe para uma série de fluxos (null quando há TIR).
 * Sem desembolso, sem retorno ou com várias trocas de sinal não há uma taxa única que zere o VPL.
 */
export function explicarTirIndefinida(
  fluxos: number[],
  tir: number | null,
  quem: 'projeto' | 'sócios'
): string | null {
  if (tir !== null) return null;
  const temNegativo = fluxos.some((f) => f < -1e-6);
  const temPositivo = fluxos.some((f) => f > 1e-6);
  if (!temNegativo) {
    return quem === 'sócios'
      ? 'Os sócios não colocam dinheiro próprio em nenhum mês (o empréstimo e o caixa da operação cobrem o investimento), então não há taxa de retorno a calcular. Use o VPL e o caixa final.'
      : 'O projeto não tem desembolso líquido em nenhum mês, então não há taxa de retorno a calcular. Use o VPL.';
  }
  if (!temPositivo) {
    return `O ${quem === 'sócios' ? 'dinheiro dos sócios' : 'projeto'} não tem nenhum retorno positivo no horizonte: a TIR não existe (o resultado é perda).`;
  }
  return 'Os fluxos trocam de sinal mais de uma vez (por exemplo, empréstimo no Dia 0 e parcelas depois) e não há uma taxa única que zere o VPL. Use o VPL e o MOIC.';
}

export function calcularOutrasDespesasFixas(p: Premissas): number {
  return (
    p.energiaAguaInternet +
    p.marketingMensal +
    p.sistemaGestaoAcesso +
    p.contabilidadeMensal +
    p.manutencaoLimpezaMat +
    p.seguroTaxasMensal +
    p.ecadMensal +
    p.outrasDespesas
  );
}

export function calcularCustoImovelMensal(p: Premissas): number {
  return p.aluguelMensal + p.condominioIptu + p.taxasPrediais;
}

function calcularReceitaStudioDetalhada(
  p: Premissas,
  cap: CapacidadeCalculada,
  alunosAtivos: number,
  novosAlunosMes: number,
  fatorPreco: number = 1
) {
  const fracAgreg = Math.min(1, Math.max(0, p.pctAlunosAgregadores / 100));
  const alunosParticulares = alunosAtivos * (1 - fracAgreg);
  const alunosAgregadores = alunosAtivos * fracAgreg;

  const fatorDescontoLongo = 1 - (p.pctAlunosPlanoLongo / 100) * (p.descontoPlanoLongoPct / 100);
  const receitaPlanosContratada =
    alunosParticulares * cap.ticketMedioBruto * fatorDescontoLongo * fatorPreco;
  const receitaPlanos = alunosParticulares * cap.ticketMedioLiquido * fatorPreco;
  const perdaInadimplenciaStudio = Math.max(0, receitaPlanosContratada - receitaPlanos);

  const receitaAgregadores =
    alunosAgregadores * cap.aulasReaisMes * p.repasseCheckinAgregador * fatorPreco;
  const receitaMatriculas = novosAlunosMes * p.taxaMatricula * fatorPreco;
  const receitaExtrasStudio = p.receitasExtrasStudio * fatorPreco;

  const baseCartaoStudio = receitaPlanos + receitaMatriculas + receitaExtrasStudio;
  const receitaBrutaStudio = baseCartaoStudio + receitaAgregadores;

  return {
    receitaPlanosContratada,
    perdaInadimplenciaStudio,
    receitaPlanos,
    receitaAgregadores,
    receitaMatriculas,
    receitaExtrasStudio,
    baseCartaoStudio,
    receitaBrutaStudio,
  };
}

export function calcularRegimeComAlunos(
  p: Premissas,
  cap: CapacidadeCalculada,
  capex: DetalheCapex,
  alunosAtivos: number
): ResultadoRegime {
  const churn = p.churnMensalPct / 100;
  const novosAlunosMes = alunosAtivos * churn;
  const recSt = calcularReceitaStudioDetalhada(p, cap, alunosAtivos, novosAlunosMes, 1);

  const subPreliminar = calcularSublocacao(p, cap.horasDisponiveisPorSala, p.ocupacaoSalasPct, 0);
  const receitaBrutaTotal = recSt.receitaBrutaStudio + subPreliminar.receitaBrutaTotal;

  const folhaCltElegivel = calcularFolhaCltElegivelBase(p);
  const proLaboreAplicado = calcularProLaboreEfetivo(p, receitaBrutaTotal, folhaCltElegivel, 1);
  const folhaElegivelFatorR = folhaCltElegivel + proLaboreAplicado;
  const fatorR = receitaBrutaTotal > 0 ? folhaElegivelFatorR / receitaBrutaTotal : Infinity;
  const trib = calcularTributacao(p, receitaBrutaTotal * 12, fatorR);

  const sublocacao = calcularSublocacao(
    p,
    cap.horasDisponiveisPorSala,
    p.ocupacaoSalasPct,
    trib.aliquotaSalas
  );

  const impostoStudio = recSt.receitaBrutaStudio * trib.aliquotaSimples;
  const taxaCartaoStudio = recSt.baseCartaoStudio * trib.taxaCartaoStudio;
  const custoVariavelStudio = alunosAtivos * p.custoVariavelAluno + novosAlunosMes * p.cacAluno;

  const custoEquipeSemProLabore = calcularCustoEquipeSemProLabore(p);
  const custoEquipeTotal = custoEquipeSemProLabore + proLaboreAplicado;
  const custoImovelTotal = calcularCustoImovelMensal(p);
  const custoReposicaoMensal = p.reposicaoEquipAnual / 12;
  const custoOutrasDespesas = calcularOutrasDespesasFixas(p) + custoReposicaoMensal;
  const mesReferenciaMaduro = mesContratoReferenciaMaduro(p);
  const kReferenciaMaduro = mesReferenciaMaduro - Math.max(0, Math.round(p.mesesObra));
  const custoEquipMensal = calcularParcelaEquipNoMes(p, capex, kReferenciaMaduro);
  const custoEmprestimoMensal = calcularParcelaEmprestimoNoMes(p, mesReferenciaMaduro);

  const opexFixoMensal =
    custoImovelTotal +
    custoEquipeSemProLabore +
    custoOutrasDespesas +
    custoEquipMensal +
    custoEmprestimoMensal;

  const custosTotaisMensal =
    impostoStudio +
    taxaCartaoStudio +
    custoVariavelStudio +
    sublocacao.impostoSalas +
    sublocacao.taxaCartaoSalas +
    sublocacao.comissaoPlataforma +
    sublocacao.custoVariavelTotal +
    opexFixoMensal +
    proLaboreAplicado;

  const resultadoCaixaMensal = receitaBrutaTotal - custosTotaisMensal;
  const encProLabore = calcularEncargosProLaborePF(
    proLaboreAplicado,
    p.numSocios,
    p.sociosComOutraRendaPF
  );
  const encargosProLaboreMensal = encProLabore.totalEncargos;
  const retiradaTotalSociosMensal = resultadoCaixaMensal + encProLabore.liquidoSocios;

  const mesFimEquip =
    p.modeloEquipamentos === 'financiado' && p.financPrazoMeses > 0
      ? Math.max(0, Math.round(p.mesesObra)) + p.financPrazoMeses
      : p.modeloEquipamentos === 'leasing' && p.leasingPrazoMeses > 0
        ? Math.max(0, Math.round(p.mesesObra)) + p.leasingPrazoMeses
        : 0;
  const mesFimEmprestimo =
    p.emprestimoValor > 0
      ? Math.max(0, p.emprestimoCarenciaMeses) + Math.max(1, p.emprestimoPrazoMeses)
      : 0;
  const ultimoMesDivida = Math.max(mesFimEquip, mesFimEmprestimo);
  const mesPosQuitacao = ultimoMesDivida > 0 ? ultimoMesDivida + 1 : null;

  const resultadoCaixaPosQuitacao =
    mesPosQuitacao !== null
      ? retiradaTotalSociosMensal +
        custoEquipMensal -
        calcularParcelaEquipNoMes(p, capex, mesPosQuitacao - Math.max(0, Math.round(p.mesesObra))) +
        custoEmprestimoMensal -
        calcularParcelaEmprestimoNoMes(p, mesPosQuitacao)
      : null;

  // DRE do mês maduro (competência, CPC 48): as parcelas de CDC e empréstimo saem do caixa, mas só os juros
  // incorridos no mês de referência são despesa; idem para luvas parceladas.
  const jurosFinanceirosMesMaduro =
    calcularJurosEquipNoMes(p, capex, kReferenciaMaduro) +
    calcularJurosEmprestimoNoMes(p, mesReferenciaMaduro) +
    calcularJurosLuvasNoMes(p, capex, mesReferenciaMaduro);
  const parcelaEquipEstornada = p.modeloEquipamentos === 'financiado' ? custoEquipMensal : 0;

  const lucroContabilMensal =
    resultadoCaixaMensal -
    capex.depreciacaoMensalTotal -
    capex.amortizacaoMensalLuvas -
    capex.amortizacaoMensalPreOp +
    parcelaEquipEstornada +
    custoEmprestimoMensal -
    jurosFinanceirosMesMaduro;

  const margemCaixaPct = receitaBrutaTotal > 0 ? resultadoCaixaMensal / receitaBrutaTotal : 0;
  const margemRetiradaSociosPct =
    receitaBrutaTotal > 0 ? retiradaTotalSociosMensal / receitaBrutaTotal : 0;
  const coberturaAluguelPelasSalasPct =
    custoImovelTotal > 0 ? sublocacao.receitaLiquidaSalas / custoImovelTotal : 0;

  return {
    alunosAtivos,
    novosAlunosMes,
    receitaPlanosContratada: recSt.receitaPlanosContratada,
    perdaInadimplenciaStudio: recSt.perdaInadimplenciaStudio,
    receitaPlanos: recSt.receitaPlanos,
    receitaAgregadores: recSt.receitaAgregadores,
    receitaMatriculas: recSt.receitaMatriculas,
    receitaExtrasStudio: recSt.receitaExtrasStudio,
    receitaBrutaStudio: recSt.receitaBrutaStudio,
    sublocacao,
    receitaBrutaTotal,
    anexoSimples: trib.anexo,
    anexoSalas: trib.anexoSalas,
    fatorR,
    folhaElegivelFatorR,
    folhaCltElegivel: Math.max(0, folhaCltElegivel),
    proLaboreAplicado,
    aliquotaSimplesEfetiva: trib.aliquotaSimples,
    aliquotaSimplesSalas: trib.aliquotaSalas,
    impostoStudio,
    taxaCartaoStudio,
    custoVariavelStudio,
    custoEquipeSemProLabore,
    custoEquipeTotal,
    custoImovelTotal,
    custoOutrasDespesas,
    custoReposicaoMensal,
    custoEquipMensal,
    custoEmprestimoMensal,
    opexFixoMensal,
    custosTotaisMensal,
    resultadoCaixaMensal,
    encargosProLaboreMensal,
    retiradaTotalSociosMensal,
    margemRetiradaSociosPct,
    resultadoCaixaPosQuitacao,
    mesPosQuitacao,
    mesReferenciaMaduro,
    jurosFinanceirosMesMaduro,
    lucroContabilMensal,
    margemCaixaPct,
    coberturaAluguelPelasSalasPct,
  };
}

/**
 * Busca inteira exata aluno a aluno avaliando a geração líquida real dos sócios
 * (dividendos da PJ + pró-labore líquido de INSS/IRRF).
 */
export function encontrarMinimoAlunos(
  p: Premissas,
  cap: CapacidadeCalculada,
  capex: DetalheCapex,
  lucroAlvo: number
): number | null {
  const limiteLinear = Math.min(20000, Math.max(2000, cap.lotacaoMaximaAlunos * 2));
  for (let n = 0; n <= limiteLinear; n++) {
    const res = calcularRegimeComAlunos(p, cap, capex, n).retiradaTotalSociosMensal;
    if (res >= lucroAlvo - 1e-9) return n;
  }
  return null;
}

function calcularBalancoUnidades(
  p: Premissas,
  regime: ResultadoRegime
): ResultadoCompleto['balancoUnidades'] {
  const areaTotal = p.areaTerreo + p.areaPavSuperior;
  const pctSuperior = p.numSalas > 0 && areaTotal > 0 ? p.areaPavSuperior / areaTotal : 0;
  const pctTerreo = 1 - pctSuperior;

  const custoRecepLimpeza =
    p.qtdRecepcionistas * p.custoRecepcionista + p.qtdLimpeza * p.custoLimpeza;

  // No balanço econômico das unidades (visão dos sócios), alocamos os encargos fiscais
  // efetivos do pró-labore (INSS + IRRF) nos custos comuns, conciliando com retiradaTotalSociosMensal.
  const custosComunsTotal =
    regime.custoImovelTotal +
    custoRecepLimpeza +
    regime.encargosProLaboreMensal +
    regime.custoEmprestimoMensal +
    p.energiaAguaInternet +
    p.sistemaGestaoAcesso +
    p.contabilidadeMensal +
    p.manutencaoLimpezaMat +
    p.seguroTaxasMensal +
    p.outrasDespesas;

  const custoTecnicoStudio =
    p.qtdResponsaveis * p.custoResponsavel +
    p.qtdHoristasPico * p.custoHoristaPico +
    p.qtdEstagiarios * p.custoEstagiario;

  const diretosStudio =
    regime.impostoStudio +
    regime.taxaCartaoStudio +
    regime.custoVariavelStudio +
    custoTecnicoStudio +
    regime.custoEquipMensal +
    regime.custoReposicaoMensal +
    p.ecadMensal +
    p.marketingMensal;

  const diretosSalas =
    regime.sublocacao.impostoSalas +
    regime.sublocacao.taxaCartaoSalas +
    regime.sublocacao.comissaoPlataforma +
    regime.sublocacao.custoVariavelTotal;

  const comunsStudio = custosComunsTotal * pctTerreo;
  const comunsSalas = custosComunsTotal * pctSuperior;

  const montar = (
    nome: string,
    receita: number,
    custosDiretos: number,
    custosComunsRateados: number
  ): BalancoUnidade => {
    const resultado = receita - custosDiretos - custosComunsRateados;
    return {
      nome,
      receita,
      custosDiretos,
      custosComunsRateados,
      resultado,
      margemContribuicaoPct: receita > 0 ? (receita - custosDiretos) / receita : 0,
      margemLiquidaPct: receita > 0 ? resultado / receita : 0,
    };
  };

  const studio = montar(
    'Estúdio Integrado (Térreo)',
    regime.receitaBrutaStudio,
    diretosStudio,
    comunsStudio
  );
  const salas = montar(
    'Salas de Saúde (1º Andar)',
    regime.sublocacao.receitaBrutaTotal,
    diretosSalas,
    comunsSalas
  );
  const consolidado = montar(
    'Core One Consolidado',
    regime.receitaBrutaTotal,
    diretosStudio + diretosSalas,
    custosComunsTotal
  );

  return {
    percentualAreaTerreo: pctTerreo,
    percentualAreaSuperior: pctSuperior,
    custosComunsTotal,
    unidades: [studio, salas, consolidado],
  };
}

function calcularMaturidadeDados(p: Premissas): ResultadoCompleto['maturidadeDados'] {
  const overrides = extrairOverrides(p);
  const camposEditados = Object.keys(overrides).length;
  let camposConfirmados = 0;
  let camposEstimados = 0;

  for (const grupo of GRUPOS_PREMISSAS) {
    for (const campo of grupo.campos) {
      if (campo.origem === 'documento' || campo.origem === 'socios') {
        camposConfirmados++;
      } else {
        camposEstimados++;
      }
    }
  }

  const capexDocumentado =
    p.obraTerreo +
    p.obraPavSuperior +
    (p.modeloEquipamentos === 'avista' ||
    (p.modeloEquipamentos === 'financiado' && p.financTaxaMensal > 0)
      ? p.equipMusculacaoAvista
      : p.equipMusculacaoPrazo) +
    p.luvas;
  const capexTotalBruto =
    capexDocumentado +
    p.obraTerreo * (p.contingenciaObraPct / 100) +
    p.obraPavSuperior * (p.contingenciaObraPct / 100) +
    p.equipPilates +
    p.equipCardioPesos +
    p.equipSplits +
    p.equipMobiliarioMacas +
    p.equipTiAcesso +
    p.freteLicencas +
    p.custosPreOperacionais;

  const capexDocumentadoPct = capexTotalBruto > 0 ? capexDocumentado / capexTotalBruto : 1;

  return {
    capexDocumentadoPct,
    camposConfirmados,
    camposEstimados,
    camposEditados,
  };
}

function gerarAlertas(
  p: Premissas,
  cap: CapacidadeCalculada,
  regime: ResultadoRegime,
  pontoEquilibrio: number | null,
  armadilhaFatorR: boolean,
  exposicaoMaxima: number,
  mesesNoAnexoV: number,
  paybackOp: number | null,
  metricasOp: ResultadoCompleto['metricasOperacionais']
): AlertaModelo[] {
  const alertas: AlertaModelo[] = [];

  if (Math.abs(cap.mixSomaPct - 100) > 0.1) {
    alertas.push({
      nivel: 'atencao',
      titulo: 'Mix dos planos não soma 100%',
      mensagem: `A soma atual é ${cap.mixSomaPct.toFixed(0)}%. O motor normalizou proporcionalmente para manter o ticket médio coerente.`,
    });
  }

  if (p.areaUtilTreino < cap.areaNecessariaTreino) {
    alertas.push({
      nivel: 'atencao',
      titulo: 'Densidade acima do padrão boutique',
      mensagem: `${p.alunosSimultaneos} alunos simultâneos pedem ${cap.areaNecessariaTreino.toFixed(0)} m² (${p.m2MinimoPorAluno} m²/aluno), acima dos ${p.areaUtilTreino.toFixed(0)} m² úteis estimados (comportaria ${cap.capacidadePelaArea} simultâneos).`,
    });
  }

  if (metricasOp.horasTecnicasSemanais < metricasOp.horasAbertasSemanais) {
    alertas.push({
      nivel: 'critico',
      titulo: 'Equipe técnica não cobre todas as horas abertas',
      mensagem: `O estúdio abre ${metricasOp.horasAbertasSemanais.toFixed(0)} h/semana, mas os profissionais formados somam ~${metricasOp.horasTecnicasSemanais.toFixed(0)} h/semana em salão. Estagiário não pode supervisionar sozinho (Lei 11.788/08 e CREF1).`,
    });
  } else if (
    p.alunosSimultaneos >= 12 &&
    metricasOp.horasTecnicasSemanais < metricasOp.horasAbertasSemanais + 15
  ) {
    alertas.push({
      nivel: 'atencao',
      titulo: 'Cobertura apertada nos horários de pico (Salão + Pilates)',
      mensagem: `Com ${p.alunosSimultaneos} vagas simultâneas em 2 ambientes, recomenda-se ao menos 15–20 h/semana de sobreposição (2 profissionais nos picos). Hoje a folga sobre a grade aberta é de ${(metricasOp.horasTecnicasSemanais - metricasOp.horasAbertasSemanais).toFixed(0)} h/semana.`,
    });
  }

  if (
    metricasOp.picoNovosAlunosBrutosMes >= 10 &&
    p.marketingMensal > 0 &&
    metricasOp.cacImplicitoPico < 120
  ) {
    alertas.push({
      nivel: 'atencao',
      titulo: 'Verba de marketing apertada para a rampa',
      mensagem: `O pico da rampa exige ~${Math.round(metricasOp.picoNovosAlunosBrutosMes)} novos alunos/mês (crescimento + reposição de ${p.churnMensalPct}% de churn), dando R$ ${Math.round(metricasOp.cacImplicitoPico)}/matrícula de marketing.`,
    });
  }

  // Média real das salas 1 a 4 na Planta Executiva R0 (21,25 m² / 4). Não depende da premissa editável.
  const AREA_MEDIA_SALAS_PLANTA_R0 = AREA_SALAS_1_A_4_PLANTA_R0 / 4;
  if (
    p.numSalas > 0 &&
    (AREA_MEDIA_SALAS_PLANTA_R0 < 7.5 || (p.areaMediaSala > 0 && p.areaMediaSala < 7.5))
  ) {
    alertas.push({
      nivel: 'atencao',
      titulo: 'Validação sanitária das salas (RDC 50)',
      mensagem: `Na Planta R0 as salas 1 a 4 têm média de ${dec1(AREA_MEDIA_SALAS_PLANTA_R0)} m², abaixo dos 7,5 m² de consultório indiferenciado. O simulador adota ${dec1(p.areaMediaSala)} m² por sala. Confirmar enquadramento de terapia manual/apoio na SUBVISA-RJ e o layout do 1º pavimento.`,
    });
  }

  if (p.numSalas > 4) {
    alertas.push({
      nivel: 'atencao',
      titulo: 'Salas na faixa "CONFERIR" da planta',
      mensagem: `Você simulou ${p.numSalas} salas. Na Planta Executiva R0, as salas 5 e 6 ficam parcialmente na área marcada "CONFERIR" pela arquiteta.`,
    });
  }

  if (p.modoSimples === 'auto' && regime.anexoSimples === 'V') {
    alertas.push({
      nivel: 'atencao',
      titulo: 'Estúdio tributado no Anexo V do Simples Nacional',
      mensagem: `Com folha elegível em ${dec1(regime.fatorR * 100)}% (< 28%), o estúdio paga ${dec1(regime.aliquotaSimplesEfetiva * 100)}% (${mesesNoAnexoV} meses no Anexo V). Avalie equipe CLT + pró-labore dinâmico.`,
    });
  } else if (p.modoSimples === 'auto' && regime.fatorR < 0.295) {
    alertas.push({
      nivel: 'atencao',
      titulo: 'Fator R próximo da fronteira de 28%',
      mensagem: `O Fator R em maturidade é ${dec1(regime.fatorR * 100)}%. Recomenda-se mirar 30% para blindar oscilações mensais na janela FS12/RBT12.`,
    });
  }

  if (armadilhaFatorR) {
    alertas.push({
      nivel: 'critico',
      titulo: 'Queda de lucro por mudança de anexo',
      mensagem:
        'O número de alunos já passa do ponto de equilíbrio, mas a migração do Fator R para o Anexo V tornou o resultado negativo na maturidade.',
    });
  }

  if (regime.receitaBrutaTotal * 12 > LIMITE_SIMPLES_ANUAL) {
    alertas.push({
      nivel: 'critico',
      titulo: 'Acima do teto do Simples Nacional',
      mensagem: `O faturamento anualizado ultrapassa ${brlInteiro(LIMITE_SIMPLES_ANUAL)} (limite legal do Simples Nacional).`,
    });
  }

  if (p.horizonteMeses > p.prazoContratoMeses) {
    alertas.push({
      nivel: 'atencao',
      titulo: 'Horizonte maior que o contrato de locação',
      mensagem: `A projeção vai até o mês ${p.horizonteMeses}, mas o contrato termina no mês ${p.prazoContratoMeses}.`,
    });
  }

  if (p.capitalDisponivelSocios > 0 && p.capitalDisponivelSocios < exposicaoMaxima) {
    alertas.push({
      nivel: 'critico',
      titulo: 'Capital informado insuficiente para o pior mês',
      mensagem: `Faltam cerca de R$ ${Math.round(exposicaoMaxima - p.capitalDisponivelSocios).toLocaleString('pt-BR')} para atravessar o vale de caixa sem empréstimo.`,
    });
  }

  if (
    pontoEquilibrio === null ||
    (cap.lotacaoMaximaAlunos > 0 && pontoEquilibrio > cap.lotacaoMaximaAlunos)
  ) {
    alertas.push({
      nivel: 'critico',
      titulo: 'Ponto de equilíbrio acima da lotação máxima',
      mensagem:
        'Com as premissas atuais, o estúdio não empata dentro da capacidade física disponível.',
    });
  }

  if (paybackOp === null) {
    alertas.push({
      nivel: 'critico',
      titulo: 'Investimento não se paga no período',
      mensagem: `Dentro do horizonte de ${p.horizonteMeses} meses, o caixa acumulado não volta a zero.`,
    });
  }

  if (p.numSalas > 0 && regime.coberturaAluguelPelasSalasPct >= 0.6) {
    alertas.push({
      nivel: 'positivo',
      titulo: 'Proteção imobiliária relevante pelas salas',
      mensagem: `A receita líquida das ${p.numSalas} salas (${cap.horasDisponiveisPorSala} h/sala/mês) cobre ${(regime.coberturaAluguelPelasSalasPct * 100).toFixed(0)}% do custo mensal do imóvel.`,
    });
  }

  return alertas;
}

export function simularProjeto(entrada?: Partial<Premissas>): ResultadoCompleto {
  const p = normalizarPremissas(entrada ?? PADROES_CORE_ONE);
  const cap = calcularCapacidade(p);
  const capex = calcularCapex(p);

  const alunosRegime = calcularAlunosEmRegime(p, cap);
  const regime = calcularRegimeComAlunos(p, cap, capex, alunosRegime);

  const pontoEquilibrioAlunos = encontrarMinimoAlunos(p, cap, capex, 0);
  const pontoEquilibrioPctVagas =
    pontoEquilibrioAlunos !== null && cap.lotacaoMaximaAlunos > 0
      ? pontoEquilibrioAlunos / cap.lotacaoMaximaAlunos
      : null;

  const alunosParaLucroDesejado = encontrarMinimoAlunos(p, cap, capex, p.lucroMensalDesejado);
  const armadilhaFatorRAcimaEquilibrio =
    pontoEquilibrioAlunos !== null &&
    alunosRegime >= pontoEquilibrioAlunos &&
    regime.retiradaTotalSociosMensal < 0;

  const otimizacaoFatorR = calcularOtimizacaoFatorR(
    p,
    regime.receitaBrutaTotal,
    regime.receitaBrutaStudio,
    regime.folhaElegivelFatorR,
    regime.proLaboreAplicado,
    regime.anexoSimples,
    regime.aliquotaSimplesEfetiva,
    p.numSocios
  );

  // Projeção mensal (mês 1 até horizonteMeses)
  const H = Math.max(12, p.horizonteMeses);
  const custoEquipeSemProLaboreBase = calcularCustoEquipeSemProLabore(p);
  const outrasDespesasBase = calcularOutrasDespesasFixas(p);
  const folhaCltElegivelBase = calcularFolhaCltElegivelBase(p);

  const fluxoMensal: LinhaFluxoMensal[] = [];
  const fluxosProjeto: number[] = [-capex.capexImediatoAbertura];
  const fluxosSocios: number[] = [-capex.capexImediatoAbertura + p.emprestimoValor];

  let cumProj = -capex.capexImediatoAbertura;
  let cumSoc = -capex.capexImediatoAbertura + p.emprestimoValor;
  let minSoc = cumSoc;
  let mesPiorCaixa = 0;

  let primeiroMesNoAzul: number | null = null;
  let paybackSimplesOperacao: number | null = null;
  let paybackSociosOperacao: number | null = null;
  let teveSaldoNegativoSocios = cumSoc < 0;
  let mesesNoAnexoV = 0;
  let alunosAnterior = 0;
  let picoNovosAlunosBrutosMes = 0;

  const historicoReceita: number[] = [];
  const historicoFolha: number[] = [];

  for (let m = 1; m <= H; m++) {
    const anoContrato = Math.floor((m - 1) / 12);
    const fatorAluguel = Math.pow(1 + p.reajusteAluguelAnual / 100, anoContrato);
    const aluguelPago = m <= p.carenciaAluguelMeses ? 0 : p.aluguelMensal * fatorAluguel;
    const predialExtra = p.condominioIptu + p.taxasPrediais;

    const parcelaLuvas = calcularParcelaLuvasNoMes(p, capex, m);

    if (m <= p.mesesObra) {
      const custosObraMes = aluguelPago + predialExtra + parcelaLuvas;
      const resProj = -custosObraMes;
      const parcEmp = calcularParcelaEmprestimoNoMes(p, m);
      const resSoc = resProj - parcEmp;

      cumProj += resProj;
      cumSoc += resSoc;
      if (cumSoc < 0) teveSaldoNegativoSocios = true;

      if (cumSoc < minSoc) {
        minSoc = cumSoc;
        mesPiorCaixa = m;
      }

      fluxosProjeto.push(resProj);
      fluxosSocios.push(resSoc);

      fluxoMensal.push({
        mesContrato: m,
        mesOperacao: null,
        fase: 'Obra',
        alunos: 0,
        ocupacaoSalasPct: 0,
        receitaStudio: 0,
        receitaSalas: 0,
        receitaTotal: 0,
        impostosETaxas: 0,
        aluguelPago,
        custosOperacionais: predialExtra,
        custoFixoImovel: aluguelPago + predialExtra,
        custoFixoEquipe: 0,
        custoFixoOutras: 0,
        parcelaEquipamentos: 0,
        vrgLeasing: 0,
        parcelaLuvas,
        custosTotaisComImpostos: custosObraMes,
        resultadoProjeto: resProj,
        parcelaEmprestimo: parcEmp,
        resultadoSocios: resSoc,
        caixaAcumuladoProjeto: cumProj,
        caixaAcumuladoSocios: cumSoc,
        aliquotaSimples: 0,
        anexoSimples: p.modoSimples === 'manual' ? 'manual' : 'III',
        fatorR: 1,
      });
      continue;
    }

    const k = m - p.mesesObra;
    const anoOperacao = Math.floor((k - 1) / 12);
    const fatorPreco = Math.pow(1 + p.reajustePrecosAnual / 100, anoOperacao);
    const fatorCusto = Math.pow(1 + p.reajusteCustosAnual / 100, anoOperacao);

    const alunos = calcularAlunosNoMes(p, cap, k, alunosAnterior);
    const novos = Math.max(0, alunos - alunosAnterior * (1 - p.churnMensalPct / 100));
    if (k >= 2 && novos > picoNovosAlunosBrutosMes) {
      picoNovosAlunosBrutosMes = novos;
    }
    alunosAnterior = alunos;

    const fatorRampaSalas = p.mesesRampaSalas > 0 ? Math.min(1, k / p.mesesRampaSalas) : 1;
    const ocupacaoSalasMes = p.ocupacaoSalasPct * fatorRampaSalas;

    const recSt = calcularReceitaStudioDetalhada(p, cap, alunos, novos, fatorPreco);
    const receitaStudio = recSt.receitaBrutaStudio;

    const subPreliminar = calcularSublocacao(
      p,
      cap.horasDisponiveisPorSala,
      ocupacaoSalasMes,
      0,
      fatorPreco,
      fatorCusto,
      fatorRampaSalas
    );
    const receitaTotal = receitaStudio + subPreliminar.receitaBrutaTotal;

    // Apuração móvel de RBT12 e Fator R (LC 123/2006) + Pró-labore do mês
    const ult12Rec = historicoReceita.slice(-12);
    const ult12Folha = historicoFolha.slice(-12);
    const somaArr = (arr: number[]) => arr.reduce((a, b) => a + b, 0);

    const folhaCltMes = folhaCltElegivelBase * fatorCusto;
    const proLaboreMes = calcularProLaboreEfetivo(p, receitaTotal, folhaCltMes, fatorCusto);
    const folhaTotalMes = folhaCltMes + proLaboreMes;
    const encProLaboreMes = calcularEncargosProLaborePF(
      proLaboreMes,
      p.numSocios,
      p.sociosComOutraRendaPF
    );

    const rbt12 =
      ult12Rec.length === 0
        ? receitaTotal * 12
        : ult12Rec.length < 12
          ? (somaArr(ult12Rec) / ult12Rec.length) * 12
          : somaArr(ult12Rec);

    const fatorR =
      ult12Rec.length === 0
        ? receitaTotal > 0
          ? folhaTotalMes / receitaTotal
          : Infinity
        : somaArr(ult12Rec) > 0
          ? somaArr(ult12Folha) / somaArr(ult12Rec)
          : Infinity;

    const trib = calcularTributacao(p, rbt12, fatorR);
    const sub = calcularSublocacao(
      p,
      cap.horasDisponiveisPorSala,
      ocupacaoSalasMes,
      trib.aliquotaSalas,
      fatorPreco,
      fatorCusto,
      fatorRampaSalas
    );

    historicoReceita.push(receitaTotal);
    historicoFolha.push(folhaTotalMes);

    // No fluxo econômico do projeto/sócios, os impostos/taxas incluem os tributos retidos sobre o pró-labore (INSS + IRRF),
    // enquanto a parcela líquida do pró-labore permanece no patrimônio dos próprios sócios.
    const impostosETaxas =
      receitaStudio * trib.aliquotaSimples +
      recSt.baseCartaoStudio * trib.taxaCartaoStudio +
      sub.impostoSalas +
      sub.taxaCartaoSalas +
      sub.comissaoPlataforma +
      encProLaboreMes.totalEncargos;

    const custosVariaveisMes =
      (alunos * p.custoVariavelAluno + novos * p.cacAluno) * fatorCusto + sub.custoVariavelTotal;

    // Reposição programada de desgaste entra a partir do 2º ano de operação (k > 12)
    const reposicaoMes = k > 12 ? (p.reposicaoEquipAnual / 12) * fatorCusto : 0;

    const custosOperacionais =
      (predialExtra + custoEquipeSemProLaboreBase + outrasDespesasBase) * fatorCusto +
      reposicaoMes +
      custosVariaveisMes;

    const parcelaEquipamentos = calcularParcelaEquipNoMes(p, capex, k);
    const vrgLeasing = calcularVrgLeasingNoMes(p, k);

    const custosTotaisComImpostos =
      impostosETaxas +
      aluguelPago +
      custosOperacionais +
      parcelaEquipamentos +
      vrgLeasing +
      parcelaLuvas;

    const resProj = receitaTotal - custosTotaisComImpostos;
    const parcEmp = calcularParcelaEmprestimoNoMes(p, m);
    const resSoc = resProj - parcEmp;

    cumProj += resProj;
    cumSoc += resSoc;
    if (cumSoc < 0) teveSaldoNegativoSocios = true;

    if (cumSoc < minSoc) {
      minSoc = cumSoc;
      mesPiorCaixa = m;
    }

    if (trib.anexo === 'V') mesesNoAnexoV++;
    if (primeiroMesNoAzul === null && resSoc >= 0) primeiroMesNoAzul = m;
    if (paybackSimplesOperacao === null && cumProj >= 0) paybackSimplesOperacao = k;
    if (paybackSociosOperacao === null && teveSaldoNegativoSocios && cumSoc >= 0) {
      paybackSociosOperacao = k;
    }

    fluxosProjeto.push(resProj);
    fluxosSocios.push(resSoc);

    fluxoMensal.push({
      mesContrato: m,
      mesOperacao: k,
      fase: 'Operação',
      alunos,
      ocupacaoSalasPct: ocupacaoSalasMes,
      receitaStudio,
      receitaSalas: sub.receitaBrutaTotal,
      receitaTotal,
      impostosETaxas,
      aluguelPago,
      custosOperacionais,
      custoFixoImovel: aluguelPago + predialExtra * fatorCusto,
      custoFixoEquipe: custoEquipeSemProLaboreBase * fatorCusto,
      custoFixoOutras: outrasDespesasBase * fatorCusto + reposicaoMes,
      parcelaEquipamentos,
      vrgLeasing,
      parcelaLuvas,
      custosTotaisComImpostos,
      resultadoProjeto: resProj,
      parcelaEmprestimo: parcEmp,
      resultadoSocios: resSoc,
      caixaAcumuladoProjeto: cumProj,
      caixaAcumuladoSocios: cumSoc,
      aliquotaSimples: trib.aliquotaSimples,
      anexoSimples: trib.anexo,
      fatorR,
    });
  }

  // Fechamento no mês final H: venda (se informada) + devolução de caução - dívidas remanescentes
  const lucroUltimos12 = fluxosProjeto.slice(-12).reduce((a, b) => a + b, 0);
  const valorVendaFinal =
    p.multiploVendaNegocio > 0 ? Math.max(0, lucroUltimos12) * p.multiploVendaNegocio : 0;

  const saldoEquipFim = calcularSaldoDevedorEquipNoMes(p, capex, H);
  const saldoEmpFim = calcularSaldoDevedorEmprestimoNoMes(p, H);
  const saldoLuvasFim = calcularSaldoDevedorLuvasNoMes(p, capex, H);
  const dividasFinaisEmAberto = saldoEquipFim + saldoEmpFim + saldoLuvasFim;

  const fluxosProjetoFinais = fluxosProjeto.slice();
  fluxosProjetoFinais[H] =
    (fluxosProjetoFinais[H] ?? 0) +
    valorVendaFinal +
    capex.caucaoValor -
    saldoEquipFim -
    saldoLuvasFim;

  const fluxosSociosFinais = fluxosSocios.slice();
  fluxosSociosFinais[H] =
    (fluxosSociosFinais[H] ?? 0) + valorVendaFinal + capex.caucaoValor - dividasFinaisEmAberto;

  const caixaFinalLiquidoSocios =
    cumSoc + valorVendaFinal + capex.caucaoValor - dividasFinaisEmAberto;

  if (!teveSaldoNegativoSocios && paybackSociosOperacao === null) {
    paybackSociosOperacao = 0;
  }

  const rendaFixa = calcularComparativoRendaFixa(fluxosSociosFinais, p.taxaRendaFixaAnual);
  const taxaDescontoLiquidaAnualPct = rendaFixa.taxaLiquidaEquivalenteAnual * 100;
  const imDescLiq = taxaMensalEquivalente(taxaDescontoLiquidaAnualPct);
  let dcumSoc = fluxosSociosFinais[0] ?? 0;
  let paybackDescontadoOperacao: number | null = null;
  for (let m = 1; m <= H; m++) {
    dcumSoc += (fluxosSociosFinais[m] ?? 0) / Math.pow(1 + imDescLiq, m);
    if (m > p.mesesObra && paybackDescontadoOperacao === null && dcumSoc >= 0) {
      paybackDescontadoOperacao = m - p.mesesObra;
    }
  }

  const vplProjeto = calcularVPL(fluxosProjetoFinais, taxaDescontoLiquidaAnualPct);
  const vplSocios = calcularVPL(fluxosSociosFinais, taxaDescontoLiquidaAnualPct);
  const vplRiscoEmpreendedor = calcularVPL(fluxosSociosFinais, p.taxaDescontoRiscoAnual);
  const tirAnualProjeto = calcularTIRAnual(fluxosProjetoFinais);
  const tirAnualSocios = calcularTIRAnual(fluxosSociosFinais);
  const observacaoTirProjeto = explicarTirIndefinida(
    fluxosProjetoFinais,
    tirAnualProjeto,
    'projeto'
  );
  const observacaoTirSocios = explicarTirIndefinida(fluxosSociosFinais, tirAnualSocios, 'sócios');

  const totalAportado = fluxosSociosFinais.filter((v) => v < 0).reduce((acc, v) => acc - v, 0);
  const totalRecebido = fluxosSociosFinais.filter((v) => v > 0).reduce((acc, v) => acc + v, 0);
  const moicSocios = totalAportado > 0 ? totalRecebido / totalAportado : null;

  const exposicaoMaximaCaixa = Math.max(0, -minSoc);
  const capitalGiroNecessario = Math.max(
    0,
    exposicaoMaximaCaixa - Math.max(0, capex.capexImediatoAbertura - p.emprestimoValor)
  );
  const reservaSegurancaValor = p.reservaSegurancaMeses * regime.opexFixoMensal;
  const capitalTotalRecomendado = exposicaoMaximaCaixa + reservaSegurancaValor;

  const resumoAnual: ResumoAnual[] = [];
  for (let i = 0; i < fluxoMensal.length; i += 12) {
    const fatia = fluxoMensal.slice(i, i + 12);
    const abertos = fatia.filter((r) => r.mesOperacao !== null);
    const ultimo = fatia[fatia.length - 1]!;
    resumoAnual.push({
      ano: Math.floor(i / 12) + 1,
      mesInicio: fatia[0]!.mesContrato,
      mesFim: ultimo.mesContrato,
      mesesAbertos: abertos.length,
      alunosMedia:
        abertos.length > 0 ? abertos.reduce((a, r) => a + r.alunos, 0) / abertos.length : 0,
      alunosFim: ultimo.alunos,
      receitaStudio: fatia.reduce((a, r) => a + r.receitaStudio, 0),
      receitaSalas: fatia.reduce((a, r) => a + r.receitaSalas, 0),
      receitaTotal: fatia.reduce((a, r) => a + r.receitaTotal, 0),
      custosTotais: fatia.reduce((a, r) => a + r.custosTotaisComImpostos + r.parcelaEmprestimo, 0),
      resultadoSocios: fatia.reduce((a, r) => a + r.resultadoSocios, 0),
      caixaFinalSocios: ultimo.caixaAcumuladoSocios,
    });
  }

  const balancoUnidades = calcularBalancoUnidades(p, regime);
  const maturidadeDados = calcularMaturidadeDados(p);
  const areaTotalImovel = p.areaTerreo + p.areaPavSuperior;
  const aluguelPorM2 = areaTotalImovel > 0 ? p.aluguelMensal / areaTotalImovel : 0;

  const horasAbertasSemanais = calcularHorasAbertasSemana(p);
  // Cada titular 44h CLT entrega ~40h efetivas em salão (descontando intervalos); cada horista de pico ~20h/sem
  const horasTecnicasSemanais = p.qtdResponsaveis * 40 + p.qtdHoristasPico * 20;
  const picoNovosEfetivo = Math.max(picoNovosAlunosBrutosMes, regime.novosAlunosMes);
  const metricasOperacionais: ResultadoCompleto['metricasOperacionais'] = {
    horasTecnicasSemanais,
    horasAbertasSemanais,
    picoNovosAlunosBrutosMes: picoNovosEfetivo,
    cacImplicitoPico: picoNovosEfetivo > 0 ? p.marketingMensal / picoNovosEfetivo : 0,
    cacImplicitoMaduro: regime.novosAlunosMes > 0 ? p.marketingMensal / regime.novosAlunosMes : 0,
  };

  const alertas = gerarAlertas(
    p,
    cap,
    regime,
    pontoEquilibrioAlunos,
    armadilhaFatorRAcimaEquilibrio,
    exposicaoMaximaCaixa,
    mesesNoAnexoV,
    paybackSimplesOperacao,
    metricasOperacionais
  );

  return {
    premissas: p,
    capacidade: cap,
    capex,
    regime,
    pontoEquilibrioAlunos,
    pontoEquilibrioPctVagas,
    alunosParaLucroDesejado,
    armadilhaFatorRAcimaEquilibrio,
    otimizacaoFatorR,
    fluxoMensal,
    resumoAnual,
    exposicaoMaximaCaixa,
    mesPiorCaixa,
    capitalGiroNecessario,
    reservaSegurancaValor,
    capitalTotalRecomendado,
    primeiroMesNoAzul,
    paybackSimplesOperacao,
    paybackSimplesAssinatura:
      paybackSimplesOperacao !== null ? paybackSimplesOperacao + p.mesesObra : null,
    paybackSociosOperacao,
    paybackSociosAssinatura:
      paybackSociosOperacao !== null
        ? paybackSociosOperacao === 0
          ? 0
          : paybackSociosOperacao + p.mesesObra
        : null,
    paybackDescontadoOperacao,
    vplProjeto,
    vplSocios,
    vplRiscoEmpreendedor,
    tirAnualProjeto,
    tirAnualSocios,
    observacaoTirProjeto,
    observacaoTirSocios,
    moicSocios,
    valorVendaFinal,
    dividasFinaisEmAberto,
    caixaFinalLiquidoSocios,
    mesesNoAnexoV,
    rendaFixa,
    balancoUnidades,
    maturidadeDados,
    aluguelPorM2,
    metricasOperacionais,
    alertas,
  };
}
