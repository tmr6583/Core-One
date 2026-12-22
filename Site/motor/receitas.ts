import type { DetalheSublocacao, Premissas } from '../dados/tipos';

export function calcularMixHorasSalas(p: Premissas): {
  pctAvulsa: number;
  pctTurno: number;
  pctPacote: number;
} {
  const av = Math.max(0, p.pctHorasAvulsa) / 100;
  const tu = Math.max(0, p.pctHorasTurno) / 100;
  const soma = av + tu;
  if (soma > 1) {
    return { pctAvulsa: av / soma, pctTurno: tu / soma, pctPacote: 0 };
  }
  return { pctAvulsa: av, pctTurno: tu, pctPacote: 1 - soma };
}

export function calcularSublocacao(
  p: Premissas,
  horasDisponiveisPorSala: number,
  ocupacaoEfetivaPct: number,
  aliquotaSimples: number,
  fatorPreco: number = 1,
  fatorCusto: number = 1,
  /** Fração das salas com contrato mensal já ocupadas (rampa das salas; 1 = todas). */
  fatorRampaContratos: number = 1
): DetalheSublocacao {
  const totalSalas = Math.max(0, Math.round(p.numSalas));
  if (totalSalas === 0) {
    return {
      salasPorHora: 0,
      salasMensais: 0,
      horasVendidasPorSala: 0,
      horasVendidasTotal: 0,
      precoMedioHora: 0,
      receitaPorHora: 0,
      receitaContratoMensal: 0,
      receitaBrutaTotal: 0,
      impostoSalas: 0,
      taxaCartaoSalas: 0,
      comissaoPlataforma: 0,
      custoVariavelTotal: 0,
      receitaLiquidaSalas: 0,
    };
  }

  const salasMensais = Math.min(totalSalas, Math.max(0, Math.round(p.salasContratoMensal)));
  const salasPorHora = totalSalas - salasMensais;

  const ocup = Math.min(100, Math.max(0, ocupacaoEfetivaPct)) / 100;
  const horasVendidasPorSala = horasDisponiveisPorSala * ocup;
  const horasVendidasTotal = salasPorHora * horasVendidasPorSala;

  const { pctAvulsa, pctTurno, pctPacote } = calcularMixHorasSalas(p);
  const precoMedioHora =
    (p.precoHoraSala * pctPacote + p.precoHoraAvulsa * pctAvulsa + p.precoHoraTurno * pctTurno) *
    fatorPreco;

  const receitaPorHora = horasVendidasTotal * precoMedioHora;
  const receitaContratoMensal =
    salasMensais *
    p.valorContratoMensalSala *
    fatorPreco *
    Math.min(1, Math.max(0, fatorRampaContratos));
  const receitaBrutaTotal = receitaPorHora + receitaContratoMensal;

  const impostoSalas = receitaBrutaTotal * aliquotaSimples;
  const taxaCartaoSalas = receitaBrutaTotal * (p.taxaCartaoSalasPct / 100);
  const comissaoPlataforma = receitaPorHora * (p.comissaoPlataformaSalasPct / 100);
  const custoVariavelTotal = horasVendidasTotal * p.custoVariavelHoraSala * fatorCusto;

  const receitaLiquidaSalas =
    receitaBrutaTotal - impostoSalas - taxaCartaoSalas - comissaoPlataforma - custoVariavelTotal;

  return {
    salasPorHora,
    salasMensais,
    horasVendidasPorSala,
    horasVendidasTotal,
    precoMedioHora,
    receitaPorHora,
    receitaContratoMensal,
    receitaBrutaTotal,
    impostoSalas,
    taxaCartaoSalas,
    comissaoPlataforma,
    custoVariavelTotal,
    receitaLiquidaSalas,
  };
}
