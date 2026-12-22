import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, Play, ShieldAlert } from 'lucide-react';
import {
  calcularCurvaLiquidacao,
  calcularCurvaLucroPorAlunos,
  calcularCurvaMargemContribuicao,
  calcularCurvaOcupacaoSalas,
  calcularMargemContribuicaoRegime,
  calcularMatrizAlunosPreco,
  calcularSensibilidadeImovel,
  calcularTornadoSensibilidade,
  compararModalidadesEquipamentos,
  compararTresCenarios,
} from '../../cenarios/comparador';
import {
  ITERACOES_MONTE_CARLO,
  rodarMonteCarlo,
  SEMENTE_MONTE_CARLO,
  type ResultadoMonteCarlo,
} from '../../cenarios/monteCarlo';
import { GRUPOS_PREMISSAS } from '../../dados/schemaPremissas';
import { TabelaParcelamentos } from '../layout/ResumoParcelamento';
import type { DiagnosticoTendencia, ResultadoCompleto } from '../../dados/tipos';
import {
  obterValorMusculacaoModalidade,
  resumirParcelamentoEquip,
  resumirParcelamentoLuvas,
} from '../../motor/capexFinanciamento';
import {
  brl,
  descreverParcelaEquipamentos,
  brl2,
  DEFINICAO_PONTO_EQUILIBRIO,
  formatarValorCampo,
  mesesTxt,
  num,
  numBr,
  pct,
  ROTULO_ORIGEM,
} from '../formatadores';
import { CartaoGrafico } from '../graficos/CartaoGrafico';
import {
  GraficoAlunosLimites,
  GraficoCascataDRE,
  GraficoCashBurn,
  GraficoComparadorCenarios,
  GraficoComposicaoInvestimento,
  GraficoCustosFixos,
  GraficoEntradasSaidas,
  GraficoHistogramaPayback,
  GraficoJornadaCaixa,
  GraficoLiquidacao,
  GraficoLucroPorAlunos,
  GraficoMargemContribuicao,
  GraficoOcupacaoSalas,
  GraficoRendaFixa,
  GraficoSensibilidadeImovel,
  GraficoTornado,
  GraficoUnidades,
} from '../graficos/GraficosFinanceiros';

export type IdAba = 'visao' | 'operacao' | 'investimento' | 'cenarios' | 'fontes';

interface Props {
  aba: IdAba;
  resultado: ResultadoCompleto;
  tendencias: DiagnosticoTendencia[];
  modoImpressao?: boolean;
}

// Texto da célula em --text (escuro no claro, claro no escuro): com o alpha máximo de 0,42
// o contraste fica acima de 7:1 nos dois temas (WCAG AA exige 4,5:1). Verde/vermelho ficam no fundo.
const heatBg = (v: number, maxAbs: number): React.CSSProperties => {
  const alpha = Math.min(0.42, (Math.abs(v) / Math.max(1, maxAbs)) * 0.42);
  return {
    backgroundColor:
      v >= 0 ? `rgba(27, 127, 86, ${alpha.toFixed(2)})` : `rgba(192, 48, 43, ${alpha.toFixed(2)})`,
    color: 'var(--text)',
  };
};

export const AbasConteudo: React.FC<Props> = ({
  aba,
  resultado,
  tendencias,
  modoImpressao = false,
}) => {
  const animar = !modoImpressao;
  const p = resultado.premissas;
  const r = resultado.regime;
  // Linhas da DRE que precisam aparecer para a tabela fechar com o resultado (quando não forem zero)
  const custosVariaveisDre =
    r.custoVariavelStudio + r.sublocacao.comissaoPlataforma + r.sublocacao.custoVariavelTotal;
  const ajusteFinanciamentoDre =
    r.lucroContabilMensal -
    (r.resultadoCaixaMensal -
      resultado.capex.depreciacaoMensalTotal -
      resultado.capex.amortizacaoMensalLuvas -
      resultado.capex.amortizacaoMensalPreOp);

  const tresCenarios = useMemo(
    () => (modoImpressao || aba === 'cenarios' ? compararTresCenarios(p) : null),
    [p, aba, modoImpressao]
  );
  const tornado = useMemo(
    () => (modoImpressao || aba === 'cenarios' ? calcularTornadoSensibilidade(p, resultado) : []),
    [p, resultado, aba, modoImpressao]
  );
  const sensibilidadeImovel = useMemo(
    () => (modoImpressao || aba === 'cenarios' ? calcularSensibilidadeImovel(p) : []),
    [p, aba, modoImpressao]
  );
  const matriz = useMemo(
    () => (modoImpressao || aba === 'cenarios' ? calcularMatrizAlunosPreco(p, resultado) : null),
    [p, resultado, aba, modoImpressao]
  );
  const modalidades = useMemo(
    () => (modoImpressao || aba === 'investimento' ? compararModalidadesEquipamentos(p) : []),
    [p, aba, modoImpressao]
  );
  const curvaLucroAlunos = useMemo(
    () => (modoImpressao || aba === 'operacao' ? calcularCurvaLucroPorAlunos(resultado) : []),
    [resultado, aba, modoImpressao]
  );
  const curvaMargem = useMemo(
    () => (modoImpressao || aba === 'operacao' ? calcularCurvaMargemContribuicao(resultado) : []),
    [resultado, aba, modoImpressao]
  );
  const mcMaduro = calcularMargemContribuicaoRegime(r);
  const totalFixoMes = (l: ResultadoCompleto['fluxoMensal'][number] | undefined) =>
    l
      ? l.custoFixoImovel +
        l.custoFixoEquipe +
        l.custoFixoOutras +
        l.parcelaEquipamentos +
        l.vrgLeasing +
        l.parcelaLuvas +
        l.parcelaEmprestimo
      : 0;
  const primeiraOperacao = resultado.fluxoMensal.find((l) => l.fase === 'Operação');
  const custoFixoAbertura = totalFixoMes(primeiraOperacao);
  const linhaComAluguel = resultado.fluxoMensal.find(
    (l) => l.fase === 'Operação' && l.aluguelPago > 0
  );
  const custoFixoComAluguel = linhaComAluguel
    ? { mes: linhaComAluguel.mesContrato, valor: totalFixoMes(linhaComAluguel) }
    : null;
  const custoFixoFinal = totalFixoMes(resultado.fluxoMensal[resultado.fluxoMensal.length - 1]);
  const curvaOcupacaoSalas = useMemo(
    () => (modoImpressao || aba === 'operacao' ? calcularCurvaOcupacaoSalas(p) : []),
    [p, aba, modoImpressao]
  );
  const curvaLiquidacao = useMemo(
    () => (modoImpressao || aba === 'investimento' ? calcularCurvaLiquidacao(resultado) : []),
    [resultado, aba, modoImpressao]
  );
  const liquidacaoMensal = useMemo(
    () =>
      modoImpressao || aba === 'investimento'
        ? calcularCurvaLiquidacao(resultado, { todosOsMeses: true })
        : [],
    [resultado, aba, modoImpressao]
  );

  // Monte Carlo (para o histograma estar sempre visível na aba Cenários & Riscos)
  // mcManual = amostra nova sorteada pelo usuário (com semente própria); null = amostra padrão
  const [mcManual, setMcManual] = useState<{
    chave: string;
    dados: ResultadoMonteCarlo;
  } | null>(null);
  const chavePremissas = useMemo(() => JSON.stringify(p), [p]);
  const mcAuto = useMemo(
    () =>
      modoImpressao || aba === 'cenarios'
        ? rodarMonteCarlo(p, ITERACOES_MONTE_CARLO, SEMENTE_MONTE_CARLO)
        : null,
    [p, aba, modoImpressao]
  );
  const mcAtual = mcManual?.chave === chavePremissas ? mcManual.dados : mcAuto;
  const mcEhAmostraPadrao = !(mcManual && mcManual.chave === chavePremissas);

  const mostrar = (id: IdAba) => modoImpressao || aba === id;

  return (
    <>
      {/* ABA 1: VISÃO GERAL & TENDÊNCIAS */}
      {mostrar('visao') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 className="print-only rel-h2">1. Resumo Executivo, Tendências e Caixa</h2>
          <div className="card">
            <div className="card-head">
              <div>
                <h3 className="card-title">Tendências Resumidas do Negócio</h3>
                <p className="card-sub">
                  Síntese automática em linguagem direta a partir das suas premissas atuais.
                </p>
              </div>
            </div>
            <div className="tendencias-grid">
              {tendencias.map((t) => (
                <div key={t.id} className={`tend-card ${t.status}`}>
                  <h4>{t.titulo}</h4>
                  <p>
                    <strong>{t.resumo}</strong>
                  </p>
                  <small>{t.detalhe}</small>
                </div>
              ))}
            </div>
          </div>

          <div className="grid-2">
            <CartaoGrafico
              titulo="1. A Jornada do Dinheiro (Caixa Acumulado)"
              subtitulo={`Mostra a saída inicial, o pior momento (mês ${resultado.mesPiorCaixa}) e ${resultado.paybackSociosAssinatura !== null ? `quando o dinheiro volta (mês ${resultado.paybackSociosAssinatura})` : `que o dinheiro não volta até o mês ${resultado.fluxoMensal.length}`}.`}
              guia={{
                responde:
                  'Quanto dinheiro precisa sair do bolso no total e em que mês o negócio devolve tudo?',
                comoLer:
                  'A linha começa negativa (investimento inicial), afunda até o pior mês e sobe conforme a operação gera lucro. Ao cruzar o zero, o capital investido foi 100% recuperado.',
                investidorObserva:
                  'Quanto mais raso o vale e mais cedo o cruzamento do zero, menor o risco de capital.',
              }}
            >
              <GraficoJornadaCaixa res={resultado} animar={animar} />
            </CartaoGrafico>

            <CartaoGrafico
              titulo="2. Entradas vs. Saídas Mês a Mês"
              subtitulo="Quando a linha verde (faturamento) fica acima da âmbar (custos), o mês fecha no azul."
              guia={{
                responde:
                  'A partir de qual mês a Core One para de dar prejuízo mensal e passa a se pagar?',
                comoLer:
                  'A linha verde é tudo o que entra de mensalidades e salas; a âmbar soma aluguel, equipe, contas, impostos e parcelas.',
                investidorObserva:
                  'Observe a distância entre as duas linhas após a rampa: essa boca aberta é a margem de lucro mensal.',
              }}
            >
              <GraficoEntradasSaidas res={resultado} animar={animar} />
            </CartaoGrafico>
          </div>

          <CartaoGrafico
            titulo="3. Queima de Caixa Mensal até a Virada (Cash Burn)"
            subtitulo="Quanto sai (barras vermelhas) ou entra (barras verdes) no caixa dos sócios mês a mês no início."
            guia={{
              responde:
                'Qual será o desembolso mensal dos sócios durante a obra e os primeiros meses abertos?',
              comoLer:
                'Cada barra é o resultado líquido daquele mês específico. Barras vermelhas exigem aporte dos sócios; barras verdes já geram sobra.',
              investidorObserva: `${p.carenciaAluguelMeses > 0 ? `Repare que ${p.carenciaAluguelMeses === 1 ? 'o mês 1 não paga' : `os meses 1 a ${p.carenciaAluguelMeses} não pagam`} aluguel (carência); o aluguel começa no mês ${p.carenciaAluguelMeses + 1}. ` : ''}Conte quantos meses seguidos exigem aporte.`,
            }}
          >
            <GraficoCashBurn res={resultado} animar={animar} />
          </CartaoGrafico>

          {resultado.alertas.length > 0 && (
            <div className="card">
              <div className="card-head">
                <div>
                  <h3 className="card-title">Radar de Alertas & Pontos de Atenção</h3>
                  <p className="card-sub">
                    Verificações automáticas de capacidade física, normas sanitárias, tributação e
                    caixa.
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {resultado.alertas.map((a, idx) => {
                  const Icone =
                    a.nivel === 'critico'
                      ? ShieldAlert
                      : a.nivel === 'positivo'
                        ? CheckCircle2
                        : AlertCircle;
                  return (
                    <div key={idx} className={`alerta ${a.nivel}`}>
                      <Icone size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                      <div>
                        <strong>{a.titulo}:</strong> {a.mensagem}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-head">
              <div>
                <h3 className="card-title">Evolução Anual Consolidada</h3>
                <p className="card-sub">
                  Anos contados da assinatura (Ano 1 inclui {p.mesesObra}m de obra e{' '}
                  {p.carenciaAluguelMeses}m de carência).
                </p>
              </div>
            </div>
            <div className="table-scroll">
              <table className="fin tabular">
                <thead>
                  <tr>
                    <th>Ano</th>
                    <th>Meses abertos</th>
                    <th>Alunos (fim)</th>
                    <th>Receita Estúdio</th>
                    <th>Receita Salas</th>
                    <th>Faturamento Total</th>
                    <th>Custos Totais</th>
                    <th>Resultado Sócios</th>
                    <th>Caixa Acumulado</th>
                  </tr>
                </thead>
                <tbody>
                  {resultado.resumoAnual.map((y) => (
                    <tr key={y.ano}>
                      <td>
                        Ano {y.ano}{' '}
                        <small style={{ color: 'var(--muted)' }}>
                          (M{y.mesInicio}–M{y.mesFim})
                        </small>
                      </td>
                      <td>{y.mesesAbertos}</td>
                      <td>{num(Math.round(y.alunosFim))}</td>
                      <td>{brl(y.receitaStudio)}</td>
                      <td>{brl(y.receitaSalas)}</td>
                      <td>
                        <strong>{brl(y.receitaTotal)}</strong>
                      </td>
                      <td>{brl(y.custosTotais)}</td>
                      <td className={y.resultadoSocios >= 0 ? 'pos' : 'neg'}>
                        {brl(y.resultadoSocios)}
                      </td>
                      <td className={y.caixaFinalSocios >= 0 ? 'pos' : 'neg'}>
                        {brl(y.caixaFinalSocios)}
                      </td>
                    </tr>
                  ))}
                  <tr className="total">
                    <td>Total ({p.horizonteMeses} meses)</td>
                    <td>{resultado.resumoAnual.reduce((a, y) => a + y.mesesAbertos, 0)}</td>
                    <td>
                      {num(
                        Math.round(
                          resultado.resumoAnual[resultado.resumoAnual.length - 1]?.alunosFim ?? 0
                        )
                      )}
                    </td>
                    <td>{brl(resultado.resumoAnual.reduce((a, y) => a + y.receitaStudio, 0))}</td>
                    <td>{brl(resultado.resumoAnual.reduce((a, y) => a + y.receitaSalas, 0))}</td>
                    <td>{brl(resultado.resumoAnual.reduce((a, y) => a + y.receitaTotal, 0))}</td>
                    <td>{brl(resultado.resumoAnual.reduce((a, y) => a + y.custosTotais, 0))}</td>
                    <td
                      className={
                        resultado.resumoAnual.reduce((a, y) => a + y.resultadoSocios, 0) >= 0
                          ? 'pos'
                          : 'neg'
                      }
                    >
                      {brl(resultado.resumoAnual.reduce((a, y) => a + y.resultadoSocios, 0))}
                    </td>
                    <td
                      className={
                        (resultado.resumoAnual[resultado.resumoAnual.length - 1]
                          ?.caixaFinalSocios ?? 0) >= 0
                          ? 'pos'
                          : 'neg'
                      }
                    >
                      {brl(
                        resultado.resumoAnual[resultado.resumoAnual.length - 1]?.caixaFinalSocios ??
                          0
                      )}
                    </td>
                  </tr>
                  {Math.abs(
                    resultado.caixaFinalLiquidoSocios -
                      (resultado.resumoAnual[resultado.resumoAnual.length - 1]?.caixaFinalSocios ??
                        0)
                  ) > 0.5 && (
                    <tr>
                      <td colSpan={8} style={{ color: 'var(--muted)' }}>
                        Caixa final líquido (+ venda do negócio + caução devolvida − dívidas em
                        aberto)
                      </td>
                      <td className={resultado.caixaFinalLiquidoSocios >= 0 ? 'pos' : 'neg'}>
                        {brl(resultado.caixaFinalLiquidoSocios)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ABA 2: OPERAÇÃO & RECEITAS */}
      {mostrar('operacao') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 className="print-only rel-h2">2. Operação e Receitas</h2>
          <div className="grid-2">
            <CartaoGrafico
              titulo="4. Para Onde Vai Cada Real (DRE Maduro)"
              subtitulo={`Faturamento de ${brl(r.receitaBrutaTotal)}/mês dividido entre impostos, imóvel, equipe, despesas e ${r.retiradaTotalSociosMensal >= 0 ? 'retirada dos sócios' : 'o prejuízo que sobra aos sócios'}${r.proLaboreAplicado > 0 ? ` · Pró-labore total: ${brl(r.proLaboreAplicado)}/mês (INSS/IR em Impostos).` : '.'}`}
              guia={{
                responde: 'Qual parcela do faturamento é consumida por cada grupo de custo?',
                comoLer:
                  'A primeira barra verde é a receita bruta total; as barras âmbar mostram os descontos mensais; a última barra é a retirada líquida dos sócios (caixa da empresa + pró-labore líquido).',
                investidorObserva:
                  'Compare o tamanho de Imóvel e Equipe contra a sobra final para saber onde existe gordura ou risco.',
              }}
            >
              <GraficoCascataDRE res={resultado} animar={animar} />
            </CartaoGrafico>

            <CartaoGrafico
              titulo="5. Raio-X das Duas Atividades"
              subtitulo={`Custos comuns rateados pela planta (${pct(resultado.balancoUnidades.percentualAreaTerreo, 0)} Térreo / ${pct(resultado.balancoUnidades.percentualAreaSuperior, 0)} 1º Andar).`}
              guia={{
                responde: 'O estúdio de treino e as salas de saúde dão lucro individualmente?',
                comoLer:
                  'Para cada andar (e no consolidado), compara Receita (verde), Custos alocados (âmbar) e Resultado (turquesa).',
                investidorObserva:
                  'O resultado de cada andar depende do rateio dos custos comuns pela área: as salas podem aparecer negativas mesmo cobrindo boa parte do aluguel com receita líquida. Para decidir, olhe o consolidado e quanto as salas aliviam o imóvel.',
              }}
            >
              <GraficoUnidades res={resultado} animar={animar} />
            </CartaoGrafico>
          </div>

          <div className="grid-2">
            <CartaoGrafico
              titulo="6. Curva da Retirada dos Sócios por Número de Alunos"
              subtitulo={`Retirada mensal dos sócios de 0 até 110% da lotação prática (${resultado.capacidade.lotacaoMaximaAlunos} alunos), marcando ${resultado.pontoEquilibrioAlunos !== null ? `o empate (${resultado.pontoEquilibrioAlunos}${curvaLucroAlunos.some((pt) => pt.alunos === resultado.pontoEquilibrioAlunos) ? '' : ', fora da escala do gráfico'})` : 'que não há empate'} e a meta madura (${num(Math.round(r.alunosAtivos))}${r.proLaboreAplicado > 0 ? `, pró-labore total ${brl(r.proLaboreAplicado)}/mês` : ''}).`}
              guia={{
                responde:
                  'Qual é a margem de segurança do negócio se houver queda no número de alunos?',
                comoLer:
                  'O eixo horizontal é a quantidade de alunos ativos e o vertical é a retirada mensal dos sócios (sobra de caixa + pró-labore líquido). Onde a linha cruza o zero é o ponto de equilíbrio.',
                investidorObserva:
                  'A distância horizontal entre "Empata" e "Maduro" mostra quantos alunos podemos perder sem entrar no prejuízo. Degraus na linha indicam troca de faixa/Anexo do Simples.',
              }}
            >
              <GraficoLucroPorAlunos pontos={curvaLucroAlunos} res={resultado} animar={animar} />
            </CartaoGrafico>

            <CartaoGrafico
              titulo="7. Margem de Contribuição × Custos Fixos"
              subtitulo={
                mcMaduro.sobra >= 0
                  ? `No regime maduro, a margem de contribuição de ${brl(mcMaduro.mcTotal)}/mês cobre ${brl(mcMaduro.custosFixos)} de custos fixos e sobra ${brl(mcMaduro.sobra)} de retirada aos sócios.`
                  : `No regime maduro, a margem de contribuição de ${brl(mcMaduro.mcTotal)}/mês não cobre os ${brl(mcMaduro.custosFixos)} de custos fixos: faltam ${brl(-mcMaduro.sobra)}/mês.`
              }
              guia={{
                responde:
                  'Quanto cada faixa de alunos gera para pagar a estrutura fixa, e onde a estrutura passa a ser paga?',
                comoLer:
                  'A área turquesa é a margem de contribuição total (receita − Simples − cartão − custos variáveis/CAC − INSS/IR do pró-labore), a linha tracejada azul é a parte que vem das salas e a linha âmbar são os custos fixos (imóvel, equipe sem pró-labore, despesas e parcela de equipamentos). Onde a área cruza a linha âmbar é o ponto de equilíbrio.',
                investidorObserva:
                  'A distância vertical entre a área e a linha âmbar é a retirada dos sócios (a mesma curva do gráfico 6). Quanto mais inclinada a área, mais cada aluno novo contribui; as salas sustentam parte da estrutura mesmo com o estúdio vazio.',
              }}
            >
              <GraficoMargemContribuicao pontos={curvaMargem} res={resultado} animar={animar} />
            </CartaoGrafico>
          </div>

          <div className="grid-2">
            <CartaoGrafico
              titulo={`8. Evolução dos Custos Fixos (${resultado.fluxoMensal.length} meses)`}
              subtitulo={
                custoFixoComAluguel !== null &&
                custoFixoComAluguel.mes > (primeiraOperacao?.mesContrato ?? 0)
                  ? `${brl(custoFixoAbertura)} no 1º mês de operação (ainda na carência do aluguel), ${brl(custoFixoComAluguel.valor)} no 1º mês com aluguel (M${custoFixoComAluguel.mes}) e ${brl(custoFixoFinal)} no último mês do contrato. Sem pró-labore.`
                  : `${brl(custoFixoAbertura)} no 1º mês de operação e ${brl(custoFixoFinal)} no último mês do contrato (reajustes, reposição e parcelas). Sem pró-labore.`
              }
              guia={{
                responde:
                  'Quanto a estrutura fixa custa por mês e como ela muda ao longo do contrato?',
                comoLer:
                  'Cada faixa empilhada é um grupo de custo fixo no mês do contrato; o topo é o total. Degraus aparecem no fim da carência, nos reajustes anuais (aluguel na data do contrato, demais custos no aniversário da abertura), no início da reposição de equipamentos (13º mês de operação) e no início/fim das parcelas.',
                investidorObserva:
                  'O pró-labore não entra aqui (é remuneração dos sócios, tratada na retirada). Se a faixa de parcelas existir, veja quando ela termina: é o alívio de caixa programado.',
              }}
            >
              <GraficoCustosFixos res={resultado} animar={animar} />
            </CartaoGrafico>

            <CartaoGrafico
              titulo="9. Impacto das Salas no Risco (0% a 100%)"
              subtitulo={
                p.numSalas === 0
                  ? 'Nenhuma sala de sublocação ativa neste cenário (0 salas).'
                  : p.salasContratoMensal >= p.numSalas
                    ? `Todas as ${p.numSalas} salas estão em contrato mensal fixo (sem variação por ocupação horária).`
                    : `Como a ocupação das ${p.numSalas - p.salasContratoMensal} salas por hora altera a retirada dos sócios (barras) e reduz os alunos necessários para empatar (linha).`
              }
              guia={{
                responde:
                  'Quanto o negócio depende da sublocação do 1º andar para ficar lucrativo?',
                comoLer:
                  'Da esquerda (0% = salas vazias) para a direita (100% = lotadas): as barras mostram a retirada mensal dos sócios e a linha âmbar mostra quantos alunos o estúdio precisa para empatar.',
                investidorObserva:
                  'Olhe o ponto "0%": mesmo se ninguém alugar as salas, quantos alunos seriam necessários para não dar prejuízo?',
              }}
            >
              {p.numSalas === 0 || p.salasContratoMensal >= p.numSalas ? (
                <div
                  style={{
                    height: 240,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    padding: 20,
                    color: 'var(--muted)',
                    fontSize: 13,
                  }}
                >
                  {p.numSalas === 0
                    ? 'Ative pelo menos 1 sala na aba de premissas ("Sublocação") para visualizar como a ocupação reduz o ponto de equilíbrio.'
                    : 'Todas as salas ativas estão em contrato mensal fixo; altere "Salas em contrato mensal" para simular locação por hora.'}
                </div>
              ) : (
                <GraficoOcupacaoSalas
                  pontos={curvaOcupacaoSalas}
                  ocupacaoAtual={p.ocupacaoSalasPct}
                  animar={animar}
                />
              )}
            </CartaoGrafico>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-head">
                <div>
                  <h3 className="card-title">Demonstrativo Mensal (DRE — Negócio Maduro)</h3>
                  <p className="card-sub">
                    Com {num(Math.round(r.alunosAtivos))} alunos ({p.pctOcupacaoMadura}% de{' '}
                    {resultado.capacidade.lotacaoMaximaAlunos} vagas) · Ticket líquido{' '}
                    {brl2(resultado.capacidade.ticketMedioLiquido)}.
                  </p>
                </div>
              </div>
              <div className="table-scroll">
                <table className="fin tabular">
                  <thead>
                    <tr>
                      <th>Linha</th>
                      <th>R$/mês</th>
                      <th>% Fat.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.perdaInadimplenciaStudio > 0 ? (
                      <>
                        <tr>
                          <td>Mensalidades Contratadas do Estúdio (Força + Funcional + Pilates)</td>
                          <td>{brl(r.receitaPlanosContratada)}</td>
                          <td></td>
                        </tr>
                        <tr>
                          <td style={{ color: 'var(--muted)' }}>
                            (−) Inadimplência ({p.inadimplenciaPct}% · Regime de Caixa)
                          </td>
                          <td className="neg">{brl(-r.perdaInadimplenciaStudio)}</td>
                          <td></td>
                        </tr>
                      </>
                    ) : (
                      <tr>
                        <td>Mensalidades do Estúdio Integrado (Força + Funcional + Pilates)</td>
                        <td>{brl(r.receitaPlanos)}</td>
                        <td>{pct(r.receitaPlanos / Math.max(1, r.receitaBrutaTotal))}</td>
                      </tr>
                    )}
                    {r.receitaAgregadores > 0 && (
                      <tr>
                        <td>Repasses Wellhub / TotalPass ({p.pctAlunosAgregadores}% da base)</td>
                        <td>{brl(r.receitaAgregadores)}</td>
                        <td>{pct(r.receitaAgregadores / Math.max(1, r.receitaBrutaTotal))}</td>
                      </tr>
                    )}
                    {r.receitaMatriculas > 0 && (
                      <tr>
                        <td>Matrículas / Avaliações</td>
                        <td>{brl(r.receitaMatriculas)}</td>
                        <td>{pct(r.receitaMatriculas / Math.max(1, r.receitaBrutaTotal))}</td>
                      </tr>
                    )}
                    {r.receitaExtrasStudio > 0 && (
                      <tr>
                        <td>Outras receitas do estúdio</td>
                        <td>{brl(r.receitaExtrasStudio)}</td>
                        <td>{pct(r.receitaExtrasStudio / Math.max(1, r.receitaBrutaTotal))}</td>
                      </tr>
                    )}
                    <tr>
                      <td>
                        Sublocação de Salas ({p.numSalas} salas · {p.ocupacaoSalasPct}% de{' '}
                        {resultado.capacidade.horasDisponiveisPorSala}h/mês)
                      </td>
                      <td>{brl(r.sublocacao.receitaBrutaTotal)}</td>
                      <td>
                        {pct(r.sublocacao.receitaBrutaTotal / Math.max(1, r.receitaBrutaTotal))}
                      </td>
                    </tr>
                    <tr className="total">
                      <td>Faturamento Recebido Total (Base Simples)</td>
                      <td>{brl(r.receitaBrutaTotal)}</td>
                      <td>100%</td>
                    </tr>
                    <tr>
                      <td>
                        (−) Simples Nacional (
                        {r.sublocacao.impostoSalas > 0
                          ? r.anexoSalas !== r.anexoSimples
                            ? `estúdio Anexo ${r.anexoSimples} ${pct(r.aliquotaSimplesEfetiva)} ${brl(r.impostoStudio)} + salas Anexo ${r.anexoSalas} ${pct(r.aliquotaSimplesSalas)} ${brl(r.sublocacao.impostoSalas)}`
                            : `Anexo ${r.anexoSimples} ${pct(r.aliquotaSimplesEfetiva)} · estúdio ${brl(r.impostoStudio)} + salas ${brl(r.sublocacao.impostoSalas)}`
                          : `Anexo ${r.anexoSimples} ${pct(r.aliquotaSimplesEfetiva)}`}
                        )
                      </td>
                      <td className="neg">{brl(-(r.impostoStudio + r.sublocacao.impostoSalas))}</td>
                      <td>
                        {pct(
                          (r.impostoStudio + r.sublocacao.impostoSalas) /
                            Math.max(1, r.receitaBrutaTotal)
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td>(−) Taxas de cartão / pagamento</td>
                      <td className="neg">
                        {brl(-(r.taxaCartaoStudio + r.sublocacao.taxaCartaoSalas))}
                      </td>
                      <td>
                        {pct(
                          (r.taxaCartaoStudio + r.sublocacao.taxaCartaoSalas) /
                            Math.max(1, r.receitaBrutaTotal)
                        )}
                      </td>
                    </tr>
                    {custosVariaveisDre > 0.005 && (
                      <tr>
                        <td>
                          (−) Custos variáveis (por aluno, CAC, comissão e custo/hora das salas)
                        </td>
                        <td className="neg">{brl(-custosVariaveisDre)}</td>
                        <td>{pct(custosVariaveisDre / Math.max(1, r.receitaBrutaTotal))}</td>
                      </tr>
                    )}
                    <tr>
                      <td>(−) Imóvel (Aluguel + Condomínio/IPTU + Taxas)</td>
                      <td className="neg">{brl(-r.custoImovelTotal)}</td>
                      <td>{pct(r.custoImovelTotal / Math.max(1, r.receitaBrutaTotal))}</td>
                    </tr>
                    <tr>
                      <td>
                        (−) Equipe sem pró-labore ({p.qtdResponsaveis} tit.
                        {p.qtdHoristasPico > 0 ? ` + ${p.qtdHoristasPico} hor.` : ''} +{' '}
                        {p.qtdEstagiarios} estag. + {p.qtdRecepcionistas} recep. + {p.qtdLimpeza}{' '}
                        limp.)
                      </td>
                      <td className="neg">{brl(-r.custoEquipeSemProLabore)}</td>
                      <td>{pct(r.custoEquipeSemProLabore / Math.max(1, r.receitaBrutaTotal))}</td>
                    </tr>
                    {r.proLaboreAplicado > 0 && (
                      <tr>
                        <td>(−) Pró-labore bruto dos sócios</td>
                        <td className="neg">{brl(-r.proLaboreAplicado)}</td>
                        <td>{pct(r.proLaboreAplicado / Math.max(1, r.receitaBrutaTotal))}</td>
                      </tr>
                    )}
                    <tr>
                      <td>
                        (−) Outras despesas fixas (luz/água, mkt, sistema, contab., manut., seguro
                        {p.ecadMensal > 0 ? `, ECAD ${brl(p.ecadMensal)}` : ''}
                        {r.custoReposicaoMensal > 0
                          ? `, reposição ${brl(r.custoReposicaoMensal)}`
                          : ''}
                        )
                      </td>
                      <td className="neg">{brl(-r.custoOutrasDespesas)}</td>
                      <td>{pct(r.custoOutrasDespesas / Math.max(1, r.receitaBrutaTotal))}</td>
                    </tr>
                    {r.custoEquipMensal > 0 && (
                      <tr>
                        <td>(−) Parcela / Leasing dos equipamentos</td>
                        <td className="neg">{brl(-r.custoEquipMensal)}</td>
                        <td>{pct(r.custoEquipMensal / Math.max(1, r.receitaBrutaTotal))}</td>
                      </tr>
                    )}
                    {r.custoEmprestimoMensal > 0 && (
                      <tr>
                        <td>(−) Parcela do empréstimo (mês maduro)</td>
                        <td className="neg">{brl(-r.custoEmprestimoMensal)}</td>
                        <td>{pct(r.custoEmprestimoMensal / Math.max(1, r.receitaBrutaTotal))}</td>
                      </tr>
                    )}
                    <tr className="total">
                      <td>Resultado Mensal de Caixa</td>
                      <td className={r.resultadoCaixaMensal >= 0 ? 'pos' : 'neg'}>
                        {brl(r.resultadoCaixaMensal)}
                      </td>
                      <td>{pct(r.margemCaixaPct)}</td>
                    </tr>
                    <tr>
                      <td style={{ color: 'var(--muted)' }}>
                        (−) Depreciação contábil (obra {brl(resultado.capex.depreciacaoMensalObra)}{' '}
                        + equip. {brl(resultado.capex.depreciacaoMensalEquip)})
                      </td>
                      <td style={{ color: 'var(--muted)' }}>
                        {brl(-resultado.capex.depreciacaoMensalTotal)}
                      </td>
                      <td></td>
                    </tr>
                    {(resultado.capex.amortizacaoMensalLuvas > 0 ||
                      resultado.capex.amortizacaoMensalPreOp > 0) && (
                      <tr>
                        <td style={{ color: 'var(--muted)' }}>
                          (−) Amortização luvas/pré-op ({p.prazoContratoMeses} meses · CPC 04)
                        </td>
                        <td style={{ color: 'var(--muted)' }}>
                          {brl(
                            -(
                              resultado.capex.amortizacaoMensalLuvas +
                              resultado.capex.amortizacaoMensalPreOp
                            )
                          )}
                        </td>
                        <td></td>
                      </tr>
                    )}
                    {Math.abs(ajusteFinanciamentoDre) > 0.5 && (
                      <tr>
                        <td style={{ color: 'var(--muted)' }}>
                          (±) Ajuste de financiamento (principal da parcela não é despesa; juros do
                          mês {r.mesReferenciaMaduro} do contrato, por competência, são)
                        </td>
                        <td style={{ color: 'var(--muted)' }}>{brl(ajusteFinanciamentoDre)}</td>
                        <td></td>
                      </tr>
                    )}
                    <tr>
                      <td>
                        <strong>Lucro Contábil Estimado (PJ)</strong>
                      </td>
                      <td className={r.lucroContabilMensal >= 0 ? 'pos' : 'neg'}>
                        {brl(r.lucroContabilMensal)}
                      </td>
                      <td>{pct(r.lucroContabilMensal / Math.max(1, r.receitaBrutaTotal))}</td>
                    </tr>
                    {r.proLaboreAplicado > 0 && (
                      <tr>
                        <td>
                          (+) Pró-labore bruto recebido pelos sócios (já descontado no caixa acima)
                        </td>
                        <td>{brl(r.proLaboreAplicado)}</td>
                        <td>{pct(r.proLaboreAplicado / Math.max(1, r.receitaBrutaTotal))}</td>
                      </tr>
                    )}
                    {r.proLaboreAplicado > 0 && r.encargosProLaboreMensal > 0 && (
                      <tr>
                        <td>(−) INSS/IR do pró-labore (também somado em Impostos no gráfico 4)</td>
                        <td className="neg">{brl(-r.encargosProLaboreMensal)}</td>
                        <td>{pct(r.encargosProLaboreMensal / Math.max(1, r.receitaBrutaTotal))}</td>
                      </tr>
                    )}
                    {r.proLaboreAplicado > 0 && (
                      <tr className="destaque">
                        <td>
                          <strong>
                            Retirada Líquida Sócios = caixa + pró-labore bruto − INSS/IR
                          </strong>
                        </td>
                        <td className={r.retiradaTotalSociosMensal >= 0 ? 'pos' : 'neg'}>
                          <strong>{brl(r.retiradaTotalSociosMensal)}</strong>
                        </td>
                        <td>{pct(r.margemRetiradaSociosPct)}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <CartaoGrafico
              titulo="10. Evolução de Alunos vs. Limites do Espaço"
              subtitulo={`Inaugura com ${p.alunosInauguracao}, ${resultado.pontoEquilibrioAlunos !== null ? `empata em ${resultado.pontoEquilibrioAlunos}` : 'não empata'} e amadurece em ${num(Math.round(r.alunosAtivos))} (teto: ${resultado.capacidade.lotacaoMaximaAlunos}).`}
              guia={{
                responde:
                  'Em quantos meses a academia atinge o equilíbrio e quanto espaço sobra para crescer?',
                comoLer:
                  'A área azul mostra os alunos ativos ao longo do tempo; as linhas pontilhadas marcam onde empata e a lotação prática máxima (física máxima = todas as vagas ocupadas).',
                investidorObserva:
                  'Confira se a curva cruza a linha de empate antes de o capital de giro acabar.',
              }}
            >
              <GraficoAlunosLimites res={resultado} animar={animar} />
              <div style={{ marginTop: 12, fontSize: 12.5, color: 'var(--muted)' }}>
                <strong>Horário:</strong> {resultado.capacidade.horasAbertasMes} h/mês ·{' '}
                <strong>Aulas reais/aluno:</strong>{' '}
                {resultado.capacidade.aulasReaisMes.toFixed(1).replace('.', ',')}/mês ·{' '}
                <strong>Salas:</strong> {num(Math.round(r.sublocacao.horasVendidasTotal))} h/mês
                vendidas a {brl2(r.sublocacao.precoMedioHora)}/h.
              </div>
            </CartaoGrafico>
          </div>
        </div>
      )}

      {/* ABA 3: INVESTIMENTO & RETORNO */}
      {mostrar('investimento') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 className="print-only rel-h2">3. Investimento e Retorno</h2>
          <div className="grid-2">
            <CartaoGrafico
              titulo="11. Para Onde Vai o Cheque Inicial (CAPEX + Giro)"
              subtitulo={
                p.emprestimoValor > 0
                  ? `Os destinos somam ${brl(resultado.capitalTotalRecomendado + p.emprestimoValor)}: ${brl(resultado.capitalTotalRecomendado)} de capital recomendado aos sócios + ${brl(p.emprestimoValor)} do empréstimo.`
                  : `Distribuição do capital total recomendado de ${brl(resultado.capitalTotalRecomendado)} por destino.`
              }
              guia={{
                responde:
                  'Quanto do investimento vira equipamento físico (revendável) vs. obra, luvas e capital de giro?',
                comoLer:
                  'Barras maiores no topo mostram onde está concentrado o maior desembolso inicial.',
                investidorObserva:
                  'Obra e luvas são custos afundados; equipamentos preservam parte do valor de revenda.',
              }}
            >
              <GraficoComposicaoInvestimento res={resultado} animar={animar} />
            </CartaoGrafico>

            <CartaoGrafico
              titulo="12. Core One vs. Renda Fixa Líquida"
              subtitulo={`Mesmos aportes dos sócios na Core One contra Renda Fixa de ${numBr(p.taxaRendaFixaAnual)}% a.a. bruta, comparada já líquida do IR regressivo.`}
              guia={{
                responde:
                  'Vale a pena correr o risco do negócio ou deixar o dinheiro rendendo na Renda Fixa?',
                comoLer:
                  'A linha turquesa mostra o patrimônio acumulado pela Core One; a tracejada cinza mostra o saldo líquido da Renda Fixa aplicando os mesmos valores nas mesmas datas.',
                investidorObserva:
                  'O negócio só justifica o risco operacional quando termina com folga acima da linha cinza.',
              }}
            >
              <GraficoRendaFixa res={resultado} animar={animar} />
            </CartaoGrafico>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-head">
                <div>
                  <h3 className="card-title">Composição Detalhada do Investimento</h3>
                  <p className="card-sub">
                    Separação entre itens com orçamento em <code>Dados/</code> e estimativas
                    editáveis.
                  </p>
                </div>
              </div>
              <div className="table-scroll">
                <table className="fin tabular">
                  <thead>
                    <tr>
                      <th>Componente</th>
                      <th>Origem</th>
                      <th>Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        Obra Civil (Térreo {brl(p.obraTerreo)} + 1º Andar {brl(p.obraPavSuperior)}
                        {p.contingenciaObraPct > 0
                          ? ` + ${numBr(p.contingenciaObraPct)}% imprevistos`
                          : ''}
                        )
                      </td>
                      <td>
                        <span className="badge badge-doc">Planta R0</span>
                      </td>
                      <td>{brl(resultado.capex.obraTotal)}</td>
                    </tr>
                    <tr>
                      <td>Máquinas de Musculação MoveX (9 un.)</td>
                      <td>
                        <span className="badge badge-doc">MoveX 996</span>
                      </td>
                      <td>{brl(obterValorMusculacaoModalidade(p))}</td>
                    </tr>
                    <tr>
                      <td>Luvas pelo ponto (Lojas A + B)</td>
                      <td>
                        <span className="badge badge-soc">Sócios</span>
                      </td>
                      <td>{brl(p.luvas)}</td>
                    </tr>
                    <tr>
                      <td>Kit Pilates Completo + Cardio + Pesos Livres</td>
                      <td>
                        <span className="badge badge-pesq">Realista</span>
                      </td>
                      <td>{brl(p.equipPilates + p.equipCardioPesos)}</td>
                    </tr>
                    <tr>
                      <td>
                        {p.equipSplits > 0 ? 'Splits + ' : ''}Mobiliário/Macas + TI + Frete/Licenças
                      </td>
                      <td>
                        <span className="badge badge-pesq">Realista</span>
                      </td>
                      <td>
                        {brl(
                          p.equipSplits + p.equipMobiliarioMacas + p.equipTiAcesso + p.freteLicencas
                        )}
                      </td>
                    </tr>
                    {resultado.capex.custosPreOperacionais > 0 && (
                      <tr>
                        <td>Despesas pré-operacionais (pré-venda, treinamento e setup)</td>
                        <td>
                          <span className="badge badge-soc">Sócios</span>
                        </td>
                        <td>{brl(resultado.capex.custosPreOperacionais)}</td>
                      </tr>
                    )}
                    {resultado.capex.caucaoValor > 0 && (
                      <tr>
                        <td>Caução do imóvel ({p.caucaoMeses} meses · devolvida ao fim)</td>
                        <td>
                          <span className="badge badge-soc">Contrato</span>
                        </td>
                        <td>{brl(resultado.capex.caucaoValor)}</td>
                      </tr>
                    )}
                    {resultado.capex.equipamentosFinanciado > 0 && (
                      <tr>
                        <td style={{ color: 'var(--muted)' }}>
                          (−) Parcela financiada via CDC ({p.financPrazoMeses}x · sai mês a mês)
                        </td>
                        <td></td>
                        <td style={{ color: 'var(--muted)' }}>
                          {brl(-resultado.capex.equipamentosFinanciado)}
                        </td>
                      </tr>
                    )}
                    {resultado.capex.luvasParcelado > 0 && (
                      <tr>
                        <td style={{ color: 'var(--muted)' }}>
                          (−) Luvas parceladas ({p.luvasParcelas}x de{' '}
                          {brl(resultado.capex.parcelaLuvasMensal)} ·{' '}
                          {p.luvasInicioParcelas === 'abertura'
                            ? '1ª na abertura'
                            : '1ª no mês 1, durante a obra'}
                          {p.luvasTaxaMensal > 0
                            ? ` · ${num(p.luvasTaxaMensal, 2)}% a.m.`
                            : ' · sem juros'}
                          )
                        </td>
                        <td></td>
                        <td style={{ color: 'var(--muted)' }}>
                          {brl(-resultado.capex.luvasParcelado)}
                        </td>
                      </tr>
                    )}
                    {p.modeloEquipamentos === 'leasing' && (
                      <tr>
                        <td style={{ color: 'var(--muted)' }}>
                          (−) Parque de aparelhos em Leasing (aluguel mensal)
                        </td>
                        <td></td>
                        <td style={{ color: 'var(--muted)' }}>
                          {brl(-(p.equipMusculacaoPrazo + p.equipPilates + p.equipCardioPesos))}
                        </td>
                      </tr>
                    )}
                    <tr className="total">
                      <td>Desembolso de Abertura</td>
                      <td></td>
                      <td>{brl(resultado.capex.capexImediatoAbertura)}</td>
                    </tr>
                    <tr>
                      <td>(+) Capital de giro até o pior mês (M{resultado.mesPiorCaixa})</td>
                      <td></td>
                      <td>{brl(resultado.capitalGiroNecessario)}</td>
                    </tr>
                    {p.emprestimoValor > 0 && (
                      <tr>
                        <td>(−) Empréstimo recebido na assinatura</td>
                        <td></td>
                        <td>{brl(-p.emprestimoValor)}</td>
                      </tr>
                    )}
                    <tr className="destaque">
                      <td>Dinheiro Necessário Total</td>
                      <td></td>
                      <td>{brl(resultado.exposicaoMaximaCaixa)}</td>
                    </tr>
                    <tr>
                      <td>(+) Reserva de segurança ({p.reservaSegurancaMeses} meses de OPEX)</td>
                      <td></td>
                      <td>{brl(resultado.reservaSegurancaValor)}</td>
                    </tr>
                    <tr className="total">
                      <td>Capital Total Recomendado</td>
                      <td></td>
                      <td>{brl(resultado.capitalTotalRecomendado)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="card-head" style={{ marginTop: 12 }}>
                <div>
                  <h3 className="card-title">Parcelamentos: Valor Final</h3>
                  <p className="card-sub">
                    Luvas e aparelhos: pagamento inicial, parcelas e quanto se paga no total. Edite
                    em Imóvel e Contrato (luvas) e em Obra e Equipamentos (forma de compra).
                  </p>
                </div>
              </div>
              <div className="table-scroll">
                <TabelaParcelamentos
                  luvas={resumirParcelamentoLuvas(p, resultado.capex)}
                  equip={resumirParcelamentoEquip(p, resultado.capex)}
                />
              </div>
            </div>

            <CartaoGrafico
              titulo="13. Se Precisar Fechar Antes do Fim (Liquidação)"
              subtitulo={`Simula encerrar o negócio em marcos do contrato (${curvaLiquidacao.map((x) => x.mes).join(', ')}): caixa + revenda de equipamentos e mobiliário (${p.revendaAparelhosPct ?? 50}%) − multa (${p.multaAluguelMeses ?? 3} alug. prop.) − dívidas.`}
              guia={{
                responde:
                  'Qual é a minha perda máxima (downside) se o negócio precisar ser fechado no meio do contrato?',
                comoLer:
                  'As barras mostram o resultado líquido real caso encerrem naquele mês. Barras vermelhas indicam prejuízo líquido de saída; barras verdes indicam saída já no lucro.',
                investidorObserva: (() => {
                  if (liquidacaoMensal.length === 0)
                    return 'Sem pontos de liquidação no horizonte.';
                  // Pior mês e virada calculados mês a mês (caem entre os marcos do gráfico)
                  const pior = liquidacaoMensal.reduce((a, b) =>
                    b.resultadoSeFechar < a.resultadoSeFechar ? b : a
                  );
                  const idxNegativo = liquidacaoMensal
                    .map((x) => x.resultadoSeFechar < 0)
                    .lastIndexOf(true);
                  const azul =
                    idxNegativo < liquidacaoMensal.length - 1
                      ? liquidacaoMensal[idxNegativo + 1]
                      : undefined;
                  return `Pior saída: mês ${pior.mes} do contrato (${brl(pior.resultadoSeFechar)}).${azul ? ` A partir do mês ${azul.mes} o encerramento já fica no azul.` : ' No último mês do horizonte, encerrar ainda dá prejuízo.'}`;
                })(),
              }}
            >
              <GraficoLiquidacao pontos={curvaLiquidacao} animar={animar} />
            </CartaoGrafico>
          </div>

          <div className="card">
            <div className="card-head">
              <div>
                <h3 className="card-title">
                  Comparativo: Comprar à Vista vs. Financiar vs. Leasing
                </h3>
                <p className="card-sub">
                  Avalia o impacto da forma de pagamento do parque de aparelhos sobre o caixa
                  inicial, lucro mensal e retorno.
                </p>
              </div>
            </div>
            <div className="table-scroll">
              <table className="fin tabular">
                <thead>
                  <tr>
                    <th>Modalidade</th>
                    <th>Desembolso Abertura</th>
                    <th>Parcelas dos aparelhos</th>
                    <th>Dinheiro Necessário</th>
                    <th>Retirada Sócios/mês (madura)</th>
                    <th>Payback</th>
                    <th>TIR Sócios</th>
                  </tr>
                </thead>
                <tbody>
                  {modalidades.map((m) => (
                    <tr
                      key={m.modelo}
                      className={m.modelo === p.modeloEquipamentos ? 'destaque' : ''}
                    >
                      <td>{m.rotulo}</td>
                      <td>{brl(m.resultado.capex.capexImediatoAbertura)}</td>
                      <td>{descreverParcelaEquipamentos(m.resultado)}</td>
                      <td>{brl(m.resultado.exposicaoMaximaCaixa)}</td>
                      <td
                        className={
                          m.resultado.regime.retiradaTotalSociosMensal >= 0 ? 'pos' : 'neg'
                        }
                      >
                        {brl(m.resultado.regime.retiradaTotalSociosMensal)}
                      </td>
                      <td>{mesesTxt(m.resultado.paybackSociosOperacao)}</td>
                      <td title={m.resultado.observacaoTirSocios ?? undefined}>
                        {pct(m.resultado.tirAnualSocios)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ABA 4: CENÁRIOS & SENSIBILIDADE */}
      {mostrar('cenarios') && tresCenarios && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 className="print-only rel-h2">4. Cenários e Riscos</h2>
          <div className="grid-2">
            <CartaoGrafico
              titulo="14. O Que Mais Mexe na Retirada dos Sócios (±10%)"
              subtitulo="Cada barra mostra quanto a retirada mensal dos sócios sobe ou cai se apenas aquela variável mudar 10%."
              guia={{
                responde:
                  'Quais alavancas têm o maior impacto na retirada dos sócios e exigem mais atenção da gestão?',
                comoLer:
                  'As variáveis no topo têm as barras mais largas (maior impacto). Turquesa = premissa 10% maior; âmbar = premissa 10% menor. Barra para a direita é ganho na retirada dos sócios; para a esquerda, perda (ex.: aluguel +10% vai para a esquerda).',
                investidorObserva:
                  'Foque energia comercial e controle nas 2 primeiras linhas do topo.',
              }}
            >
              <GraficoTornado itens={tornado} animar={animar} />
            </CartaoGrafico>

            <CartaoGrafico
              titulo="15. Caixa nos 3 Cenários (Pessimista × Base × Otimista)"
              subtitulo={`Variações simultâneas de alunos (±${p.varAlunosPct}%), salas (±${p.varOcupacaoSalasPct}%), preços (±${p.varPrecosPct}%), custos (±${p.varCustosPct}%) e rampa (±${p.varRampaPct}%).`}
              guia={{
                responde:
                  'O negócio sobrevive mesmo se tudo der errado ao mesmo tempo (cenário pessimista)?',
                comoLer:
                  'A linha vermelha é o cenário pessimista, a turquesa é o cenário base atual e a verde é o otimista.',
                investidorObserva: `Verifique até onde afunda a linha vermelha e se ela consegue voltar acima do zero até o mês ${resultado.fluxoMensal.length}.`,
              }}
            >
              <GraficoComparadorCenarios
                pessimista={tresCenarios.pessimista}
                base={tresCenarios.base}
                otimista={tresCenarios.otimista}
                animar={animar}
              />
            </CartaoGrafico>
          </div>

          <div className="grid-2">
            {mcAtual && (
              <CartaoGrafico
                titulo="16. Distribuição do Tempo para Recuperar (Monte Carlo)"
                subtitulo={`Probabilidade em ${mcAtual.iteracoes} cenários sorteados dentro das faixas de risco (${mcEhAmostraPadrao ? `amostra padrão, semente ${mcAtual.semente}` : `amostra nova, semente ${mcAtual.semente}`}). Chance de retorno no horizonte: ${pct(mcAtual.probPaybackNoHorizonte, 0)}.`}
                guia={{
                  responde: 'Qual é a chance real de o investimento voltar rápido ou atrasar?',
                  comoLer:
                    'Cada barra indica em quantos % dos cenários sorteados o dinheiro volta naquela faixa de meses.',
                  investidorObserva:
                    'Quanto mais concentradas as barras verdes à esquerda, mais previsível é o retorno; evite barra vermelha alta à direita.',
                }}
                acaoExtra={
                  !modoImpressao && (
                    <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                      {!mcEhAmostraPadrao && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setMcManual(null)}
                        >
                          Voltar à amostra padrão
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          setMcManual({
                            chave: chavePremissas,
                            dados: rodarMonteCarlo(
                              p,
                              ITERACOES_MONTE_CARLO,
                              (Date.now() % 1_000_000_000) + 1
                            ),
                          })
                        }
                      >
                        <Play size={12} /> Sortear nova amostra
                      </button>
                    </span>
                  )
                }
              >
                <GraficoHistogramaPayback
                  mc={mcAtual}
                  paybackDesejadoMeses={p.paybackDesejadoMeses}
                  animar={animar}
                />
                <div style={{ marginTop: 8, fontSize: 12.5, color: 'var(--muted)' }}>
                  <strong>Bater Renda Fixa:</strong> {pct(mcAtual.probBateRendaFixa, 0)} ·{' '}
                  <strong>Recuperar em até {p.paybackDesejadoMeses}m:</strong>{' '}
                  {pct(mcAtual.probPaybackNoPrazo, 0)} ·{' '}
                  <strong>Retirada mediana dos sócios:</strong> {brl(mcAtual.faixaLucroMensal[1])}
                  /mês
                  <br />
                  Margem de erro das probabilidades: ±{num(mcAtual.margemErro95 * 100, 1)} p.p. (IC
                  95%).
                  {mcEhAmostraPadrao
                    ? ` Mostrando a amostra padrão (${ITERACOES_MONTE_CARLO} cenários, semente ${SEMENTE_MONTE_CARLO}).`
                    : ` Mostrando uma amostra nova (${mcAtual.iteracoes} cenários, semente ${mcAtual.semente}).`}
                </div>
              </CartaoGrafico>
            )}

            <CartaoGrafico
              titulo="17. Sensibilidade do Aluguel e Condomínio"
              subtitulo="Como a retirada mensal dos sócios (barras) e o payback em meses (linha) reagem a reajustes acima do esperado ou perda da isenção de condomínio."
              guia={{
                responde:
                  'O projeto aguenta um aluguel mais caro ou cobrança inesperada de condomínio/IPTU?',
                comoLer:
                  'Da esquerda para a direita o custo do imóvel sobe: barras mostram a retirada mensal dos sócios restante e a linha vermelha mostra quantos meses o retorno atrasa.',
                investidorObserva:
                  'Confirme em contrato a isenção de condomínio/IPTU antes de assinar para não cair na última barra.',
              }}
            >
              <GraficoSensibilidadeImovel itens={sensibilidadeImovel} animar={animar} />
            </CartaoGrafico>
          </div>

          <div className="card">
            <div className="card-head">
              <div>
                <h3 className="card-title">Tabela Comparativa dos 3 Cenários</h3>
              </div>
            </div>
            <div className="table-scroll">
              <table className="fin tabular">
                <thead>
                  <tr>
                    <th>Indicador</th>
                    <th>Pessimista</th>
                    <th>Cenário Base (Atual)</th>
                    <th>Otimista</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Alunos na maturidade</td>
                    <td>{num(Math.round(tresCenarios.pessimista.regime.alunosAtivos))}</td>
                    <td>
                      <strong>{num(Math.round(tresCenarios.base.regime.alunosAtivos))}</strong>
                    </td>
                    <td>{num(Math.round(tresCenarios.otimista.regime.alunosAtivos))}</td>
                  </tr>
                  <tr>
                    <td>Faturamento mensal maduro</td>
                    <td>{brl(tresCenarios.pessimista.regime.receitaBrutaTotal)}</td>
                    <td>
                      <strong>{brl(tresCenarios.base.regime.receitaBrutaTotal)}</strong>
                    </td>
                    <td>{brl(tresCenarios.otimista.regime.receitaBrutaTotal)}</td>
                  </tr>
                  <tr>
                    <td>Pró-labore total (Fator R)</td>
                    <td>{brl(tresCenarios.pessimista.regime.proLaboreAplicado)}</td>
                    <td>
                      <strong>{brl(tresCenarios.base.regime.proLaboreAplicado)}</strong>
                    </td>
                    <td>{brl(tresCenarios.otimista.regime.proLaboreAplicado)}</td>
                  </tr>
                  <tr>
                    <td>Retirada líquida madura (sócios)</td>
                    <td
                      className={
                        tresCenarios.pessimista.regime.retiradaTotalSociosMensal >= 0
                          ? 'pos'
                          : 'neg'
                      }
                    >
                      {brl(tresCenarios.pessimista.regime.retiradaTotalSociosMensal)}
                    </td>
                    <td
                      className={
                        tresCenarios.base.regime.retiradaTotalSociosMensal >= 0 ? 'pos' : 'neg'
                      }
                    >
                      <strong>{brl(tresCenarios.base.regime.retiradaTotalSociosMensal)}</strong>
                    </td>
                    <td
                      className={
                        tresCenarios.otimista.regime.retiradaTotalSociosMensal >= 0 ? 'pos' : 'neg'
                      }
                    >
                      {brl(tresCenarios.otimista.regime.retiradaTotalSociosMensal)}
                    </td>
                  </tr>
                  <tr>
                    <td>Dinheiro necessário (pior mês)</td>
                    <td>{brl(tresCenarios.pessimista.exposicaoMaximaCaixa)}</td>
                    <td>
                      <strong>{brl(tresCenarios.base.exposicaoMaximaCaixa)}</strong>
                    </td>
                    <td>{brl(tresCenarios.otimista.exposicaoMaximaCaixa)}</td>
                  </tr>
                  <tr>
                    <td>Tempo para recuperar (operação)</td>
                    <td>{mesesTxt(tresCenarios.pessimista.paybackSociosOperacao)}</td>
                    <td>
                      <strong>{mesesTxt(tresCenarios.base.paybackSociosOperacao)}</strong>
                    </td>
                    <td>{mesesTxt(tresCenarios.otimista.paybackSociosOperacao)}</td>
                  </tr>
                  <tr>
                    <td>VPL c/ Prêmio de Risco ({p.taxaDescontoRiscoAnual}% a.a.)</td>
                    <td
                      className={tresCenarios.pessimista.vplRiscoEmpreendedor >= 0 ? 'pos' : 'neg'}
                    >
                      {brl(tresCenarios.pessimista.vplRiscoEmpreendedor)}
                    </td>
                    <td className={tresCenarios.base.vplRiscoEmpreendedor >= 0 ? 'pos' : 'neg'}>
                      <strong>{brl(tresCenarios.base.vplRiscoEmpreendedor)}</strong>
                    </td>
                    <td className={tresCenarios.otimista.vplRiscoEmpreendedor >= 0 ? 'pos' : 'neg'}>
                      {brl(tresCenarios.otimista.vplRiscoEmpreendedor)}
                    </td>
                  </tr>
                  <tr>
                    <td>Rentabilidade anual (TIR Sócios)</td>
                    <td title={tresCenarios.pessimista.observacaoTirSocios ?? undefined}>
                      {pct(tresCenarios.pessimista.tirAnualSocios)}
                    </td>
                    <td title={tresCenarios.base.observacaoTirSocios ?? undefined}>
                      <strong>{pct(tresCenarios.base.tirAnualSocios)}</strong>
                    </td>
                    <td title={tresCenarios.otimista.observacaoTirSocios ?? undefined}>
                      {pct(tresCenarios.otimista.tirAnualSocios)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {matriz && (
            <div className="card">
              <div className="card-head">
                <div>
                  <h3 className="card-title">
                    Mapa de Calor: Retirada Mensal dos Sócios por Alunos × Preço
                  </h3>
                  <p className="card-sub">
                    Verde = retirada positiva dos sócios; vermelho = retirada negativa (aporte).
                    Veja rapidamente como combinações de preço e base de alunos mudam o resultado.
                  </p>
                </div>
              </div>
              <div className="table-scroll">
                <table className="fin tabular">
                  <thead>
                    <tr>
                      <th>Alunos (% vagas)</th>
                      {matriz.fatoresPreco.map((f) => (
                        <th key={f}>
                          {f === 1
                            ? 'Preço atual'
                            : `${f > 1 ? '+' : ''}${Math.round((f - 1) * 100)}%`}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {matriz.linhas.map((l) => (
                      <tr key={l.alunos} className={l.ehMaduro ? 'destaque' : ''}>
                        <td>
                          {l.alunos} ({pct(l.pctVagas, 0)})
                          {l.ehMaduro ? ' · maduro' : l.ehEquilibrio ? ' · empata' : ''}
                        </td>
                        {l.lucros.map((v, idx) => (
                          <td key={idx} style={heatBg(v, matriz.maxAbs)}>
                            <span className={v >= 0 ? 'pos' : 'neg'}>{brl(v)}</span>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ABA 5: FONTES & MEMÓRIA DE CÁLCULO */}
      {mostrar('fontes') && !modoImpressao && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card">
            <div className="card-head">
              <div>
                <h3 className="card-title">
                  Rastreabilidade dos Balizadores (Pasta Dados/ & Regras)
                </h3>
                <p className="card-sub">
                  Transparência total sobre a origem de cada valor padrão carregado no simulador.
                </p>
              </div>
            </div>
            <div className="table-scroll">
              <table className="fin">
                <thead>
                  <tr>
                    <th>Grupo</th>
                    <th>Premissa</th>
                    <th>Valor Atual</th>
                    <th>Origem</th>
                    <th>Fonte / Balizador</th>
                  </tr>
                </thead>
                <tbody>
                  {GRUPOS_PREMISSAS.flatMap((g) =>
                    g.campos
                      .filter((c) => c.essencial || c.origem === 'documento')
                      .map((c) => (
                        <tr key={c.id}>
                          <td>{g.titulo}</td>
                          <td>{c.rotulo}</td>
                          <td className="tabular">
                            <strong>{formatarValorCampo(c, p[c.id])}</strong>{' '}
                            {c.tipo === 'select' || c.tipo === 'booleano' ? '' : c.unidade}
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                c.origem === 'documento'
                                  ? 'badge-doc'
                                  : c.origem === 'socios'
                                    ? 'badge-soc'
                                    : 'badge-pesq'
                              }`}
                            >
                              {ROTULO_ORIGEM[c.origem] ?? ROTULO_ORIGEM.pesquisa}
                            </span>
                          </td>
                          <td style={{ textAlign: 'left', color: 'var(--muted)' }}>{c.fonte}</td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Info size={18} color="var(--accent)" />
                <div>
                  <h3 className="card-title">Glossário Financeiro para Leigos</h3>
                  <p className="card-sub">Como interpretar os principais números da Core One.</p>
                </div>
              </div>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: 12,
                fontSize: 13,
              }}
            >
              <div>
                <strong>Dinheiro Necessário (Exposição Máxima):</strong> é o maior saldo negativo
                acumulado somando obra, equipamentos, luvas e os meses iniciais antes de a academia
                se pagar sozinha.
              </div>
              <div>
                <strong>Ponto de Equilíbrio (Break-even):</strong> {DEFINICAO_PONTO_EQUILIBRIO}.
              </div>
              <div>
                <strong>Margem de Contribuição (MC):</strong> receita menos tudo o que varia com ela
                (Simples, cartão, comissão, custos variáveis/CAC e INSS/IR do pró-labore). É o que
                sobra para pagar os custos fixos; MC − custos fixos = retirada dos sócios.
              </div>
              <div>
                <strong>Custos Fixos:</strong> imóvel (aluguel, condomínio/IPTU, taxas), equipe sem
                pró-labore, outras despesas fixas, reposição de equipamentos e parcela de
                equipamentos (CDC/leasing). Não variam com o número de alunos. A evolução mês a mês
                (gráfico 8) também mostra as luvas parceladas, quando houver, que o regime maduro
                trata como financiamento, igual ao empréstimo.
              </div>
              <div>
                <strong>Fator R (Simples Nacional):</strong> se a folha CLT + pró-labore dos últimos
                12 meses for ≥ 28% da receita, paga pelo Anexo III (mais barato); abaixo de 28%, vai
                para o Anexo V.
              </div>
              <div>
                <strong>Comparação com Renda Fixa:</strong> aplica exatamente o mesmo dinheiro nas
                mesmas datas na Renda Fixa e desconta o IR regressivo (22,5% a 15%), mostrando se o
                risco do negócio compensa.
              </div>
            </div>
          </div>

          <div className="card">
            <details>
              <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>
                Abrir tabela completa mês a mês ({resultado.fluxoMensal.length} meses)
              </summary>
              <div className="table-scroll" style={{ marginTop: 12 }}>
                <table className="fin tabular">
                  <thead>
                    <tr>
                      <th>Mês</th>
                      <th>Fase</th>
                      <th>Alunos</th>
                      <th>Receita Total</th>
                      <th title="Saídas do mês: custos + impostos + parcela do empréstimo (mesmo total do gráfico 2)">
                        Saídas (custos + imp. + empr.)
                      </th>
                      <th>Anexo</th>
                      <th>Resultado Sócios</th>
                      <th>Caixa Acumulado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resultado.fluxoMensal.map((row) => (
                      <tr
                        key={row.mesContrato}
                        className={
                          row.mesContrato === resultado.paybackSociosAssinatura ? 'destaque' : ''
                        }
                      >
                        <td>M{row.mesContrato}</td>
                        <td>{row.fase}</td>
                        <td>{row.fase === 'Obra' ? '—' : num(Math.round(row.alunos))}</td>
                        <td>{brl(row.receitaTotal)}</td>
                        <td>{brl(row.custosTotaisComImpostos + row.parcelaEmprestimo)}</td>
                        <td>{row.anexoSimples}</td>
                        <td className={row.resultadoSocios >= 0 ? 'pos' : 'neg'}>
                          {brl(row.resultadoSocios)}
                        </td>
                        <td className={row.caixaAcumuladoSocios >= 0 ? 'pos' : 'neg'}>
                          {brl(row.caixaAcumuladoSocios)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        </div>
      )}
    </>
  );
};
