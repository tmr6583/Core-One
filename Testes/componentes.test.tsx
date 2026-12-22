// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { gerarVeredito } from '../Site/cenarios/geradorTendencias';
import { simularProjeto } from '../Site/motor';
import { App } from '../Site/ui/App';
import { DEFINICAO_PONTO_EQUILIBRIO } from '../Site/ui/formatadores';
import { CartaoGrafico } from '../Site/ui/graficos/CartaoGrafico';
import { BlocoExecutivo } from '../Site/ui/resumo/BlocoExecutivo';
import { PREMISSAS_REFERENCIA } from './fixtures/premissasReferencia';

/**
 * Testes de componentes (jsdom): conferem que números e rótulos exibidos batem com o motor
 * e que a navegação acessível funciona. Usam a base congelada, não os padrões vigentes.
 */
beforeAll(() => {
  // Recharts (ResponsiveContainer) e o layout usam APIs que o jsdom não implementa.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  window.matchMedia ??= ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  window.scrollTo = () => {};
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('BlocoExecutivo', () => {
  it('mostra o ponto de equilíbrio do motor e a definição única', () => {
    const res = simularProjeto(PREMISSAS_REFERENCIA);
    render(
      <BlocoExecutivo resultado={res} veredito={gerarVeredito(res)} onAplicarLote={() => {}} />
    );
    expect(screen.getAllByText(new RegExp(`${res.pontoEquilibrioAlunos}`)).length).toBeGreaterThan(
      0
    );
    const textoPagina = document.body.textContent ?? '';
    expect(
      textoPagina.includes(DEFINICAO_PONTO_EQUILIBRIO) ||
        document.body.innerHTML.includes(DEFINICAO_PONTO_EQUILIBRIO)
    ).toBe(true);
  });

  it('não exibe "Equip. R$ 0" quando a parcela de equipamento é zero no mês maduro', () => {
    const res = simularProjeto({ ...PREMISSAS_REFERENCIA, modeloEquipamentos: 'avista' });
    render(
      <BlocoExecutivo resultado={res} veredito={gerarVeredito(res)} onAplicarLote={() => {}} />
    );
    expect(document.body.textContent).not.toMatch(/Equip\. R\$\s?0[,.]?0*\s/);
  });

  it('explica a TIR quando ela não existe (empréstimo maior que a abertura)', () => {
    const res = simularProjeto({ ...PREMISSAS_REFERENCIA, emprestimoValor: 2_000_000 });
    expect(res.observacaoTirSocios).toBeTruthy();
    render(
      <BlocoExecutivo resultado={res} veredito={gerarVeredito(res)} onAplicarLote={() => {}} />
    );
    expect(document.body.innerHTML).toContain(res.observacaoTirSocios!.slice(0, 40));
  });
});

describe('CartaoGrafico', () => {
  it('expõe o gráfico como figura nomeada e o "Como ler" com aria-expanded', () => {
    render(
      <CartaoGrafico
        titulo="Gráfico de teste"
        subtitulo="Subtítulo"
        resumo="Resumo para leitor de tela"
        guia={{ responde: 'a', comoLer: 'b', investidorObserva: 'c' }}
      >
        <p>Tabela interna acessível</p>
      </CartaoGrafico>
    );
    const figura = screen.getByRole('figure', { name: /Gráfico de teste/ });
    expect(within(figura).getByText('Tabela interna acessível')).toBeTruthy();
    const botao = screen.getByRole('button', { name: /Como ler/ });
    expect(botao.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(botao);
    expect(botao.getAttribute('aria-expanded')).toBe('true');
  });
});

describe('App: abas acessíveis', () => {
  it('navega entre abas com as setas e mantém tabIndex roving', () => {
    render(<App />);
    const abas = screen.getAllByRole('tab');
    expect(abas.length).toBeGreaterThan(1);
    const ativa = abas.find((a) => a.getAttribute('aria-selected') === 'true')!;
    expect(ativa.tabIndex).toBe(0);
    expect(abas.filter((a) => a.tabIndex === 0)).toHaveLength(1);
    fireEvent.keyDown(ativa, { key: 'ArrowRight' });
    const depois = screen.getAllByRole('tab');
    const novaAtiva = depois.find((a) => a.getAttribute('aria-selected') === 'true')!;
    expect(novaAtiva.id).not.toBe(ativa.id);
    const painel = screen.getByRole('tabpanel');
    expect(painel.getAttribute('aria-labelledby')).toBe(novaAtiva.id);
  });

  it('campos de busca e nome do cenário têm nome acessível', () => {
    render(<App />);
    const caixas = screen.getAllByRole('textbox');
    for (const c of caixas) {
      const nome = c.getAttribute('aria-label') ?? c.getAttribute('aria-labelledby') ?? c.id;
      expect(nome).toBeTruthy();
    }
  });
});
