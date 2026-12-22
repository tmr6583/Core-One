import type { DiagnosticoTendencia, ResultadoCompleto } from '../dados/tipos';
import { simularProjeto } from '../motor';

const fmtBRL = (v: number) =>
  (Number.isFinite(v) ? v : 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
const fmtPct = (v: number, casas = 1) =>
  !Number.isFinite(v) ? '—' : `${(v * 100).toFixed(casas).replace('.', ',')}%`;

const anosTxt = (meses: number) => {
  const a = Math.round(meses / 12);
  return `${a} ${a === 1 ? 'ano' : 'anos'}`;
};

/** Ponto de equilíbrio até esta fração da lotação prática = margem de segurança confortável. */
export const LIMITE_EQUILIBRIO_CONFORTAVEL = 0.65;

export interface VereditoExecutivo {
  status: 'viavel' | 'atencao' | 'inviavel';
  titulo: string;
  resumo: string;
}

export function gerarVeredito(res: ResultadoCompleto): VereditoExecutivo {
  const { regime, pontoEquilibrioAlunos, capacidade, paybackSociosOperacao, rendaFixa } = res;
  const bateRF = rendaFixa.ganhoAcimaRendaFixaHoje > 0;
  const lucroPositivo = regime.retiradaTotalSociosMensal > 0;
  const paybackOk =
    paybackSociosOperacao !== null && paybackSociosOperacao <= res.premissas.paybackDesejadoMeses;

  if (!lucroPositivo || paybackSociosOperacao === null || pontoEquilibrioAlunos === null) {
    return {
      status: 'inviavel',
      titulo: lucroPositivo
        ? 'Atenção crítica: o capital não volta no horizonte'
        : 'Atenção crítica: negócio não se paga neste cenário',
      resumo: `No estágio maduro (${Math.round(regime.alunosAtivos)} alunos), a geração líquida aos sócios fica em ${fmtBRL(regime.retiradaTotalSociosMensal)}/mês e o capital investido (${fmtBRL(res.exposicaoMaximaCaixa)}) não retorna em ${res.premissas.horizonteMeses} meses.`,
    };
  }

  if (bateRF && paybackOk && (res.pontoEquilibrioPctVagas ?? 1) <= LIMITE_EQUILIBRIO_CONFORTAVEL) {
    return {
      status: 'viavel',
      titulo: 'Projeto viável e acima da Renda Fixa',
      resumo: `Empata com ${pontoEquilibrioAlunos} alunos, ${fmtPct(res.pontoEquilibrioPctVagas ?? 0, 0)} da lotação prática de ${capacidade.lotacaoMaximaAlunos} (física: ${capacidade.lotacaoFisicaAlunos}), gera ${fmtBRL(regime.retiradaTotalSociosMensal)}/mês líquidos aos sócios na maturidade, devolve o capital em ${paybackSociosOperacao} meses de operação e supera a Renda Fixa líquida em ${fmtBRL(rendaFixa.ganhoAcimaRendaFixaHoje)} a valor de hoje (VPL a ${res.premissas.taxaDescontoRiscoAnual}% = ${fmtBRL(res.vplRiscoEmpreendedor)}).`,
    };
  }

  return {
    status: 'atencao',
    titulo: 'Viável com ressalvas — observe prazo e alavancas',
    resumo: `Gera ${fmtBRL(regime.retiradaTotalSociosMensal)}/mês líquidos aos sócios na maturidade (empate em ${pontoEquilibrioAlunos} alunos), recupera o capital em ${paybackSociosOperacao} meses e fica ${rendaFixa.ganhoAcimaRendaFixaHoje >= 0 ? 'acima' : 'abaixo'} da Renda Fixa líquida em ${fmtBRL(Math.abs(rendaFixa.ganhoAcimaRendaFixaHoje))}.`,
  };
}

export function gerarTendenciasResumidas(res: ResultadoCompleto): DiagnosticoTendencia[] {
  const { premissas: p, regime, capacidade, rendaFixa, otimizacaoFatorR } = res;
  const cards: DiagnosticoTendencia[] = [];

  // 1. Tendência de Caixa e Fôlego
  cards.push({
    id: 'caixa-folego',
    categoria: 'caixa',
    status:
      res.paybackSociosOperacao !== null && res.paybackSociosOperacao <= p.paybackDesejadoMeses
        ? 'positivo'
        : res.paybackSociosOperacao !== null
          ? 'atencao'
          : 'critico',
    titulo: 'Jornada de Caixa e Fôlego',
    resumo:
      res.paybackSociosOperacao !== null
        ? `Fundo do poço no mês ${res.mesPiorCaixa} (${fmtBRL(res.exposicaoMaximaCaixa)}); capital retorna no mês ${res.paybackSociosAssinatura} da assinatura.`
        : `Fundo do poço exige ${fmtBRL(res.exposicaoMaximaCaixa)} até o mês ${res.mesPiorCaixa}, sem retorno integral em ${p.horizonteMeses} meses.`,
    detalhe: `${res.primeiroMesNoAzul ? `A operação fecha o 1º mês no azul no mês ${res.primeiroMesNoAzul} do contrato.` : 'A operação não fecha mês positivo no período.'} Com reserva de ${p.reservaSegurancaMeses} meses de OPEX (${fmtBRL(res.reservaSegurancaValor)}), o capital recomendado é ${fmtBRL(res.capitalTotalRecomendado)}.`,
  });

  // 2. Sinergia Híbrida das Salas de Sublocação
  if (p.numSalas > 0) {
    const semSalas = simularProjeto({ ...p, numSalas: 0 });
    const alunosPoupados =
      semSalas.pontoEquilibrioAlunos !== null && res.pontoEquilibrioAlunos !== null
        ? Math.max(0, semSalas.pontoEquilibrioAlunos - res.pontoEquilibrioAlunos)
        : 0;
    const salasPorHora = Math.max(0, p.numSalas - p.salasContratoMensal);
    const descricaoSalas =
      salasPorHora === 0
        ? `${p.numSalas} ${p.numSalas === 1 ? 'sala' : 'salas'} em contrato mensal fixo`
        : `${p.numSalas} ${p.numSalas === 1 ? 'sala' : 'salas'} (${p.salasContratoMensal > 0 ? `${p.salasContratoMensal} em contrato fixo e ${salasPorHora} por hora a ` : 'a '}${p.ocupacaoSalasPct}%; ${capacidade.horasDisponiveisPorSala} h/mês por sala; ${Math.round(regime.sublocacao.horasVendidasTotal)} h vendidas)`;
    const coberturaTxt =
      regime.custoImovelTotal > 0
        ? `${fmtPct(regime.coberturaAluguelPelasSalasPct, 0)} do imóvel`
        : 'sem custo de imóvel neste cenário';
    cards.push({
      id: 'sinergia-salas',
      categoria: 'hibrido',
      status:
        regime.custoImovelTotal <= 0 || regime.coberturaAluguelPelasSalasPct >= 0.6
          ? 'positivo'
          : 'atencao',
      titulo: 'Alavanca das Salas de Sublocação',
      resumo: `${descricaoSalas} geram ${fmtBRL(regime.sublocacao.receitaLiquidaSalas)}/mês líquidos (${coberturaTxt}).`,
      detalhe:
        alunosPoupados > 0
          ? `Graças ao 1º andar, o estúdio precisa de ${alunosPoupados} alunos a menos para empatar (sem as salas, o equilíbrio subiria para ${semSalas.pontoEquilibrioAlunos} alunos).`
          : (() => {
              const dif =
                semSalas.regime.retiradaTotalSociosMensal - regime.retiradaTotalSociosMensal;
              if (Math.abs(dif) < 1)
                return 'Neste cenário as salas não alteram a geração mensal madura dos sócios.';
              return `Sem sublocação (0 salas), a geração mensal madura ${dif < 0 ? 'cairia' : 'subiria'} para ${fmtBRL(semSalas.regime.retiradaTotalSociosMensal)} (${dif < 0 ? '−' : '+'}${fmtBRL(Math.abs(dif))}/mês).`;
            })(),
    });
  } else {
    cards.push({
      id: 'sinergia-salas',
      categoria: 'hibrido',
      status: 'atencao',
      titulo: 'Operação Apenas Estúdio (0 Salas)',
      resumo: 'Você está simulando sem sublocação de salas no 1º pavimento.',
      detalhe: `Todo o custo do imóvel (${fmtBRL(regime.custoImovelTotal)}/mês) está sendo bancado exclusivamente pelas mensalidades do estúdio integrado.`,
    });
  }

  // 3. Comparação com Renda Fixa Líquida e Prêmio de Risco
  const bateRF = rendaFixa.ganhoAcimaRendaFixaHoje > 0;
  cards.push({
    id: 'renda-fixa',
    categoria: 'oportunidade',
    status: res.vplRiscoEmpreendedor >= 0 ? 'positivo' : bateRF ? 'atencao' : 'critico',
    titulo: 'Core One vs. Renda Fixa e Prêmio de Risco',
    resumo: bateRF
      ? `Supera a Renda Fixa líquida em ${fmtBRL(rendaFixa.ganhoAcimaRendaFixaHoje)} a valor presente (${fmtBRL(rendaFixa.ganhoAcimaRendaFixaFinal)} ao fim de ${anosTxt(p.horizonteMeses)}).`
      : `Fica ${fmtBRL(Math.abs(rendaFixa.ganhoAcimaRendaFixaHoje))} atrás da Renda Fixa líquida a valor presente.`,
    detalhe: `TIR dos sócios: ${res.tirAnualSocios !== null ? fmtPct(res.tirAnualSocios) + ' a.a.' : 'sem retorno'} vs. ${fmtPct(rendaFixa.taxaLiquidaEquivalenteAnual)} a.a. líq. da Renda Fixa. VPL exigindo ${p.taxaDescontoRiscoAnual}% a.a. de risco empreendedor: ${fmtBRL(res.vplRiscoEmpreendedor)}.`,
  });

  // 4. Inteligência Tributária (Simples Nacional + Fator R)
  if (p.modoSimples === 'auto') {
    cards.push({
      id: 'fator-r',
      categoria: 'tributario',
      status:
        regime.anexoSimples === 'III' && regime.retiradaTotalSociosMensal > 0
          ? 'positivo'
          : 'atencao',
      titulo: `Simples Nacional — Anexo ${regime.anexoSimples} (${fmtPct(regime.aliquotaSimplesEfetiva)})`,
      resumo: !Number.isFinite(regime.fatorR)
        ? 'Sem receita bruta no regime maduro, o Fator R não se aplica.'
        : regime.anexoSimples === 'III'
          ? `Fator R em ${fmtPct(regime.fatorR)} garante tributação reduzida no Anexo III (salas no Anexo ${regime.anexoSalas}).`
          : `Fator R em ${fmtPct(regime.fatorR)} (< 28%) leva o estúdio ao Anexo V (salas no Anexo ${regime.anexoSalas}).`,
      detalhe: otimizacaoFatorR.ativa
        ? `Oportunidade contábil: com pró-labore total de ~${fmtBRL(otimizacaoFatorR.proLaboreSugerido)}/mês (${otimizacaoFatorR.numSociosAssumido} sócios), o Simples cai para o Anexo III, poupando ~${fmtBRL(otimizacaoFatorR.economiaImpostoMensal)}/mês (ganho líquido +${fmtBRL(otimizacaoFatorR.ganhoLiquidoMensalSocios)}/mês após INSS/IR).`
        : otimizacaoFatorR.motivoNaoAtiva
          ? otimizacaoFatorR.motivoNaoAtiva
          : `Folha elegível madura (CLT s/ VT + pró-labore de ${fmtBRL(regime.proLaboreAplicado)}): ${fmtBRL(regime.folhaElegivelFatorR)}/mês sobre receita de ${fmtBRL(regime.receitaBrutaTotal)}/mês.`,
    });
  }

  // 5. Folga de Capacidade, Cobertura Técnica e CAC
  const alunosMaduros = Math.round(regime.alunosAtivos);
  const margemVagas = Math.max(0, capacidade.lotacaoMaximaAlunos - alunosMaduros);
  const abaixoEmpate =
    res.pontoEquilibrioAlunos === null || alunosMaduros < res.pontoEquilibrioAlunos;
  const pico = Math.round(res.metricasOperacionais.picoNovosAlunosBrutosMes);
  const picoTxt = `Pico de captação na rampa: ~${pico} ${pico === 1 ? 'matrícula' : 'matrículas'}/mês (CAC implícito ${fmtBRL(res.metricasOperacionais.cacImplicitoPico)}).`;
  cards.push({
    id: 'capacidade-escala',
    categoria: 'viabilidade',
    status: abaixoEmpate
      ? 'critico'
      : (res.pontoEquilibrioPctVagas ?? 1) <= LIMITE_EQUILIBRIO_CONFORTAVEL
        ? 'positivo'
        : 'atencao',
    titulo: 'Margem de Segurança e Aquisição',
    resumo:
      res.pontoEquilibrioAlunos !== null
        ? `Empate exige ${res.pontoEquilibrioAlunos} alunos (${fmtPct(res.pontoEquilibrioPctVagas ?? 0, 0)} das ${capacidade.lotacaoMaximaAlunos} vagas com ${p.taxaFaltasPct}% faltas não repostas).`
        : 'Não há empate com as premissas atuais: nenhum número de alunos cobre a estrutura.',
    detalhe: abaixoEmpate
      ? `Na maturidade (${alunosMaduros} alunos) o estúdio fica abaixo do empate${res.pontoEquilibrioAlunos !== null ? `: faltam ${res.pontoEquilibrioAlunos - alunosMaduros} alunos para os sócios não terem perda` : ''}. ${picoTxt}`
      : `Na maturidade (${alunosMaduros} alunos), restam ${margemVagas} vagas de folga. ${picoTxt}`,
  });

  return cards;
}
