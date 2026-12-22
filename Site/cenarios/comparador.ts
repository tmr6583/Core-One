import { PADROES_CORE_ONE, PRESETS_CAPEX_COMPLEMENTAR } from '../dados/padroesCoreOne';
import type { ModeloAquisicao, Premissas, ResultadoCompleto } from '../dados/tipos';
import { calcularRegimeComAlunos, simularProjeto } from '../motor';
import { calcularCapacidade, calcularHorasSalasMes } from '../motor/capacidade';
import {
  calcularCapex,
  calcularSaldoDevedorEmprestimoNoMes,
  calcularSaldoDevedorEquipNoMes,
  calcularSaldoDevedorLuvasNoMes,
  obterValorMusculacaoModalidade,
} from '../motor/capexFinanciamento';
import {
  aplicarFatoresCenario,
  CAMPOS_CUSTO_DESPESAS,
  CAMPOS_CUSTO_EQUIPE,
  CAMPOS_PRECO_PLANOS,
  escalarCampos,
  escalarDemandaAlunos,
} from './fatoresCenario';

const brlInteiro = (v: number): string => `R$ ${Math.round(v).toLocaleString('pt-BR')}`;
/** Salas usadas no preset de ocupação alta (as 4 salas fora da zona CONFERIR da planta). */
const SALAS_PRESET_UPSIDE = 4;
/** Valor estimado da conta de água que deixaria de ser paga se estiver no condomínio. */
const AGUA_ESTIMADA_MENSAL = 850;

export interface ItemTornado {
  id: string;
  rotulo: string;
  lucroMenos10: number;
  lucroMais10: number;
  deltaMenos10: number;
  deltaMais10: number;
  amplitude: number;
}

export interface PresetRapido {
  id: string;
  grupo: 'CAPEX' | 'Salas' | 'Tributário & Imóvel' | 'Aquisição';
  rotulo: string;
  descricao: string;
  aplicar: (atual: Premissas, resAtual: ResultadoCompleto) => Partial<Premissas>;
}

export const PRESETS_RAPIDOS: PresetRapido[] = [
  {
    id: 'capex-otimista',
    grupo: 'CAPEX',
    rotulo: PRESETS_CAPEX_COMPLEMENTAR.otimista.rotulo,
    descricao: PRESETS_CAPEX_COMPLEMENTAR.otimista.descricao,
    aplicar: () => PRESETS_CAPEX_COMPLEMENTAR.otimista.valores,
  },
  {
    id: 'capex-realista',
    grupo: 'CAPEX',
    rotulo: PRESETS_CAPEX_COMPLEMENTAR.realista.rotulo,
    descricao: PRESETS_CAPEX_COMPLEMENTAR.realista.descricao,
    aplicar: () => PRESETS_CAPEX_COMPLEMENTAR.realista.valores,
  },
  {
    id: 'capex-pessimista',
    grupo: 'CAPEX',
    rotulo: PRESETS_CAPEX_COMPLEMENTAR.pessimista.rotulo,
    descricao: PRESETS_CAPEX_COMPLEMENTAR.pessimista.descricao,
    aplicar: () => PRESETS_CAPEX_COMPLEMENTAR.pessimista.valores,
  },
  {
    id: 'sem-salas',
    grupo: 'Salas',
    rotulo: 'Sem Salas (0 salas)',
    descricao: 'Simula a Core One operando apenas com o estúdio integrado',
    aplicar: () => ({ numSalas: 0 }),
  },
  {
    id: 'salas-40',
    grupo: 'Salas',
    rotulo: 'Salas a 40% (Upside)',
    descricao: `Cenário de alta: ocupação de 40% nas ${SALAS_PRESET_UPSIDE} salas (padrão ${PADROES_CORE_ONE.ocupacaoSalasPct}%) sobre a grade de ${calcularHorasSalasMes(PADROES_CORE_ONE)} h/mês`,
    aplicar: () => ({ numSalas: SALAS_PRESET_UPSIDE, ocupacaoSalasPct: 40 }),
  },
  {
    id: 'salas-6',
    grupo: 'Salas',
    rotulo: 'Planta Completa (6 salas)',
    descricao: 'Ativa todas as 6 salas desenhadas na Planta Executiva R0',
    aplicar: () => ({ numSalas: 6 }),
  },
  {
    id: 'outra-renda-pf',
    grupo: 'Tributário & Imóvel',
    rotulo: 'Sócios c/ Outra Renda PF (27,5%)',
    descricao: 'Simula ajuste anual de 27,5% na DIRPF sobre o pró-labore dos sócios',
    aplicar: (p) => ({ sociosComOutraRendaPF: !p.sociosComOutraRendaPF }),
  },
  {
    id: 'agua-no-pacote',
    grupo: 'Tributário & Imóvel',
    rotulo: 'Se Água Inclusa no Condomínio',
    descricao: `Reduz ${brlInteiro(AGUA_ESTIMADA_MENSAL)}/mês caso a conta de água já componha o boleto de ${brlInteiro(PADROES_CORE_ONE.aluguelMensal)}`,
    aplicar: (p) => ({
      energiaAguaInternet: Math.max(0, p.energiaAguaInternet - AGUA_ESTIMADA_MENSAL),
    }),
  },
  {
    id: 'equip-financiado',
    grupo: 'Aquisição',
    rotulo: 'Equipamentos Financiados (CDC)',
    descricao:
      'Preserva caixa inicial financiando o parque no CDC (entrada, prazo e taxa das premissas de financiamento)',
    aplicar: () => ({ modeloEquipamentos: 'financiado' }),
  },
  {
    id: 'equip-avista',
    grupo: 'Aquisição',
    rotulo: 'Equipamentos à Vista',
    descricao: 'Volta para compra à vista (usa o preço à vista do parque de musculação)',
    aplicar: () => ({ modeloEquipamentos: 'avista' }),
  },
];

export function gerarCenarioExtremo(p: Premissas, direcao: -1 | 1): Premissas {
  return aplicarFatoresCenario(p, {
    alunos: 1 + direcao * (p.varAlunosPct / 100),
    ocupacaoSalas: 1 + direcao * (p.varOcupacaoSalasPct / 100),
    precos: 1 + direcao * (p.varPrecosPct / 100),
    custos: 1 - direcao * (p.varCustosPct / 100),
    rampa: 1 - direcao * (p.varRampaPct / 100),
  });
}

export function compararTresCenarios(p: Premissas): {
  pessimista: ResultadoCompleto;
  base: ResultadoCompleto;
  otimista: ResultadoCompleto;
} {
  return {
    pessimista: simularProjeto(gerarCenarioExtremo(p, -1)),
    base: simularProjeto(p),
    otimista: simularProjeto(gerarCenarioExtremo(p, 1)),
  };
}

export function compararModalidadesEquipamentos(p: Premissas): Array<{
  modelo: ModeloAquisicao;
  rotulo: string;
  resultado: ResultadoCompleto;
}> {
  const lista: Array<[ModeloAquisicao, string]> = [
    ['avista', 'À vista'],
    ['financiado', 'Financiado (CDC s/ à vista)'],
    ['leasing', 'Locação / Leasing'],
  ];
  return lista.map(([modelo, rotulo]) => ({
    modelo,
    rotulo,
    resultado: simularProjeto({ ...p, modeloEquipamentos: modelo }),
  }));
}

export function calcularTornadoSensibilidade(
  p: Premissas,
  baseRes: ResultadoCompleto
): ItemTornado[] {
  const lucroBase = baseRes.regime.retiradaTotalSociosMensal;

  const testes: Array<{ id: string; rotulo: string; mudar: (f: number) => Partial<Premissas> }> = [
    {
      id: 'precos',
      rotulo: 'Preços dos Planos',
      mudar: (f) => escalarCampos(p, CAMPOS_PRECO_PLANOS, f),
    },
    {
      id: 'ocupacao-madura',
      rotulo: 'Alunos na Maturidade',
      mudar: (f) => escalarDemandaAlunos(p, f),
    },
    {
      id: 'aluguel',
      rotulo: 'Aluguel Mensal',
      mudar: (f) => ({ aluguelMensal: p.aluguelMensal * f }),
    },
    {
      id: 'salas',
      rotulo: 'Receita das Salas (Ocup./Contrato)',
      mudar: (f) => ({
        ocupacaoSalasPct: Math.min(100, Math.max(0, p.ocupacaoSalasPct * f)),
        valorContratoMensalSala: p.valorContratoMensalSala * f,
      }),
    },
    {
      id: 'equipe',
      rotulo: 'Custo da Equipe',
      mudar: (f) => escalarCampos(p, CAMPOS_CUSTO_EQUIPE, f),
    },
    {
      id: 'outras-despesas',
      rotulo: 'Contas, Marketing, ECAD e Manut.',
      mudar: (f) => escalarCampos(p, CAMPOS_CUSTO_DESPESAS, f),
    },
    {
      id: 'capacidade',
      rotulo: 'Vagas Simultâneas / Grade',
      mudar: (f) => ({
        aproveitamentoGradePct: Math.min(100, Math.max(10, p.aproveitamentoGradePct * f)),
      }),
    },
  ];

  return testes
    .map((t) => {
      const rLo = simularProjeto({ ...p, ...t.mudar(0.9) }).regime.retiradaTotalSociosMensal;
      const rHi = simularProjeto({ ...p, ...t.mudar(1.1) }).regime.retiradaTotalSociosMensal;
      return {
        id: t.id,
        rotulo: t.rotulo,
        lucroMenos10: rLo,
        lucroMais10: rHi,
        deltaMenos10: rLo - lucroBase,
        deltaMais10: rHi - lucroBase,
        amplitude: Math.abs(rHi - rLo),
      };
    })
    .filter((item) => item.amplitude >= 1)
    .sort((a, b) => b.amplitude - a.amplitude);
}

export interface MatrizAlunosPreco {
  fatoresPreco: number[];
  linhas: Array<{
    alunos: number;
    pctVagas: number;
    ehEquilibrio: boolean;
    ehMaduro: boolean;
    lucros: number[];
  }>;
  maxAbs: number;
}

export function calcularMatrizAlunosPreco(
  p: Premissas,
  baseRes: ResultadoCompleto
): MatrizAlunosPreco {
  const fatoresPreco = [0.9, 0.95, 1, 1.05, 1.1, 1.2];
  const lot = Math.max(1, baseRes.capacidade.lotacaoMaximaAlunos);
  const maduro = Math.round(baseRes.regime.alunosAtivos);
  const be = baseRes.pontoEquilibrioAlunos;

  const pontos = new Set<number>(
    [0.45, 0.6, 0.75, 0.9, 1].map((f) => Math.round(lot * f)).filter((n) => n > 0)
  );
  if (maduro > 0) pontos.add(maduro);
  if (be !== null && be > 0 && be <= lot * 1.15) pontos.add(be);

  const listaAlunos = [...pontos].sort((a, b) => a - b);
  let maxAbs = 1;

  const linhas = listaAlunos.map((n) => {
    const lucros = fatoresPreco.map((f) => {
      const pCena: Premissas = { ...p, ...escalarCampos(p, CAMPOS_PRECO_PLANOS, f) };
      const capCena = calcularCapacidade(pCena);
      const capexCena = calcularCapex(pCena);
      const r = calcularRegimeComAlunos(pCena, capCena, capexCena, n).retiradaTotalSociosMensal;
      maxAbs = Math.max(maxAbs, Math.abs(r));
      return r;
    });
    return {
      alunos: n,
      pctVagas: n / lot,
      ehEquilibrio: be !== null && n === be,
      ehMaduro: n === maduro,
      lucros,
    };
  });

  return { fatoresPreco, linhas, maxAbs };
}

export interface PontoLucroAlunos {
  alunos: number;
  lucro: number;
  anexo: 'III' | 'V' | 'manual';
}

/**
 * Eixo de alunos dos gráficos por número de alunos: até 110% da lotação prática, estendido para conter
 * o empate e o maduro (limitado a 120% da lotação física: empate acima disso fica fora da escala e o texto avisa).
 * Inclui sempre o ponto de equilíbrio e os alunos do regime maduro, para as linhas de referência caírem num ponto.
 */
export function gerarEixoAlunos(res: ResultadoCompleto, incluirLotacao: boolean): number[] {
  const cap = res.capacidade;
  const tetoEixo = Math.max(20, Math.ceil(cap.lotacaoFisicaAlunos * 1.2));
  const maxAlunos = Math.max(
    20,
    Math.ceil(cap.lotacaoMaximaAlunos * 1.1),
    Math.min(
      tetoEixo,
      Math.max(res.pontoEquilibrioAlunos ?? 0, Math.round(res.regime.alunosAtivos))
    )
  );
  const passo = Math.max(1, Math.round(maxAlunos / 45));
  const pontos = new Set<number>();

  for (let n = 0; n <= maxAlunos; n += passo) pontos.add(n);
  pontos.add(maxAlunos);
  if (res.pontoEquilibrioAlunos !== null && res.pontoEquilibrioAlunos <= maxAlunos) {
    pontos.add(res.pontoEquilibrioAlunos);
  }
  pontos.add(Math.round(res.regime.alunosAtivos));
  if (incluirLotacao) pontos.add(cap.lotacaoMaximaAlunos);
  return [...pontos].sort((a, b) => a - b);
}

export function calcularCurvaLucroPorAlunos(res: ResultadoCompleto): PontoLucroAlunos[] {
  const { premissas: p, capacidade: cap, capex } = res;

  return gerarEixoAlunos(res, true).map((n) => {
    const reg = calcularRegimeComAlunos(p, cap, capex, n);
    return {
      alunos: n,
      lucro: reg.retiradaTotalSociosMensal,
      anexo: reg.anexoSimples,
    };
  });
}

export interface PontoMargemContribuicao {
  alunos: number;
  /** Receita do estúdio − Simples − cartão − custo variável/CAC − encargos (INSS/IRRF) do pró-labore. */
  mcEstudio: number;
  /** Receita líquida das salas (receita − Simples − cartão − comissão − custo variável). */
  mcSalas: number;
  mcTotal: number;
  /** Imóvel + equipe sem pró-labore + outras despesas/reposição + parcela de equipamentos. */
  custosFixos: number;
  /** mcTotal − custosFixos = retirada mensal dos sócios (mesma conta do ponto de equilíbrio). */
  sobra: number;
}

/** Decompõe um regime (qualquer nº de alunos) em margem de contribuição e custos fixos. */
export function calcularMargemContribuicaoRegime(
  reg: ResultadoCompleto['regime']
): Omit<PontoMargemContribuicao, 'alunos'> {
  const mcEstudio =
    reg.receitaBrutaStudio -
    reg.impostoStudio -
    reg.taxaCartaoStudio -
    reg.custoVariavelStudio -
    reg.encargosProLaboreMensal;
  const mcSalas = reg.sublocacao.receitaLiquidaSalas;
  const mcTotal = mcEstudio + mcSalas;
  return {
    mcEstudio,
    mcSalas,
    mcTotal,
    custosFixos: reg.opexFixoMensal,
    sobra: mcTotal - reg.opexFixoMensal,
  };
}

/**
 * Margem de contribuição × custos fixos por número de alunos ativos (regime maduro, preços do ano 1).
 * A sobra (MC − fixos) é exatamente a retirada dos sócios; cruza zero no ponto de equilíbrio.
 */
export function calcularCurvaMargemContribuicao(res: ResultadoCompleto): PontoMargemContribuicao[] {
  const { premissas: p, capacidade: cap, capex } = res;

  return gerarEixoAlunos(res, false).map((n) => ({
    alunos: n,
    ...calcularMargemContribuicaoRegime(calcularRegimeComAlunos(p, cap, capex, n)),
  }));
}

export interface PontoOcupacaoSalas {
  ocupacaoPct: number;
  lucroMensal: number;
  alunosEquilibrio: number | null;
}

export function calcularCurvaOcupacaoSalas(p: Premissas): PontoOcupacaoSalas[] {
  const pontos = new Set<number>([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  pontos.add(Math.round(p.ocupacaoSalasPct));

  return [...pontos]
    .sort((a, b) => a - b)
    .map((ocup) => {
      const sim = simularProjeto({ ...p, ocupacaoSalasPct: ocup });
      return {
        ocupacaoPct: ocup,
        lucroMensal: sim.regime.retiradaTotalSociosMensal,
        alunosEquilibrio: sim.pontoEquilibrioAlunos,
      };
    });
}

export interface PontoLiquidacao {
  mes: number;
  caixaAcumulado: number;
  revendaEquipamentos: number;
  caucaoDevolvida: number;
  multaContrato: number;
  dividasEmAberto: number;
  resultadoSeFechar: number;
}

/**
 * Resultado de encerrar o negócio em cada mês. Por padrão só nos marcos (gráfico/tabela);
 * com `todosOsMeses`, de 1 a H — use para achar o pior mês e a virada, que caem entre marcos.
 */
export function calcularCurvaLiquidacao(
  res: ResultadoCompleto,
  opcoes: { todosOsMeses?: boolean } = {}
): PontoLiquidacao[] {
  const { premissas: p, capex, fluxoMensal } = res;
  const H = fluxoMensal.length;
  const marcosBase = opcoes.todosOsMeses
    ? Array.from({ length: H }, (_, i) => i + 1)
    : [6, 12, 18, 24, 36, 48, 60, 72, 84, 96, 120].filter((m) => m <= H);
  if (H > 0 && !marcosBase.includes(H)) marcosBase.push(H);

  const vidaMeses = Math.max(12, p.vidaUtilEquipAnos * 12);
  const muscModalidade = obterValorMusculacaoModalidade(p);
  const baseParqueProprio =
    p.modeloEquipamentos === 'leasing' ? 0 : muscModalidade + p.equipPilates + p.equipCardioPesos;
  const baseInfra = p.equipSplits + p.equipMobiliarioMacas + p.equipTiAcesso;

  return marcosBase.map((m) => {
    const linha = fluxoMensal[m - 1]!;
    const mesesUso = Math.max(0, m - p.mesesObra);
    const fatorDesgaste = Math.max(0, 1 - mesesUso / vidaMeses);

    const leasingQuitado =
      p.modeloEquipamentos === 'leasing' &&
      p.leasingPrazoMeses > 0 &&
      mesesUso > p.leasingPrazoMeses;
    const parqueProprioNoMes = leasingQuitado
      ? p.equipMusculacaoPrazo + p.equipPilates + p.equipCardioPesos
      : baseParqueProprio;

    const revendaEquipamentos =
      (parqueProprioNoMes + baseInfra) * (p.revendaAparelhosPct / 100) * fatorDesgaste;

    const aluguelNoMes =
      p.aluguelMensal * Math.pow(1 + p.reajusteAluguelAnual / 100, Math.floor((m - 1) / 12));
    const multaContrato =
      m < p.prazoContratoMeses
        ? aluguelNoMes * p.multaAluguelMeses * ((p.prazoContratoMeses - m) / p.prazoContratoMeses)
        : 0;

    const dividasEmAberto =
      calcularSaldoDevedorEquipNoMes(p, capex, m) +
      calcularSaldoDevedorEmprestimoNoMes(p, m) +
      calcularSaldoDevedorLuvasNoMes(p, capex, m);
    const caucaoDevolvida = capex.caucaoValor;

    const resultadoSeFechar =
      linha.caixaAcumuladoSocios +
      revendaEquipamentos +
      caucaoDevolvida -
      multaContrato -
      dividasEmAberto;

    return {
      mes: m,
      caixaAcumulado: linha.caixaAcumuladoSocios,
      revendaEquipamentos,
      caucaoDevolvida,
      multaContrato,
      dividasEmAberto,
      resultadoSeFechar,
    };
  });
}

export interface PontoSensibilidadeImovel {
  cenario: string;
  custoImovelMensal: number;
  lucroMensal: number;
  paybackMeses: number | null;
  tirAnual: number | null;
}

export function calcularSensibilidadeImovel(p: Premissas): PontoSensibilidadeImovel[] {
  const degraus: Array<{ cenario: string; aluguel: number; cond: number }> = [
    { cenario: 'Atual', aluguel: p.aluguelMensal, cond: p.condominioIptu },
    { cenario: 'Aluguel +10%', aluguel: p.aluguelMensal * 1.1, cond: p.condominioIptu },
    { cenario: 'Aluguel +20%', aluguel: p.aluguelMensal * 1.2, cond: p.condominioIptu },
    { cenario: 'Aluguel +30%', aluguel: p.aluguelMensal * 1.3, cond: p.condominioIptu },
    { cenario: '+ R$ 3 mil Cond./IPTU', aluguel: p.aluguelMensal, cond: p.condominioIptu + 3000 },
  ];

  return degraus.map((d) => {
    const sim = simularProjeto({ ...p, aluguelMensal: d.aluguel, condominioIptu: d.cond });
    return {
      cenario: d.cenario,
      custoImovelMensal: d.aluguel + d.cond + p.taxasPrediais,
      lucroMensal: sim.regime.retiradaTotalSociosMensal,
      paybackMeses: sim.paybackSociosOperacao,
      tirAnual: sim.tirAnualSocios,
    };
  });
}
