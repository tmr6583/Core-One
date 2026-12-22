/**
 * Metragem do imóvel (fonte única para o site): espelha `Metragem.md`.
 * Base: Planta Executiva R0, Prancha 01 (25/11/2026). Valores de projeto — CARECEM DE CONFIRMAÇÃO
 * (matrícula, IPTU, conferência das cotas pelo arquiteto e enquadramento na SUBVISA-RJ).
 */

import { PADROES_CORE_ONE } from './padroesCoreOne';

export type CategoriaAmbiente = 'treino' | 'pilates' | 'saude' | 'coletiva' | 'apoio' | 'circulacao';

/** Situação do ambiente em relação à zona tracejada "CONFERIR" da planta. */
export type SituacaoConferir = 'fora' | 'parcial' | 'dentro';

export interface Ambiente {
  nome: string;
  area: number;
  /** true quando a área é aproximada (~) na planta. */
  aproximada?: boolean;
  categoria: CategoriaAmbiente;
  conferir: SituacaoConferir;
}

export interface Andar {
  id: 'terreo' | 'superior';
  nome: string;
  subtitulo: string;
  areaTotal: number;
  /** Valor padrão da reforma do andar (mesma fonte das premissas: PADROES_CORE_ONE). */
  obraEstimada: number;
  ambientes: Ambiente[];
  /** Observação curta exibida abaixo da tabela do andar. */
  aviso: string;
}

export const METRAGEM_BASE = {
  endereco: 'Rua Real Grandeza, 190 — Lojas A e B, Botafogo, Rio de Janeiro/RJ',
  base: 'Planta Executiva R0 (25/11/2026)',
};

export const ANDARES: Andar[] = [
  {
    id: 'terreo',
    nome: 'Térreo',
    subtitulo: 'Lojas 1 + 2',
    areaTotal: 114,
    obraEstimada: PADROES_CORE_ONE.obraTerreo,
    ambientes: [
      { nome: 'Salão de musculação, cardio e funcional', area: 73, aproximada: true, categoria: 'treino', conferir: 'parcial' },
      { nome: 'Sala de Pilates (envidraçada)', area: 20, aproximada: true, categoria: 'pilates', conferir: 'dentro' },
      { nome: 'Banheiros (WC, masculino e feminino)', area: 8.9, categoria: 'apoio', conferir: 'fora' },
      { nome: 'Escada, recepção e circulação', area: 12.1, aproximada: true, categoria: 'circulacao', conferir: 'fora' },
    ],
    aviso: 'Pelas cotas (3,45 × 5,40 m), o Pilates tem cerca de 18,6 m², e não os 20 m² indicados.',
  },
  {
    id: 'superior',
    nome: '1º Pavimento',
    subtitulo: 'acima do térreo',
    areaTotal: 90,
    obraEstimada: PADROES_CORE_ONE.obraPavSuperior,
    ambientes: [
      { nome: 'Sala 1', area: 6.2, categoria: 'saude', conferir: 'fora' },
      { nome: 'Sala 2', area: 5.15, categoria: 'saude', conferir: 'fora' },
      { nome: 'Sala 3', area: 4.9, categoria: 'saude', conferir: 'fora' },
      { nome: 'Sala 4', area: 5.0, categoria: 'saude', conferir: 'fora' },
      { nome: 'Sala 5', area: 8.35, categoria: 'saude', conferir: 'parcial' },
      { nome: 'Sala 6', area: 5.25, categoria: 'saude', conferir: 'parcial' },
      { nome: 'Aula coletiva', area: 21.5, categoria: 'coletiva', conferir: 'dentro' },
      { nome: 'Depósito (com escada helicoidal)', area: 5.8, categoria: 'apoio', conferir: 'dentro' },
      { nome: 'Copa', area: 5.0, categoria: 'apoio', conferir: 'fora' },
      { nome: 'Água/café, circulação e escada', area: 22.85, aproximada: true, categoria: 'circulacao', conferir: 'fora' },
    ],
    aviso: 'Salas 1 a 4 (fora da zona CONFERIR) somam 21,25 m²: faltam 8,75 m² para 4 salas de 7,5 m².',
  },
];

/** Soma das salas 1 a 4 do 1º pavimento (fora da zona CONFERIR) na Planta R0. */
export const AREA_SALAS_1_A_4_PLANTA_R0 = 21.25;

export interface SalaProposta {
  sala: string;
  largura: number;
  comprimento: number;
}

export const PROPOSTA_4_SALAS: SalaProposta[] = [
  { sala: 'A', largura: 2.55, comprimento: 3.0 },
  { sala: 'B', largura: 1.98, comprimento: 3.8 },
  { sala: 'C', largura: 2.5, comprimento: 3.0 },
  { sala: 'D', largura: 2.5, comprimento: 3.0 },
];

export const NOTAS_PROPOSTA = [
  'Cada sala: maca, armário pequeno e pia. A Sala B tem 1,98 m de largura: confirmar a largura mínima com a SUBVISA-RJ.',
  'Medidas lidas das plantas cotadas (erro de cerca de ±0,2 m). Paredes, portas e escada precisam ser desenhadas pelo arquiteto.',
];

export interface Pendencia {
  titulo: string;
  texto: string;
}

export const PENDENCIAS_METRAGEM: Pendencia[] = [
  { titulo: 'Zona CONFERIR', texto: 'validar a parte sobre a Loja 2 com o contrato e a matrícula.' },
  { titulo: 'Áreas do imóvel', texto: '114 m² e 90 m² são de projeto; confirmar na matrícula e no IPTU.' },
  { titulo: 'Cotas do 1º pavimento', texto: 'algumas medidas não batem com as áreas indicadas (ver abaixo).' },
  { titulo: 'Salas de saúde', texto: 'confirmar com a SUBVISA-RJ se 7,5 m² vale para fisioterapia e massoterapia.' },
  { titulo: 'Academia', texto: '~93 m² úteis para 14 alunos; mínimo de 84 m² (6 m²/aluno). Depende das áreas confirmadas.' },
];

export interface CotaDivergente {
  ambiente: string;
  cotas: string;
  areaPelasCotas: number;
  areaIndicada: number;
}

export const COTAS_DIVERGENTES: CotaDivergente[] = [
  { ambiente: 'Sala 2', cotas: '1,65 × 3,93 m', areaPelasCotas: 6.48, areaIndicada: 5.15 },
  { ambiente: 'Sala 3', cotas: '1,53 × 2,83 m', areaPelasCotas: 4.33, areaIndicada: 4.9 },
  { ambiente: 'Sala 4', cotas: '2,25 × 2,44 m', areaPelasCotas: 5.49, areaIndicada: 5.0 },
  { ambiente: 'Sala 6', cotas: '2,36 × 2,71 m', areaPelasCotas: 6.4, areaIndicada: 5.25 },
  { ambiente: 'Copa', cotas: '1,82 × 3,31 m', areaPelasCotas: 6.02, areaIndicada: 5.0 },
];
