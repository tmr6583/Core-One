import type { CampoSchema } from '../dados/tipos';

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

/** Nota exibida onde aparecem payback descontado e MOIC. */
export const NOTA_RETORNO_SOCIOS =
  'inclui a venda do negócio (se informada) e a devolução da caução no último mês.';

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
