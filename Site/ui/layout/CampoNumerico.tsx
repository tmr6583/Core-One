import React, { useEffect, useState } from 'react';
import type { CampoSchema, OrigemBalizador } from '../../dados/tipos';
import { ROTULO_ORIGEM } from '../formatadores';

interface Props {
  campo: CampoSchema;
  valor: number | string | boolean;
  valorPadrao: number | string | boolean;
  onChange: (novoValor: number | string | boolean) => void;
}

const BADGE_ORIGEM: Record<OrigemBalizador, { classe: string; texto: string }> = {
  documento: { classe: 'badge-doc', texto: ROTULO_ORIGEM.documento },
  socios: { classe: 'badge-soc', texto: ROTULO_ORIGEM.socios },
  pesquisa: { classe: 'badge-pesq', texto: ROTULO_ORIGEM.pesquisa },
};

function formatarNumeroEdicao(v: number): string {
  if (!Number.isFinite(v)) return '0';
  return String(v).replace('.', ',');
}

export const CampoPremissaUI: React.FC<Props> = ({ campo, valor, valorPadrao, onChange }) => {
  const editado = valor !== valorPadrao;
  const [texto, setTexto] = useState<string>(
    typeof valor === 'number' ? formatarNumeroEdicao(valor) : String(valor)
  );
  const [focado, setFocado] = useState(false);

  useEffect(() => {
    if (!focado && typeof valor === 'number') {
      setTexto(formatarNumeroEdicao(valor));
    }
  }, [valor, focado]);

  const confirmarTexto = () => {
    setFocado(false);
    const limpo = texto.trim().replace(/\s+/g, '');
    if (limpo === '') {
      const fallback = campo.min ?? 0;
      onChange(fallback);
      setTexto(formatarNumeroEdicao(fallback));
      return;
    }
    // Aceita vírgula decimal pt-BR ou ponto
    const normalizado = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo;
    const parsed = Number(normalizado);
    if (!Number.isFinite(parsed)) {
      setTexto(formatarNumeroEdicao(Number(valor)));
      return;
    }
    const min = campo.min ?? 0;
    const max = campo.max ?? 1e9;
    const clamped = Math.min(max, Math.max(min, parsed));
    const final = campo.inteiro ? Math.round(clamped) : clamped;
    onChange(final);
    setTexto(formatarNumeroEdicao(final));
  };

  const badge = BADGE_ORIGEM[campo.origem];

  return (
    <div className={`campo-box${editado ? ' editado' : ''}`}>
      <div className="campo-top">
        <label className="campo-label" htmlFor={`campo-${campo.id}`}>
          {campo.rotulo}
        </label>

        <div className="campo-input-wrap">
          {campo.tipo === 'numero' && (
            <>
              <input
                id={`campo-${campo.id}`}
                type="text"
                inputMode="decimal"
                className="campo-input tabular"
                value={texto}
                onFocus={(e) => {
                  setFocado(true);
                  e.target.select();
                }}
                onWheel={(e) => {
                  // Blindagem: rolar a página nunca altera o número acidentalmente
                  e.currentTarget.blur();
                }}
                onChange={(e) => {
                  const v = e.target.value;
                  setTexto(v);
                  const norm = v.includes(',') ? v.replace(/\./g, '').replace(',', '.') : v;
                  const n = Number(norm);
                  if (v.trim() !== '' && Number.isFinite(n)) {
                    const min = campo.min ?? 0;
                    const max = campo.max ?? 1e9;
                    const clamped = Math.min(max, Math.max(min, n));
                    onChange(campo.inteiro ? Math.round(clamped) : clamped);
                  }
                }}
                onBlur={confirmarTexto}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') confirmarTexto();
                }}
              />
              {campo.unidade && <span className="campo-unid">{campo.unidade}</span>}
            </>
          )}

          {campo.tipo === 'select' && (
            <select
              id={`campo-${campo.id}`}
              className="campo-select"
              value={String(valor)}
              onChange={(e) => onChange(e.target.value)}
            >
              {(campo.opcoes ?? []).map((op) => (
                <option key={String(op.valor)} value={String(op.valor)}>
                  {op.rotulo}
                </option>
              ))}
            </select>
          )}

          {campo.tipo === 'booleano' && (
            <select
              id={`campo-${campo.id}`}
              className="campo-select"
              style={{ width: 96 }}
              value={valor ? 'sim' : 'nao'}
              onChange={(e) => onChange(e.target.value === 'sim')}
            >
              <option value="sim">Sim</option>
              <option value="nao">Não</option>
            </select>
          )}
        </div>
      </div>

      <p className="campo-ajuda">{campo.ajuda}</p>

      <div className="campo-meta">
        <span className={`badge ${badge.classe}`} title={campo.fonte}>
          {badge.texto}
        </span>
        {editado ? (
          <button
            type="button"
            className="link-reset"
            onClick={() => onChange(valorPadrao)}
            title={`Restaurar valor padrão (${String(valorPadrao)})`}
          >
            Editado · Restaurar padrão
          </button>
        ) : (
          <span style={{ fontSize: 11, color: 'var(--muted)' }}>{campo.fonte}</span>
        )}
      </div>
    </div>
  );
};
