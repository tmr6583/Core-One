import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Text,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  ItemTornado,
  PontoLiquidacao,
  PontoLucroAlunos,
  PontoMargemContribuicao,
  PontoOcupacaoSalas,
  PontoSensibilidadeImovel,
} from '../../cenarios/comparador';
import type { ResultadoMonteCarlo } from '../../cenarios/monteCarlo';
import type { ResultadoCompleto } from '../../dados/tipos';
import { obterValorMusculacaoModalidade } from '../../motor/capexFinanciamento';
import { brl, brlCurto, num, numBr } from '../formatadores';

const CORES = {
  turquesa: '#138a86',
  menta: '#3cd3b8',
  verde: '#1b7f56',
  azul: '#2563eb',
  ambar: '#d97706',
  vermelho: '#c0302b',
  roxo: '#7c3aed',
  cinza: '#64748b',
};

// Rótulo de eixo X que quebra em linhas (evita o Recharts esconder categorias no PDF)
const TickQuebrado: React.FC<{
  x?: number;
  y?: number;
  payload?: { value: string | number };
  largura?: number;
}> = ({ x = 0, y = 0, payload, largura = 60 }) => (
  <Text
    x={x}
    y={y + 4}
    width={largura}
    textAnchor="middle"
    verticalAnchor="start"
    fontSize={10.5}
    fill="var(--muted)"
    lineHeight={11}
  >
    {String(payload?.value ?? '')}
  </Text>
);

const tooltipStyle: React.CSSProperties = {
  backgroundColor: 'var(--surface)',
  borderColor: 'var(--border)',
  borderRadius: 10,
  fontSize: 12.5,
  color: 'var(--text)',
  boxShadow: '0 6px 20px rgba(0,0,0,0.12)',
};

// 1. A Jornada do Dinheiro (Caixa Acumulado dos Sócios)
export const GraficoJornadaCaixa: React.FC<{ res: ResultadoCompleto; animar?: boolean }> = ({
  res,
  animar = true,
}) => {
  const dados = [
    {
      mes: 0,
      label: 'Assinatura',
      caixa: -res.capex.capexImediatoAbertura + res.premissas.emprestimoValor,
    },
    ...res.fluxoMensal.map((r) => ({
      mes: r.mesContrato,
      label: `Mês ${r.mesContrato}`,
      caixa: r.caixaAcumuladoSocios,
    })),
  ];

  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={dados} margin={{ top: 14, right: 16, left: 8, bottom: 4 }}>
          <defs>
            <linearGradient id="gradCaixa" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={CORES.turquesa} stopOpacity={0.32} />
              <stop offset="95%" stopColor={CORES.turquesa} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
          <XAxis
            dataKey="mes"
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(m) => (m === 0 ? 'Início' : `M${m}`)}
            interval={Math.max(1, Math.floor(dados.length / 8))}
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => brlCurto(v)}
            width={88}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(m) => (m === 0 ? 'Assinatura (Mês 0)' : `Mês ${m} do contrato`)}
            formatter={(value: number) => [brl(value), 'Caixa acumulado dos sócios']}
          />
          <ReferenceLine y={0} stroke="var(--text)" strokeWidth={1.3} />
          {res.mesPiorCaixa > 0 && (
            <ReferenceLine
              x={res.mesPiorCaixa}
              stroke={CORES.vermelho}
              strokeDasharray="4 4"
              label={{
                value: `Pior mês (M${res.mesPiorCaixa})`,
                position: 'insideTopLeft',
                fill: CORES.vermelho,
                fontSize: 11,
              }}
            />
          )}
          {res.paybackSociosAssinatura !== null && res.paybackSociosAssinatura > 0 && (
            <ReferenceLine
              x={res.paybackSociosAssinatura}
              stroke={CORES.verde}
              strokeDasharray="4 4"
              label={{
                value: `Retorno (M${res.paybackSociosAssinatura})`,
                position: 'insideBottomRight',
                fill: CORES.verde,
                fontSize: 11,
              }}
            />
          )}
          <Area
            type="monotone"
            dataKey="caixa"
            stroke={CORES.turquesa}
            strokeWidth={2.5}
            fill="url(#gradCaixa)"
            isAnimationActive={animar}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

// 2. Entradas vs. Saídas Mês a Mês
export const GraficoEntradasSaidas: React.FC<{ res: ResultadoCompleto; animar?: boolean }> = ({
  res,
  animar = true,
}) => {
  const dados = res.fluxoMensal.map((r) => ({
    mes: r.mesContrato,
    receita: r.receitaTotal,
    custos: r.custosTotaisComImpostos + r.parcelaEmprestimo,
  }));

  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={dados} margin={{ top: 14, right: 16, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
          <XAxis
            dataKey="mes"
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(m) => `M${m}`}
            interval={Math.max(1, Math.floor(dados.length / 8))}
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => brlCurto(v)}
            width={88}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(m) => `Mês ${m} do contrato`}
            formatter={(value: number, name: string) => [
              brl(value),
              name === 'receita' ? 'Faturamento bruto' : 'Custos + Impostos',
            ]}
          />
          <Legend
            formatter={(v) =>
              v === 'receita' ? 'Entradas (faturamento)' : 'Saídas (custos + impostos + empréstimo)'
            }
          />
          {res.primeiroMesNoAzul !== null && (
            <ReferenceLine
              x={res.primeiroMesNoAzul}
              stroke={CORES.verde}
              strokeDasharray="4 4"
              label={{
                value: `1º mês azul (M${res.primeiroMesNoAzul})`,
                position: 'top',
                fill: CORES.verde,
                fontSize: 11,
              }}
            />
          )}
          <Line
            type="monotone"
            dataKey="receita"
            stroke={CORES.verde}
            strokeWidth={2.5}
            dot={false}
            isAnimationActive={animar}
          />
          <Line
            type="monotone"
            dataKey="custos"
            stroke={CORES.ambar}
            strokeWidth={2.3}
            dot={false}
            isAnimationActive={animar}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

// 4. Cascata / Para Onde Vai Cada Real (DRE Maduro — Visão Econômica dos Sócios)
export const GraficoCascataDRE: React.FC<{ res: ResultadoCompleto; animar?: boolean }> = ({
  res,
  animar = true,
}) => {
  const r = res.regime;
  const impostos =
    r.impostoStudio +
    r.taxaCartaoStudio +
    r.sublocacao.impostoSalas +
    r.sublocacao.taxaCartaoSalas +
    r.encargosProLaboreMensal;
  const variaveis =
    r.custoVariavelStudio + r.sublocacao.comissaoPlataforma + r.sublocacao.custoVariavelTotal;

  const itens = [
    { nome: 'Receita bruta', valor: r.receitaBrutaTotal, cor: CORES.verde },
    { nome: 'Impostos, cartão e INSS/IR pró-labore', valor: -impostos, cor: CORES.ambar },
    { nome: 'Imóvel', valor: -r.custoImovelTotal, cor: CORES.ambar },
    { nome: 'Equipe sem pró-labore', valor: -r.custoEquipeSemProLabore, cor: CORES.ambar },
    {
      nome: 'Outras desp. + variáveis',
      valor: -(r.custoOutrasDespesas + variaveis),
      cor: CORES.ambar,
    },
    ...(r.custoEquipMensal > 0
      ? [{ nome: 'Parcela Equip.', valor: -r.custoEquipMensal, cor: CORES.roxo }]
      : []),
    ...(r.custoEmprestimoMensal > 0
      ? [{ nome: 'Empréstimo', valor: -r.custoEmprestimoMensal, cor: CORES.roxo }]
      : []),
    {
      nome: 'Retirada sócios',
      valor: r.retiradaTotalSociosMensal,
      cor: r.retiradaTotalSociosMensal >= 0 ? CORES.turquesa : CORES.vermelho,
    },
  ];

  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={itens} margin={{ top: 14, right: 16, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
          <XAxis dataKey="nome" interval={0} height={46} tick={<TickQuebrado largura={48} />} />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => brlCurto(v)}
            width={88}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value: number) => [brl(value), 'Valor mensal']}
          />
          <ReferenceLine y={0} stroke="var(--text)" />
          <Bar dataKey="valor" radius={[6, 6, 0, 0]} isAnimationActive={animar}>
            {itens.map((entry, idx) => (
              <Cell key={idx} fill={entry.cor} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

// 5. Raio-X por Unidade (Estúdio Integrado vs. Salas de Saúde)
export const GraficoUnidades: React.FC<{ res: ResultadoCompleto; animar?: boolean }> = ({
  res,
  animar = true,
}) => {
  const dados = res.balancoUnidades.unidades.map((u) => ({
    nome: u.nome.replace(' (Térreo)', '').replace(' (1º Andar)', ''),
    receita: u.receita,
    custos: u.custosDiretos + u.custosComunsRateados,
    resultado: u.resultado,
  }));

  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={dados} margin={{ top: 14, right: 16, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
          <XAxis dataKey="nome" interval={0} height={36} tick={<TickQuebrado largura={90} />} />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => brlCurto(v)}
            width={88}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value: number, name: string) => [
              brl(value),
              name === 'receita' ? 'Receita' : name === 'custos' ? 'Custos alocados' : 'Resultado',
            ]}
          />
          <Legend
            formatter={(v) =>
              v === 'receita'
                ? 'Receita'
                : v === 'custos'
                  ? 'Custos (Diretos + Rateio)'
                  : 'Resultado'
            }
          />
          <ReferenceLine y={0} stroke="var(--text)" />
          <Bar
            dataKey="receita"
            fill={CORES.verde}
            radius={[5, 5, 0, 0]}
            isAnimationActive={animar}
          />
          <Bar
            dataKey="custos"
            fill={CORES.ambar}
            radius={[5, 5, 0, 0]}
            isAnimationActive={animar}
          />
          <Bar
            dataKey="resultado"
            fill={CORES.turquesa}
            radius={[5, 5, 0, 0]}
            isAnimationActive={animar}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

// 12. Core One vs. Renda Fixa Líquida (Evolução Patrimonial)
export const GraficoRendaFixa: React.FC<{ res: ResultadoCompleto; animar?: boolean }> = ({
  res,
  animar = true,
}) => {
  const dados = res.rendaFixa.curvaMensal;

  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={dados} margin={{ top: 14, right: 16, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
          <XAxis
            dataKey="mes"
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(m) => (m === 0 ? 'Início' : `M${m}`)}
            interval={Math.max(1, Math.floor(dados.length / 8))}
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => brlCurto(v)}
            width={88}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(m) => `Mês ${m}`}
            formatter={(value: number, name: string) => [
              brl(value),
              name === 'patrimonioNegocio'
                ? 'Patrimônio acumulado Core One'
                : 'Mesmo dinheiro na Renda Fixa (líq. IR)',
            ]}
          />
          <Legend
            formatter={(v) =>
              v === 'patrimonioNegocio'
                ? 'Core One (retiradas reinvestidas)'
                : `Renda Fixa ${numBr(res.premissas.taxaRendaFixaAnual)}% a.a. (líquido de IR)`
            }
          />
          <Line
            type="monotone"
            dataKey="patrimonioNegocio"
            stroke={CORES.turquesa}
            strokeWidth={2.7}
            dot={false}
            isAnimationActive={animar}
          />
          <Line
            type="monotone"
            dataKey="patrimonioRendaFixa"
            stroke={CORES.cinza}
            strokeWidth={2.2}
            strokeDasharray="6 4"
            dot={false}
            isAnimationActive={animar}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

// 10. Evolução de Alunos e Limites Físicos
export const GraficoAlunosLimites: React.FC<{ res: ResultadoCompleto; animar?: boolean }> = ({
  res,
  animar = true,
}) => {
  const dados = res.fluxoMensal.map((r) => ({
    mes: r.mesContrato,
    alunos: Math.round(r.alunos),
  }));

  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={dados} margin={{ top: 14, right: 16, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
          <XAxis
            dataKey="mes"
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(m) => `M${m}`}
            interval={Math.max(1, Math.floor(dados.length / 8))}
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            domain={[0, Math.ceil((res.capacidade.lotacaoFisicaAlunos * 1.1) / 50) * 50]}
            allowDecimals={false}
            width={50}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(m) => `Mês ${m} do contrato`}
            formatter={(value: number) => [`${num(value)} alunos`, 'Alunos ativos']}
          />
          <ReferenceLine
            y={res.capacidade.lotacaoFisicaAlunos}
            stroke={CORES.cinza}
            strokeDasharray="2 3"
            label={{
              value: `Física (100% das vagas): ${res.capacidade.lotacaoFisicaAlunos}`,
              position: 'insideTopRight',
              fill: CORES.cinza,
              fontSize: 11,
            }}
          />
          <ReferenceLine
            y={res.capacidade.lotacaoMaximaAlunos}
            stroke={CORES.cinza}
            strokeDasharray="5 4"
            label={{
              value: `Prática (${res.premissas.aproveitamentoGradePct}%): ${res.capacidade.lotacaoMaximaAlunos}`,
              position: 'insideBottomRight',
              fill: CORES.cinza,
              fontSize: 11,
            }}
          />
          {res.pontoEquilibrioAlunos !== null && (
            <ReferenceLine
              y={res.pontoEquilibrioAlunos}
              stroke={CORES.ambar}
              strokeDasharray="4 4"
              label={{
                value: `Empata: ${res.pontoEquilibrioAlunos}`,
                position: 'insideBottomRight',
                fill: CORES.ambar,
                fontSize: 11,
              }}
            />
          )}
          <Area
            type="monotone"
            dataKey="alunos"
            stroke={CORES.azul}
            strokeWidth={2.4}
            fill={CORES.azul}
            fillOpacity={0.14}
            isAnimationActive={animar}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

// 14. Gráfico Tornado — O Que Mais Mexe na Retirada dos Sócios (±10%)
export const GraficoTornado: React.FC<{ itens: ItemTornado[]; animar?: boolean }> = ({
  itens,
  animar = true,
}) => {
  return (
    <div className="chart-wrap-tall">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={itens}
          layout="vertical"
          margin={{ top: 10, right: 20, left: 16, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
          <XAxis
            type="number"
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => brlCurto(v)}
          />
          <YAxis
            type="category"
            dataKey="rotulo"
            interval={0}
            tick={{ fontSize: 10.5, fill: 'var(--text)' }}
            width={175}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value: number, name: string) => [
              `${value >= 0 ? '+' : ''}${brl(value)}/mês`,
              name === 'deltaMenos10' ? 'Se cair 10%' : 'Se subir 10%',
            ]}
          />
          <Legend formatter={(v) => (v === 'deltaMenos10' ? 'Premissa −10%' : 'Premissa +10%')} />
          <ReferenceLine x={0} stroke="var(--text)" />
          <Bar
            dataKey="deltaMenos10"
            fill={CORES.ambar}
            radius={[4, 4, 4, 4]}
            isAnimationActive={animar}
          />
          <Bar
            dataKey="deltaMais10"
            fill={CORES.turquesa}
            radius={[4, 4, 4, 4]}
            isAnimationActive={animar}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

// 15. Comparador de Cenários (Pessimista × Base × Otimista)
export const GraficoComparadorCenarios: React.FC<{
  pessimista: ResultadoCompleto;
  base: ResultadoCompleto;
  otimista: ResultadoCompleto;
  animar?: boolean;
}> = ({ pessimista, base, otimista, animar = true }) => {
  const dados = base.fluxoMensal.map((r, i) => ({
    mes: r.mesContrato,
    pessimista: pessimista.fluxoMensal[i]?.caixaAcumuladoSocios ?? 0,
    base: r.caixaAcumuladoSocios,
    otimista: otimista.fluxoMensal[i]?.caixaAcumuladoSocios ?? 0,
  }));

  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={dados} margin={{ top: 14, right: 16, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
          <XAxis
            dataKey="mes"
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(m) => `M${m}`}
            interval={Math.max(1, Math.floor(dados.length / 8))}
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => brlCurto(v)}
            width={88}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(m) => `Mês ${m} do contrato`}
            formatter={(value: number, name: string) => [
              brl(value),
              name === 'pessimista'
                ? 'Pessimista'
                : name === 'otimista'
                  ? 'Otimista'
                  : 'Cenário Base',
            ]}
          />
          <Legend
            formatter={(v) =>
              v === 'pessimista' ? 'Pessimista' : v === 'otimista' ? 'Otimista' : 'Cenário Base'
            }
          />
          <ReferenceLine y={0} stroke="var(--text)" />
          <Line
            type="monotone"
            dataKey="pessimista"
            stroke={CORES.vermelho}
            strokeWidth={2}
            dot={false}
            isAnimationActive={animar}
          />
          <Line
            type="monotone"
            dataKey="base"
            stroke={CORES.turquesa}
            strokeWidth={2.7}
            dot={false}
            isAnimationActive={animar}
          />
          <Line
            type="monotone"
            dataKey="otimista"
            stroke={CORES.verde}
            strokeWidth={2}
            dot={false}
            isAnimationActive={animar}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

// 3. Queima de Caixa Mensal (Cash Burn até a virada)
export const GraficoCashBurn: React.FC<{ res: ResultadoCompleto; animar?: boolean }> = ({
  res,
  animar = true,
}) => {
  const mesAzul = res.primeiroMesNoAzul ?? 12;
  const limiteMes = Math.min(res.fluxoMensal.length, Math.max(14, mesAzul + 4));
  const dados = res.fluxoMensal.slice(0, limiteMes).map((r) => ({
    mes: r.mesContrato,
    fase: r.fase,
    resultado: r.resultadoSocios,
    acumulado: r.caixaAcumuladoSocios,
  }));

  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={dados} margin={{ top: 14, right: 16, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
          <XAxis
            dataKey="mes"
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(m) => `M${m}`}
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => brlCurto(v)}
            width={88}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(m) => `Mês ${m} do contrato`}
            formatter={(value: number) => [
              brl(value),
              value < 0 ? 'Saída líquida no mês (queima)' : 'Geração positiva no mês',
            ]}
          />
          <ReferenceLine y={0} stroke="var(--text)" />
          <Bar dataKey="resultado" radius={[5, 5, 0, 0]} isAnimationActive={animar}>
            {dados.map((d, idx) => (
              <Cell key={idx} fill={d.resultado >= 0 ? CORES.verde : CORES.vermelho} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

// 16. Histograma de Tempo para Recuperar (Monte Carlo)
export const GraficoHistogramaPayback: React.FC<{
  mc: ResultadoMonteCarlo;
  paybackDesejadoMeses: number;
  animar?: boolean;
}> = ({ mc, paybackDesejadoMeses, animar = true }) => {
  // Verde: faixa inteira dentro do payback desejado; azul: faixa que contém a meta; âmbar: acima; vermelho: não retorna.
  const corFaixa = (min: number, max: number): string =>
    !Number.isFinite(min)
      ? CORES.vermelho
      : max <= paybackDesejadoMeses
        ? CORES.verde
        : min <= paybackDesejadoMeses
          ? CORES.azul
          : CORES.ambar;
  const dados = mc.histogramaPayback.map((h) => ({
    cor: corFaixa(h.min, h.max),
    faixa: h.faixa
      .replace('Não retorna no período', 'Não retorna')
      .replace('Mais de 60 meses', '> 60m')
      .replace(' meses', 'm'),
    pct: Math.round(h.pct * 1000) / 10,
  }));

  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={dados} margin={{ top: 14, right: 16, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
          <XAxis dataKey="faixa" interval={0} height={40} tick={<TickQuebrado largura={50} />} />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => `${v}%`}
            width={44}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value: number) => [`${value}% das simulações`, 'Frequência']}
          />
          <Bar dataKey="pct" radius={[6, 6, 0, 0]} isAnimationActive={animar}>
            {dados.map((d, idx) => (
              <Cell key={idx} fill={d.cor} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

// 6. Curva da Retirada dos Sócios por Número de Alunos (Margem de Segurança)
export const GraficoLucroPorAlunos: React.FC<{
  pontos: PontoLucroAlunos[];
  res: ResultadoCompleto;
  animar?: boolean;
}> = ({ pontos, res, animar = true }) => {
  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={pontos} margin={{ top: 14, right: 16, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
          <XAxis
            dataKey="alunos"
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(n) => `${n}`}
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => brlCurto(v)}
            width={88}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(n) => `${n} alunos ativos`}
            formatter={(value: number) => [brl(value), 'Retirada mensal dos sócios']}
          />
          <ReferenceLine y={0} stroke="var(--text)" strokeWidth={1.3} />
          {res.pontoEquilibrioAlunos !== null && (
            <ReferenceLine
              x={res.pontoEquilibrioAlunos}
              stroke={CORES.ambar}
              strokeDasharray="4 4"
              label={{
                value: `Empata (${res.pontoEquilibrioAlunos})`,
                position: 'insideTopRight',
                fill: CORES.ambar,
                fontSize: 11,
              }}
            />
          )}
          <ReferenceLine
            x={Math.round(res.regime.alunosAtivos)}
            stroke={CORES.verde}
            strokeDasharray="4 4"
            label={{
              value: `Maduro (${Math.round(res.regime.alunosAtivos)})`,
              position: 'insideBottomRight',
              fill: CORES.verde,
              fontSize: 11,
            }}
          />
          <Line
            type="monotone"
            dataKey="lucro"
            stroke={CORES.turquesa}
            strokeWidth={2.6}
            dot={false}
            isAnimationActive={animar}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

// Paleta categórica dos gráficos de custo fixo e margem (validada claro/escuro: dataviz validate_palette)
const CORES_CUSTO = {
  imovel: '#0d9488',
  equipe: '#2563eb',
  outras: '#d97706',
  parcelas: '#8b5cf6',
};

interface ItemTooltip {
  rotulo: string;
  valor: number;
  cor?: string;
  destaque?: boolean;
}

const TooltipLista: React.FC<{ titulo: string; itens: ItemTooltip[] }> = ({ titulo, itens }) => (
  <div style={{ ...tooltipStyle, border: '1px solid var(--border)', padding: '8px 10px' }}>
    <div style={{ fontWeight: 600, marginBottom: 4 }}>{titulo}</div>
    {itens.map((it) => (
      <div
        key={it.rotulo}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          justifyContent: 'space-between',
          fontWeight: it.destaque ? 600 : 400,
          borderTop: it.destaque ? '1px solid var(--border)' : undefined,
          paddingTop: it.destaque ? 3 : 0,
          marginTop: it.destaque ? 3 : 0,
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {it.cor && (
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: 2,
                background: it.cor,
                display: 'inline-block',
              }}
            />
          )}
          {it.rotulo}
        </span>
        <span className="tabular">{brl(it.valor)}</span>
      </div>
    ))}
  </div>
);

// 8. Evolução dos Custos Fixos (mês a mês)
export const GraficoCustosFixos: React.FC<{ res: ResultadoCompleto; animar?: boolean }> = ({
  res,
  animar = true,
}) => {
  const dados = res.fluxoMensal.map((l) => ({
    mes: l.mesContrato,
    fase: l.fase,
    imovel: l.custoFixoImovel,
    equipe: l.custoFixoEquipe,
    outras: l.custoFixoOutras,
    parcelas: l.parcelaEquipamentos + l.vrgLeasing + l.parcelaLuvas + l.parcelaEmprestimo,
  }));
  const temParcelas = dados.some((d) => d.parcelas > 0.5);
  const series: { chave: 'imovel' | 'equipe' | 'outras' | 'parcelas'; nome: string }[] = [
    { chave: 'imovel', nome: 'Imóvel (aluguel + condomínio/IPTU)' },
    { chave: 'equipe', nome: 'Equipe (sem pró-labore)' },
    { chave: 'outras', nome: 'Outras despesas + reposição' },
    ...(temParcelas
      ? [{ chave: 'parcelas' as const, nome: 'Parcelas (equip./emprést./luvas)' }]
      : []),
  ];
  const mesAbertura = Math.max(0, Math.round(res.premissas.mesesObra)) + 1;

  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={dados} margin={{ top: 14, right: 16, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
          <XAxis
            dataKey="mes"
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(m) => `M${m}`}
            interval={Math.max(1, Math.floor(dados.length / 8))}
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => brlCurto(v)}
            width={88}
          />
          <Tooltip
            cursor={{ stroke: 'var(--muted)', strokeDasharray: '3 3' }}
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0]!.payload as (typeof dados)[number];
              const itens: ItemTooltip[] = series.map((s) => ({
                rotulo: s.nome,
                valor: d[s.chave],
                cor: CORES_CUSTO[s.chave],
              }));
              itens.push({
                rotulo: 'Total fixo',
                valor: d.imovel + d.equipe + d.outras + d.parcelas,
                destaque: true,
              });
              return <TooltipLista titulo={`Mês ${label} do contrato (${d.fase})`} itens={itens} />;
            }}
          />
          <Legend
            payload={series.map((s) => ({
              id: s.chave,
              value: s.nome,
              type: 'square' as const,
              color: CORES_CUSTO[s.chave],
            }))}
            formatter={(v: string) => <span style={{ color: 'var(--text)' }}>{v}</span>}
            wrapperStyle={{ fontSize: 12 }}
          />
          {mesAbertura > 1 && (
            <ReferenceLine
              x={mesAbertura}
              stroke="var(--muted)"
              strokeDasharray="4 4"
              label={{
                value: `Abertura (M${mesAbertura})`,
                position: 'insideTopLeft',
                fill: 'var(--muted)',
                fontSize: 11,
              }}
            />
          )}
          {series.map((s) => (
            <Area
              key={s.chave}
              type="stepAfter"
              dataKey={s.chave}
              stackId="fixos"
              stroke="var(--surface)"
              strokeWidth={1.5}
              fill={CORES_CUSTO[s.chave]}
              fillOpacity={0.85}
              isAnimationActive={animar}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

// 7. Margem de Contribuição × Custos Fixos por Número de Alunos
export const GraficoMargemContribuicao: React.FC<{
  pontos: PontoMargemContribuicao[];
  res: ResultadoCompleto;
  animar?: boolean;
}> = ({ pontos, res, animar = true }) => {
  const temSalas = pontos.some((pt) => Math.abs(pt.mcSalas) > 0.5);
  const nomes: Record<string, string> = {
    mcTotal: 'Margem de contribuição total',
    mcSalas: 'Parte das salas',
    custosFixos: 'Custos fixos',
  };
  const maduro = Math.round(res.regime.alunosAtivos);
  const maxAlunos = pontos.length ? pontos[pontos.length - 1]!.alunos : 0;
  const passoTick = maxAlunos > 200 ? 25 : maxAlunos > 80 ? 20 : 10;
  const ticksAlunos = Array.from(
    { length: Math.floor(maxAlunos / passoTick) + 1 },
    (_, i) => i * passoTick
  );

  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={pontos} margin={{ top: 14, right: 16, left: 8, bottom: 4 }}>
          <defs>
            <linearGradient id="gradMc" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={CORES_CUSTO.imovel} stopOpacity={0.28} />
              <stop offset="95%" stopColor={CORES_CUSTO.imovel} stopOpacity={0.04} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
          <XAxis
            dataKey="alunos"
            type="number"
            domain={[0, 'dataMax']}
            ticks={ticksAlunos}
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => brlCurto(v)}
            width={88}
          />
          <Tooltip
            cursor={{ stroke: 'var(--muted)', strokeDasharray: '3 3' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0]!.payload as PontoMargemContribuicao;
              const itens: ItemTooltip[] = [
                { rotulo: 'MC do estúdio', valor: d.mcEstudio },
                ...(temSalas
                  ? [{ rotulo: 'MC das salas', valor: d.mcSalas, cor: CORES_CUSTO.equipe }]
                  : []),
                { rotulo: 'MC total', valor: d.mcTotal, cor: CORES_CUSTO.imovel },
                { rotulo: '(−) Custos fixos', valor: d.custosFixos, cor: CORES_CUSTO.outras },
                { rotulo: 'Sobra = retirada dos sócios', valor: d.sobra, destaque: true },
              ];
              return <TooltipLista titulo={`${d.alunos} alunos ativos`} itens={itens} />;
            }}
          />
          <Legend
            formatter={(v: string) => <span style={{ color: 'var(--text)' }}>{nomes[v] ?? v}</span>}
            wrapperStyle={{ fontSize: 12 }}
          />
          {res.pontoEquilibrioAlunos !== null && (
            <ReferenceLine
              x={res.pontoEquilibrioAlunos}
              stroke="var(--muted)"
              strokeDasharray="4 4"
              label={{
                value: `Equilíbrio (${res.pontoEquilibrioAlunos})`,
                position: 'insideTopLeft',
                fill: 'var(--muted)',
                fontSize: 11,
              }}
            />
          )}
          <ReferenceLine
            x={maduro}
            stroke={CORES.verde}
            strokeDasharray="4 4"
            label={{
              value: `Maduro (${maduro})`,
              position: 'insideBottomRight',
              fill: CORES.verde,
              fontSize: 11,
            }}
          />
          <Area
            type="monotone"
            dataKey="mcTotal"
            stroke={CORES_CUSTO.imovel}
            strokeWidth={2.2}
            fill="url(#gradMc)"
            isAnimationActive={animar}
          />
          {temSalas && (
            <Line
              type="monotone"
              dataKey="mcSalas"
              stroke={CORES_CUSTO.equipe}
              strokeWidth={2}
              strokeDasharray="6 3"
              dot={false}
              isAnimationActive={animar}
            />
          )}
          <Line
            type="stepAfter"
            dataKey="custosFixos"
            stroke={CORES_CUSTO.outras}
            strokeWidth={2.2}
            dot={false}
            isAnimationActive={animar}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
};

// 9. Impacto das Salas de Sublocação no Risco (0% a 100%)
export const GraficoOcupacaoSalas: React.FC<{
  pontos: PontoOcupacaoSalas[];
  ocupacaoAtual: number;
  animar?: boolean;
}> = ({ pontos, ocupacaoAtual, animar = true }) => {
  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={pontos} margin={{ top: 14, right: 16, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
          <XAxis
            dataKey="ocupacaoPct"
            interval={0}
            tick={{ fontSize: 9, fill: 'var(--muted)' }}
            tickFormatter={(v) => `${v}%`}
          />
          <YAxis
            yAxisId="left"
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => brlCurto(v)}
            width={86}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            width={42}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(v) => `Ocupação das salas: ${v}%`}
            formatter={(value: number, name: string) => [
              name === 'lucroMensal' ? brl(value) : `${value} alunos`,
              name === 'lucroMensal' ? 'Retirada mensal madura dos sócios' : 'Alunos p/ empatar',
            ]}
          />
          <Legend
            formatter={(v) =>
              v === 'lucroMensal'
                ? 'Retirada mensal dos sócios (R$)'
                : 'Alunos p/ Empatar (eixo dir.)'
            }
          />
          <ReferenceLine
            yAxisId="left"
            x={Math.round(ocupacaoAtual)}
            stroke={CORES.turquesa}
            strokeDasharray="4 4"
            label={{
              value: `Hoje (${Math.round(ocupacaoAtual)}%)`,
              position: 'top',
              fill: CORES.turquesa,
              fontSize: 11,
            }}
          />
          <Bar
            yAxisId="left"
            dataKey="lucroMensal"
            fill={CORES.turquesa}
            fillOpacity={0.8}
            radius={[5, 5, 0, 0]}
            isAnimationActive={animar}
          />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="alunosEquilibrio"
            stroke={CORES.ambar}
            strokeWidth={2.5}
            dot={{ r: 3 }}
            isAnimationActive={animar}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
};

// 11. Composição do Investimento Inicial (Para Onde Vai o Cheque)
export const GraficoComposicaoInvestimento: React.FC<{
  res: ResultadoCompleto;
  animar?: boolean;
}> = ({ res, animar = true }) => {
  const { premissas: p, capex } = res;
  const muscModalidade = obterValorMusculacaoModalidade(p);
  const musc =
    p.modeloEquipamentos === 'avista'
      ? muscModalidade
      : p.modeloEquipamentos === 'financiado'
        ? muscModalidade * (p.financEntradaPct / 100)
        : 0;
  const pilatesCardio =
    p.modeloEquipamentos === 'avista'
      ? p.equipPilates + p.equipCardioPesos
      : p.modeloEquipamentos === 'financiado'
        ? (p.equipPilates + p.equipCardioPesos) * (p.financEntradaPct / 100)
        : 0;

  const itens = [
    { nome: 'Obra Civil (c/ contingência)', valor: capex.obraTotal, cor: CORES.ambar },
    {
      nome: capex.luvasParcelado > 0 ? 'Luvas (entrada)' : 'Luvas pelo Ponto',
      valor: capex.luvasEntradaOuAvista,
      cor: CORES.vermelho,
    },
    { nome: 'Caução do Imóvel', valor: capex.caucaoValor, cor: CORES.ambar },
    { nome: 'Pré-operacional (Lanç./Treino)', valor: capex.custosPreOperacionais, cor: CORES.azul },
    { nome: 'Pilates + Cardio + Pesos', valor: pilatesCardio, cor: CORES.turquesa },
    { nome: 'Musculação (MoveX)', valor: musc, cor: CORES.turquesa },
    {
      nome: 'Splits + Móveis + TI + Frete',
      valor: p.equipSplits + p.equipMobiliarioMacas + p.equipTiAcesso + p.freteLicencas,
      cor: CORES.azul,
    },
    { nome: 'Giro até Pior Mês', valor: res.capitalGiroNecessario, cor: CORES.roxo },
    { nome: 'Reserva de Segurança', valor: res.reservaSegurancaValor, cor: CORES.cinza },
  ]
    .filter((i) => i.valor > 0)
    .sort((a, b) => b.valor - a.valor);

  return (
    <div className="chart-wrap-tall">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={itens}
          layout="vertical"
          margin={{ top: 10, right: 24, left: 12, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
          <XAxis
            type="number"
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => brlCurto(v)}
          />
          <YAxis
            type="category"
            dataKey="nome"
            interval={0}
            tick={{ fontSize: 10.5, fill: 'var(--text)' }}
            width={170}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value: number) => [
              brl(value),
              res.premissas.emprestimoValor > 0
                ? 'Uso do capital (sócios + empréstimo)'
                : 'Parcela do capital recomendado',
            ]}
          />
          <Bar dataKey="valor" radius={[0, 6, 6, 0]} isAnimationActive={animar}>
            {itens.map((entry, idx) => (
              <Cell key={idx} fill={entry.cor} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

// 13. Se Precisar Fechar Antes do Fim (Downside / Liquidação)
export const GraficoLiquidacao: React.FC<{
  pontos: PontoLiquidacao[];
  animar?: boolean;
}> = ({ pontos, animar = true }) => {
  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={pontos} margin={{ top: 14, right: 16, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
          <XAxis
            dataKey="mes"
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(m) => `M${m}`}
          />
          <YAxis
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => brlCurto(v)}
            width={88}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(m) => `Encerramento no Mês ${m}`}
            formatter={(value: number, name: string) => [
              brl(value),
              name === 'resultadoSeFechar'
                ? 'Resultado líquido se fechar'
                : 'Caixa acumulado (sem revenda/multa)',
            ]}
          />
          <Legend
            formatter={(v) =>
              v === 'resultadoSeFechar'
                ? 'Resultado se fechar (c/ revenda e multa)'
                : 'Caixa acumulado puro'
            }
          />
          <ReferenceLine y={0} stroke="var(--text)" strokeWidth={1.3} />
          <Bar
            dataKey="resultadoSeFechar"
            fill={CORES.verde}
            radius={[5, 5, 0, 0]}
            isAnimationActive={animar}
          >
            {pontos.map((d, idx) => (
              <Cell key={idx} fill={d.resultadoSeFechar >= 0 ? CORES.verde : CORES.vermelho} />
            ))}
          </Bar>
          <Line
            type="monotone"
            dataKey="caixaAcumulado"
            stroke={CORES.cinza}
            strokeWidth={2}
            strokeDasharray="4 4"
            dot={{ r: 3 }}
            isAnimationActive={animar}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
};

// 17. Sensibilidade do Aluguel e Condomínio
export const GraficoSensibilidadeImovel: React.FC<{
  itens: PontoSensibilidadeImovel[];
  animar?: boolean;
}> = ({ itens, animar = true }) => {
  const dados = itens;

  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={dados} margin={{ top: 14, right: 16, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--grid)" />
          <XAxis dataKey="cenario" interval={0} height={36} tick={<TickQuebrado largura={70} />} />
          <YAxis
            yAxisId="left"
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => brlCurto(v)}
            width={86}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(v) => `${v}m`}
            width={44}
          />
          <Tooltip
            contentStyle={tooltipStyle}
            formatter={(value: number | string, name: string) => {
              const numVal = typeof value === 'number' ? value : Number(value);
              return [
                name === 'lucroMensal'
                  ? brl(Number.isFinite(numVal) ? numVal : 0)
                  : Number.isFinite(numVal) && numVal > 0
                    ? `${numVal} ${numVal === 1 ? 'mês' : 'meses'}`
                    : 'Não retorna no período',
                name === 'lucroMensal' ? 'Retirada mensal madura' : 'Payback (operação)',
              ];
            }}
          />
          <Legend
            formatter={(v) =>
              v === 'lucroMensal'
                ? 'Retirada mensal madura dos sócios (R$)'
                : 'Payback em meses (eixo dir.)'
            }
          />
          <Bar
            yAxisId="left"
            dataKey="lucroMensal"
            fill={CORES.turquesa}
            radius={[5, 5, 0, 0]}
            isAnimationActive={animar}
          />
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="paybackMeses"
            stroke={CORES.vermelho}
            strokeWidth={2.5}
            dot={{ r: 4 }}
            connectNulls={false}
            isAnimationActive={animar}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
};
