import {
  DATA_PADROES,
  HASH_PADROES,
  PADROES_CORE_ONE,
  SCHEMA_VERSION,
  VERSAO_APP,
} from '../dados/padroesCoreOne';
import {
  extrairOverrides,
  MAPA_CAMPOS,
  normalizarPremissas,
  validarPremissasExternas,
} from '../dados/schemaPremissas';
import type { CenarioSalvo, Premissas } from '../dados/tipos';

const STORAGE_OVERRIDES = 'core-one-v2-overrides';
const STORAGE_CENARIOS = 'core-one-v2-cenarios';
const STORAGE_TEMA = 'core-one-v2-tema';

interface EstadoSalvoLocal {
  schemaVersion: number;
  defaultsHash: string;
  overrides: Partial<Premissas>;
}

export function carregarEstadoLocal(): {
  premissas: Premissas;
  padroesMudaramDesdeUltimoAcesso: boolean;
} {
  try {
    const bruto = localStorage.getItem(STORAGE_OVERRIDES);
    if (!bruto) {
      return { premissas: { ...PADROES_CORE_ONE }, padroesMudaramDesdeUltimoAcesso: false };
    }
    const parsed = JSON.parse(bruto) as Partial<EstadoSalvoLocal>;
    const overrides =
      parsed?.overrides && typeof parsed.overrides === 'object' ? parsed.overrides : {};
    const mudou =
      typeof parsed?.defaultsHash === 'string' &&
      parsed.defaultsHash !== HASH_PADROES &&
      Object.keys(overrides).length > 0;

    return {
      premissas: normalizarPremissas({ ...PADROES_CORE_ONE, ...overrides }),
      padroesMudaramDesdeUltimoAcesso: mudou,
    };
  } catch {
    return { premissas: { ...PADROES_CORE_ONE }, padroesMudaramDesdeUltimoAcesso: false };
  }
}

export function salvarEstadoLocal(premissas: Premissas): void {
  try {
    const payload: EstadoSalvoLocal = {
      schemaVersion: SCHEMA_VERSION,
      defaultsHash: HASH_PADROES,
      overrides: extrairOverrides(premissas),
    };
    localStorage.setItem(STORAGE_OVERRIDES, JSON.stringify(payload));
  } catch {
    // Ignora falha de quota ou modo privado
  }
}

export function carregarCenariosSalvos(): CenarioSalvo[] {
  try {
    const bruto = localStorage.getItem(STORAGE_CENARIOS);
    if (!bruto) return [];
    const arr = JSON.parse(bruto);
    if (!Array.isArray(arr)) return [];
    return arr.filter(
      (item): item is CenarioSalvo =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.nome === 'string' &&
        item.overrides &&
        typeof item.overrides === 'object'
    );
  } catch {
    return [];
  }
}

export function salvarCenariosSalvos(lista: CenarioSalvo[]): void {
  try {
    localStorage.setItem(STORAGE_CENARIOS, JSON.stringify(lista));
  } catch {
    // Ignora
  }
}

export function carregarTemaLocal(): 'claro' | 'escuro' {
  try {
    const v = localStorage.getItem(STORAGE_TEMA);
    if (v === 'escuro' || v === 'claro') return v;
  } catch {
    // Ignora
  }
  return 'claro';
}

export function salvarTemaLocal(tema: 'claro' | 'escuro'): void {
  try {
    localStorage.setItem(STORAGE_TEMA, tema);
  } catch {
    // Ignora
  }
}

/**
 * Codifica apenas os overrides em base64url seguro para compartilhar cenário por link (#c=...).
 */
export function codificarOverridesUrl(premissas: Premissas): string {
  const overrides = extrairOverrides(premissas);
  if (Object.keys(overrides).length === 0) return '';
  const json = JSON.stringify({ v: SCHEMA_VERSION, o: overrides });
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodificarOverridesUrl(codigo: string): Premissas | null {
  try {
    if (!codigo || codigo.length > 8000) return null;
    const base64 = codigo.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
    const bin = atob(base64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      v?: unknown;
      o?: Record<string, unknown>;
    };
    if (!parsed || typeof parsed !== 'object' || !parsed.o || typeof parsed.o !== 'object') {
      return null;
    }
    // Link gerado por uma versão mais nova do simulador: o formato pode não ser compatível.
    if (typeof parsed.v === 'number' && parsed.v > SCHEMA_VERSION) return null;
    // Valor inválido ou fora dos limites no link volta ao padrão (não vira o limite do campo)
    return validarPremissasExternas(parsed.o).premissas;
  } catch {
    return null;
  }
}

/** Identificação gravada em todo arquivo exportado (campo `app`). */
export const APP_ARQUIVO_CENARIO = 'Core One — Inteligência Financeira';

export interface ArquivoCenarioJson {
  app: string;
  versaoApp: string;
  schemaVersion: number;
  padroesData: string;
  padroesHash: string;
  nome: string;
  dataIso: string;
  premissas: Premissas;
}

export function montarArquivoCenarioJson(nome: string, premissas: Premissas): ArquivoCenarioJson {
  return {
    app: APP_ARQUIVO_CENARIO,
    versaoApp: VERSAO_APP,
    schemaVersion: SCHEMA_VERSION,
    padroesData: DATA_PADROES,
    padroesHash: HASH_PADROES,
    nome: nome.trim() || 'Cenário Core One',
    dataIso: new Date().toISOString(),
    premissas: { ...premissas },
  };
}

export interface CenarioImportado {
  nome: string;
  premissas: Premissas;
  /** Avisos não bloqueantes para mostrar ao usuário (versão antiga, padrões diferentes, campos ignorados). */
  avisos: string[];
}

/** Rótulos dos campos para os avisos (no máximo 6, depois "e mais N"). */
function listarRotulos(chaves: string[]): string {
  const rotulos = chaves.map((k) => MAPA_CAMPOS[k as keyof Premissas]?.rotulo ?? k);
  const extra = rotulos.length > 6 ? ` e mais ${rotulos.length - 6}` : '';
  return rotulos.slice(0, 6).join('; ') + extra;
}

/** Lê o texto de um arquivo de cenário (JSON). Erros sempre com mensagem em português. */
export function lerTextoArquivoCenario(texto: string): CenarioImportado {
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    throw new Error(
      'Não foi possível ler o arquivo: ele não é um JSON de cenário válido. Use um arquivo gerado pelo botão "Baixar JSON".'
    );
  }
  return lerArquivoCenarioJson(bruto);
}

export function lerArquivoCenarioJson(raw: unknown): CenarioImportado {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Arquivo JSON inválido.');
  }
  const obj = raw as Record<string, unknown>;
  const avisos: string[] = [];

  if (typeof obj.app === 'string' && obj.app !== APP_ARQUIVO_CENARIO) {
    throw new Error(`Este arquivo foi gerado por outro aplicativo ("${obj.app.slice(0, 60)}").`);
  }
  if (obj.schemaVersion !== undefined) {
    if (typeof obj.schemaVersion !== 'number' || !Number.isFinite(obj.schemaVersion)) {
      throw new Error('Versão do arquivo inválida.');
    }
    if (obj.schemaVersion > SCHEMA_VERSION) {
      throw new Error(
        'Este arquivo foi gerado por uma versão mais nova do simulador. Atualize a página e tente de novo.'
      );
    }
    if (obj.schemaVersion < SCHEMA_VERSION) {
      avisos.push(
        'Arquivo de uma versão anterior do simulador: campos que não existiam foram preenchidos com os valores padrão atuais.'
      );
    }
  }
  if (typeof obj.padroesHash === 'string' && obj.padroesHash !== HASH_PADROES) {
    const data = typeof obj.padroesData === 'string' ? ` de ${obj.padroesData.slice(0, 20)}` : '';
    avisos.push(
      `O arquivo foi salvo com valores padrão diferentes dos atuais${data}. Os campos que ele não traz usam os padrões de ${DATA_PADROES}.`
    );
  }
  const fonte =
    obj.premissas && typeof obj.premissas === 'object' && !Array.isArray(obj.premissas)
      ? (obj.premissas as Record<string, unknown>)
      : obj;

  const temChaveConhecida = Object.keys(PADROES_CORE_ONE).some((k) =>
    Object.prototype.hasOwnProperty.call(fonte, k)
  );
  if (!temChaveConhecida) {
    throw new Error('Este arquivo não contém premissas reconhecidas da Core One.');
  }

  const { premissas, restaurados, ajustados } = validarPremissasExternas(fonte);
  if (restaurados.length > 0) {
    avisos.push(
      `${restaurados.length === 1 ? '1 campo com valor inválido ou fora dos limites voltou' : `${restaurados.length} campos com valor inválido ou fora dos limites voltaram`} ao valor padrão: ${listarRotulos(restaurados)}.`
    );
  }
  if (ajustados.length > 0) {
    avisos.push(
      `${ajustados.length === 1 ? '1 campo foi arredondado' : `${ajustados.length} campos foram arredondados`} para número inteiro: ${listarRotulos(ajustados)}.`
    );
  }

  return {
    nome:
      typeof obj.nome === 'string' && obj.nome.trim()
        ? obj.nome.trim().slice(0, 80)
        : 'Cenário importado',
    premissas,
    avisos,
  };
}
