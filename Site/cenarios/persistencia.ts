import { DATA_PADROES, HASH_PADROES, PADROES_CORE_ONE, SCHEMA_VERSION, VERSAO_APP } from '../dados/padroesCoreOne';
import { extrairOverrides, normalizarPremissas } from '../dados/schemaPremissas';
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
    const overrides = parsed?.overrides && typeof parsed.overrides === 'object' ? parsed.overrides : {};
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
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as { o?: Record<string, unknown> };
    if (!parsed || typeof parsed !== 'object' || !parsed.o || typeof parsed.o !== 'object') {
      return null;
    }
    return normalizarPremissas({ ...PADROES_CORE_ONE, ...parsed.o });
  } catch {
    return null;
  }
}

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
    app: 'Core One — Inteligência Financeira',
    versaoApp: VERSAO_APP,
    schemaVersion: SCHEMA_VERSION,
    padroesData: DATA_PADROES,
    padroesHash: HASH_PADROES,
    nome: nome.trim() || 'Cenário Core One',
    dataIso: new Date().toISOString(),
    premissas: { ...premissas },
  };
}

export function lerArquivoCenarioJson(raw: unknown): { nome: string; premissas: Premissas } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Arquivo JSON inválido.');
  }
  const obj = raw as Record<string, unknown>;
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

  return {
    nome:
      typeof obj.nome === 'string' && obj.nome.trim()
        ? obj.nome.trim().slice(0, 80)
        : 'Cenário importado',
    premissas: normalizarPremissas(fonte),
  };
}
