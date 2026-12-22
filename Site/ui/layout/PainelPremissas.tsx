import React, { useMemo, useState } from 'react';
import { Bookmark, RotateCcw, Search, Sliders, Trash2, X } from 'lucide-react';
import { PRESETS_RAPIDOS } from '../../cenarios/comparador';
import { PADROES_CORE_ONE } from '../../dados/padroesCoreOne';
import { extrairOverrides, GRUPOS_PREMISSAS } from '../../dados/schemaPremissas';
import type { CenarioSalvo, ChavePremissa, Premissas, ResultadoCompleto } from '../../dados/tipos';
import { CampoPremissaUI } from './CampoNumerico';
import { ResumoParcelamentoPainel } from './ResumoParcelamento';
import { resumirParcelamentoEquip, resumirParcelamentoLuvas } from '../../motor/capexFinanciamento';
import { brl2, num } from '../formatadores';

interface Props {
  premissas: Premissas;
  resultado: ResultadoCompleto;
  cenariosSalvos: CenarioSalvo[];
  abertaMobile: boolean;
  onFecharMobile: () => void;
  onAlterarCampo: (chave: ChavePremissa, valor: number | string | boolean) => void;
  onAplicarLote: (mudancas: Partial<Premissas>, rotulo: string) => void;
  onSalvarCenario: (nome: string) => void;
  onCarregarCenario: (c: CenarioSalvo) => void;
  onExcluirCenario: (id: string) => void;
  onRestaurarTudo: () => void;
}

export const PainelPremissas: React.FC<Props> = ({
  premissas,
  resultado,
  cenariosSalvos,
  abertaMobile,
  onFecharMobile,
  onAlterarCampo,
  onAplicarLote,
  onSalvarCenario,
  onCarregarCenario,
  onExcluirCenario,
  onRestaurarTudo,
}) => {
  const [modo, setModo] = useState<'essencial' | 'todas'>('essencial');
  const [busca, setBusca] = useState('');
  const [nomeNovoCenario, setNomeNovoCenario] = useState('');

  const overrides = useMemo(() => extrairOverrides(premissas), [premissas]);
  const qtdEditados = Object.keys(overrides).length;

  const gruposFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return GRUPOS_PREMISSAS.map((g) => {
      const campos = g.campos.filter((c) => {
        if (
          !q &&
          modo === 'essencial' &&
          !c.essencial &&
          !Object.prototype.hasOwnProperty.call(overrides, c.id)
        ) {
          return false;
        }
        if (!q) return true;
        return (
          c.rotulo.toLowerCase().includes(q) ||
          c.ajuda.toLowerCase().includes(q) ||
          c.fonte.toLowerCase().includes(q) ||
          g.titulo.toLowerCase().includes(q)
        );
      });
      return { ...g, campos };
    }).filter((g) => g.campos.length > 0);
  }, [busca, modo, overrides]);

  return (
    <aside className={`sidebar-col${abertaMobile ? ' mobile-aberta' : ''}`}>
      <div className="card" style={{ marginBottom: 10 }}>
        <div className="card-head" style={{ marginBottom: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Sliders size={17} color="var(--accent)" />
            <h2 style={{ fontSize: 15 }}>Dados e Premissas</h2>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            {qtdEditados > 0 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={onRestaurarTudo}
                title="Voltar todas as premissas aos valores padrão"
              >
                <RotateCcw size={13} /> Padrão ({qtdEditados})
              </button>
            )}
            {abertaMobile && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={onFecharMobile}
                aria-label="Fechar"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        <p className="card-sub" style={{ marginBottom: 10 }}>
          Todos os campos podem ser editados a qualquer momento. Os padrões seguem a pasta{' '}
          <code>Dados/</code> e as regras confirmadas.
        </p>

        <div className="seg-control" style={{ marginBottom: 8 }}>
          <button
            type="button"
            className={modo === 'essencial' ? 'on' : ''}
            onClick={() => setModo('essencial')}
          >
            Só o essencial
          </button>
          <button
            type="button"
            className={modo === 'todas' ? 'on' : ''}
            onClick={() => setModo('todas')}
          >
            Todas as premissas
          </button>
        </div>

        <div style={{ position: 'relative' }}>
          <Search
            size={14}
            style={{
              position: 'absolute',
              left: 10,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--muted)',
            }}
          />
          <input
            type="text"
            className="search-input"
            style={{ paddingLeft: 30 }}
            aria-label="Buscar campo de premissa"
            placeholder="Buscar campo (ex.: aluguel, salas, pilates)..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>
      </div>

      {/* Cenários Rápidos */}
      <details className="grp-details">
        <summary>
          <span>Testes Rápidos ("E se...")</span>
          <span className="badge badge-soc">{PRESETS_RAPIDOS.length}</span>
        </summary>
        <div style={{ padding: '0 12px 12px' }}>
          <div className="presets-wrap">
            {PRESETS_RAPIDOS.map((pr) => (
              <button
                key={pr.id}
                type="button"
                className="preset-chip"
                title={pr.descricao}
                onClick={() => onAplicarLote(pr.aplicar(premissas, resultado), pr.rotulo)}
              >
                {pr.rotulo}
              </button>
            ))}
          </div>
        </div>
      </details>

      {/* Meus Cenários Salvos */}
      <details className="grp-details">
        <summary>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Bookmark size={14} /> Meus Cenários Salvos
          </span>
          <span className="badge badge-doc">{cenariosSalvos.length}</span>
        </summary>
        <div style={{ padding: '0 12px 12px' }}>
          <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
            <input
              type="text"
              className="search-input"
              aria-label="Nome do cenário a salvar"
              placeholder="Nome do cenário atual..."
              value={nomeNovoCenario}
              onChange={(e) => setNomeNovoCenario(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && nomeNovoCenario.trim()) {
                  onSalvarCenario(nomeNovoCenario.trim());
                  setNomeNovoCenario('');
                }
              }}
            />
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                if (!nomeNovoCenario.trim()) return;
                onSalvarCenario(nomeNovoCenario.trim());
                setNomeNovoCenario('');
              }}
            >
              Salvar
            </button>
          </div>
          {cenariosSalvos.length === 0 ? (
            <p className="campo-ajuda">Nenhum cenário salvo neste navegador ainda.</p>
          ) : (
            cenariosSalvos.map((c) => (
              <div
                key={c.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  padding: '6px 0',
                  borderTop: '1px solid var(--border)',
                  fontSize: 12.5,
                }}
              >
                <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {c.nome}
                </span>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button type="button" className="btn btn-sm" onClick={() => onCarregarCenario(c)}>
                    Abrir
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onExcluirCenario(c.id)}
                    aria-label="Excluir cenário"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </details>

      {/* Grupos de Premissas */}
      {gruposFiltrados.map((grupo) => {
        const editadosNoGrupo = grupo.campos.filter((c) =>
          Object.prototype.hasOwnProperty.call(overrides, c.id)
        ).length;
        return (
          <details key={grupo.id} className="grp-details" open={busca.trim().length > 0}>
            <summary>
              <span>{grupo.titulo}</span>
              <span className={`badge ${editadosNoGrupo > 0 ? 'badge-edit' : 'badge-soc'}`}>
                {editadosNoGrupo > 0 ? `${editadosNoGrupo} edit.` : `${grupo.campos.length}`}
              </span>
            </summary>
            {grupo.id === 'imovel' && (
              <div
                style={{
                  padding: '6px 13px',
                  fontSize: 11.5,
                  color: 'var(--muted)',
                  borderTop: '1px solid var(--border)',
                  background: 'var(--surface-2)',
                }}
              >
                Área total:{' '}
                <strong>{num(premissas.areaTerreo + premissas.areaPavSuperior)} m²</strong> ·
                Aluguel/m²: <strong className="tabular">{brl2(resultado.aluguelPorM2)}/m²</strong>
              </div>
            )}
            {grupo.campos.map((campo) => (
              <React.Fragment key={campo.id}>
                <CampoPremissaUI
                  campo={campo}
                  valor={premissas[campo.id]}
                  valorPadrao={PADROES_CORE_ONE[campo.id]}
                  onChange={(novo) => onAlterarCampo(campo.id, novo)}
                />
                {campo.id === 'luvasInicioParcelas' && (
                  <ResumoParcelamentoPainel
                    titulo="Parcelamento das luvas"
                    resumo={resumirParcelamentoLuvas(premissas, resultado.capex)}
                    dicaInativo="Para parcelar, informe o nº de parcelas."
                  />
                )}
                {campo.id ===
                  (premissas.modeloEquipamentos === 'leasing'
                    ? 'leasingVrgPct'
                    : 'financPrazoMeses') && (
                  <ResumoParcelamentoPainel
                    titulo="Parcelamento dos equipamentos"
                    resumo={resumirParcelamentoEquip(premissas, resultado.capex)}
                    dicaInativo='Para parcelar, escolha "Parcelado / Financiado (CDC)" ou "Locação / Leasing" em Forma de compra.'
                  />
                )}
              </React.Fragment>
            ))}
          </details>
        );
      })}
    </aside>
  );
};
