import type { DetalheCapex, Premissas } from '../dados/tipos';

export function calcularPMT(principal: number, taxaMensal: number, prazoMeses: number): number {
  if (!(principal > 0) || prazoMeses <= 0) return 0;
  if (!(taxaMensal > 0)) return principal / prazoMeses;
  return (principal * taxaMensal) / (1 - Math.pow(1 + taxaMensal, -prazoMeses));
}

export function calcularSaldoDevedorPrice(
  principal: number,
  taxaMensal: number,
  prazoMeses: number,
  parcelasPagas: number
): number {
  if (!(principal > 0) || prazoMeses <= 0 || parcelasPagas >= prazoMeses) return 0;
  const pagas = Math.max(0, parcelasPagas);
  if (!(taxaMensal > 0)) return principal * (1 - pagas / prazoMeses);
  const pmt = calcularPMT(principal, taxaMensal, prazoMeses);
  return (pmt * (1 - Math.pow(1 + taxaMensal, -(prazoMeses - pagas)))) / taxaMensal;
}

/**
 * Define o valor base da musculação MoveX conforme modalidade:
 * - À vista ou CDC bancário com juros (onde o banco paga a fábrica à vista): usa preço à vista c/ 12% desconto.
 * - Parcelamento direto sem juros (taxa = 0) ou Leasing: usa preço de tabela a prazo.
 */
export function obterValorMusculacaoModalidade(p: Premissas): number {
  if (
    p.modeloEquipamentos === 'avista' ||
    (p.modeloEquipamentos === 'financiado' && p.financTaxaMensal > 0)
  ) {
    return p.equipMusculacaoAvista;
  }
  return p.equipMusculacaoPrazo;
}

export interface ParcelamentoLuvas {
  entradaOuAvista: number;
  parcelado: number;
  parcelaMensal: number;
  /** Mês do contrato da 1ª parcela (null quando à vista). */
  mesPrimeiraParcela: number | null;
  jurosTotais: number;
}

/**
 * Luvas à vista (luvasParcelas = 0) ou parceladas com o locador:
 * entrada na assinatura (mês 0) e o restante em parcelas mensais (Price; sem juros = parcelas iguais),
 * começando no 1º mês do contrato (assinatura) ou no 1º mês de operação (abertura).
 */
export function calcularParcelamentoLuvas(p: Premissas): ParcelamentoLuvas {
  const luvas = Math.max(0, p.luvas);
  const n = Math.round(p.luvasParcelas);
  if (!(luvas > 0) || n <= 0) {
    return {
      entradaOuAvista: luvas,
      parcelado: 0,
      parcelaMensal: 0,
      mesPrimeiraParcela: null,
      jurosTotais: 0,
    };
  }
  const entrada = luvas * (Math.min(100, Math.max(0, p.luvasEntradaPct)) / 100);
  const parcelado = Math.max(0, luvas - entrada);
  if (!(parcelado > 0)) {
    return {
      entradaOuAvista: luvas,
      parcelado: 0,
      parcelaMensal: 0,
      mesPrimeiraParcela: null,
      jurosTotais: 0,
    };
  }
  const parcelaMensal = calcularPMT(parcelado, p.luvasTaxaMensal / 100, n);
  const mesPrimeiraParcela =
    p.luvasInicioParcelas === 'abertura' ? Math.max(0, p.mesesObra) + 1 : 1;
  return {
    entradaOuAvista: entrada,
    parcelado,
    parcelaMensal,
    mesPrimeiraParcela,
    jurosTotais: Math.max(0, parcelaMensal * n - parcelado),
  };
}

export function calcularCapex(p: Premissas): DetalheCapex {
  const obraBase = p.obraTerreo + p.obraPavSuperior;
  const obraTotal = obraBase * (1 + p.contingenciaObraPct / 100);

  // Infraestrutura física e mobiliário (pagos na implantação independente da modalidade dos aparelhos)
  const infraComplementar = p.equipSplits + p.equipMobiliarioMacas + p.equipTiAcesso;
  const muscBase = obterValorMusculacaoModalidade(p);
  const parqueBase = muscBase + p.equipPilates + p.equipCardioPesos;

  const equipamentosTotalLista = parqueBase + infraComplementar;

  let equipamentosEntradaOuAvista = equipamentosTotalLista;
  let equipamentosFinanciado = 0;
  let parcelaEquipMensal = 0;
  let jurosMediosMensaisEquip = 0;
  let principalMedioMensalEquip = 0;

  if (p.modeloEquipamentos === 'financiado' && p.financPrazoMeses > 0) {
    const entradaParque = parqueBase * (p.financEntradaPct / 100);
    equipamentosFinanciado = Math.max(0, parqueBase - entradaParque);
    equipamentosEntradaOuAvista = entradaParque + infraComplementar;
    const i = p.financTaxaMensal / 100;
    parcelaEquipMensal = calcularPMT(equipamentosFinanciado, i, p.financPrazoMeses);
    principalMedioMensalEquip = equipamentosFinanciado / p.financPrazoMeses;
    jurosMediosMensaisEquip = Math.max(0, parcelaEquipMensal - principalMedioMensalEquip);
  } else if (p.modeloEquipamentos === 'leasing') {
    equipamentosEntradaOuAvista = infraComplementar;
    parcelaEquipMensal = p.leasingMensal;
  }

  const freteLicencas = p.freteLicencas;
  const custosPreOperacionais = p.custosPreOperacionais;
  const luvas = p.luvas;
  const parcLuvas = calcularParcelamentoLuvas(p);
  const caucaoValor = p.caucaoMeses * p.aluguelMensal;
  const capexImediatoAbertura =
    obraTotal +
    equipamentosEntradaOuAvista +
    freteLicencas +
    custosPreOperacionais +
    parcLuvas.entradaOuAvista +
    caucaoValor;

  const depreciacaoMensalObra = p.prazoContratoMeses > 0 ? obraTotal / p.prazoContratoMeses : 0;
  const amortizacaoMensalLuvas = p.prazoContratoMeses > 0 ? luvas / p.prazoContratoMeses : 0;
  const amortizacaoMensalPreOp =
    p.prazoContratoMeses > 0 ? custosPreOperacionais / p.prazoContratoMeses : 0;
  const baseDepreciavelEquip =
    p.modeloEquipamentos === 'leasing' ? infraComplementar : equipamentosTotalLista;
  const depreciacaoMensalEquip =
    p.vidaUtilEquipAnos > 0 ? baseDepreciavelEquip / (p.vidaUtilEquipAnos * 12) : 0;

  return {
    obraTotal,
    equipamentosTotalLista,
    equipamentosEntradaOuAvista,
    equipamentosFinanciado,
    parcelaEquipMensal,
    freteLicencas,
    custosPreOperacionais,
    luvas,
    luvasEntradaOuAvista: parcLuvas.entradaOuAvista,
    luvasParcelado: parcLuvas.parcelado,
    parcelaLuvasMensal: parcLuvas.parcelaMensal,
    mesPrimeiraParcelaLuvas: parcLuvas.mesPrimeiraParcela,
    jurosMediosMensaisLuvas:
      parcLuvas.parcelado > 0 ? parcLuvas.jurosTotais / Math.round(p.luvasParcelas) : 0,
    caucaoValor,
    capexImediatoAbertura,
    depreciacaoMensalObra,
    depreciacaoMensalEquip,
    depreciacaoMensalTotal: depreciacaoMensalObra + depreciacaoMensalEquip,
    amortizacaoMensalLuvas,
    amortizacaoMensalPreOp,
    jurosMediosMensaisEquip,
    principalMedioMensalEquip,
  };
}

export function calcularParcelaEquipNoMes(
  p: Premissas,
  capex: DetalheCapex,
  mesOperacao: number
): number {
  if (p.modeloEquipamentos === 'avista') return 0;
  if (p.modeloEquipamentos === 'financiado') {
    if (p.financPrazoMeses <= 0) return 0;
    return mesOperacao <= p.financPrazoMeses ? capex.parcelaEquipMensal : 0;
  }
  // Leasing
  if (p.leasingPrazoMeses > 0 && mesOperacao > p.leasingPrazoMeses) return 0;
  return p.leasingMensal;
}

export function calcularVrgLeasingNoMes(p: Premissas, mesOperacao: number): number {
  if (p.modeloEquipamentos !== 'leasing' || p.leasingPrazoMeses <= 0 || p.leasingVrgPct <= 0) {
    return 0;
  }
  if (mesOperacao !== p.leasingPrazoMeses + 1) return 0;
  const parquePrazo = p.equipMusculacaoPrazo + p.equipPilates + p.equipCardioPesos;
  return parquePrazo * (p.leasingVrgPct / 100);
}

export function calcularSaldoDevedorEquipNoMes(
  p: Premissas,
  capex: DetalheCapex,
  mesContrato: number
): number {
  if (p.modeloEquipamentos !== 'financiado' || p.financPrazoMeses <= 0) return 0;
  const mesesPagos = Math.max(0, mesContrato - p.mesesObra);
  return calcularSaldoDevedorPrice(
    capex.equipamentosFinanciado,
    p.financTaxaMensal / 100,
    p.financPrazoMeses,
    mesesPagos
  );
}

export function calcularParcelaEmprestimoNoMes(p: Premissas, mesContrato: number): number {
  if (!(p.emprestimoValor > 0)) return 0;
  const i = p.emprestimoTaxaMensal / 100;
  if (mesContrato <= p.emprestimoCarenciaMeses) {
    return p.emprestimoValor * i;
  }
  if (p.emprestimoPrazoMeses <= 0) {
    return mesContrato === p.emprestimoCarenciaMeses + 1 ? p.emprestimoValor * (1 + i) : 0;
  }
  if (mesContrato <= p.emprestimoCarenciaMeses + p.emprestimoPrazoMeses) {
    return calcularPMT(p.emprestimoValor, i, p.emprestimoPrazoMeses);
  }
  return 0;
}

export function calcularSaldoDevedorEmprestimoNoMes(p: Premissas, mesContrato: number): number {
  if (!(p.emprestimoValor > 0)) return 0;
  if (mesContrato <= p.emprestimoCarenciaMeses) return p.emprestimoValor;
  if (p.emprestimoPrazoMeses <= 0) return 0;
  const pagas = mesContrato - p.emprestimoCarenciaMeses;
  return calcularSaldoDevedorPrice(
    p.emprestimoValor,
    p.emprestimoTaxaMensal / 100,
    p.emprestimoPrazoMeses,
    pagas
  );
}

/** Parcela das luvas paga no mês do contrato informado (0 quando à vista ou fora do prazo). */
export function calcularParcelaLuvasNoMes(
  p: Premissas,
  capex: DetalheCapex,
  mesContrato: number
): number {
  const ini = capex.mesPrimeiraParcelaLuvas;
  if (ini === null || !(capex.luvasParcelado > 0)) return 0;
  const n = Math.round(p.luvasParcelas);
  return mesContrato >= ini && mesContrato < ini + n ? capex.parcelaLuvasMensal : 0;
}

/** Saldo devedor das luvas ao fim do mês do contrato informado (após pagar a parcela do mês). */
export function calcularSaldoDevedorLuvasNoMes(
  p: Premissas,
  capex: DetalheCapex,
  mesContrato: number
): number {
  const ini = capex.mesPrimeiraParcelaLuvas;
  if (ini === null || !(capex.luvasParcelado > 0)) return 0;
  const n = Math.round(p.luvasParcelas);
  const pagas = Math.min(n, Math.max(0, mesContrato - ini + 1));
  return calcularSaldoDevedorPrice(capex.luvasParcelado, p.luvasTaxaMensal / 100, n, pagas);
}

/** Resumo para a tela: quanto se paga no total quando o item é parcelado. */
export interface ResumoParcelamento {
  ativo: boolean;
  /** 'parcelado' (luvas ou CDC) ou 'leasing' (aluguel dos aparelhos, sem juros explícitos). */
  tipo: 'avista' | 'parcelado' | 'leasing';
  /** Valor residual (VRG) pago ao fim do leasing para ficar com os aparelhos. */
  valorResidual: number;
  valorAVista: number;
  entrada: number;
  parcelado: number;
  qtdParcelas: number;
  parcela: number;
  taxaMensalPct: number;
  /** Entrada + soma das parcelas. */
  valorFinal: number;
  /** Juros pagos (soma das parcelas − valor parcelado). */
  juros: number;
  /** Valor final − preço à vista (inclui a diferença de tabela dos aparelhos). */
  acrescimoSobreAVista: number;
}

export function resumirParcelamentoLuvas(p: Premissas, capex: DetalheCapex): ResumoParcelamento {
  const n = capex.luvasParcelado > 0 ? Math.round(p.luvasParcelas) : 0;
  const valorFinal = capex.luvasEntradaOuAvista + capex.parcelaLuvasMensal * n;
  return {
    ativo: n > 0,
    tipo: n > 0 ? 'parcelado' : 'avista',
    valorResidual: 0,
    valorAVista: capex.luvas,
    entrada: capex.luvasEntradaOuAvista,
    parcelado: capex.luvasParcelado,
    qtdParcelas: n,
    parcela: capex.parcelaLuvasMensal,
    taxaMensalPct: p.luvasTaxaMensal,
    valorFinal,
    juros: Math.max(0, capex.parcelaLuvasMensal * n - capex.luvasParcelado),
    acrescimoSobreAVista: valorFinal - capex.luvas,
  };
}

/**
 * Parque de aparelhos (musculação + Pilates + cardio) no CDC ou em leasing;
 * a infraestrutura (mobiliário, TI, splits) é sempre paga na abertura.
 */
export function resumirParcelamentoEquip(p: Premissas, capex: DetalheCapex): ResumoParcelamento {
  const valorAVista = p.equipMusculacaoAvista + p.equipPilates + p.equipCardioPesos;
  if (p.modeloEquipamentos === 'leasing') {
    // Prazo 0 = locação contínua: considera as parcelas pagas no horizonte da projeção.
    const n =
      p.leasingPrazoMeses > 0
        ? Math.round(p.leasingPrazoMeses)
        : Math.max(0, p.horizonteMeses - p.mesesObra);
    const vrg =
      p.leasingPrazoMeses > 0 && p.leasingVrgPct > 0
        ? (p.equipMusculacaoPrazo + p.equipPilates + p.equipCardioPesos) * (p.leasingVrgPct / 100)
        : 0;
    const valorFinal = p.leasingMensal * n + vrg;
    return {
      ativo: n > 0 && p.leasingMensal > 0,
      tipo: 'leasing',
      valorResidual: vrg,
      valorAVista,
      entrada: 0,
      parcelado: 0,
      qtdParcelas: n,
      parcela: p.leasingMensal,
      taxaMensalPct: 0,
      valorFinal,
      juros: 0,
      acrescimoSobreAVista: valorFinal - valorAVista,
    };
  }
  const ativo = p.modeloEquipamentos === 'financiado' && p.financPrazoMeses > 0;
  const n = ativo ? Math.round(p.financPrazoMeses) : 0;
  const parqueBase = obterValorMusculacaoModalidade(p) + p.equipPilates + p.equipCardioPesos;
  const entrada = ativo ? parqueBase - capex.equipamentosFinanciado : valorAVista;
  const valorFinal = entrada + capex.parcelaEquipMensal * n;
  return {
    ativo,
    tipo: ativo ? 'parcelado' : 'avista',
    valorResidual: 0,
    valorAVista,
    entrada,
    parcelado: ativo ? capex.equipamentosFinanciado : 0,
    qtdParcelas: n,
    parcela: ativo ? capex.parcelaEquipMensal : 0,
    taxaMensalPct: p.financTaxaMensal,
    valorFinal,
    juros: ativo ? Math.max(0, capex.parcelaEquipMensal * n - capex.equipamentosFinanciado) : 0,
    acrescimoSobreAVista: valorFinal - valorAVista,
  };
}

/**
 * Mês do contrato usado como "mês maduro" na DRE: o mês em que a rampa de alunos termina
 * (mesesObra + mesesRampa; no mínimo o 1º mês de operação).
 */
export function mesContratoReferenciaMaduro(p: Premissas): number {
  return Math.max(0, Math.round(p.mesesObra)) + Math.max(1, Math.round(p.mesesRampa));
}

/**
 * Juros incorridos no mês (regime de competência, método dos juros efetivos — CPC 48):
 * saldo devedor no início do mês × taxa mensal. Na tabela Price é a parte de juros da parcela.
 */
export function calcularJurosEquipNoMes(
  p: Premissas,
  capex: DetalheCapex,
  mesOperacao: number
): number {
  if (p.modeloEquipamentos !== 'financiado' || p.financPrazoMeses <= 0) return 0;
  const i = p.financTaxaMensal / 100;
  if (!(i > 0) || mesOperacao < 1 || mesOperacao > p.financPrazoMeses) return 0;
  return (
    calcularSaldoDevedorPrice(
      capex.equipamentosFinanciado,
      i,
      p.financPrazoMeses,
      mesOperacao - 1
    ) * i
  );
}

export function calcularJurosEmprestimoNoMes(p: Premissas, mesContrato: number): number {
  if (!(p.emprestimoValor > 0) || mesContrato < 1) return 0;
  const i = p.emprestimoTaxaMensal / 100;
  if (!(i > 0)) return 0;
  const car = Math.max(0, p.emprestimoCarenciaMeses);
  if (mesContrato <= car) return p.emprestimoValor * i;
  if (p.emprestimoPrazoMeses <= 0) return mesContrato === car + 1 ? p.emprestimoValor * i : 0;
  if (mesContrato > car + p.emprestimoPrazoMeses) return 0;
  const pagas = mesContrato - car - 1;
  return calcularSaldoDevedorPrice(p.emprestimoValor, i, p.emprestimoPrazoMeses, pagas) * i;
}

export function calcularJurosLuvasNoMes(
  p: Premissas,
  capex: DetalheCapex,
  mesContrato: number
): number {
  const ini = capex.mesPrimeiraParcelaLuvas;
  if (ini === null || !(capex.luvasParcelado > 0)) return 0;
  const i = p.luvasTaxaMensal / 100;
  const n = Math.round(p.luvasParcelas);
  if (!(i > 0) || mesContrato < ini || mesContrato >= ini + n) return 0;
  return calcularSaldoDevedorPrice(capex.luvasParcelado, i, n, mesContrato - ini) * i;
}
