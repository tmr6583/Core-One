import type { Premissas, SugestaoOtimizacaoFatorR } from '../dados/tipos';

// Tabelas oficiais do Simples Nacional (LC 123/2006, redação da LC 155/2016)
// [tetoRBT12, aliquotaNominal, parcelaDeduzir]
const FAIXAS_ANEXO_III: ReadonlyArray<readonly [number, number, number]> = [
  [180000, 0.06, 0],
  [360000, 0.112, 9360],
  [720000, 0.135, 17640],
  [1800000, 0.16, 35640],
  [3600000, 0.21, 125640],
  [4800000, 0.33, 648000],
];

const FAIXAS_ANEXO_V: ReadonlyArray<readonly [number, number, number]> = [
  [180000, 0.155, 0],
  [360000, 0.18, 4500],
  [720000, 0.195, 9900],
  [1800000, 0.205, 17100],
  [3600000, 0.23, 62100],
  [4800000, 0.305, 540000],
];

export const LIMITE_FATOR_R = 0.28;
/**
 * Meta mínima usada para calibrar o pró-labore: o limite legal de 28% + 0,2 p.p. de folga,
 * para que arredondamentos mensais não derrubem o Fator R para 27,99% (Anexo V).
 */
export const META_MINIMA_FATOR_R = 0.282;
export const LIMITE_SIMPLES_ANUAL = 4_800_000;

// Parâmetros previdenciários e IRRF vigentes em 2026
// Portaria Interministerial MPS/MF nº 13/2026 (Teto INSS) e Lei nº 15.270/2025 (IRRF 2026)
export const TETO_INSS_2026 = 8475.55;
export const ALIQUOTA_INSS_PRO_LABORE = 0.11;
export const DESCONTO_SIMPLIFICADO_IRRF_2026 = 607.2;

const FAIXAS_IRRF_2026: ReadonlyArray<readonly [number, number, number]> = [
  [2428.8, 0, 0],
  [2826.65, 0.075, 182.16],
  [3751.05, 0.15, 394.16],
  [4664.68, 0.225, 675.49],
  [Infinity, 0.275, 908.73],
];

export interface EncargosProLaborePF {
  inssTotal: number;
  irrfTotal: number;
  totalEncargos: number;
  liquidoSocios: number;
}

/**
 * Calcula INSS (11% limitado ao teto de 2026) e IRRF/DIRPF sobre pró-labore
 * dividido igualmente entre os sócios (premissa `numSocios`).
 * Se `sociosComOutraRendaPF === true`, simula a incidência marginal máxima de 27,5%
 * no ajuste anual (DIRPF) para sócios que já possuem outra renda > R$ 7.350/mês.
 */
export function calcularEncargosProLaborePF(
  proLaboreTotal: number,
  numSocios: number,
  sociosComOutraRendaPF: boolean = false
): EncargosProLaborePF {
  if (!(proLaboreTotal > 0)) {
    return { inssTotal: 0, irrfTotal: 0, totalEncargos: 0, liquidoSocios: 0 };
  }
  const n = Math.max(1, Math.round(numSocios));
  const brutoPorSocio = proLaboreTotal / n;

  // 1. INSS do contribuinte individual (11% limitado ao teto previdenciário)
  const inssPorSocio = Math.min(brutoPorSocio, TETO_INSS_2026) * ALIQUOTA_INSS_PRO_LABORE;

  let irrfPorSocio: number;
  if (sociosComOutraRendaPF) {
    // No ajuste anual com outra renda alta na PF, perde o redutor e tributa a margem em 27,5%
    irrfPorSocio = Math.max(0, brutoPorSocio - inssPorSocio) * 0.275;
  } else {
    const deducaoBase = Math.max(inssPorSocio, DESCONTO_SIMPLIFICADO_IRRF_2026);
    const baseIrrf = Math.max(0, brutoPorSocio - deducaoBase);

    const faixa =
      FAIXAS_IRRF_2026.find(([teto]) => baseIrrf <= teto) ??
      FAIXAS_IRRF_2026[FAIXAS_IRRF_2026.length - 1]!;
    irrfPorSocio = Math.max(0, baseIrrf * faixa[1] - faixa[2]);

    // Redutor adicional da Lei nº 15.270/2025 (isenção até R$ 5.000; transição até R$ 7.350)
    if (brutoPorSocio <= 5000) {
      irrfPorSocio = 0;
    } else if (brutoPorSocio <= 7350) {
      const redutor = Math.max(0, 978.62 - 0.133145 * brutoPorSocio);
      irrfPorSocio = Math.max(0, irrfPorSocio - redutor);
    }
  }

  const inssTotal = inssPorSocio * n;
  const irrfTotal = irrfPorSocio * n;
  const totalEncargos = inssTotal + irrfTotal;

  return {
    inssTotal,
    irrfTotal,
    totalEncargos,
    liquidoSocios: Math.max(0, proLaboreTotal - totalEncargos),
  };
}

export function calcularAliquotaSimplesEfetiva(rbt12: number, anexo: 'III' | 'V'): number {
  const tabela = anexo === 'V' ? FAIXAS_ANEXO_V : FAIXAS_ANEXO_III;
  const primeira = tabela[0]!;
  if (!(rbt12 > 0)) return primeira[1];
  const faixa = tabela.find(([teto]) => rbt12 <= teto) ?? tabela[tabela.length - 1]!;
  return Math.max(0, (rbt12 * faixa[1] - faixa[2]) / rbt12);
}

/**
 * Calcula a folha CLT mensal elegível ao Fator R ANTES do pró-labore,
 * expurgando verbas indenizatórias como VT/VR (LC 123/2006, art. 18, §24).
 * Pagamentos a PJ/MEI e bolsas de estágio (Lei 11.788/2008) não entram.
 */
export function calcularFolhaCltElegivelBase(p: Premissas): number {
  const resp =
    p.vinculoResponsaveis === 'clt'
      ? p.qtdResponsaveis * p.custoResponsavel + p.qtdHoristasPico * p.custoHoristaPico
      : 0;
  const recep = p.vinculoRecepcionista === 'clt' ? p.qtdRecepcionistas * p.custoRecepcionista : 0;
  const limp = p.vinculoLimpeza === 'clt' ? p.qtdLimpeza * p.custoLimpeza : 0;
  const fatorElegivel = Math.min(1, Math.max(0, p.pctElegivelCltFatorR / 100));
  return (resp + recep + limp) * fatorElegivel;
}

export function calcularProLaboreEfetivo(
  p: Premissas,
  receitaBrutaMensal: number,
  folhaCltElegivel: number,
  fatorEscala: number = 1
): number {
  const pisoFixo = p.proLaboreSocios * fatorEscala;
  if (p.modoProLabore !== 'automatico' || p.modoSimples !== 'auto') {
    return pisoFixo;
  }
  if (!(receitaBrutaMensal > 0)) return pisoFixo;
  const meta = Math.max(META_MINIMA_FATOR_R, p.metaFatorRPct / 100);
  const necessario = Math.max(0, receitaBrutaMensal * meta - folhaCltElegivel);
  // Arredonda para cima em centenas; a tolerância evita que 28.200,000000004 vire 28.300 por erro de ponto flutuante.
  const arredondado = necessario > 0 ? Math.ceil(necessario / 100 - 1e-9) * 100 : 0;
  return Math.max(pisoFixo, arredondado);
}

export function calcularFolhaElegivelFatorR(p: Premissas, proLaboreOverride?: number): number {
  const pl = proLaboreOverride ?? p.proLaboreSocios;
  return calcularFolhaCltElegivelBase(p) + pl;
}

export function calcularCustoEquipeSemProLabore(p: Premissas): number {
  return (
    p.qtdResponsaveis * p.custoResponsavel +
    p.qtdHoristasPico * p.custoHoristaPico +
    p.qtdEstagiarios * p.custoEstagiario +
    p.qtdRecepcionistas * p.custoRecepcionista +
    p.qtdLimpeza * p.custoLimpeza
  );
}

export function calcularCustoEquipeTotal(p: Premissas, proLaboreOverride?: number): number {
  return calcularCustoEquipeSemProLabore(p) + (proLaboreOverride ?? p.proLaboreSocios);
}

export interface ResultadoTributacao {
  anexo: 'III' | 'V' | 'manual';
  anexoSalas: 'III' | 'V' | 'manual';
  aliquotaSimples: number;
  aliquotaSalas: number;
  taxaCartaoStudio: number;
  taxaCartaoSalas: number;
  fatorR: number;
}

export function calcularTributacao(
  p: Premissas,
  rbt12: number,
  fatorR: number
): ResultadoTributacao {
  const taxaCartaoStudio = p.taxaCartaoStudioPct / 100;
  const taxaCartaoSalas = p.taxaCartaoSalasPct / 100;

  if (p.modoSimples === 'manual') {
    const manual = p.aliquotaSimplesManualPct / 100;
    return {
      anexo: 'manual',
      anexoSalas: 'manual',
      aliquotaSimples: manual,
      aliquotaSalas: manual,
      taxaCartaoStudio,
      taxaCartaoSalas,
      fatorR,
    };
  }

  const anexo: 'III' | 'V' = fatorR >= LIMITE_FATOR_R ? 'III' : 'V';
  const anexoSalas: 'III' | 'V' = p.segregarSalasAnexoIII ? 'III' : anexo;
  const aliquotaSimples = calcularAliquotaSimplesEfetiva(rbt12, anexo);
  const aliquotaSalas = calcularAliquotaSimplesEfetiva(rbt12, anexoSalas);

  return {
    anexo,
    anexoSalas,
    aliquotaSimples,
    aliquotaSalas,
    taxaCartaoStudio,
    taxaCartaoSalas,
    fatorR,
  };
}

/**
 * Avalia se a empresa está caindo no Anexo V e estima se instituir pró-labore
 * estratégico para atingir a meta de Fator R gera economia líquida real aos sócios,
 * considerando INSS (11% c/ teto 2026) + IRRF/DIRPF 2026 e respeitando a segregação
 * das salas no Anexo III (quando ativa, a economia incide apenas sobre o Estúdio).
 */
export function calcularOtimizacaoFatorR(
  p: Premissas,
  receitaBrutaTotal: number,
  receitaBrutaStudio: number,
  folhaAtual: number,
  proLaboreAtual: number,
  anexoAtual: 'III' | 'V' | 'manual',
  aliquotaAtualStudio: number,
  numSocios: number = p.numSocios
): SugestaoOtimizacaoFatorR {
  const fatorRAtual = receitaBrutaTotal > 0 ? folhaAtual / receitaBrutaTotal : 1;

  if (p.modoSimples !== 'auto' || anexoAtual !== 'V' || receitaBrutaTotal <= 0) {
    return {
      ativa: false,
      anexoAtual,
      fatorRAtual,
      proLaboreSugerido: 0,
      economiaImpostoMensal: 0,
      custoInssProLaboreMensal: 0,
      custoIrpfProLaboreMensal: 0,
      numSociosAssumido: numSocios,
      ganhoLiquidoMensalSocios: 0,
    };
  }

  const meta = Math.max(META_MINIMA_FATOR_R, p.metaFatorRPct / 100);
  const folhaAlvo = receitaBrutaTotal * meta;
  const proLaboreAdicional = Math.max(0, folhaAlvo - folhaAtual);
  const proLaboreSugerido = proLaboreAtual + proLaboreAdicional;

  const aliquotaIII = calcularAliquotaSimplesEfetiva(receitaBrutaTotal * 12, 'III');
  const baseEconomia = p.segregarSalasAnexoIII ? receitaBrutaStudio : receitaBrutaTotal;
  const economiaImpostoMensal = Math.max(0, (aliquotaAtualStudio - aliquotaIII) * baseEconomia);

  const encAntes = calcularEncargosProLaborePF(proLaboreAtual, numSocios, p.sociosComOutraRendaPF);
  const encDepois = calcularEncargosProLaborePF(
    proLaboreSugerido,
    numSocios,
    p.sociosComOutraRendaPF
  );
  const custoInssProLaboreMensal = Math.max(0, encDepois.inssTotal - encAntes.inssTotal);
  const custoIrpfProLaboreMensal = Math.max(0, encDepois.irrfTotal - encAntes.irrfTotal);
  const ganhoLiquidoMensalSocios =
    economiaImpostoMensal - custoInssProLaboreMensal - custoIrpfProLaboreMensal;

  const ativa = ganhoLiquidoMensalSocios > 100;
  const motivoNaoAtiva = !ativa
    ? `Usar apenas pró-labore (R$ ${Math.round(proLaboreSugerido).toLocaleString('pt-BR')}/mês p/ ${numSocios} sócios) gera INSS + IR de R$ ${Math.round(custoInssProLaboreMensal + custoIrpfProLaboreMensal).toLocaleString('pt-BR')}/mês, superando a economia de R$ ${Math.round(economiaImpostoMensal).toLocaleString('pt-BR')}/mês no Simples. Combine equipe em CLT + pró-labore dinâmico.`
    : undefined;

  return {
    ativa,
    anexoAtual,
    fatorRAtual,
    proLaboreSugerido,
    economiaImpostoMensal,
    custoInssProLaboreMensal,
    custoIrpfProLaboreMensal,
    numSociosAssumido: numSocios,
    ganhoLiquidoMensalSocios,
    motivoNaoAtiva,
  };
}
