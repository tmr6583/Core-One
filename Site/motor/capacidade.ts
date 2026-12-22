import type { CapacidadeCalculada, Premissas } from '../dados/tipos';

const SEMANAS_POR_MES = 52 / 12;

export function calcularHorasAbertasMes(p: Premissas): number {
  const h = (abre: number, fecha: number) => Math.max(0, fecha - abre);
  return (
    h(p.abreSemana, p.fechaSemana) * p.diasUteisMes +
    h(p.abreSabado, p.fechaSabado) * p.sabadosMes +
    h(p.abreDomingo, p.fechaDomingo) * p.domingosMes
  );
}

export function calcularHorasSalasMes(p: Premissas): number {
  const h = (abre: number, fecha: number) => Math.max(0, fecha - abre);
  return (
    h(p.abreSalasSemana, p.fechaSalasSemana) * p.diasUteisMes +
    h(p.abreSalasSabado, p.fechaSalasSabado) * p.sabadosMes
  );
}

export function calcularHorasAbertasSemana(p: Premissas): number {
  const h = (abre: number, fecha: number) => Math.max(0, fecha - abre);
  return (
    h(p.abreSemana, p.fechaSemana) * (p.diasUteisMes > 0 ? 5 : 0) +
    h(p.abreSabado, p.fechaSabado) * (p.sabadosMes > 0 ? 1 : 0) +
    h(p.abreDomingo, p.fechaDomingo) * (p.domingosMes > 0 ? 1 : 0)
  );
}

export function calcularCapacidade(p: Premissas): CapacidadeCalculada {
  const horasAbertasMes = calcularHorasAbertasMes(p);
  const horasDisponiveisPorSala = calcularHorasSalasMes(p);
  const vagasBrutasMes = horasAbertasMes * p.alunosSimultaneos;

  const mixSomaPct = p.mix2xPct + p.mix3xPct + p.mix5xPct;
  const divisorMix = mixSomaPct > 0 ? mixSomaPct : 100;

  const freqSemanalMedia =
    mixSomaPct > 0
      ? (p.mix2xPct * 2 + p.mix3xPct * 3 + p.mix5xPct * p.freqPlano5x) / divisorMix
      : 0;

  const aulasContratadasMes = freqSemanalMedia * SEMANAS_POR_MES;
  const fatorPresenca = Math.max(0, 1 - p.taxaFaltasPct / 100);
  const aulasReaisMes = aulasContratadasMes * fatorPresenca;

  // Física: todas as vagas-aula ocupadas (100% da grade).
  const lotacaoFisicaAlunos = aulasReaisMes > 0 ? Math.floor(vagasBrutasMes / aulasReaisMes) : 0;
  // Prática: só parte da grade é ocupada (aproveitamento médio), usada como teto de projeção.
  const lotacaoMaximaAlunos = Math.floor(lotacaoFisicaAlunos * (p.aproveitamentoGradePct / 100));

  const alvoBruto =
    p.modoMaturidade === 'demanda_alvo'
      ? Math.round(p.metaDemandaAlunos)
      : Math.round(lotacaoMaximaAlunos * (p.pctOcupacaoMadura / 100));

  const alunosMadurosAlvo = p.limitarVagas
    ? Math.min(lotacaoMaximaAlunos, Math.max(0, alvoBruto))
    : Math.max(0, alvoBruto);

  const ticketMedioBruto =
    mixSomaPct > 0
      ? (p.mix2xPct * p.preco2x + p.mix3xPct * p.preco3x + p.mix5xPct * p.preco5x) / divisorMix
      : 0;

  const fatorDescontoLongo = 1 - (p.pctAlunosPlanoLongo / 100) * (p.descontoPlanoLongoPct / 100);
  const fatorRecebimento = 1 - p.inadimplenciaPct / 100;
  const ticketMedioLiquido = ticketMedioBruto * fatorDescontoLongo * fatorRecebimento;

  const areaNecessariaTreino = p.alunosSimultaneos * p.m2MinimoPorAluno;
  const capacidadePelaArea =
    p.m2MinimoPorAluno > 0 ? Math.floor(p.areaUtilTreino / p.m2MinimoPorAluno) : 0;

  return {
    horasAbertasMes,
    vagasBrutasMes,
    mixSomaPct,
    freqSemanalMedia,
    aulasContratadasMes,
    aulasReaisMes,
    lotacaoFisicaAlunos,
    lotacaoMaximaAlunos,
    alunosMadurosAlvo,
    ticketMedioBruto,
    ticketMedioLiquido,
    areaNecessariaTreino,
    capacidadePelaArea,
    horasDisponiveisPorSala,
  };
}

export function calcularAlunosEmRegime(
  p: Premissas,
  cap: CapacidadeCalculada,
  aplicarLimite: boolean = p.limitarVagas
): number {
  let base: number;
  if (p.modoCrescimento === 'captacao') {
    const churn = p.churnMensalPct / 100;
    const mesesAbertos = Math.max(1, p.horizonteMeses - p.mesesObra);
    base =
      churn > 0 ? p.novosAlunosMes / churn : p.alunosInauguracao + p.novosAlunosMes * mesesAbertos;
  } else {
    base =
      p.modoMaturidade === 'demanda_alvo'
        ? Math.round(p.metaDemandaAlunos)
        : Math.round(cap.lotacaoMaximaAlunos * (p.pctOcupacaoMadura / 100));
  }
  return aplicarLimite ? Math.min(base, cap.lotacaoMaximaAlunos) : base;
}

export function calcularAlunosNoMes(
  p: Premissas,
  cap: CapacidadeCalculada,
  mesOperacao: number,
  alunosAnterior: number
): number {
  const teto = p.limitarVagas ? cap.lotacaoMaximaAlunos : Infinity;

  if (p.modoCrescimento === 'captacao') {
    const base = mesOperacao === 1 ? p.alunosInauguracao : alunosAnterior;
    const prox = base * (1 - p.churnMensalPct / 100) + p.novosAlunosMes;
    return Math.max(0, Math.min(teto, prox));
  }

  const meta = Math.min(teto, cap.alunosMadurosAlvo);
  const inicio = Math.min(teto, p.alunosInauguracao);
  if (p.mesesRampa <= 0) return meta;

  // Mês 1 de operação = alunos da inauguração (pré-venda); a meta é atingida no mês `mesesRampa`.
  const x =
    p.mesesRampa <= 1 ? 1 : Math.min(1, Math.max(0, (mesOperacao - 1) / (p.mesesRampa - 1)));
  const progresso = p.modoCrescimento === 'curvaS' ? x * x * (3 - 2 * x) : x;
  const atual = inicio + (meta - inicio) * progresso;
  return Math.max(0, Math.min(teto, atual));
}
