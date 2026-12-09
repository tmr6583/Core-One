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
    expect(PADROES_CORE_ONE.obraTerreo).toBe(55000);
    expect(PADROES_CORE_ONE.obraPavSuperior).toBe(65000);
    expect(PADROES_CORE_ONE.contingenciaObraPct).toBe(15);
  });

  it('bate exatamente com o Orçamento MoveX Nº 996 (18/11/2026)', () => {
    expect(PADROES_CORE_ONE.equipMusculacaoAvista).toBeCloseTo(74527.2, 2);
    expect(PADROES_CORE_ONE.equipMusculacaoPrazo).toBe(84690);
    expect(PADROES_CORE_ONE.modeloEquipamentos).toBe('avista');
  });

  it('reflete as regras confirmadas pelos sócios (sem caução e planos R$ 380–500)', () => {
    expect(PADROES_CORE_ONE.aluguelMensal).toBe(16850);
    expect(PADROES_CORE_ONE.condominioIptu).toBe(0);
    expect(PADROES_CORE_ONE.caucaoMeses).toBe(0);
    expect(PADROES_CORE_ONE.luvas).toBe(70000);
    expect(PADROES_CORE_ONE.carenciaAluguelMeses).toBe(3);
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

  it('CAPEX complementar soma R$ 101.200 e abertura total soma R$ 388.727,20 (c/ obra +15% e pré-op R$ 5k, sem splits)', () => {
    const somaComplementar =
      PADROES_CORE_ONE.equipPilates +
      PADROES_CORE_ONE.equipCardioPesos +
      PADROES_CORE_ONE.equipSplits +
      PADROES_CORE_ONE.equipMobiliarioMacas +
      PADROES_CORE_ONE.equipTiAcesso +
      PADROES_CORE_ONE.freteLicencas;
    expect(somaComplementar).toBe(101200);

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
    // Obra 138.000 + MoveX 74.527,20 + Complementar 101.200 + Pré-op 5.000 + Luvas 70.000 = 388.727,20
    expect(res.capex.capexImediatoAbertura).toBeCloseTo(388727.2, 2);
  });

  it('equipe CLT calibrada soma R$ 17.400 e outras despesas + ECAD + reposição somam R$ 9.300 (OPEX R$ 43.550)', () => {
    const res = simularProjeto();
    expect(res.regime.custoEquipeSemProLabore).toBe(17400);
    expect(res.regime.custoOutrasDespesas).toBe(9300);
    expect(res.regime.opexFixoMensal).toBe(43550);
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
