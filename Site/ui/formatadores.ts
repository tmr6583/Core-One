import type { CampoSchema, ResultadoCompleto } from '../dados/tipos';

export function brl(v: number): string {
  // Arredonda antes para não exibir "-R$ 0" em valores entre −0,5 e 0
  const n = Number.isFinite(v) ? Math.round(v) || 0 : 0;
  return n.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

export function brl2(v: number): string {
  const n = Number.isFinite(v) ? v : 0;
  return n.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function brlCurto(v: number): string {
  if (!Number.isFinite(v)) return 'R$ 0';
  const r = Math.round(v) || 0; // evita "−R$ 0"
  const abs = Math.abs(r);
  const sinal = r < 0 ? '−' : '';
  if (abs >= 999_500) {
    return `${sinal}R$ ${(abs / 1_000_000).toFixed(2).replace('.', ',')} mi`;
  }
  if (abs >= 1_000) {
    const casas = abs < 9_950 ? 1 : 0;
    return `${sinal}R$ ${(abs / 1_000).toFixed(casas).replace('.', ',')} mil`;
  }
  return `${sinal}R$ ${abs}`;
}

export function pct(v: number | null, casas = 1): string {
  if (v === null || !Number.isFinite(v)) return '—';
  if (v > 99.99) return '> 9.999%';
  return `${(v * 100).toFixed(casas).replace('.', ',')}%`;
}

export function num(v: number, casas = 0): string {
  const n = Number.isFinite(v) ? v : 0;
  return n.toLocaleString('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

export function mesesTxt(m: number | null): string {
  if (m === null || !Number.isFinite(m)) return 'Não retorna';
  if (m === 1) return '1 mês';
  if (m < 12) return `${m} meses`;
  return `${m} meses (${(m / 12).toFixed(1).replace('.', ',')} anos)`;
}

/** Número com vírgula decimal (até 2 casas), para premissas exibidas em texto (ex.: 13,75). */
export function numBr(v: number): string {
  const n = Number.isFinite(v) ? v : 0;
  return n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

/** Definição única do ponto de equilíbrio (igual ao motor: retiradaTotalSociosMensal = sobra de caixa + pró-labore líquido). */
export const DEFINICAO_PONTO_EQUILIBRIO =
  'menor número de alunos, em regime maduro, com que a retirada total dos sócios (sobra de caixa + pró-labore líquido) não fica negativa';

/**
 * Parcela dos aparelhos para o comparativo de modalidades: quantidade, valor e meses do contrato
 * (ex.: "6x de R$ 18.062 (M3 a M8) · quitado antes da maturidade"). À vista: "—".
 */
export function descreverParcelaEquipamentos(res: ResultadoCompleto): string {
  const linhas = res.fluxoMensal.filter((l) => l.parcelaEquipamentos > 0.005);
  const primeira = linhas[0];
  const ultima = linhas[linhas.length - 1];
  if (!primeira || !ultima) return '—';
  const faixa =
    primeira.mesContrato === ultima.mesContrato
      ? `M${primeira.mesContrato}`
      : `M${primeira.mesContrato} a M${ultima.mesContrato}`;
  const quitado = ultima.mesContrato < res.regime.mesReferenciaMaduro;
  return `${linhas.length}x de ${brl(primeira.parcelaEquipamentos)} (${faixa})${quitado ? ' · quitado antes da maturidade' : ''}`;
}

/**
 * Nota exibida onde aparecem payback descontado e MOIC: só quando há venda do negócio ou caução
 * a devolver no último mês (sem elas não há o que avisar). Sem ponto final.
 */
export function notaRetornoSocios(valorVendaFinal: number, caucaoValor: number): string | null {
  const venda = valorVendaFinal > 0;
  const caucao = caucaoValor > 0;
  if (venda && caucao) return 'inclui a venda do negócio e a devolução da caução no último mês';
  if (venda) return 'inclui a venda do negócio no último mês';
  if (caucao) return 'inclui a devolução da caução no último mês';
  return null;
}

/** Rótulos de origem dos valores (documento/premissa/estimativa), usados em tabelas e PDF. */
export const ROTULO_ORIGEM = {
  documento: 'Documento',
  socios: 'Sócios',
  pesquisa: 'Pesquisa RJ',
} as const;

/** Valor de premissa para exibição (vírgula decimal, rótulo das opções e Sim/Não). */
export function formatarValorCampo(campo: CampoSchema, valor: number | string | boolean): string {
  if (campo.tipo === 'booleano') return valor ? 'Sim' : 'Não';
  if (campo.tipo === 'select') {
    return campo.opcoes?.find((o) => o.valor === valor)?.rotulo ?? String(valor);
  }
  const n = Number(valor);
  if (!Number.isFinite(n)) return String(valor);
  return num(n, Number.isInteger(n) ? 0 : 2);
}
