import React from 'react';
import { AlertTriangle, CheckCircle2, Sparkles, XCircle } from 'lucide-react';
import type { VereditoExecutivo } from '../../cenarios/geradorTendencias';
import type { Premissas, ResultadoCompleto } from '../../dados/tipos';
import {
  brl,
  brl2,
  DEFINICAO_PONTO_EQUILIBRIO,
  mesesTxt,
  notaRetornoSocios,
  num,
  pct,
} from '../formatadores';

interface Props {
  resultado: ResultadoCompleto;
  veredito: VereditoExecutivo;
  onAplicarLote: (mudancas: Partial<Premissas>, rotulo: string) => void;
}

export const BlocoExecutivo: React.FC<Props> = ({ resultado, veredito, onAplicarLote }) => {
  const { regime, capacidade, rendaFixa, otimizacaoFatorR, premissas: p, capex } = resultado;
  const pctBE = resultado.pontoEquilibrioPctVagas ?? 1;
  const meterClass = pctBE > 0.75 ? 'bad' : pctBE > 0.55 ? 'warn' : '';
  const pctMaduroReal =
    capacidade.lotacaoMaximaAlunos > 0
      ? (regime.alunosAtivos / capacidade.lotacaoMaximaAlunos) * 100
      : p.pctOcupacaoMadura;

  const linhaMadura = resultado.fluxoMensal.find(
    (l) => l.mesContrato === regime.mesReferenciaMaduro
  );
  const parcelaEmpMadura = regime.custoEmprestimoMensal;
  const parcelaEquip = regime.custoEquipMensal;
  const parcelaLuvasMadura = linhaMadura?.parcelaLuvas ?? 0;
  const totalParcelasMaduro = parcelaEmpMadura + parcelaEquip + parcelaLuvasMadura;
  const picoParcelasLinha = resultado.fluxoMensal.reduce(
    (best, l) => {
      const soma = l.parcelaEquipamentos + l.parcelaEmprestimo + l.parcelaLuvas;
      return soma > best.soma ? { soma, mes: l.mesContrato } : best;
    },
    { soma: 0, mes: 0 }
  );
  const folhaCltElegivel = regime.folhaCltElegivel;
  const lucroBrutoReceita = regime.receitaBrutaTotal;
  const totalRecebidoSocios = rendaFixa.totalAportadoSocios + resultado.caixaFinalLiquidoSocios;
  const notaRetorno = notaRetornoSocios(resultado.valorVendaFinal, capex.caucaoValor);
  const desembolsoBolsoDia0 = Math.max(0, capex.capexImediatoAbertura - p.emprestimoValor);
  const excessoEmprestimo = Math.max(0, p.emprestimoValor - capex.capexImediatoAbertura);
  // Último mês com parcela de equipamento: se anterior ao mês maduro, o CDC/leasing já quitou
  const ultimoMesEquip = resultado.fluxoMensal.reduce(
    (m, l) => (l.parcelaEquipamentos > 0 ? Math.max(m, l.mesContrato) : m),
    0
  );
  const partesParcelas: string[] = [];
  if (parcelaEquip > 0) {
    partesParcelas.push(
      `Equip. ${brl(parcelaEquip)} (${p.modeloEquipamentos === 'leasing' ? p.leasingPrazoMeses : p.financPrazoMeses}x)`
    );
  } else if (ultimoMesEquip > 0 && ultimoMesEquip < regime.mesReferenciaMaduro) {
    partesParcelas.push(`Equip. quitado no mês ${ultimoMesEquip}`);
  }
  if (parcelaEmpMadura > 0) {
    partesParcelas.push(`Emprést. ${brl(parcelaEmpMadura)} (${p.emprestimoPrazoMeses}x)`);
  }
  if (parcelaLuvasMadura > 0) {
    partesParcelas.push(`Luvas ${brl(capex.parcelaLuvasMensal)} (${p.luvasParcelas}x)`);
  }
  const textoPicoParcelas =
    picoParcelasLinha.soma > totalParcelasMaduro + 1
      ? ` Pico inicial: ${brl(picoParcelasLinha.soma)}/mês (M${picoParcelasLinha.mes}).`
      : '';
  const hintParcelas =
    partesParcelas.length > 0
      ? `${partesParcelas.join(' · ')}.${textoPicoParcelas}`
      : picoParcelasLinha.soma > 0
        ? `Sem parcelas no mês maduro.${textoPicoParcelas}`
        : 'Sem parcelas ativas (aquisição 100% à vista).';
  const alunosEsperados = Math.round(regime.alunosAtivos);
  const textoSalas =
    p.numSalas > 0
      ? `${p.ocupacaoSalasPct}% (${p.numSalas} ${p.numSalas === 1 ? 'sala' : 'salas'})`
      : '0 salas';
  const baseCenario = `${num(alunosEsperados)} alunos · salas ${textoSalas}`;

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
            Margem {pct(regime.margemRetiradaSociosPct)} · {num(Math.round(regime.alunosAtivos))}{' '}
            alunos
            {regime.proLaboreAplicado > 0
              ? ` (PJ ${brl(regime.resultadoCaixaMensal)} + pró-labore total ${brl(regime.proLaboreAplicado)}, líq. ${brl(regime.proLaboreAplicado - regime.encargosProLaboreMensal)})`
              : ''}
            {regime.resultadoCaixaPosQuitacao !== null
              ? ` · pós-quitação: ${brl(regime.resultadoCaixaPosQuitacao)}`
              : ''}
          </span>
          <span className="kpi-hint">
            Base: receita {brl(lucroBrutoReceita)} · OPEX fixo {brl(regime.opexFixoMensal)} ·
            Simples {pct(regime.aliquotaSimplesEfetiva)}.
          </span>
          <span className="kpi-hint">
            <strong>Premissa:</strong> {baseCenario}.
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
            Lotação física {capacidade.lotacaoFisicaAlunos} · prática{' '}
            {capacidade.lotacaoMaximaAlunos} ({resultado.premissas.aproveitamentoGradePct}% da
            grade) ·{' '}
            {resultado.pontoEquilibrioPctVagas !== null
              ? `equilíbrio ${pct(resultado.pontoEquilibrioPctVagas, 0)} da prática`
              : 'sem equilíbrio com estas premissas'}
          </span>
          <span className="kpi-hint">
            Base: fixos {brl(regime.opexFixoMensal)}/mês · ticket líq.{' '}
            {brl(capacidade.ticketMedioLiquido)}.
          </span>
          <span className="kpi-hint">
            <strong>Definição:</strong> {DEFINICAO_PONTO_EQUILIBRIO}.
          </span>
          <span className="kpi-hint">
            <strong>Premissa:</strong> meta {num(alunosEsperados)} alunos · salas {textoSalas}.
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Dinheiro necessário (pior mês)</span>
          <span className="kpi-valor tabular">{brl(resultado.exposicaoMaximaCaixa)}</span>
          <span className="kpi-hint">
            Pior saldo no mês {resultado.mesPiorCaixa} · Recomendado c/ reserva:{' '}
            <strong>{brl(resultado.capitalTotalRecomendado)}</strong>
          </span>
          <span className="kpi-hint">
            Base: abertura {brl(capex.capexImediatoAbertura)} + giro{' '}
            {brl(resultado.capitalGiroNecessario)}
            {p.emprestimoValor > 0 ? ` − emprést. ${brl(p.emprestimoValor)}` : ''}
            {` · reserva (${p.reservaSegurancaMeses}m): ${brl(resultado.reservaSegurancaValor)}.`}
          </span>
          <span className="kpi-hint">
            <strong>Premissa:</strong> {baseCenario}.
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Tempo para recuperar</span>
          <span className="kpi-valor tabular">{mesesTxt(resultado.paybackSociosOperacao)}</span>
          <span className="kpi-hint">
            {resultado.paybackSociosAssinatura !== null
              ? `${resultado.paybackSociosAssinatura} meses desde a assinatura (${p.mesesObra}m de obra)`
              : `Horizonte analisado: ${p.horizonteMeses} meses`}
            {' · '}Capital: <strong>{brl(resultado.exposicaoMaximaCaixa)}</strong> · Caixa M
            {p.horizonteMeses}:{' '}
            <strong className={resultado.caixaFinalLiquidoSocios >= 0 ? 'pos' : 'neg'}>
              {brl(resultado.caixaFinalLiquidoSocios)}
            </strong>
          </span>
          <span className="kpi-hint">
            Payback descontado (Renda Fixa líq.):{' '}
            <strong>{mesesTxt(resultado.paybackDescontadoOperacao)}</strong>
            {notaRetorno ? ` (${notaRetorno}).` : '.'}
          </span>
          <span className="kpi-hint">
            <strong>Premissa:</strong> {baseCenario}.
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Core One vs. Renda Fixa & Risco</span>
          <span
            className={`kpi-valor tabular ${rendaFixa.ganhoAcimaRendaFixaHoje >= 0 ? 'pos' : 'neg'}`}
            title={resultado.observacaoTirSocios ?? undefined}
          >
            {resultado.tirAnualSocios !== null
              ? `${pct(resultado.tirAnualSocios)} a.a.`
              : 'Sem TIR'}
          </span>
          {resultado.tirAnualSocios === null && resultado.observacaoTirSocios && (
            <span className="kpi-hint">TIR sócios: {resultado.observacaoTirSocios}</span>
          )}
          <span className="kpi-hint">
            {rendaFixa.ganhoAcimaRendaFixaHoje >= 0 ? 'Acima' : 'Abaixo'} da Renda Fixa (
            {pct(rendaFixa.taxaLiquidaEquivalenteAnual)} líq.):{' '}
            {rendaFixa.ganhoAcimaRendaFixaHoje >= 0 ? '+' : ''}
            {brl(rendaFixa.ganhoAcimaRendaFixaHoje)} · VPL {p.taxaDescontoRiscoAnual}%:{' '}
            <strong className={resultado.vplRiscoEmpreendedor >= 0 ? 'pos' : 'neg'}>
              {resultado.vplRiscoEmpreendedor >= 0 ? '+' : ''}
              {brl(resultado.vplRiscoEmpreendedor)}
            </strong>
          </span>
          <span className="kpi-hint">
            Base: aportado {brl(rendaFixa.totalAportadoSocios)} · patrim. final{' '}
            {brl(rendaFixa.patrimonioFinalNegocio)} (RF: {brl(rendaFixa.patrimonioFinalRendaFixa)}).
          </span>
          <span className="kpi-hint">
            <strong>Premissa:</strong> {baseCenario}.
          </span>
        </div>
      </div>

      {/* 2ª linha de KPIs — Visão de Investidor */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">
            {p.emprestimoValor > 0
              ? 'Desembolso do Bolso (Dia 0)'
              : 'Desembolso de Abertura (Dia 0)'}
          </span>
          <span className="kpi-valor tabular">{brl(desembolsoBolsoDia0)}</span>
          <span className="kpi-hint">
            {excessoEmprestimo > 0
              ? `Empréstimo excede a abertura em ${brl(excessoEmprestimo)} (vira caixa inicial). `
              : p.emprestimoValor > 0
                ? `Abertura bruta ${brl(capex.capexImediatoAbertura)} − Emprést. ${brl(p.emprestimoValor)}. `
                : ''}
            Obra {brl(capex.obraTotal)} + equip. {brl(capex.equipamentosEntradaOuAvista)} + luvas{' '}
            {brl(capex.luvasEntradaOuAvista)} + frete/pré-op{' '}
            {brl(capex.freteLicencas + capex.custosPreOperacionais)}
            {capex.caucaoValor > 0 ? ` + caução ${brl(capex.caucaoValor)}` : ''}.
          </span>
          <span className="kpi-hint">
            <strong>Premissa:</strong> inaugura c/ {num(p.alunosInauguracao)} alunos · meta{' '}
            {baseCenario}.
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Retorno Múltiplo (MOIC)</span>
          <span className="kpi-valor tabular">
            {resultado.moicSocios !== null ? `${num(resultado.moicSocios, 2)}x` : '—'}
          </span>
          <span className="kpi-hint">
            Cada R$ 1 aportado retorna{' '}
            <strong>{resultado.moicSocios !== null ? brl2(resultado.moicSocios) : '—'}</strong> em{' '}
            {p.horizonteMeses}m (aportado {brl(rendaFixa.totalAportadoSocios)} · saldo+aportes{' '}
            {brl(totalRecebidoSocios)}){notaRetorno ? `; ${notaRetorno}.` : '.'}
          </span>
          <span className="kpi-hint">
            <strong>Premissa:</strong> {baseCenario}.
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Parcelas Mensais (Maturidade)</span>
          <span className="kpi-valor tabular">
            {brl(totalParcelasMaduro)}
            <span style={{ fontSize: '0.55em', fontWeight: 500, color: 'var(--muted)' }}>/mês</span>
          </span>
          <span className="kpi-hint">{hintParcelas}</span>
          <span className="kpi-hint">
            <strong>Premissa:</strong> {baseCenario}.
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Escudo das Salas (1º Andar)</span>
          <span className="kpi-valor tabular">
            {p.numSalas > 0 && regime.custoImovelTotal > 0
              ? pct(regime.coberturaAluguelPelasSalasPct, 0)
              : p.numSalas > 0
                ? brl(regime.sublocacao.receitaLiquidaSalas)
                : '0%'}
          </span>
          <span className="kpi-hint">
            {p.numSalas > 0
              ? `${p.numSalas} ${p.numSalas === 1 ? 'sala' : 'salas'} a ${p.ocupacaoSalasPct}% (${capacidade.horasDisponiveisPorSala}h/mês): ${brl(regime.sublocacao.receitaLiquidaSalas)}/mês líq. cobrindo o imóvel de ${brl(regime.custoImovelTotal)}.`
              : 'Nenhuma sala de sublocação ativa neste cenário.'}
          </span>
          <span className="kpi-hint">
            <strong>Premissa:</strong> {baseCenario}.
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">
            {p.modoSimples === 'manual'
              ? 'Alíquota manual do Simples'
              : 'Fator R & Imposto Efetivo'}
          </span>
          <span
            className={`kpi-valor tabular ${regime.anexoSimples === 'III' && regime.retiradaTotalSociosMensal > 0 ? 'pos' : ''}`}
          >
            {p.modoSimples === 'manual' ? pct(regime.aliquotaSimplesEfetiva) : pct(regime.fatorR)}
          </span>
          <span className="kpi-hint">
            Anexo {regime.anexoSimples} ({pct(regime.aliquotaSimplesEfetiva)}) · CLT elegível{' '}
            {brl(folhaCltElegivel)} +{' '}
            <strong>pró-labore total {brl(regime.proLaboreAplicado)}</strong>
            {regime.proLaboreAplicado > 0
              ? ` (INSS/IR ${brl(regime.encargosProLaboreMensal)})`
              : ''}
            {p.modoSimples === 'manual' ? '.' : ' (meta ≥ 28%).'}
          </span>
          <span className="kpi-hint">
            <strong>Premissa:</strong> {baseCenario}.
          </span>
        </div>
      </div>

      {/* Termômetro de maturidade dos dados e resumo operacional */}
      <div className="strip-bar no-print">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="badge badge-doc">
            {pct(resultado.maturidadeDados.capexDocumentadoPct, 0)} do CAPEX apoiado em
            documentos/regras fechadas
          </span>
          <span style={{ color: 'var(--muted)' }}>
            Faturamento maduro:{' '}
            <strong style={{ color: 'var(--text)' }}>{brl(regime.receitaBrutaTotal)}/mês</strong>{' '}
            (Estúdio {brl(regime.receitaBrutaStudio)} + Salas{' '}
            {brl(regime.sublocacao.receitaBrutaTotal)}) · Ticket líq.{' '}
            <strong style={{ color: 'var(--text)' }}>{brl(capacidade.ticketMedioLiquido)}</strong>
          </span>
        </div>
        <span style={{ color: 'var(--muted)', fontSize: 12 }}>
          Aluguel:{' '}
          <strong style={{ color: 'var(--text)' }}>{brl2(resultado.aluguelPorM2)}/m²</strong> ·{' '}
          Simples: <strong>Anexo {regime.anexoSimples}</strong> (
          {pct(regime.aliquotaSimplesEfetiva)}) · Fator R: <strong>{pct(regime.fatorR)}</strong>
          {regime.proLaboreAplicado > 0 && (
            <>
              {' · '}Pró-labore total:{' '}
              <strong style={{ color: 'var(--text)' }}>{brl(regime.proLaboreAplicado)}/mês</strong>
            </>
          )}
        </span>
      </div>

      {otimizacaoFatorR.ativa && (
        <div className="strip-bar fator-r no-print">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={17} color="var(--accent)" />
            <span>
              <strong>Oportunidade Tributária (Fator R):</strong> o estúdio está no{' '}
              <strong>Anexo V</strong> ({pct(regime.aliquotaSimplesEfetiva)}). Um pró-labore total
              de{' '}
              <strong>{brl(Math.ceil(otimizacaoFatorR.proLaboreSugerido / 100) * 100)}/mês</strong>{' '}
              ({otimizacaoFatorR.numSociosAssumido} sócios) migra para o <strong>Anexo III</strong>,
              poupando ~<strong>{brl(otimizacaoFatorR.economiaImpostoMensal)}/mês</strong> (ganho
              líquido de +{brl(otimizacaoFatorR.ganhoLiquidoMensalSocios)}/mês após INSS de{' '}
              {brl(otimizacaoFatorR.custoInssProLaboreMensal)} e IR de{' '}
              {brl(otimizacaoFatorR.custoIrpfProLaboreMensal)}).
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
              <strong>Análise Tributária (Fator R — Anexo V):</strong>{' '}
              {otimizacaoFatorR.motivoNaoAtiva}
            </span>
          </div>
        </div>
      )}
    </>
  );
};
