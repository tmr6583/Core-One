import React, { useMemo } from 'react';
import {
  calcularCurvaLiquidacao,
  calcularSensibilidadeImovel,
  calcularTornadoSensibilidade,
  compararTresCenarios,
} from '../../cenarios/comparador';
import {
  ITERACOES_MONTE_CARLO,
  rodarMonteCarlo,
  SEMENTE_MONTE_CARLO,
} from '../../cenarios/monteCarlo';
import {
  DATA_PADROES,
  HASH_PADROES,
  PADROES_CORE_ONE,
  VERSAO_APP,
} from '../../dados/padroesCoreOne';
import { extrairOverrides, GRUPOS_PREMISSAS, MAPA_CAMPOS } from '../../dados/schemaPremissas';
import type { ChavePremissa, Premissas, ResultadoCompleto } from '../../dados/tipos';
import { resumirParcelamentoEquip, resumirParcelamentoLuvas } from '../../motor/capexFinanciamento';
import {
  brl,
  brl2,
  DEFINICAO_PONTO_EQUILIBRIO,
  formatarValorCampo,
  mesesTxt,
  notaRetornoSocios,
  num,
  numBr,
  pct,
  ROTULO_ORIGEM,
} from '../formatadores';

/* ------------------------------------------------------------------ */
/* Utilitários de formatação do relatório                              */
/* ------------------------------------------------------------------ */

const sinal = (v: number): string => (v >= 0 ? 'pos' : 'neg');

/** Inteiro pt-BR sem sinal negativo em zeros arredondados. */
const n0 = (v: number): string => num(Math.round(v) || 0);

type Linha = [string, React.ReactNode, ('pos' | 'neg' | 'forte' | 'sub')?];

const Caixa: React.FC<{ titulo: string; linhas: Linha[] }> = ({ titulo, linhas }) => (
  <div className="rel-box">
    <h4>{titulo}</h4>
    <table className="rel-kv">
      <tbody>
        {linhas.map(([rotulo, valor, estilo], i) => (
          <tr key={i} className={estilo === 'forte' ? 'forte' : estilo === 'sub' ? 'sub' : ''}>
            <td>{rotulo}</td>
            <td className={estilo === 'pos' || estilo === 'neg' ? estilo : ''}>{valor}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

type LinhaCenario = [string, (x: ResultadoCompleto) => string];

/** Indicadores comparados lado a lado na tabela dos três cenários (seção D). */
const LINHAS_TRES_CENARIOS = (p: Premissas): LinhaCenario[] => [
  ['Alunos na maturidade', (x) => n0(x.regime.alunosAtivos)],
  ['Faturamento mensal maduro', (x) => brl(x.regime.receitaBrutaTotal)],
  [
    'Anexo e alíquota do Simples (estúdio)',
    (x) => `${x.regime.anexoSimples} · ${pct(x.regime.aliquotaSimplesEfetiva, 2)}`,
  ],
  ['Retirada líquida mensal dos sócios', (x) => brl(x.regime.retiradaTotalSociosMensal)],
  [
    'Ponto de equilíbrio',
    (x) => (x.pontoEquilibrioAlunos !== null ? `${x.pontoEquilibrioAlunos} alunos` : 'Não empata'),
  ],
  ['Dinheiro necessário (pior mês)', (x) => brl(x.exposicaoMaximaCaixa)],
  ['Payback dos sócios (operação)', (x) => mesesTxt(x.paybackSociosOperacao)],
  [
    'TIR anual dos sócios',
    (x) => (x.tirAnualSocios !== null ? pct(x.tirAnualSocios) : (x.observacaoTirSocios ?? '—')),
  ],
  ['VPL dos sócios (taxa líquida da renda fixa)', (x) => brl(x.vplSocios)],
  [`VPL (TMA de risco ${p.taxaDescontoRiscoAnual}% a.a.)`, (x) => brl(x.vplRiscoEmpreendedor)],
  [`Caixa final líquido (M${p.horizonteMeses})`, (x) => brl(x.caixaFinalLiquidoSocios)],
];

/* ------------------------------------------------------------------ */
/* Capa / cabeçalho do relatório                                       */
/* ------------------------------------------------------------------ */

export const CapaRelatorio: React.FC<{ premissas: Premissas }> = ({ premissas }) => {
  const agora = new Date();
  const alteradas = useMemo(() => {
    const ov = extrairOverrides(premissas) as Record<string, number | string | boolean>;
    return Object.keys(ov).map((chave) => {
      const campo = MAPA_CAMPOS[chave as ChavePremissa];
      const padrao = PADROES_CORE_ONE[chave as ChavePremissa] as number | string | boolean;
      return {
        chave,
        rotulo: campo?.rotulo ?? chave,
        unidade: campo?.unidade ?? '',
        atual: campo ? formatarValorCampo(campo, ov[chave]!) : String(ov[chave]),
        padrao: campo ? formatarValorCampo(campo, padrao) : String(padrao),
      };
    });
  }, [premissas]);

  return (
    <div className="print-only rel-capa">
      <div className="rel-capa-topo">
        <img src="./Logo.jpg" alt="Core One" className="rel-capa-logo" />
        <div className="rel-capa-titulo">
          <h1>Core One — Relatório de Viabilidade Financeira</h1>
          <p>
            Estúdio boutique de treinamento integrado, Pilates e salas de saúde · Rua Real Grandeza,
            190 (Lojas A + B, Botafogo/RJ)
          </p>
        </div>
        <div className="rel-capa-meta">
          <div>
            <strong>Emitido em</strong> {agora.toLocaleDateString('pt-BR')}{' '}
            {agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
          </div>
          <div>
            <strong>Simulador</strong> v{VERSAO_APP}
          </div>
          <div>
            <strong>Padrões</strong> {DATA_PADROES} · cód. {HASH_PADROES}
          </div>
          <div className="rel-selo">Documento interno · confidencial</div>
          <div>
            <strong>Cenário</strong>{' '}
            {alteradas.length === 0
              ? 'Padrões oficiais'
              : `${alteradas.length} premissa(s) alterada(s)`}
          </div>
        </div>
      </div>

      <div className="rel-indice">
        <strong>Conteúdo:</strong> 1. Resumo executivo e tendências · 2. Operação e receitas · 3.
        Investimento e retorno · 4. Cenários e riscos · A. Memória de cálculo · B. Premissas
        completas · C. Fluxo mensal · D. Cenários e sensibilidades em números · E. Notas e glossário
      </div>

      {alteradas.length > 0 && (
        <div className="rel-alteradas">
          <strong>Premissas alteradas em relação ao padrão oficial ({alteradas.length}):</strong>{' '}
          {alteradas.map((a, i) => (
            <span key={a.chave}>
              {a.rotulo}: <b>{a.atual}</b> {a.unidade} (padrão {a.padrao})
              {i < alteradas.length - 1 ? ' · ' : ''}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Apêndice: memória de cálculo, premissas, fluxo mensal e notas       */
/* ------------------------------------------------------------------ */

interface PropsApendice {
  resultado: ResultadoCompleto;
}

export const ApendiceRelatorio: React.FC<PropsApendice> = ({ resultado }) => {
  const p = resultado.premissas;
  const notaRetorno = notaRetornoSocios(resultado.valorVendaFinal, resultado.capex.caucaoValor);
  const r = resultado.regime;
  const cap = resultado.capacidade;
  const cx = resultado.capex;
  const rf = resultado.rendaFixa;
  const op = resultado.metricasOperacionais;
  const otim = resultado.otimizacaoFatorR;
  const sub = r.sublocacao;
  const mc = useMemo(() => rodarMonteCarlo(p, ITERACOES_MONTE_CARLO, SEMENTE_MONTE_CARLO), [p]);
  const tornado = useMemo(() => calcularTornadoSensibilidade(p, resultado), [p, resultado]);
  const liquidacao = useMemo(() => calcularCurvaLiquidacao(resultado), [resultado]);
  const sensImovel = useMemo(() => calcularSensibilidadeImovel(p), [p]);
  const tres = useMemo(() => compararTresCenarios(p), [p]);

  const vinculo = (v: string) => (v === 'clt' ? 'CLT' : 'PJ/terceirizado');
  const folhaClt = r.folhaCltElegivel;

  return (
    <div className="print-only rel-apendice">
      {/* ============ A. MEMÓRIA DE CÁLCULO ============ */}
      <section className="rel-secao rel-quebra">
        <h2 className="rel-h2">A. Memória de Cálculo (Negócio Maduro)</h2>
        <p className="rel-lead">
          Todos os valores abaixo são mensais, calculados em precisão total com as premissas desta
          emissão (a seção B lista cada premissa). Maturidade = {num(Math.round(r.alunosAtivos))}{' '}
          alunos ativos.
        </p>

        <div className="rel-grid-2">
          <Caixa
            titulo="Capacidade e demanda"
            linhas={[
              [
                'Horas abertas do estúdio',
                `${num(cap.horasAbertasMes)} h/mês (${num(op.horasAbertasSemanais)} h/sem)`,
              ],
              [
                'Alunos simultâneos × aproveitamento',
                `${p.alunosSimultaneos} × ${p.aproveitamentoGradePct}%`,
              ],
              ['Vagas-aula brutas por mês', num(cap.vagasBrutasMes)],
              ['Frequência semanal média do mix', `${num(cap.freqSemanalMedia, 3)}x/sem`],
              [
                'Aulas contratadas / reais por aluno',
                `${num(cap.aulasContratadasMes, 2)} / ${num(cap.aulasReaisMes, 2)} por mês`,
              ],
              ['Faltas não repostas', `${p.taxaFaltasPct}%`],
              ['Lotação física (100% das vagas)', `${num(cap.lotacaoFisicaAlunos)} alunos`],
              [
                'Lotação prática máxima (aproveitamento da grade)',
                `${num(cap.lotacaoMaximaAlunos)} alunos`,
              ],
              ['Alvo na maturidade', `${num(cap.alunosMadurosAlvo)} alunos`],
              ['Alunos no regime simulado', num(Math.round(r.alunosAtivos)), 'forte'],
              [
                'Ponto de equilíbrio',
                resultado.pontoEquilibrioAlunos !== null
                  ? `${resultado.pontoEquilibrioAlunos} alunos (${pct(resultado.pontoEquilibrioPctVagas, 0)} da lotação prática; ${DEFINICAO_PONTO_EQUILIBRIO})`
                  : 'Não empata',
              ],
              [
                `Alunos para retirada de ${brl(p.lucroMensalDesejado)}`,
                resultado.alunosParaLucroDesejado !== null
                  ? `${resultado.alunosParaLucroDesejado} alunos`
                  : 'Inatingível',
              ],
              [
                'Ticket médio bruto / líquido',
                `${brl2(cap.ticketMedioBruto)} / ${brl2(cap.ticketMedioLiquido)}`,
              ],
              [
                'Área exigida × útil de treino',
                `${num(cap.areaNecessariaTreino)} m² × ${num(p.areaUtilTreino)} m² (cabem ${cap.capacidadePelaArea})`,
              ],
              ['Horas por sala de saúde', `${num(cap.horasDisponiveisPorSala)} h/mês`],
            ]}
          />

          <Caixa
            titulo="Receita mensal"
            linhas={[
              ['Mensalidades contratadas (estúdio)', brl(r.receitaPlanosContratada)],
              [
                `(−) Inadimplência (${p.inadimplenciaPct}%)`,
                brl(-r.perdaInadimplenciaStudio),
                'sub',
              ],
              ['Mensalidades recebidas', brl(r.receitaPlanos)],
              [
                `Repasses Wellhub/TotalPass (${p.pctAlunosAgregadores}% da base)`,
                brl(r.receitaAgregadores),
              ],
              ['Matrículas / avaliações', brl(r.receitaMatriculas)],
              ['Outras receitas do estúdio', brl(r.receitaExtrasStudio)],
              ['Receita bruta do estúdio', brl(r.receitaBrutaStudio), 'forte'],
              [
                `Salas: ${p.numSalas} × ${num(sub.horasVendidasPorSala, 0)} h vendidas por sala`,
                `${num(Math.round(sub.horasVendidasTotal))} h/mês`,
              ],
              ['Preço médio por hora das salas', brl2(sub.precoMedioHora)],
              ['Receita das salas por hora', brl(sub.receitaPorHora)],
              ['Receita das salas em contrato mensal', brl(sub.receitaContratoMensal)],
              ['Receita bruta das salas', brl(sub.receitaBrutaTotal), 'forte'],
              ['Faturamento total (base do Simples)', brl(r.receitaBrutaTotal), 'forte'],
              [
                'Cobertura do custo do imóvel pelas salas (líq.)',
                pct(r.coberturaAluguelPelasSalasPct, 0),
              ],
            ]}
          />

          <Caixa
            titulo="Tributação e Fator R"
            linhas={[
              [
                'Modo do Simples Nacional',
                p.modoSimples === 'auto'
                  ? 'Automático (Fator R)'
                  : `Manual (${p.aliquotaSimplesManualPct}%)`,
              ],
              [
                'Anexo do estúdio',
                `Anexo ${r.anexoSimples} · alíquota efetiva ${pct(r.aliquotaSimplesEfetiva, 2)}`,
              ],
              [
                'Anexo das salas',
                `Anexo ${r.anexoSalas} · alíquota efetiva ${pct(r.aliquotaSimplesSalas, 2)}${p.segregarSalasAnexoIII ? ' (segregadas)' : ''}`,
              ],
              ['Fator R (folha ÷ receita)', pct(r.fatorR, 2), 'forte'],
              [
                'Folha CLT elegível (ex-VT/VR)',
                `${brl(folhaClt)} (${p.pctElegivelCltFatorR}% da folha CLT)`,
              ],
              [
                'Pró-labore aplicado (total dos sócios)',
                `${brl(r.proLaboreAplicado)} · ${p.modoProLabore === 'automatico' ? `automático (meta ${p.metaFatorRPct}%)` : 'fixo'}`,
              ],
              ['Folha elegível total ao Fator R', brl(r.folhaElegivelFatorR)],
              ['INSS + IRRF sobre o pró-labore', brl(r.encargosProLaboreMensal)],
              ['Simples Nacional pago (estúdio + salas)', brl(r.impostoStudio + sub.impostoSalas)],
              ['Taxas de cartão/pagamento', brl(r.taxaCartaoStudio + sub.taxaCartaoSalas)],
              [
                'Meses no Anexo V no horizonte',
                `${resultado.mesesNoAnexoV} de ${p.horizonteMeses - p.mesesObra}`,
              ],
              [
                'Otimização do Fator R',
                otim.ativa
                  ? `Ativa: pró-labore sugerido ${brl(otim.proLaboreSugerido)}, ganho líquido ${brl(otim.ganhoLiquidoMensalSocios)}/mês`
                  : (otim.motivoNaoAtiva ?? 'Não se aplica (já no Anexo III ou modo manual)'),
              ],
            ]}
          />

          <Caixa
            titulo="Equipe e custos fixos"
            linhas={[
              [
                `${p.qtdResponsaveis} responsáveis técnicos (${vinculo(p.vinculoResponsaveis)}) × ${brl(p.custoResponsavel)}`,
                brl(p.qtdResponsaveis * p.custoResponsavel),
              ],
              [
                `${p.qtdHoristasPico} horista(s) de pico × ${brl(p.custoHoristaPico)}`,
                brl(p.qtdHoristasPico * p.custoHoristaPico),
              ],
              [
                `${p.qtdEstagiarios} estagiários × ${brl(p.custoEstagiario)}`,
                brl(p.qtdEstagiarios * p.custoEstagiario),
              ],
              [
                `${p.qtdRecepcionistas} recepção (${vinculo(p.vinculoRecepcionista)}) × ${brl(p.custoRecepcionista)}`,
                brl(p.qtdRecepcionistas * p.custoRecepcionista),
              ],
              [
                `${p.qtdLimpeza} limpeza (${vinculo(p.vinculoLimpeza)}) × ${brl(p.custoLimpeza)}`,
                brl(p.qtdLimpeza * p.custoLimpeza),
              ],
              ['Equipe sem pró-labore', brl(r.custoEquipeSemProLabore), 'forte'],
              ['Aluguel + condomínio/IPTU + taxas', brl(r.custoImovelTotal)],
              ['Energia, água e internet', brl(p.energiaAguaInternet)],
              ['Marketing e tráfego pago', brl(p.marketingMensal)],
              ['Sistema de gestão e acesso', brl(p.sistemaGestaoAcesso)],
              ['Contabilidade', brl(p.contabilidadeMensal)],
              ['Manutenção e materiais', brl(p.manutencaoLimpezaMat)],
              ['Seguro, CREF e taxas', brl(p.seguroTaxasMensal)],
              ['ECAD (direitos autorais)', brl(p.ecadMensal)],
              ...(p.outrasDespesas > 0
                ? [['Outras despesas / folga mensal', brl(p.outrasDespesas)] as Linha]
                : []),
              ['Reposição de equipamentos (mensalizada)', brl(r.custoReposicaoMensal)],
              ['Parcela/leasing de equipamentos', brl(r.custoEquipMensal)],
              ...(r.custoEmprestimoMensal > 0
                ? [['Parcela do empréstimo (mês maduro)', brl(r.custoEmprestimoMensal)] as Linha]
                : []),
              ['OPEX fixo mensal total', brl(r.opexFixoMensal), 'forte'],
              ['Custos totais incl. impostos e pró-labore', brl(r.custosTotaisMensal), 'forte'],
            ]}
          />

          <Caixa
            titulo="Investimento inicial (CAPEX)"
            linhas={[
              [`Obra civil + ${p.contingenciaObraPct}% de contingência`, brl(cx.obraTotal)],
              ['Parque de equipamentos (lista)', brl(cx.equipamentosTotalLista)],
              [
                `Equipamentos pagos na abertura (${p.modeloEquipamentos === 'avista' ? 'à vista' : p.modeloEquipamentos === 'financiado' ? 'entrada + infra' : resumirParcelamentoEquip(p, cx).ativo ? 'infra; aparelhos em leasing' : 'à vista'})`,
                brl(cx.equipamentosEntradaOuAvista),
              ],
              ['Equipamentos financiados', brl(cx.equipamentosFinanciado)],
              ['Parcela mensal dos equipamentos', brl(cx.parcelaEquipMensal)],
              ...(resumirParcelamentoEquip(p, cx).ativo
                ? ([
                    [
                      `Valor final dos aparelhos (${p.modeloEquipamentos === 'leasing' ? `${resumirParcelamentoEquip(p, cx).qtdParcelas}x leasing + VRG` : `entrada + ${p.financPrazoMeses}x`}; à vista ${brl(resumirParcelamentoEquip(p, cx).valorAVista)})`,
                      brl(resumirParcelamentoEquip(p, cx).valorFinal),
                    ],
                  ] as [string, string][])
                : []),
              ['Frete, montagem e licenças', brl(cx.freteLicencas)],
              ['Custos pré-operacionais', brl(cx.custosPreOperacionais)],
              ...(cx.luvasParcelado > 0
                ? ([
                    [
                      `Luvas pagas na assinatura (entrada de ${brl(cx.luvas)})`,
                      brl(cx.luvasEntradaOuAvista),
                    ],
                    [
                      `Luvas parceladas (fora do desembolso): ${p.luvasParcelas}x de ${brl(cx.parcelaLuvasMensal)} (${p.luvasInicioParcelas === 'abertura' ? '1ª na abertura' : '1ª no mês 1'}${p.luvasTaxaMensal > 0 ? `, ${num(p.luvasTaxaMensal, 2)}% a.m.` : ', sem juros'})`,
                      brl(cx.luvasParcelado),
                    ],
                    [
                      'Valor final das luvas (entrada + parcelas)',
                      brl(resumirParcelamentoLuvas(p, cx).valorFinal),
                    ],
                  ] as [string, string][])
                : ([['Luvas (ponto comercial, à vista)', brl(cx.luvas)]] as [string, string][])),
              [`Caução (${p.caucaoMeses} meses)`, brl(cx.caucaoValor)],
              ['Desembolso imediato de abertura', brl(cx.capexImediatoAbertura), 'forte'],
              [
                `Capital de giro até o pior mês (M${resultado.mesPiorCaixa})`,
                brl(resultado.capitalGiroNecessario),
              ],
              ...(p.emprestimoValor > 0
                ? ([['(−) Empréstimo recebido na assinatura', brl(-p.emprestimoValor)]] as [
                    string,
                    string,
                  ][])
                : []),
              [
                'Dinheiro necessário (exposição máxima)',
                brl(resultado.exposicaoMaximaCaixa),
                'forte',
              ],
              [
                `Reserva de segurança (${p.reservaSegurancaMeses} meses de OPEX)`,
                brl(resultado.reservaSegurancaValor),
              ],
              ['Capital total recomendado', brl(resultado.capitalTotalRecomendado), 'forte'],
              ['Depreciação mensal (obra + equip.)', brl(cx.depreciacaoMensalTotal)],
              [
                'Amortização mensal luvas + pré-op. (CPC 04)',
                brl(cx.amortizacaoMensalLuvas + cx.amortizacaoMensalPreOp),
              ],
            ]}
          />

          <Caixa
            titulo="Resultado, retorno e risco"
            linhas={[
              [
                'Resultado mensal de caixa da PJ',
                brl(r.resultadoCaixaMensal),
                sinal(r.resultadoCaixaMensal) as 'pos' | 'neg',
              ],
              [
                'Lucro contábil estimado (PJ)',
                brl(r.lucroContabilMensal),
                sinal(r.lucroContabilMensal) as 'pos' | 'neg',
              ],
              ['Retirada total líquida dos sócios', brl(r.retiradaTotalSociosMensal), 'forte'],
              ['Margem da retirada sobre o faturamento', pct(r.margemRetiradaSociosPct)],
              [
                'Payback dos sócios (operação / assinatura)',
                `${mesesTxt(resultado.paybackSociosOperacao)} / ${resultado.paybackSociosAssinatura !== null ? `${resultado.paybackSociosAssinatura} m` : 'não retorna'}`,
              ],
              ['Payback simples do projeto (operação)', mesesTxt(resultado.paybackSimplesOperacao)],
              [
                'Payback descontado (operação)',
                `${mesesTxt(resultado.paybackDescontadoOperacao)}${notaRetorno ? ` (${notaRetorno})` : ''}`,
              ],
              [
                'Primeiro mês no azul (contrato)',
                resultado.primeiroMesNoAzul !== null ? `M${resultado.primeiroMesNoAzul}` : '—',
              ],
              ['Pior mês de caixa', `M${resultado.mesPiorCaixa}`],
              [
                'TIR anual — sócios / projeto',
                `${resultado.tirAnualSocios !== null ? pct(resultado.tirAnualSocios) : (resultado.observacaoTirSocios ?? '—')} / ${resultado.tirAnualProjeto !== null ? pct(resultado.tirAnualProjeto) : (resultado.observacaoTirProjeto ?? '—')}`,
              ],
              [
                'VPL dos sócios (taxa líquida da renda fixa)',
                brl(resultado.vplSocios),
                sinal(resultado.vplSocios) as 'pos' | 'neg',
              ],
              ...(p.emprestimoValor > 0
                ? [
                    [
                      'VPL do projeto sem o empréstimo (mesma taxa)',
                      brl(resultado.vplProjeto),
                      sinal(resultado.vplProjeto) as 'pos' | 'neg',
                    ] as [string, string, 'pos' | 'neg'],
                  ]
                : []),
              [
                `VPL (TMA de risco ${p.taxaDescontoRiscoAnual}% a.a.)`,
                brl(resultado.vplRiscoEmpreendedor),
                sinal(resultado.vplRiscoEmpreendedor) as 'pos' | 'neg',
              ],
              [
                'MOIC dos sócios',
                resultado.moicSocios !== null
                  ? `${num(resultado.moicSocios, 2)}x${notaRetorno ? ` (${notaRetorno})` : ''}`
                  : '—',
              ],
              [
                `Caixa final líquido (M${p.horizonteMeses})`,
                brl(resultado.caixaFinalLiquidoSocios),
                sinal(resultado.caixaFinalLiquidoSocios) as 'pos' | 'neg',
              ],
              [
                'Valor de venda assumido / dívidas finais',
                `${brl(resultado.valorVendaFinal)} / ${brl(resultado.dividasFinaisEmAberto)}`,
              ],
              [
                'Resultado pós-quitação do financiamento',
                r.resultadoCaixaPosQuitacao !== null
                  ? brl(r.resultadoCaixaPosQuitacao)
                  : 'Não se aplica',
              ],
            ]}
          />

          <Caixa
            titulo={`Comparativo com Renda Fixa (${numBr(p.taxaRendaFixaAnual)}% a.a. bruta)`}
            linhas={[
              [
                'Taxa líquida equivalente (após IR)',
                `${pct(rf.taxaLiquidaEquivalenteAnual, 2)} a.a.`,
              ],
              ['Alíquota média ponderada de IR', pct(rf.aliquotaIrMediaPonderada, 1)],
              ['Total aportado pelos sócios', brl(rf.totalAportadoSocios)],
              [
                `Patrimônio final — Core One (M${p.horizonteMeses})`,
                brl(rf.patrimonioFinalNegocio),
              ],
              ['Patrimônio final — Renda Fixa líquida', brl(rf.patrimonioFinalRendaFixa)],
              [
                'Ganho acima da Renda Fixa (final)',
                brl(rf.ganhoAcimaRendaFixaFinal),
                sinal(rf.ganhoAcimaRendaFixaFinal) as 'pos' | 'neg',
              ],
              [
                'Ganho acima da Renda Fixa (hoje)',
                brl(rf.ganhoAcimaRendaFixaHoje),
                sinal(rf.ganhoAcimaRendaFixaHoje) as 'pos' | 'neg',
              ],
            ]}
          />

          <Caixa
            titulo="Operação, risco (Monte Carlo) e qualidade dos dados"
            linhas={[
              [
                'Horas técnicas × horas abertas por semana',
                `${num(op.horasTecnicasSemanais)} h × ${num(op.horasAbertasSemanais)} h`,
              ],
              [
                'Pico de novos alunos por mês na rampa',
                num(Math.round(op.picoNovosAlunosBrutosMes)),
              ],
              [
                'CAC implícito de marketing (pico / maduro)',
                `${brl(op.cacImplicitoPico)} / ${brl(op.cacImplicitoMaduro)}`,
              ],
              ['Aluguel por m²', `${brl2(resultado.aluguelPorM2)}/m²`],
              [
                `Monte Carlo (${mc.iteracoes} cenários, semente ${mc.semente}): retorno no horizonte`,
                `${pct(mc.probPaybackNoHorizonte, 0)} (±${num(mc.margemErro95 * 100, 1)} p.p., IC 95%)`,
              ],
              [
                `Retorno em até ${p.paybackDesejadoMeses} meses`,
                `${pct(mc.probPaybackNoPrazo, 0)} (±${num(mc.margemErro95 * 100, 1)} p.p., IC 95%)`,
              ],
              [
                'Probabilidade de bater a Renda Fixa',
                `${pct(mc.probBateRendaFixa, 0)} (±${num(mc.margemErro95 * 100, 1)} p.p., IC 95%)`,
              ],
              [
                'Probabilidade de prejuízo na maturidade',
                `${pct(mc.probPrejuizoMaduro, 0)} (±${num(mc.margemErro95 * 100, 1)} p.p., IC 95%)`,
              ],
              [
                'Retirada mensal P10 / P50 / P90',
                `${brl(mc.faixaLucroMensal[0])} / ${brl(mc.faixaLucroMensal[1])} / ${brl(mc.faixaLucroMensal[2])}`,
              ],
              [
                'Exposição de caixa P10 / P50 / P90',
                `${brl(mc.faixaExposicao[0])} / ${brl(mc.faixaExposicao[1])} / ${brl(mc.faixaExposicao[2])}`,
              ],
              [
                'Payback P10 / P50 / P90',
                `${mc.faixaPayback.map((m) => (Number.isFinite(m) ? `${m}m` : 'não volta')).join(' / ')}`,
              ],
              [
                'Campos: confirmados / estimados / editados',
                `${resultado.maturidadeDados.camposConfirmados} / ${resultado.maturidadeDados.camposEstimados} / ${resultado.maturidadeDados.camposEditados}`,
              ],
              [
                'CAPEX apoiado em documentos/regras fechadas',
                pct(resultado.maturidadeDados.capexDocumentadoPct, 0),
              ],
            ]}
          />
        </div>

        <div className="rel-box rel-box-full">
          <h4>
            Raio-X por atividade (negócio maduro · custos comuns rateados por área:{' '}
            {pct(resultado.balancoUnidades.percentualAreaTerreo, 0)} térreo /{' '}
            {pct(resultado.balancoUnidades.percentualAreaSuperior, 0)} 1º andar)
          </h4>
          <table className="rel-tab">
            <thead>
              <tr>
                <th>Unidade</th>
                <th>Receita</th>
                <th>Custos diretos</th>
                <th>Custos comuns</th>
                <th>Resultado</th>
                <th>Margem contrib.</th>
                <th>Margem líquida</th>
              </tr>
            </thead>
            <tbody>
              {resultado.balancoUnidades.unidades.map((u) => (
                <tr key={u.nome}>
                  <td>{u.nome}</td>
                  <td>{brl(u.receita)}</td>
                  <td>{brl(u.custosDiretos)}</td>
                  <td>{brl(u.custosComunsRateados)}</td>
                  <td className={sinal(u.resultado)}>{brl(u.resultado)}</td>
                  <td>{pct(u.margemContribuicaoPct)}</td>
                  <td>{pct(u.margemLiquidaPct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ============ B. PREMISSAS COMPLETAS ============ */}
      <section className="rel-secao rel-quebra">
        <h2 className="rel-h2">B. Premissas Completas desta Emissão</h2>
        <p className="rel-lead">
          Todas as {GRUPOS_PREMISSAS.reduce((a, g) => a + g.campos.length, 0)} premissas do
          simulador com valor usado, origem e fonte do balizador. Linhas em azul foram alteradas em
          relação ao padrão oficial (v{VERSAO_APP}).
        </p>
        {GRUPOS_PREMISSAS.map((g) => (
          <div key={g.id} className="rel-grupo">
            <h3>
              {g.titulo} <small>{g.descricao}</small>
            </h3>
            <table className="rel-tab rel-prem">
              <colgroup>
                <col style={{ width: '27%' }} />
                <col style={{ width: '15%' }} />
                <col style={{ width: '8%' }} />
                <col style={{ width: '50%' }} />
              </colgroup>
              <tbody>
                {g.campos.map((c) => {
                  const valor = p[c.id] as number | string | boolean;
                  const padrao = PADROES_CORE_ONE[c.id] as number | string | boolean;
                  const editado = valor !== padrao;
                  return (
                    <tr key={c.id} className={editado ? 'editada' : ''}>
                      <td>{c.rotulo}</td>
                      <td className="tabular">
                        <strong>{formatarValorCampo(c, valor)}</strong>{' '}
                        <span className="un">{c.unidade}</span>
                        {editado && (
                          <span className="un"> (padrão {formatarValorCampo(c, padrao)})</span>
                        )}
                      </td>
                      <td>{ROTULO_ORIGEM[c.origem]}</td>
                      <td className="fonte">{c.fonte}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ))}
      </section>

      {/* ============ C. FLUXO MENSAL ============ */}
      <section className="rel-secao rel-quebra">
        <h2 className="rel-h2">
          C. Fluxo de Caixa Mensal ({resultado.fluxoMensal.length} meses desde a assinatura)
        </h2>
        <p className="rel-lead">
          Valores em R$. Resultado e caixa acumulado são da visão dos sócios: incluem o pró-labore
          líquido (só INSS e IRRF saem, dentro de impostos e taxas) e já descontam parcelas e
          empréstimo. Custos operacionais = equipe + despesas fixas + reposição + custos variáveis
          (sem aluguel). Fator R e alíquota usam a apuração móvel dos 12 meses anteriores (LC
          123/2006). Destaque azul = mês de recuperação do capital; destaque âmbar = pior mês de
          caixa.
        </p>
        <table className="rel-tab rel-fluxo">
          <thead>
            <tr>
              <th>Mês</th>
              <th>Fase</th>
              <th>Alunos</th>
              <th>Ocup. salas</th>
              <th>Rec. estúdio</th>
              <th>Rec. salas</th>
              <th>Rec. total</th>
              <th>Impostos e taxas</th>
              <th>Aluguel</th>
              <th>Custos oper.</th>
              <th>Parcelas</th>
              <th>Resultado sócios</th>
              <th>Caixa acum.</th>
              <th>Anexo</th>
              <th>Alíq.</th>
              <th>Fator R</th>
            </tr>
          </thead>
          <tbody>
            {resultado.fluxoMensal.map((m) => {
              const classe =
                m.mesContrato === resultado.paybackSociosAssinatura
                  ? 'payback'
                  : m.mesContrato === resultado.mesPiorCaixa
                    ? 'pior'
                    : '';
              const obra = m.fase === 'Obra';
              return (
                <tr key={m.mesContrato} className={classe}>
                  <td>M{m.mesContrato}</td>
                  <td>{obra ? 'Obra' : `Op. ${m.mesOperacao}`}</td>
                  <td>{obra ? '—' : n0(m.alunos)}</td>
                  <td>{obra ? '—' : `${num(m.ocupacaoSalasPct, 0)}%`}</td>
                  <td>{n0(m.receitaStudio)}</td>
                  <td>{n0(m.receitaSalas)}</td>
                  <td>{n0(m.receitaTotal)}</td>
                  <td>{n0(m.impostosETaxas)}</td>
                  <td>{n0(m.aluguelPago)}</td>
                  <td>{n0(m.custosOperacionais)}</td>
                  <td>
                    {n0(
                      m.parcelaEquipamentos + m.vrgLeasing + m.parcelaLuvas + m.parcelaEmprestimo
                    )}
                  </td>
                  <td className={sinal(m.resultadoSocios)}>{n0(m.resultadoSocios)}</td>
                  <td className={sinal(m.caixaAcumuladoSocios)}>{n0(m.caixaAcumuladoSocios)}</td>
                  <td>{obra ? '—' : m.anexoSimples}</td>
                  <td>{obra ? '—' : pct(m.aliquotaSimples, 2)}</td>
                  <td>{obra ? '—' : pct(m.fatorR, 1)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* ============ D. CENÁRIOS E SENSIBILIDADES EM NÚMEROS ============ */}
      <section className="rel-secao rel-quebra">
        <h2 className="rel-h2">D. Cenários e Sensibilidades em Números</h2>
        <p className="rel-lead">
          Valores exatos por trás dos gráficos 13 a 17, para conferência e citação. Retirada =
          resultado de caixa da PJ + pró-labore líquido, no negócio maduro.
        </p>

        <div className="rel-box">
          <h4>
            Três cenários (alunos ±{p.varAlunosPct}%, salas ±{p.varOcupacaoSalasPct}%, preços ±
            {p.varPrecosPct}%, custos ±{p.varCustosPct}%, rampa ±{p.varRampaPct}%)
          </h4>
          <table className="rel-tab">
            <thead>
              <tr>
                <th>Indicador</th>
                <th>Pessimista</th>
                <th>Base</th>
                <th>Otimista</th>
              </tr>
            </thead>
            <tbody>
              {LINHAS_TRES_CENARIOS(p).map(([rot, f]) => (
                <tr key={rot}>
                  <td>{rot}</td>
                  <td>{f(tres.pessimista)}</td>
                  <td>
                    <strong>{f(tres.base)}</strong>
                  </td>
                  <td>{f(tres.otimista)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rel-grid-2 rel-espaco">
          <div className="rel-box">
            <h4>O que mais mexe na retirada mensal (cada variável ±10%)</h4>
            <table className="rel-tab">
              <thead>
                <tr>
                  <th>Variável</th>
                  <th>−10%</th>
                  <th>+10%</th>
                  <th>Amplitude</th>
                </tr>
              </thead>
              <tbody>
                {tornado.map((t) => (
                  <tr key={t.id}>
                    <td>{t.rotulo}</td>
                    <td className={sinal(t.deltaMenos10)}>{brl(t.deltaMenos10)}</td>
                    <td className={sinal(t.deltaMais10)}>{brl(t.deltaMais10)}</td>
                    <td>{brl(t.amplitude)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="rel-nota">
              Variação da retirada em relação à base ({brl(r.retiradaTotalSociosMensal)}/mês).
            </p>
          </div>

          <div className="rel-box">
            <h4>Sensibilidade ao custo do imóvel</h4>
            <table className="rel-tab">
              <thead>
                <tr>
                  <th>Cenário</th>
                  <th>Imóvel/mês</th>
                  <th>Retirada</th>
                  <th>Payback</th>
                  <th>TIR</th>
                </tr>
              </thead>
              <tbody>
                {sensImovel.map((s) => (
                  <tr key={s.cenario}>
                    <td>{s.cenario}</td>
                    <td>{brl(s.custoImovelMensal)}</td>
                    <td className={sinal(s.lucroMensal)}>{brl(s.lucroMensal)}</td>
                    <td>{s.paybackMeses !== null ? `${s.paybackMeses} m` : 'Não volta'}</td>
                    <td>{s.tirAnual !== null ? pct(s.tirAnual) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="rel-nota">
              O aluguel padrão já inclui condomínio e IPTU; a última linha simula repasse extra
              desses encargos.
            </p>
          </div>
        </div>

        <div className="rel-box rel-box-full">
          <h4>
            Se precisar fechar antes do fim (revenda de equipamentos e mobiliário a{' '}
            {p.revendaAparelhosPct}% com desgaste, multa de {p.multaAluguelMeses} aluguéis
            proporcional e quitação de dívidas)
          </h4>
          <table className="rel-tab">
            <thead>
              <tr>
                <th>Mês do contrato</th>
                <th>Caixa acumulado</th>
                <th>(+) Revenda</th>
                <th>(+) Caução</th>
                <th>(−) Multa</th>
                <th>(−) Dívidas</th>
                <th>Resultado se fechar</th>
              </tr>
            </thead>
            <tbody>
              {liquidacao.map((l) => (
                <tr key={l.mes}>
                  <td>M{l.mes}</td>
                  <td className={sinal(l.caixaAcumulado)}>{brl(l.caixaAcumulado)}</td>
                  <td>{brl(l.revendaEquipamentos)}</td>
                  <td>{brl(l.caucaoDevolvida)}</td>
                  <td>{l.multaContrato > 0.5 ? brl(-l.multaContrato) : brl(0)}</td>
                  <td>{l.dividasEmAberto > 0.5 ? brl(-l.dividasEmAberto) : brl(0)}</td>
                  <td className={sinal(l.resultadoSeFechar)}>
                    <strong>{brl(l.resultadoSeFechar)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* ============ E. NOTAS ============ */}
      <section className="rel-secao rel-notas">
        <h2 className="rel-h2">E. Notas Metodológicas, Glossário e Avisos</h2>
        <div className="rel-grid-2">
          <div className="rel-box">
            <h4>Como os números são calculados</h4>
            <ul>
              <li>
                Motor em precisão total; arredondamentos apenas na exibição. Fluxo mensal contado
                desde a assinatura do contrato (obra, carência e operação).
              </li>
              <li>
                Simples Nacional com RBT12 e Fator R móveis (LC 123/2006): folha CLT elegível
                (ex-VT/VR) + pró-labore ≥ 28% da receita → Anexo III; abaixo → Anexo V.
              </li>
              <li>
                Pró-labore com INSS de 11% limitado ao teto vigente e IRRF progressivo 2026 com
                redutor da Lei 15.270/2025; só INSS + IRRF saem do patrimônio dos sócios.
              </li>
              <li>
                Luvas e custos pré-operacionais amortizados pelo prazo do contrato (CPC 04); obra e
                equipamentos depreciados linearmente. Luvas parceladas: a amortização usa o valor
                total; os juros entram como despesa por competência e as parcelas saem do caixa mês
                a mês.
              </li>
              <li>
                VPL descontado pela taxa líquida de IR da Renda Fixa (e, em paralelo, pela TMA de
                risco); TIR anualizada; Monte Carlo com choques correlacionados de mercado e custos.
              </li>
              <li>
                Retirada dos sócios = resultado de caixa da PJ + pró-labore líquido. No fluxo mensal
                o pró-labore não é saída de caixa dos sócios; só o INSS e o IRRF retidos são.
              </li>
              <li>
                Receita das salas tributada no Anexo III quando segregada (SC COSIT 359/2014);
                confirmar a classificação com o contador.
              </li>
            </ul>
          </div>
          <div className="rel-box">
            <h4>Glossário</h4>
            <ul>
              <li>
                <b>Dinheiro necessário (exposição máxima):</b> maior saldo negativo acumulado
                somando obra, equipamentos, luvas e meses iniciais antes de o estúdio se pagar.
              </li>
              <li>
                <b>Ponto de equilíbrio:</b> {DEFINICAO_PONTO_EQUILIBRIO}.
              </li>
              <li>
                <b>Margem de contribuição:</b> receita menos Simples, cartão, comissão, custos
                variáveis/CAC e INSS/IR do pró-labore; menos os custos fixos, dá a retirada dos
                sócios.
              </li>
              <li>
                <b>Fator R:</b> relação entre folha elegível dos últimos 12 meses e a receita;
                define o Anexo III (mais barato) ou V.
              </li>
              <li>
                <b>Payback:</b> meses até o caixa acumulado dos sócios voltar a zero (operação =
                contado da abertura; assinatura = inclui a obra).
              </li>
              <li>
                <b>TIR / VPL / MOIC:</b> taxa anual de retorno, valor presente líquido e múltiplo do
                capital aportado. Quando informadas, a venda do negócio e a devolução da caução
                entram no último mês do MOIC e do payback descontado.
              </li>
            </ul>
          </div>
        </div>
        <p className="rel-aviso">
          <strong>Aviso:</strong> documento de uso gerencial, baseado em premissas editáveis e
          pesquisas de mercado do Rio de Janeiro; não constitui promessa de resultado. Valide o
          enquadramento tributário com o contador e as exigências sanitárias, de bombeiros e de
          conselhos profissionais (CREF1/CREFITO-2) com profissionais habilitados antes de decidir.
          Origem das premissas: <em>Documento</em> = arquivos em Dados/ (planta, orçamentos);{' '}
          <em>Sócios</em> = definição dos sócios; <em>Pesquisa RJ</em> = benchmark pesquisado.
        </p>
      </section>
    </div>
  );
};
