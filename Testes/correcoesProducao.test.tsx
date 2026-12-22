// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { gerarVeredito } from '../Site/cenarios/geradorTendencias';
import {
  codificarOverridesUrl,
  decodificarOverridesUrl,
  lerArquivoCenarioJson,
  lerTextoArquivoCenario,
  montarArquivoCenarioJson,
} from '../Site/cenarios/persistencia';
import { PADROES_CORE_ONE } from '../Site/dados/padroesCoreOne';
import {
  campoUsaMilhar,
  formatarNumeroCampo,
  interpretarNumeroCampo,
  MAPA_CAMPOS,
  validarPremissasExternas,
} from '../Site/dados/schemaPremissas';
import type { Premissas } from '../Site/dados/tipos';
import { simularProjeto } from '../Site/motor';
import { AbasConteudo } from '../Site/ui/abas/AbasConteudo';
import { descreverParcelaEquipamentos, notaRetornoSocios } from '../Site/ui/formatadores';
import { CampoPremissaUI } from '../Site/ui/layout/CampoNumerico';
import { ApendiceRelatorio } from '../Site/ui/relatorio/RelatorioPdf';
import { BlocoExecutivo } from '../Site/ui/resumo/BlocoExecutivo';
import { PREMISSAS_REFERENCIA } from './fixtures/premissasReferencia';

/**
 * Correções da revisão em produção (v3.3.1). Usam a base congelada, não os padrões vigentes.
 */
beforeAll(() => {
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

afterEach(() => cleanup());

/** Texto da tela sem espaço não separável (o pt-BR usa "R$\u00a0"). */
const semNbsp = (t: string | null | undefined) => (t ?? '').replace(/\u00a0/g, ' ');

const aluguel = MAPA_CAMPOS.aluguelMensal;
const taxaEquip = MAPA_CAMPOS.financTaxaMensal;

describe('1. Números digitados em formato brasileiro', () => {
  it('campos em R$ leem o ponto de milhar: "17.000" é dezessete mil', () => {
    expect(campoUsaMilhar(aluguel)).toBe(true);
    expect(interpretarNumeroCampo('17.000', aluguel)).toBe(17000);
    expect(interpretarNumeroCampo('16.850', aluguel)).toBe(16850);
    expect(interpretarNumeroCampo('R$ 18.500', aluguel)).toBe(18500);
    expect(interpretarNumeroCampo('17.000,50', aluguel)).toBe(17000.5);
    expect(interpretarNumeroCampo('1.234.567', aluguel)).toBe(1234567);
    expect(interpretarNumeroCampo('16850', aluguel)).toBe(16850);
    expect(interpretarNumeroCampo('abc', aluguel)).toBeNaN();
  });

  it('taxas com casas decimais continuam lendo ponto como decimal', () => {
    expect(campoUsaMilhar(taxaEquip)).toBe(false);
    expect(interpretarNumeroCampo('1.5', taxaEquip)).toBe(1.5);
    expect(interpretarNumeroCampo('1,5', taxaEquip)).toBe(1.5);
    expect(interpretarNumeroCampo('1.950', taxaEquip)).toBe(1.95);
  });

  it('campos com limite abaixo de 1.000 não usam milhar ("6.5" continua 6,5)', () => {
    const m2 = MAPA_CAMPOS.m2MinimoPorAluno;
    expect(campoUsaMilhar(m2)).toBe(false);
    expect(interpretarNumeroCampo('6.5', m2)).toBe(6.5);
  });

  it('todo valor padrão exibido no campo volta ao mesmo número ao ser lido', () => {
    for (const campo of Object.values(MAPA_CAMPOS)) {
      if (campo.tipo !== 'numero') continue;
      for (const valor of [PADROES_CORE_ONE[campo.id] as number, campo.max ?? 0, campo.min ?? 0]) {
        const texto = formatarNumeroCampo(valor, campo);
        expect(interpretarNumeroCampo(texto, campo), `${campo.id}: "${texto}"`).toBe(valor);
      }
    }
    expect(formatarNumeroCampo(16850, aluguel)).toBe('16.850');
    expect(formatarNumeroCampo(17000.5, aluguel)).toBe('17.000,5');
    expect(formatarNumeroCampo(1.5, taxaEquip)).toBe('1,5');
  });

  it('no campo da tela, digitar "17.000" grava 17000 e mostra "17.000"', () => {
    const valores: unknown[] = [];
    const Campo = () => {
      const [valor, setValor] = useState<number | string | boolean>(16850);
      return (
        <CampoPremissaUI
          campo={aluguel}
          valor={valor}
          valorPadrao={16850}
          onChange={(v) => {
            valores.push(v);
            setValor(v);
          }}
        />
      );
    };
    render(<Campo />);
    const input = screen.getByLabelText(aluguel.rotulo) as HTMLInputElement;
    expect(input.value).toBe('16.850');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '17.000' } });
    fireEvent.blur(input);
    expect(valores.at(-1)).toBe(17000);
    expect(input.value).toBe('17.000');
  });
});

describe('2. VPL igual na tela e no PDF', () => {
  const res = simularProjeto(PREMISSAS_REFERENCIA);

  it('vplSocios é o "acima da Renda Fixa" da tela; sem empréstimo é igual ao do projeto', () => {
    expect(res.vplSocios).toBeCloseTo(res.rendaFixa.ganhoAcimaRendaFixaHoje, 6);
    expect(PREMISSAS_REFERENCIA.emprestimoValor).toBeGreaterThan(0);
    expect(Math.abs(res.vplSocios - res.vplProjeto)).toBeGreaterThan(1000);
    const semEmprestimo = simularProjeto({ ...PREMISSAS_REFERENCIA, emprestimoValor: 0 });
    expect(semEmprestimo.vplSocios).toBeCloseTo(semEmprestimo.vplProjeto, 6);
  });

  it('o apêndice do PDF mostra o VPL dos sócios e, à parte, o do projeto sem o empréstimo', () => {
    const { container } = render(<ApendiceRelatorio resultado={res} />);
    const linhas = [...container.querySelectorAll('tr')].map((tr) => tr.textContent ?? '');
    const brl = (v: number) =>
      Math.round(v).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        maximumFractionDigits: 0,
      });
    const socios = linhas.filter((l) => l.startsWith('VPL dos sócios (taxa líquida'));
    expect(socios.length).toBeGreaterThanOrEqual(1);
    expect(socios[0]).toContain(brl(res.vplSocios));
    const projeto = linhas.find((l) => l.startsWith('VPL do projeto sem o empréstimo'));
    expect(projeto).toContain(brl(res.vplProjeto));
    expect(linhas.some((l) => /^VPL \(taxa líquida/.test(l))).toBe(false);
  });
});

describe('3. Arquivo ou link com valor inválido volta ao padrão', () => {
  const arquivo = (premissas: Record<string, unknown>) => ({
    ...montarArquivoCenarioJson('Teste', PADROES_CORE_ONE),
    premissas,
  });

  it('aluguel negativo não vira aluguel zero; texto e opção inválidos voltam ao padrão e entram no aviso', () => {
    const r = lerArquivoCenarioJson(
      arquivo({
        aluguelMensal: -5,
        preco2x: 'xx',
        modeloEquipamentos: 'consorcio',
        numSalas: 2.7,
        preco3x: '450,5',
        luvas: '60.000',
      })
    );
    expect(r.premissas.aluguelMensal).toBe(PADROES_CORE_ONE.aluguelMensal);
    expect(r.premissas.preco2x).toBe(PADROES_CORE_ONE.preco2x);
    expect(r.premissas.modeloEquipamentos).toBe(PADROES_CORE_ONE.modeloEquipamentos);
    expect(r.premissas.numSalas).toBe(3);
    expect(r.premissas.preco3x).toBe(450.5);
    expect(r.premissas.luvas).toBe(60000);
    const aviso = r.avisos.join(' ');
    expect(aviso).toContain('voltaram ao valor padrão');
    expect(aviso).toContain(MAPA_CAMPOS.aluguelMensal.rotulo);
    expect(aviso).toContain(MAPA_CAMPOS.preco2x.rotulo);
    expect(aviso).toContain(MAPA_CAMPOS.modeloEquipamentos.rotulo);
    expect(aviso).toContain('arredondado');
    expect(aviso).toContain(MAPA_CAMPOS.numSalas.rotulo);
  });

  it('arquivo válido é aceito sem avisos de campo', () => {
    const r = lerArquivoCenarioJson(
      montarArquivoCenarioJson('Ok', { ...PADROES_CORE_ONE, numSocios: 2 })
    );
    expect(r.premissas.numSocios).toBe(2);
    expect(r.avisos.join(' ')).not.toMatch(/padrão:|arredondad/);
  });

  it('link com valor fora dos limites usa o padrão naquele campo', () => {
    const codigo = codificarOverridesUrl({
      ...PADROES_CORE_ONE,
      numSocios: 2,
      aluguelMensal: -5,
    } as Premissas);
    const p = decodificarOverridesUrl(codigo)!;
    expect(p.numSocios).toBe(2);
    expect(p.aluguelMensal).toBe(PADROES_CORE_ONE.aluguelMensal);
  });

  it('validarPremissasExternas separa restaurados e ajustados', () => {
    const v = validarPremissasExternas({ aluguelMensal: 1e12, numSalas: 1.4, numSocios: 3 });
    expect(v.restaurados).toEqual(['aluguelMensal']);
    expect(v.ajustados).toEqual(['numSalas']);
    expect(v.premissas.numSalas).toBe(1);
  });
});

describe('4. Arquivo que não é JSON: mensagem em português', () => {
  it('não mostra o erro técnico do navegador', () => {
    expect(() => lerTextoArquivoCenario('nao é json')).toThrow(/não é um JSON de cenário válido/);
    try {
      lerTextoArquivoCenario('{quebrado');
    } catch (e) {
      expect((e as Error).message).not.toMatch(/Unexpected|token|JSON\.parse/);
    }
  });

  it('arquivo válido em texto é lido normalmente', () => {
    const texto = JSON.stringify(montarArquivoCenarioJson('Ok', PADROES_CORE_ONE));
    expect(lerTextoArquivoCenario(texto).nome).toBe('Ok');
  });
});

describe('5. Cabeçalho no celular', () => {
  it('até 680 px o cabeçalho não é fixo e as abas grudam no topo', () => {
    const css = readFileSync(
      path.resolve(import.meta.dirname, '../Site/ui/estilos/tema.css'),
      'utf8'
    );
    const blocos = [...css.matchAll(/@media \(max-width: 680px\) \{([\s\S]*?)\n\}/g)].map(
      (m) => m[1] ?? ''
    );
    expect(blocos.some((b) => /\.topbar \{\s*position: static;/.test(b))).toBe(true);
    const posTabsBase = css.indexOf('.tabs-bar {');
    const posTabsCelular = css.search(/@media \(max-width: 680px\) \{\s*\.tabs-bar \{\s*top: 0;/);
    expect(posTabsCelular).toBeGreaterThan(posTabsBase);
  });
});

describe('6. Textos', () => {
  it('parcela dos aparelhos no comparativo mostra prazo e quitação, não "R$ 0"', () => {
    const res = simularProjeto(PREMISSAS_REFERENCIA);
    expect(semNbsp(descreverParcelaEquipamentos(res))).toBe(
      '6x de R$ 18.062 (M3 a M8) · quitado antes da maturidade'
    );
    const avista = simularProjeto({ ...PREMISSAS_REFERENCIA, modeloEquipamentos: 'avista' });
    expect(descreverParcelaEquipamentos(avista)).toBe('—');
    const leasing = simularProjeto({ ...PREMISSAS_REFERENCIA, modeloEquipamentos: 'leasing' });
    expect(semNbsp(descreverParcelaEquipamentos(leasing))).toMatch(
      /^36x de R\$ 5\.200 \(M3 a M38\)$/
    );
  });

  it('nota de venda/caução só aparece quando existe, sem parênteses dentro de parênteses', () => {
    expect(notaRetornoSocios(0, 0)).toBeNull();
    expect(notaRetornoSocios(100, 0)).toBe('inclui a venda do negócio no último mês');
    expect(notaRetornoSocios(0, 100)).toBe('inclui a devolução da caução no último mês');
    const res = simularProjeto(PREMISSAS_REFERENCIA);
    render(
      <BlocoExecutivo resultado={res} veredito={gerarVeredito(res)} onAplicarLote={() => {}} />
    );
    expect(document.body.textContent).not.toMatch(/se informada|caução/);
    cleanup();
    const comCaucao = simularProjeto({ ...PREMISSAS_REFERENCIA, caucaoMeses: 3 });
    render(
      <BlocoExecutivo
        resultado={comCaucao}
        veredito={gerarVeredito(comCaucao)}
        onAplicarLote={() => {}}
      />
    );
    expect(document.body.textContent).toContain('inclui a devolução da caução no último mês');
    expect(document.body.textContent).not.toMatch(/\([^()]*\([^()]*\)[^()]*\)/);
  });

  it('DRE separa o Simples do estúdio e das salas; comparativo sem coluna "R$ 0"', () => {
    const res = simularProjeto(PREMISSAS_REFERENCIA);
    const brl = (v: number) =>
      Math.round(v).toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        maximumFractionDigits: 0,
      });
    render(<AbasConteudo aba="operacao" resultado={res} tendencias={[]} />);
    const texto = document.body.textContent ?? '';
    expect(texto).toContain(
      `estúdio ${brl(res.regime.impostoStudio)} + salas ${brl(res.regime.sublocacao.impostoSalas)}`
    );
    expect(texto).not.toContain('Simples Nacional (Estúdio');
    cleanup();
    render(<AbasConteudo aba="investimento" resultado={res} tendencias={[]} />);
    const inv = semNbsp(document.body.textContent);
    expect(inv).toContain('Parcelas dos aparelhos');
    expect(inv).toContain('6x de R$ 18.062 (M3 a M8) · quitado antes da maturidade');
  });
});
