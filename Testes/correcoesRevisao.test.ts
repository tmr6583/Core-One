import { describe, expect, it } from 'vitest';
import { PREMISSAS_REFERENCIA } from './fixtures/premissasReferencia';
import { HASH_PADROES, SCHEMA_VERSION } from '../Site/dados/padroesCoreOne';
import {
  interpretarNumeroTexto,
  MAPA_CAMPOS,
  normalizarPremissas,
} from '../Site/dados/schemaPremissas';
import { explicarTirIndefinida, simularProjeto } from '../Site/motor';
import {
  calcularEncargosProLaborePF,
  calcularProLaboreEfetivo,
  LIMITE_FATOR_R,
  LIMITE_SIMPLES_ANUAL,
  META_MINIMA_FATOR_R,
} from '../Site/motor/impostosFatorR';
import {
  APP_ARQUIVO_CENARIO,
  codificarOverridesUrl,
  decodificarOverridesUrl,
  lerArquivoCenarioJson,
  montarArquivoCenarioJson,
} from '../Site/cenarios/persistencia';
import {
  ITERACOES_MONTE_CARLO,
  margemErro95Proporcao,
  rodarMonteCarlo,
  SEMENTE_MONTE_CARLO,
} from '../Site/cenarios/monteCarlo';
import {
  calcularTornadoSensibilidade,
  gerarCenarioExtremo,
  gerarEixoAlunos,
} from '../Site/cenarios/comparador';
import { aplicarFatoresCenario, CAMPOS_CUSTO_DESPESAS } from '../Site/cenarios/fatoresCenario';
import { ANDARES } from '../Site/dados/metragem';
import { PADROES_CORE_ONE } from '../Site/dados/padroesCoreOne';

const P = PREMISSAS_REFERENCIA;

describe('Leitura de números em texto (JSON e link)', () => {
  it('aceita ponto decimal (JSON) e o formato pt-BR', () => {
    expect(interpretarNumeroTexto('1.5')).toBe(1.5);
    expect(interpretarNumeroTexto('12.37')).toBe(12.37);
    expect(interpretarNumeroTexto('12,37')).toBe(12.37);
    expect(interpretarNumeroTexto('1.234,56')).toBe(1234.56);
    expect(interpretarNumeroTexto('1.234.567')).toBe(1234567);
    expect(interpretarNumeroTexto('R$ 16.850,00')).toBe(16850);
    expect(interpretarNumeroTexto('30%')).toBe(30);
    expect(interpretarNumeroTexto('')).toBeNaN();
    expect(interpretarNumeroTexto('1,2,3')).toBeNaN();
    expect(interpretarNumeroTexto('12.34.5')).toBeNaN();
  });

  it('normalizarPremissas não multiplica por 10 uma taxa com ponto decimal', () => {
    const n = normalizarPremissas({ financTaxaMensal: '1.5', aluguelMensal: '16.850,00' } as never);
    expect(n.financTaxaMensal).toBe(1.5);
    expect(n.aluguelMensal).toBe(16850);
  });
});

describe('Sócios e Fator R', () => {
  it('o pró-labore é dividido pelo número de sócios da premissa', () => {
    const tres = simularProjeto({ ...P, numSocios: 3 });
    const dois = simularProjeto({ ...P, numSocios: 2 });
    const pl = tres.regime.proLaboreAplicado;
    expect(tres.regime.encargosProLaboreMensal).toBeCloseTo(
      calcularEncargosProLaborePF(pl, 3, P.sociosComOutraRendaPF).totalEncargos,
      6
    );
    expect(dois.regime.encargosProLaboreMensal).toBeCloseTo(
      calcularEncargosProLaborePF(pl, 2, P.sociosComOutraRendaPF).totalEncargos,
      6
    );
    expect(tres.otimizacaoFatorR.numSociosAssumido).toBe(3);
  });

  it('a meta mínima do pró-labore dinâmico e da otimização é a mesma constante', () => {
    expect(META_MINIMA_FATOR_R).toBeGreaterThan(LIMITE_FATOR_R);
    expect(META_MINIMA_FATOR_R).toBeCloseTo(0.282, 9);
    const p = { ...P, metaFatorRPct: 28, proLaboreSocios: 0 };
    // Receita 100.000, folha CLT 0: pró-labore = 28,2% arredondado para cima em centenas
    expect(calcularProLaboreEfetivo(p, 100000, 0)).toBe(28200);
  });

  it('o alerta de teto do Simples usa a constante legal', () => {
    const r = simularProjeto({
      ...P,
      preco2x: 5000,
      preco3x: 5000,
      preco5x: 5000,
      limitarVagas: false,
    });
    const alerta = r.alertas.find((a) => a.titulo === 'Acima do teto do Simples Nacional');
    expect(alerta?.mensagem).toContain(`R$ ${LIMITE_SIMPLES_ANUAL.toLocaleString('pt-BR')}`);
  });
});

describe('TIR indefinida explicada', () => {
  it('sem desembolso, sem retorno e com várias trocas de sinal', () => {
    expect(explicarTirIndefinida([-10, 20], 0.5, 'sócios')).toBeNull();
    expect(explicarTirIndefinida([10, 5, 5], null, 'sócios')).toMatch(
      /não colocam dinheiro próprio/
    );
    expect(explicarTirIndefinida([-10, -5], null, 'projeto')).toMatch(
      /não tem nenhum retorno positivo/
    );
    expect(explicarTirIndefinida([10, -30, 25], null, 'sócios')).toMatch(/trocam de sinal/);
  });

  it('empréstimo maior que a abertura: TIR dos sócios nula e com motivo', () => {
    const r = simularProjeto({ ...P, emprestimoValor: 2_000_000 });
    expect(r.tirAnualSocios).toBeNull();
    expect(r.observacaoTirSocios).toBeTruthy();
    const base = simularProjeto(P);
    expect(base.tirAnualSocios).not.toBeNull();
    expect(base.observacaoTirSocios).toBeNull();
  });
});

describe('Importação de cenário e link', () => {
  it('arquivo exportado volta igual, sem avisos', () => {
    const arq = montarArquivoCenarioJson('Teste', { ...P, aluguelMensal: 20000 } as never);
    const lido = lerArquivoCenarioJson(JSON.parse(JSON.stringify(arq)));
    expect(lido.premissas.aluguelMensal).toBe(20000);
    expect(lido.avisos).toEqual([]);
  });

  it('recusa outro aplicativo e versão mais nova; avisa versão antiga, padrões diferentes e campos ajustados', () => {
    expect(() =>
      lerArquivoCenarioJson({ app: 'Outro app', premissas: { aluguelMensal: 1 } })
    ).toThrow(/outro aplicativo/);
    expect(() =>
      lerArquivoCenarioJson({
        app: APP_ARQUIVO_CENARIO,
        schemaVersion: SCHEMA_VERSION + 1,
        premissas: { aluguelMensal: 1 },
      })
    ).toThrow(/versão mais nova/);
    const lido = lerArquivoCenarioJson({
      app: APP_ARQUIVO_CENARIO,
      schemaVersion: SCHEMA_VERSION - 1,
      padroesHash: HASH_PADROES === 'ffffff' ? '000000' : 'ffffff',
      padroesData: '01-01-2026',
      premissas: { aluguelMensal: 20000, luvasEntradaPct: 150, modeloEquipamentos: 'xyz' },
    });
    expect(lido.avisos.join(' ')).toMatch(/versão anterior/);
    expect(lido.avisos.join(' ')).toMatch(/valores padrão diferentes/);
    // v3.3.1: valor fora dos limites volta ao padrão (não ao limite) e o aviso usa o rótulo do campo
    expect(lido.avisos.join(' ')).toContain(MAPA_CAMPOS.luvasEntradaPct.rotulo);
    expect(lido.avisos.join(' ')).toContain(MAPA_CAMPOS.modeloEquipamentos.rotulo);
    expect(lido.premissas.luvasEntradaPct).toBe(PADROES_CORE_ONE.luvasEntradaPct);
  });

  it('link: ida e volta e recusa de versão mais nova', () => {
    const codigo = codificarOverridesUrl({ ...PADROES_CORE_ONE, aluguelMensal: 20000 });
    expect(decodificarOverridesUrl(codigo)?.aluguelMensal).toBe(20000);
    const futuro = btoa(JSON.stringify({ v: SCHEMA_VERSION + 1, o: { aluguelMensal: 1 } }))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    expect(decodificarOverridesUrl(futuro)).toBeNull();
  });
});

describe('Cenários: fonte única de fatores e Monte Carlo', () => {
  it('cenário extremo, Monte Carlo e tornado escalam o mesmo conjunto de despesas (inclui outrasDespesas)', () => {
    const p = { ...P, outrasDespesas: 1000 };
    const pess = gerarCenarioExtremo(p, -1);
    for (const campo of CAMPOS_CUSTO_DESPESAS) {
      expect(pess[campo]).toBeCloseTo(p[campo] * (1 + p.varCustosPct / 100), 9);
    }
    const tornado = calcularTornadoSensibilidade(p, simularProjeto(p));
    expect(tornado.find((t) => t.id === 'outras-despesas')).toBeDefined();
    const neutro = aplicarFatoresCenario(p, {});
    expect(neutro).toEqual(p);
  });

  it('Monte Carlo padrão: mesma semente e iterações em todo lugar, com margem de erro', () => {
    const mc = rodarMonteCarlo(P);
    expect(mc.iteracoes).toBe(ITERACOES_MONTE_CARLO);
    expect(mc.semente).toBe(SEMENTE_MONTE_CARLO);
    expect(mc.margemErro95).toBeCloseTo(margemErro95Proporcao(ITERACOES_MONTE_CARLO), 12);
    expect(margemErro95Proporcao(300)).toBeCloseTo(0.0566, 3);
  });

  it('eixo de alunos dos gráficos contém o ponto de equilíbrio e o regime maduro', () => {
    const r = simularProjeto(P);
    const eixo = gerarEixoAlunos(r, true);
    expect(eixo).toContain(r.pontoEquilibrioAlunos);
    expect(eixo).toContain(Math.round(r.regime.alunosAtivos));
    expect(eixo).toContain(r.capacidade.lotacaoMaximaAlunos);
    expect([...eixo].sort((a, b) => a - b)).toEqual(eixo);
  });
});

describe('Metragem e padrões de obra', () => {
  it('a obra exibida na planta é a mesma das premissas padrão', () => {
    expect(ANDARES.find((a) => a.id === 'terreo')!.obraEstimada).toBe(PADROES_CORE_ONE.obraTerreo);
    expect(ANDARES.find((a) => a.id === 'superior')!.obraEstimada).toBe(
      PADROES_CORE_ONE.obraPavSuperior
    );
  });
});
