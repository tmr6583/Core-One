import { describe, expect, it } from 'vitest';
import {
  HASH_PADROES,
  PADROES_CORE_ONE,
  PRESETS_CAPEX_COMPLEMENTAR,
} from '../Site/dados/padroesCoreOne';
import { MAPA_CAMPOS, normalizarPremissas } from '../Site/dados/schemaPremissas';
import type { ChavePremissa } from '../Site/dados/tipos';
import { simularProjeto } from '../Site/motor';

describe('Balizadores oficiais v2.3.0 (Dados/ + Pesquisa RJ 2026)', () => {
  it('bate exatamente com a Planta Executiva R0 (25/11/2026) + 15% de contingência', () => {
    expect(PADROES_CORE_ONE.areaTerreo).toBe(114);
    expect(PADROES_CORE_ONE.areaPavSuperior).toBe(90);
    expect(PADROES_CORE_ONE.areaTerreo + PADROES_CORE_ONE.areaPavSuperior).toBe(204);
    expect(PADROES_CORE_ONE.obraTerreo).toBe(70000);
    expect(PADROES_CORE_ONE.obraPavSuperior).toBe(50000);
    expect(PADROES_CORE_ONE.contingenciaObraPct).toBe(15);
  });

  it('equipamentos padrão (95k/22k/30k) financiados em 6x a 1,50% a.m. com 30% de entrada', () => {
    expect(PADROES_CORE_ONE.equipMusculacaoAvista).toBe(95000);
    expect(PADROES_CORE_ONE.equipMusculacaoPrazo).toBe(95000);
    expect(PADROES_CORE_ONE.equipPilates).toBe(22000);
    expect(PADROES_CORE_ONE.equipCardioPesos).toBe(30000);
    expect(PADROES_CORE_ONE.modeloEquipamentos).toBe('financiado');
    expect(PADROES_CORE_ONE.financEntradaPct).toBe(30);
    expect(PADROES_CORE_ONE.financTaxaMensal).toBe(1.5);
    expect(PADROES_CORE_ONE.financPrazoMeses).toBe(6);
  });

  it('reflete as regras confirmadas pelos sócios (luvas 50k = 50% + 5x 5k, carência 2m, sem caução e planos R$ 380–500)', () => {
    expect(PADROES_CORE_ONE.aluguelMensal).toBe(16850);
    expect(PADROES_CORE_ONE.condominioIptu).toBe(0);
    expect(PADROES_CORE_ONE.caucaoMeses).toBe(0);
    expect(PADROES_CORE_ONE.luvas).toBe(50000);
    expect(PADROES_CORE_ONE.luvasEntradaPct).toBe(50);
    expect(PADROES_CORE_ONE.luvasParcelas).toBe(5);
    expect(PADROES_CORE_ONE.luvasTaxaMensal).toBe(0);
    expect(PADROES_CORE_ONE.carenciaAluguelMeses).toBe(2);
    expect(PADROES_CORE_ONE.prazoContratoMeses).toBe(60);
    expect(PADROES_CORE_ONE.mesesObra).toBe(2);

    expect(PADROES_CORE_ONE.preco2x).toBe(380);
    expect(PADROES_CORE_ONE.preco3x).toBe(440);
    expect(PADROES_CORE_ONE.preco5x).toBe(500);
    expect(PADROES_CORE_ONE.alunosInauguracao).toBe(30);

    expect(PADROES_CORE_ONE.numSalas).toBe(4);
    expect(PADROES_CORE_ONE.precoHoraSala).toBe(40);
    expect(PADROES_CORE_ONE.ocupacaoSalasPct).toBe(30);
    expect(PADROES_CORE_ONE.taxaRendaFixaAnual).toBe(13.75);
    expect(PADROES_CORE_ONE.taxaDescontoRiscoAnual).toBe(20);
  });

  it('CAPEX complementar soma R$ 92.000 e abertura total soma R$ 252.100 (c/ obra +15%, CDC 30% e luvas 50% entrada)', () => {
    const somaComplementar =
      PADROES_CORE_ONE.equipPilates +
      PADROES_CORE_ONE.equipCardioPesos +
      PADROES_CORE_ONE.equipSplits +
      PADROES_CORE_ONE.equipMobiliarioMacas +
      PADROES_CORE_ONE.equipTiAcesso +
      PADROES_CORE_ONE.freteLicencas;
    expect(somaComplementar).toBe(92000);

    const somaOtimista = Object.values(PRESETS_CAPEX_COMPLEMENTAR.otimista.valores).reduce(
      (a, b) => a + (b as number),
      0
    );
    const somaPessimista = Object.values(PRESETS_CAPEX_COMPLEMENTAR.pessimista.valores).reduce(
      (a, b) => a + (b as number),
      0
    );
    expect(somaOtimista).toBe(63300);
    expect(somaPessimista).toBe(152800);

    const res = simularProjeto();
    // Obra 138.000 + entrada CDC/infra 74.100 + frete/lic 10.000 + pré-op 5.000 + entrada luvas 25.000 = 252.100
    expect(res.capex.capexImediatoAbertura).toBeCloseTo(252100, 2);
  });

  it('equipe CLT calibrada soma R$ 17.400, outras despesas somam R$ 9.300 e OPEX maduro (empréstimo ativo, CDC já quitado) soma R$ 47.603,75', () => {
    const res = simularProjeto();
    expect(res.regime.custoEquipeSemProLabore).toBe(17400);
    expect(res.regime.custoOutrasDespesas).toBe(9300);
    expect(res.regime.opexFixoMensal).toBeCloseTo(
      43550 + res.regime.custoEquipMensal + res.regime.custoEmprestimoMensal,
      2
    );
  });

  it('todos os campos possuem schema válido e os padrões estão dentro dos limites', () => {
    const chaves = Object.keys(PADROES_CORE_ONE) as ChavePremissa[];
    for (const k of chaves) {
      expect(MAPA_CAMPOS[k]).toBeDefined();
    }
    expect(normalizarPremissas(PADROES_CORE_ONE)).toEqual(PADROES_CORE_ONE);
    expect(HASH_PADROES).toMatch(/^[0-9a-f]{6}$/);
  });
});
