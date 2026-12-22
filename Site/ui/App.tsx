import React, {
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import {
  BarChart3,
  BookOpen,
  Download,
  GitCompare,
  Landmark,
  LayoutDashboard,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  Ruler,
  Share2,
  Sliders,
  Sun,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { gerarTendenciasResumidas, gerarVeredito } from '../cenarios/geradorTendencias';
import {
  carregarCenariosSalvos,
  carregarEstadoLocal,
  carregarTemaLocal,
  codificarOverridesUrl,
  decodificarOverridesUrl,
  lerTextoArquivoCenario,
  montarArquivoCenarioJson,
  salvarCenariosSalvos,
  salvarEstadoLocal,
  salvarTemaLocal,
} from '../cenarios/persistencia';
import { DATA_PADROES, HASH_PADROES, PADROES_CORE_ONE, VERSAO_APP } from '../dados/padroesCoreOne';
import { extrairOverrides, normalizarPremissas } from '../dados/schemaPremissas';
import type { CenarioSalvo, ChavePremissa, Premissas } from '../dados/tipos';
import { simularProjeto } from '../motor';
import { AbasConteudo, type IdAba } from './abas/AbasConteudo';
import { PainelPremissas } from './layout/PainelPremissas';
import { PaginaPlanta } from './planta/PaginaPlanta';
import { ApendiceRelatorio, CapaRelatorio } from './relatorio/RelatorioPdf';
import { BlocoExecutivo } from './resumo/BlocoExecutivo';

const ABAS: Array<{ id: IdAba; rotulo: string; icone: React.FC<{ size?: number }> }> = [
  { id: 'visao', rotulo: 'Visão Geral & Tendências', icone: LayoutDashboard },
  { id: 'operacao', rotulo: 'Operação & Receitas', icone: BarChart3 },
  { id: 'investimento', rotulo: 'Investimento & Retorno', icone: Landmark },
  { id: 'cenarios', rotulo: 'Cenários & Riscos', icone: GitCompare },
  { id: 'fontes', rotulo: 'Fontes & Glossário', icone: BookOpen },
];

export const App: React.FC = () => {
  const [premissas, setPremissas] = useState<Premissas>(() => {
    // 1) Verifica se veio link compartilhado (#c=...)
    const hash = window.location.hash;
    const match = /[#&?]c=([A-Za-z0-9_-]+)/.exec(hash);
    if (match?.[1]) {
      const doLink = decodificarOverridesUrl(match[1]);
      if (doLink) return normalizarPremissas(doLink);
    }
    // 2) Caso contrário, carrega overrides salvos no navegador
    return normalizarPremissas(carregarEstadoLocal().premissas);
  });

  const [tema, setTema] = useState<'claro' | 'escuro'>(() => carregarTemaLocal());
  const [abaAtiva, setAbaAtiva] = useState<IdAba>('visao');
  const [sidebarAberta, setSidebarAberta] = useState(true);
  const [mobileDrawerAberta, setMobileDrawerAberta] = useState(false);
  const [cenariosSalvos, setCenariosSalvos] = useState<CenarioSalvo[]>(() =>
    carregarCenariosSalvos()
  );
  const [toast, setToast] = useState<{ msg: string; desfazer?: () => void } | null>(null);
  // `?pdf=1` abre direto em modo relatório (usado para testes automatizados de exportação)
  const [imprimindo, setImprimindo] = useState(() =>
    new URLSearchParams(window.location.search).has('pdf')
  );

  const [vendoPlanta, setVendoPlanta] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<number | null>(null);
  const topoRef = useRef<HTMLElement>(null);

  // Altura real do cabeçalho em --altura-topo: as abas e o painel fixos ficam logo abaixo dele
  // mesmo quando os botões quebram em duas linhas (tablet). No celular o cabeçalho não é fixo.
  useEffect(() => {
    const topo = topoRef.current;
    if (!topo) return;
    const aplicar = () =>
      document.documentElement.style.setProperty(
        '--altura-topo',
        `${Math.ceil(topo.getBoundingClientRect().height)}px`
      );
    aplicar();
    if (typeof ResizeObserver === 'undefined') return;
    const observador = new ResizeObserver(aplicar);
    observador.observe(topo);
    return () => observador.disconnect();
  }, []);

  // Recálculo diferido garante digitação sem nenhum atraso no cursor
  const premissasDiferidas = useDeferredValue(premissas);
  const resultado = useMemo(() => simularProjeto(premissasDiferidas), [premissasDiferidas]);
  const veredito = useMemo(() => gerarVeredito(resultado), [resultado]);
  const tendencias = useMemo(() => gerarTendenciasResumidas(resultado), [resultado]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', tema);
    salvarTemaLocal(tema);
  }, [tema]);

  useEffect(() => {
    salvarEstadoLocal(premissas);
  }, [premissas]);

  // Em modo relatório, a tela assume a largura útil da folha A4 (718 px) antes de imprimir:
  // assim os gráficos (Recharts) são medidos já no tamanho do PDF e nada sai cortado ou reduzido.
  useLayoutEffect(() => {
    document.documentElement.classList.toggle('modo-impressao', imprimindo);
  }, [imprimindo]);

  useEffect(() => {
    const tituloOriginal = document.title;
    // Ctrl+P direto também gera o relatório completo (todas as seções + apêndice)
    const onBeforePrint = () => {
      document.title = `Core One — Relatório de Viabilidade v${VERSAO_APP}`;
      flushSync(() => {
        setVendoPlanta(false);
        setImprimindo(true);
      });
    };
    const onAfterPrint = () => {
      document.title = tituloOriginal;
      setImprimindo(false);
    };
    // Ctrl+P / Cmd+P segue o mesmo caminho do botão "Exportar PDF": monta o relatório na
    // largura A4, espera os gráficos se redimensionarem e só então abre a impressão.
    const onTecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVendoPlanta(false);
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        document.title = `Core One — Relatório de Viabilidade v${VERSAO_APP}`;
        setVendoPlanta(false);
        setImprimindo(true);
        window.setTimeout(() => window.print(), 450);
      }
    };
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    window.addEventListener('keydown', onTecla);
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
      window.removeEventListener('keydown', onTecla);
    };
  }, []);

  const mostrarToast = (msg: string, desfazer?: () => void) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ msg, desfazer });
    toastTimer.current = window.setTimeout(() => setToast(null), 6500);
  };

  const alterarCampo = (chave: ChavePremissa, valor: number | string | boolean) => {
    setPremissas((prev) => normalizarPremissas({ ...prev, [chave]: valor }));
  };

  const aplicarLote = (mudancas: Partial<Premissas>, rotulo: string) => {
    const anterior = { ...premissas };
    setPremissas(normalizarPremissas({ ...premissas, ...mudancas }));
    mostrarToast(`Aplicado: ${rotulo}`, () => setPremissas(anterior));
  };

  const restaurarTudo = () => {
    const anterior = { ...premissas };
    setPremissas({ ...PADROES_CORE_ONE });
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    mostrarToast('Premissas restauradas aos valores padrão oficiais.', () =>
      setPremissas(anterior)
    );
  };

  const copiarLinkCenario = async () => {
    const codigo = codificarOverridesUrl(premissas);
    const base = window.location.origin + window.location.pathname;
    const url = codigo ? `${base}#c=${codigo}` : base;
    try {
      await navigator.clipboard.writeText(url);
      mostrarToast('Link deste cenário copiado! Cole no WhatsApp para compartilhar.');
    } catch {
      window.prompt('Copie o link deste cenário:', url);
    }
  };

  const baixarJson = () => {
    const nome = window.prompt('Nome para o arquivo de cenário:', 'Core One — Cenário Atual');
    if (nome === null) return;
    const payload = montarArquivoCenarioJson(nome, premissas);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `core-one-cenario-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    mostrarToast('Arquivo de cenário baixado.');
  };

  const importarJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const arq = e.target.files?.[0];
    if (!arq) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const { nome, premissas: novas, avisos } = lerTextoArquivoCenario(String(reader.result));
        const anterior = { ...premissas };
        setPremissas(normalizarPremissas(novas));
        const textoAvisos = avisos.length > 0 ? ` Atenção: ${avisos.join(' ')}` : '';
        mostrarToast(`Cenário "${nome}" importado.${textoAvisos}`, () => setPremissas(anterior));
      } catch (err) {
        mostrarToast(
          err instanceof Error ? err.message : 'Não foi possível ler o arquivo de cenário.'
        );
      }
    };
    reader.onerror = () => mostrarToast('Não foi possível abrir o arquivo selecionado.');
    reader.readAsText(arq);
    e.target.value = '';
  };

  const salvarCenario = (nome: string) => {
    const novo: CenarioSalvo = {
      id: `${Date.now()}`,
      nome,
      dataIso: new Date().toISOString(),
      overrides: extrairOverrides(premissas),
    };
    const atualizada = [novo, ...cenariosSalvos];
    setCenariosSalvos(atualizada);
    salvarCenariosSalvos(atualizada);
    mostrarToast(`Cenário "${nome}" salvo neste navegador.`);
  };

  const carregarCenario = (c: CenarioSalvo) => {
    const anterior = { ...premissas };
    setPremissas(normalizarPremissas({ ...PADROES_CORE_ONE, ...c.overrides }));
    mostrarToast(`Cenário "${c.nome}" carregado.`, () => setPremissas(anterior));
  };

  const excluirCenario = (id: string) => {
    const atualizada = cenariosSalvos.filter((c) => c.id !== id);
    setCenariosSalvos(atualizada);
    salvarCenariosSalvos(atualizada);
  };

  const exportarPdf = () => {
    setVendoPlanta(false);
    setImprimindo(true);
    // Aguarda 1 frame para montar a folha A4 sem animações e dispara impressão vetorial nativa
    window.setTimeout(() => {
      window.print();
    }, 450);
  };

  return (
    <>
      <header className="topbar no-print" ref={topoRef}>
        <div className="topbar-inner">
          <div className="brand-box">
            <img src="./Logo.jpg" alt="Core One — Studio de Movimento" className="brand-logo" />
            <div>
              <div className="brand-title">Core One · Inteligência Financeira</div>
              <div className="brand-sub">
                Rua Real Grandeza, 190 (Lojas A + B · Botafogo/RJ) · Treino Integrado + Pilates +
                Salas
              </div>
            </div>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setSidebarAberta((v) => !v)}
              title="Mostrar ou ocultar painel de dados"
            >
              {sidebarAberta ? <PanelLeftClose size={15} /> : <PanelLeftOpen size={15} />}
              <span>{sidebarAberta ? 'Ocultar Dados' : 'Editar Dados'}</span>
            </button>
            <button type="button" className="btn btn-ghost" onClick={copiarLinkCenario}>
              <Share2 size={15} /> Copiar Link
            </button>
            <button type="button" className="btn btn-ghost" onClick={baixarJson}>
              <Download size={15} /> Baixar JSON
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} /> Abrir JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={importarJson}
            />
            <button
              type="button"
              className={`btn btn-ghost${vendoPlanta ? ' btn-ativo' : ''}`}
              onClick={() => {
                setVendoPlanta((v) => !v);
                window.scrollTo({ top: 0 });
              }}
              aria-pressed={vendoPlanta}
              title="Planta e metragem do imóvel"
            >
              <Ruler size={15} /> Planta
            </button>
            <button type="button" className="btn btn-primary" onClick={exportarPdf}>
              <Printer size={15} /> Exportar PDF
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setTema((t) => (t === 'claro' ? 'escuro' : 'claro'))}
              aria-label="Alternar tema claro e escuro"
              title="Alternar tema"
            >
              {tema === 'claro' ? <Moon size={15} /> : <Sun size={15} />}
            </button>
          </div>
        </div>
      </header>

      {/* Capa do Relatório A4 (somente impressão/PDF) */}
      <CapaRelatorio premissas={premissasDiferidas} />

      <div
        className={`drawer-backdrop${mobileDrawerAberta ? ' visivel' : ''}`}
        onClick={() => setMobileDrawerAberta(false)}
      />

      {vendoPlanta && !imprimindo && (
        <main className="planta-shell no-print">
          <PaginaPlanta onVoltar={() => setVendoPlanta(false)} />
        </main>
      )}

      <main
        className={`app-shell${!sidebarAberta ? ' sidebar-fechada' : ''}`}
        style={vendoPlanta && !imprimindo ? { display: 'none' } : undefined}
      >
        {sidebarAberta && (
          <PainelPremissas
            premissas={premissas}
            resultado={resultado}
            cenariosSalvos={cenariosSalvos}
            abertaMobile={mobileDrawerAberta}
            onFecharMobile={() => setMobileDrawerAberta(false)}
            onAlterarCampo={alterarCampo}
            onAplicarLote={aplicarLote}
            onSalvarCenario={salvarCenario}
            onCarregarCenario={carregarCenario}
            onExcluirCenario={excluirCenario}
            onRestaurarTudo={restaurarTudo}
          />
        )}

        <section className="main-col">
          <BlocoExecutivo resultado={resultado} veredito={veredito} onAplicarLote={aplicarLote} />

          <nav
            className="tabs-bar no-print"
            role="tablist"
            aria-label="Seções financeiras"
            onKeyDown={(e) => {
              const idx = ABAS.findIndex((a) => a.id === abaAtiva);
              let proximo: number | null = null;
              if (e.key === 'ArrowRight') proximo = (idx + 1) % ABAS.length;
              else if (e.key === 'ArrowLeft') proximo = (idx - 1 + ABAS.length) % ABAS.length;
              else if (e.key === 'Home') proximo = 0;
              else if (e.key === 'End') proximo = ABAS.length - 1;
              if (proximo === null) return;
              e.preventDefault();
              const alvo = ABAS[proximo]!.id;
              setAbaAtiva(alvo);
              document.getElementById(`aba-${alvo}`)?.focus();
            }}
          >
            {ABAS.map((a) => {
              const Icone = a.icone;
              const ativa = abaAtiva === a.id;
              return (
                <button
                  key={a.id}
                  id={`aba-${a.id}`}
                  type="button"
                  role="tab"
                  aria-selected={ativa}
                  aria-controls={`painel-${a.id}`}
                  tabIndex={ativa ? 0 : -1}
                  className={`tab-btn${ativa ? ' ativa' : ''}`}
                  onClick={() => setAbaAtiva(a.id)}
                >
                  <Icone size={16} />
                  <span>{a.rotulo}</span>
                </button>
              );
            })}
          </nav>

          <div role="tabpanel" id={`painel-${abaAtiva}`} aria-labelledby={`aba-${abaAtiva}`}>
            <AbasConteudo
              aba={abaAtiva}
              resultado={resultado}
              tendencias={tendencias}
              modoImpressao={imprimindo}
            />
          </div>
        </section>
      </main>

      {/* Apêndice do relatório: memória de cálculo, premissas, fluxo mensal e notas */}
      {imprimindo && <ApendiceRelatorio resultado={resultado} />}

      <button
        type="button"
        className="btn btn-primary mobile-fab no-print"
        style={vendoPlanta ? { display: 'none' } : undefined}
        onClick={() => {
          setSidebarAberta(true);
          setMobileDrawerAberta(true);
        }}
      >
        <Sliders size={16} /> Editar Premissas
      </button>

      {toast && (
        <div className="toast no-print" role="status">
          <TrendingUp size={16} color="var(--accent-bright)" />
          <span>{toast.msg}</span>
          {toast.desfazer && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                toast.desfazer?.();
                setToast(null);
              }}
            >
              Desfazer
            </button>
          )}
        </div>
      )}

      <footer className="rodape no-print">
        Core One · Simulador {VERSAO_APP} · Valores padrão de {DATA_PADROES} (código {HASH_PADROES})
        · Cálculos em precisão total; uso gerencial — validar enquadramento tributário e sanitário
        com profissionais habilitados.
      </footer>
    </>
  );
};
