import React from 'react';
import { AlertTriangle, CheckCircle2, Sparkles, XCircle } from 'lucide-react';
import type { VereditoExecutivo } from '../../cenarios/geradorTendencias';
import type { Premissas, ResultadoCompleto } from '../../dados/tipos';
import { brl, brl2, mesesTxt, num, pct } from '../formatadores';

interface Props {
  resultado: ResultadoCompleto;
  veredito: VereditoExecutivo;
  onAplicarLote: (mudancas: Partial<Premissas>, rotulo: string) => void;
}

export const BlocoExecutivo: React.FC<Props> = ({ resultado, veredito, onAplicarLote }) => {
  const { regime, capacidade, rendaFixa, otimizacaoFatorR, premissas: p } = resultado;
  const pctBE = resultado.pontoEquilibrioPctVagas ?? 1;
  const meterClass = pctBE > 0.75 ? 'bad' : pctBE > 0.55 ? 'warn' : '';
  const pctMaduroReal =
    capacidade.lotacaoMaximaAlunos > 0
      ? (regime.alunosAtivos / capacidade.lotacaoMaximaAlunos) * 100
      : p.pctOcupacaoMadura;

  const IconeVeredito =
    veredito.status === 'viavel'
      ? CheckCircle2
      : veredito.status === 'atencao'
        ? AlertTriangle
        : XCircle;

  const corIcone =
    veredito.status === 'viavel'
      ? 'var(--ok)'
      : veredito.status === 'atencao'
        ? 'var(--warn)'
        : 'var(--bad)';

  return (
    <>
      <div className={`veredito ${veredito.status}`}>
        <IconeVeredito size={24} color={corIcone} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <div className="veredito-titulo">{veredito.titulo}</div>
          <p className="veredito-texto">{veredito.resumo}</p>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Retirada líquida sócios por mês (maduro)</span>
          <span
            className={`kpi-valor tabular ${regime.retiradaTotalSociosMensal >= 0 ? 'pos' : 'neg'}`}
          >
            {brl(regime.retiradaTotalSociosMensal)}
            <span style={{ fontSize: '0.55em', fontWeight: 500, color: 'var(--muted)' }}>/mês</span>
          </span>
          <span className="kpi-hint">
            Margem {pct(regime.margemRetiradaSociosPct)} · {num(Math.round(regime.alunosAtivos))} alunos
            {regime.proLaboreAplicado > 0
              ? ` (PJ ${brl(regime.resultadoCaixaMensal)} + pró-labore líq.)`
              : ''}
            {regime.resultadoCaixaPosQuitacao !== null
              ? ` · pós-quitação: ${brl(regime.resultadoCaixaPosQuitacao)}`
              : ''}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Ponto de equilíbrio</span>
          <span className="kpi-valor tabular">
            {resultado.pontoEquilibrioAlunos !== null
              ? `${resultado.pontoEquilibrioAlunos} alunos`
              : 'Não empata'}
          </span>
          <div className="meter" title="Ponto de equilíbrio vs. lotação máxima">
            <div
              className={`meter-fill ${meterClass}`}
              style={{ width: `${Math.min(100, pctBE * 100)}%` }}
            />
            <div
              className="meter-mark"
              style={{ left: `${Math.min(100, pctMaduroReal)}%` }}
              title={`Meta madura (${Math.round(pctMaduroReal)}%)`}
            />
          </div>
          <span className="kpi-hint">
            Lotação física {capacidade.lotacaoFisicaAlunos} · prática {capacidade.lotacaoMaximaAlunos} (
            {resultado.premissas.aproveitamentoGradePct}% da grade) ·{' '}
            {resultado.pontoEquilibrioPctVagas !== null
              ? `equilíbrio ${pct(resultado.pontoEquilibrioPctVagas, 0)} da prática`
              : 'sem equilíbrio com estas premissas'}
          </span>
          <span className="kpi-hint">
            Equilíbrio: menor número de alunos com sócios sem retirada mas com pró-labore.
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Dinheiro necessário (pior mês)</span>
          <span className="kpi-valor tabular">{brl(resultado.exposicaoMaximaCaixa)}</span>
          <span className="kpi-hint">
            Pior saldo no mês {resultado.mesPiorCaixa} · Recomendado c/ reserva:{' '}
            <strong>{brl(resultado.capitalTotalRecomendado)}</strong>
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Tempo para recuperar</span>
          <span className="kpi-valor tabular">{mesesTxt(resultado.paybackSociosOperacao)}</span>
          <span className="kpi-hint">
            {resultado.paybackSociosAssinatura !== null
              ? `${resultado.paybackSociosAssinatura} meses desde a assinatura (${p.mesesObra}m de obra)`
              : `Horizonte analisado: ${p.horizonteMeses} meses`}
            {' · '}Capital: <strong>{brl(resultado.exposicaoMaximaCaixa)}</strong> · Caixa M{p.horizonteMeses}:{' '}
            <strong className={resultado.caixaFinalLiquidoSocios >= 0 ? 'pos' : 'neg'}>
              {brl(resultado.caixaFinalLiquidoSocios)}
            </strong>
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Core One vs. Renda Fixa & Risco</span>
          <span
            className={`kpi-valor tabular ${rendaFixa.ganhoAcimaRendaFixaHoje >= 0 ? 'pos' : 'neg'}`}
          >
            {resultado.tirAnualSocios !== null ? `${pct(resultado.tirAnualSocios)} a.a.` : 'Sem TIR'}
          </span>
          <span className="kpi-hint">
            {rendaFixa.ganhoAcimaRendaFixaHoje >= 0 ? 'Acima' : 'Abaixo'} da Renda Fixa ({pct(rendaFixa.taxaLiquidaEquivalenteAnual)} líq.):{' '}
            {rendaFixa.ganhoAcimaRendaFixaHoje >= 0 ? '+' : ''}
            {brl(rendaFixa.ganhoAcimaRendaFixaHoje)} · VPL {p.taxaDescontoRiscoAnual}%:{' '}
            <strong className={resultado.vplRiscoEmpreendedor >= 0 ? 'pos' : 'neg'}>
              {resultado.vplRiscoEmpreendedor >= 0 ? '+' : ''}
              {brl(resultado.vplRiscoEmpreendedor)}
            </strong>
          </span>
        </div>
      </div>

      {/* Termômetro de maturidade dos dados e resumo operacional */}
      <div className="strip-bar no-print">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="badge badge-doc">
            {pct(resultado.maturidadeDados.capexDocumentadoPct, 0)} do CAPEX apoiado em documentos/regras fechadas
          </span>
          <span style={{ color: 'var(--muted)' }}>
            Faturamento maduro: <strong style={{ color: 'var(--text)' }}>{brl(regime.receitaBrutaTotal)}/mês</strong>{' '}
            (Estúdio {brl(regime.receitaBrutaStudio)} + Salas {brl(regime.sublocacao.receitaBrutaTotal)}) ·{' '}
            Ticket líq. <strong style={{ color: 'var(--text)' }}>{brl(capacidade.ticketMedioLiquido)}</strong>
          </span>
        </div>
        <span style={{ color: 'var(--muted)', fontSize: 12 }}>
          Aluguel: <strong style={{ color: 'var(--text)' }}>{brl2(resultado.aluguelPorM2)}/m²</strong> ·{' '}
          Simples: <strong>Anexo {regime.anexoSimples}</strong> ({pct(regime.aliquotaSimplesEfetiva)}) ·{' '}
          Fator R: <strong>{pct(regime.fatorR)}</strong>
        </span>
      </div>

      {otimizacaoFatorR.ativa && (
        <div className="strip-bar fator-r no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={17} color="var(--accent)" />
            <span>
              <strong>Oportunidade Tributária (Fator R):</strong> o estúdio está no{' '}
              <strong>Anexo V</strong> ({pct(regime.aliquotaSimplesEfetiva)}). Um pró-labore total de{' '}
              <strong>{brl(Math.ceil(otimizacaoFatorR.proLaboreSugerido / 100) * 100)}/mês</strong> ({otimizacaoFatorR.numSociosAssumido} sócios) migra para o{' '}
              <strong>Anexo III</strong>, poupando ~<strong>{brl(otimizacaoFatorR.economiaImpostoMensal)}/mês</strong>{' '}
              (ganho líquido de +{brl(otimizacaoFatorR.ganhoLiquidoMensalSocios)}/mês após INSS de {brl(otimizacaoFatorR.custoInssProLaboreMensal)} e IR de {brl(otimizacaoFatorR.custoIrpfProLaboreMensal)}).
            </span>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              onAplicarLote(
                { modoSimples: 'auto', modoProLabore: 'automatico' },
                'Ativar Pró-labore Dinâmico p/ Anexo III'
              );
            }}
          >
            Ativar Anexo III Dinâmico
          </button>
        </div>
      )}
      {!otimizacaoFatorR.ativa && otimizacaoFatorR.motivoNaoAtiva && (
        <div className="strip-bar fator-r no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={17} color="var(--warn)" />
            <span>
              <strong>Análise Tributária (Fator R — Anexo V):</strong> {otimizacaoFatorR.motivoNaoAtiva}
            </span>
          </div>
        </div>
      )}
    </>
  );
};
