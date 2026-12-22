import type { ComparativoRendaFixa } from '../dados/tipos';

/**
 * Tabela regressiva de IR da Renda Fixa brasileira:
 * - Até 180 dias (<= 5 meses completos): 22,5%
 * - 181 a 360 dias (6 a 11 meses): 20,0%
 * - 361 a 720 dias (12 a 23 meses): 17,5%
 * - Acima de 720 dias (>= 24 meses): 15,0%
 */
export function aliquotaIrRegressivoMeses(mesesAplicados: number): number {
  if (mesesAplicados <= 5) return 0.225;
  if (mesesAplicados <= 11) return 0.2;
  if (mesesAplicados <= 23) return 0.175;
  return 0.15;
}

export function taxaMensalEquivalente(taxaAnualPct: number): number {
  const anual = Math.max(-99, taxaAnualPct) / 100;
  return Math.pow(1 + anual, 1 / 12) - 1;
}

export function calcularVPL(fluxos: number[], taxaAnualPct: number): number {
  const im = taxaMensalEquivalente(taxaAnualPct);
  let total = 0;
  for (let i = 0; i < fluxos.length; i++) {
    total += (fluxos[i] ?? 0) / Math.pow(1 + im, i);
  }
  return total;
}

/**
 * TIR anualizada por bisseção garantida sobre taxa mensal equivalente,
 * verificando troca de sinal e resíduo de VPL < R$ 0,01.
 */
export function calcularTIRAnual(fluxos: number[]): number | null {
  if (fluxos.length < 2) return null;

  let temNegativo = false;
  let temPositivo = false;
  for (const f of fluxos) {
    if (f < -1e-6) temNegativo = true;
    if (f > 1e-6) temPositivo = true;
  }
  if (!temNegativo || !temPositivo) return null;

  const npvMensal = (im: number): number => {
    let acc = 0;
    for (let i = 0; i < fluxos.length; i++) {
      acc += (fluxos[i] ?? 0) / Math.pow(1 + im, i);
    }
    return acc;
  };

  let lo = -0.45; // ~ -99,9% a.a.
  let hi = 0.5; // ~ +12.874% a.a.
  const fLo = npvMensal(lo);
  let fHi = npvMensal(hi);

  // Se ainda positivo em +50%/mês, expande até 500%/mês
  while (fLo > 0 && fHi > 0 && hi < 5) {
    hi *= 2;
    fHi = npvMensal(hi);
  }

  if (!Number.isFinite(fLo) || !Number.isFinite(fHi) || fLo * fHi > 0) {
    return null;
  }

  for (let it = 0; it < 90; it++) {
    const mid = (lo + hi) / 2;
    const fMid = npvMensal(mid);
    if (!Number.isFinite(fMid)) return null;
    if (Math.abs(fMid) < 1e-6) {
      lo = mid;
      hi = mid;
      break;
    }
    if (fLo * fMid <= 0) {
      hi = mid;
    } else {
      lo = mid;
    }
  }

  const imFinal = (lo + hi) / 2;
  if (Math.abs(npvMensal(imFinal)) > 0.5) return null;
  const anual = Math.pow(1 + imFinal, 12) - 1;
  return Number.isFinite(anual) ? anual : null;
}

/**
 * Fundo Espelho em Renda Fixa:
 * Cada desembolso dos sócios (fluxoSocios[m] < 0) é aplicado na data m à taxa bruta
 * informada (CDI/Selic) e resgatado no horizonte H com IR regressivo exato para o prazo (H - m).
 * As retiradas positivas do negócio são capitalizadas à taxa líquida equivalente até H para
 * comparação justa de patrimônio acumulado no fim do período.
 */
export function calcularComparativoRendaFixa(
  fluxoSocios: number[],
  taxaBrutaAnualPct: number
): ComparativoRendaFixa {
  const H = Math.max(1, fluxoSocios.length - 1);
  const imBruto = taxaMensalEquivalente(taxaBrutaAnualPct);

  const irHorizonte = aliquotaIrRegressivoMeses(H);
  const fatorBrutoH = Math.pow(1 + Math.max(0, taxaBrutaAnualPct) / 100, H / 12);
  const fatorLiqH = 1 + (fatorBrutoH - 1) * (1 - irHorizonte);
  const taxaLiquidaEquivalenteAnual = Math.pow(Math.max(1e-6, fatorLiqH), 12 / H) - 1;
  const imLiq = Math.pow(1 + taxaLiquidaEquivalenteAnual, 1 / 12) - 1;

  let totalAportadoSocios = 0;
  let somaIrPonderado = 0;
  let somaLucroBrutoRF = 0;
  let patrimonioFinalRendaFixa = 0;
  let patrimonioFinalNegocio = 0;

  for (let m = 0; m <= H; m++) {
    const f = fluxoSocios[m] ?? 0;
    const mesesRestantes = H - m;

    if (f < 0) {
      const aporte = -f;
      totalAportadoSocios += aporte;
      const montanteBruto = aporte * Math.pow(1 + imBruto, mesesRestantes);
      const lucroBruto = Math.max(0, montanteBruto - aporte);
      const ir = aliquotaIrRegressivoMeses(mesesRestantes);
      patrimonioFinalRendaFixa += aporte + lucroBruto * (1 - ir);
      somaLucroBrutoRF += lucroBruto;
      somaIrPonderado += lucroBruto * ir;
    } else if (f > 0) {
      patrimonioFinalNegocio += f * Math.pow(1 + imLiq, mesesRestantes);
    }
  }

  const aliquotaIrMediaPonderada =
    somaLucroBrutoRF > 0 ? somaIrPonderado / somaLucroBrutoRF : irHorizonte;

  const ganhoAcimaRendaFixaFinal = patrimonioFinalNegocio - patrimonioFinalRendaFixa;
  const ganhoAcimaRendaFixaHoje = fluxoSocios.reduce(
    (acc, f, i) => acc + f / Math.pow(1 + imLiq, i),
    0
  );

  // Curva mês a mês de evolução patrimonial comparada
  const curvaMensal: Array<{
    mes: number;
    patrimonioNegocio: number;
    patrimonioRendaFixa: number;
  }> = [];

  for (let t = 0; t <= H; t++) {
    let rfT = 0;
    let negT = 0;
    for (let m = 0; m <= t; m++) {
      const f = fluxoSocios[m] ?? 0;
      const dt = t - m;
      if (f < 0) {
        const aporte = -f;
        const bruto = aporte * Math.pow(1 + imBruto, dt);
        const ir = aliquotaIrRegressivoMeses(dt);
        rfT += aporte + Math.max(0, bruto - aporte) * (1 - ir);
      } else if (f > 0) {
        negT += f * Math.pow(1 + imLiq, dt);
      }
    }
    curvaMensal.push({
      mes: t,
      patrimonioNegocio: negT,
      patrimonioRendaFixa: rfT,
    });
  }

  return {
    taxaBrutaAnual: taxaBrutaAnualPct / 100,
    taxaLiquidaEquivalenteAnual,
    aliquotaIrMediaPonderada,
    totalAportadoSocios,
    patrimonioFinalRendaFixa,
    patrimonioFinalNegocio,
    ganhoAcimaRendaFixaFinal,
    ganhoAcimaRendaFixaHoje,
    curvaMensal,
  };
}
