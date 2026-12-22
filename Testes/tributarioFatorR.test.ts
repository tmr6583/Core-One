import { describe, expect, it } from 'vitest';
import { PREMISSAS_REFERENCIA } from './fixtures/premissasReferencia';
import {
  ALIQUOTA_INSS_PRO_LABORE,
  calcularAliquotaSimplesEfetiva,
  calcularEncargosProLaborePF,
  calcularFolhaCltElegivelBase,
  calcularTributacao,
  TETO_INSS_2026,
} from '../Site/motor/impostosFatorR';
import { simularProjeto } from '../Site/motor';

describe('Simples Nacional, Fator R v2.3.0, COSIT 359/2014 e Encargos PF 2026', () => {
  it('alíquotas efetivas das tabelas Anexo III e Anexo V conferem', () => {
    expect(calcularAliquotaSimplesEfetiva(150000, 'III')).toBeCloseTo(0.06, 9);
    expect(calcularAliquotaSimplesEfetiva(150000, 'V')).toBeCloseTo(0.155, 9);
    expect(calcularAliquotaSimplesEfetiva(1_000_000, 'III')).toBeCloseTo(
      (1_000_000 * 0.16 - 35640) / 1_000_000,
      9
    );
    expect(calcularAliquotaSimplesEfetiva(1_000_000, 'V')).toBeCloseTo(
      (1_000_000 * 0.205 - 17100) / 1_000_000,
      9
    );
  });

  it('fronteira de 28% separa Anexo III de Anexo V no estúdio, mas mantém salas no Anexo III quando segregadas', () => {
    const t3 = calcularTributacao(PREMISSAS_REFERENCIA, 900_000, 0.28);
    const t5 = calcularTributacao(PREMISSAS_REFERENCIA, 900_000, 0.2799);
    expect(t3.anexo).toBe('III');
    expect(t5.anexo).toBe('V');
    expect(t5.anexoSalas).toBe('III'); // SC COSIT 359/2014 / CNAE 8211-3/00
    expect(t5.aliquotaSimples).toBeGreaterThan(t5.aliquotaSalas);
  });

  it('encargos PF 2026 respeitam isenção IRRF até R$ 5.000/sócio, teto INSS e ajuste anual DIRPF (27,5%)', () => {
    const isento = calcularEncargosProLaborePF(10_000, 2, false);
    expect(isento.inssTotal).toBeCloseTo(1100, 2);
    expect(isento.irrfTotal).toBeCloseTo(0, 2);

    const comOutraRenda = calcularEncargosProLaborePF(10_000, 2, true);
    expect(comOutraRenda.inssTotal).toBeCloseTo(1100, 2);
    expect(comOutraRenda.irrfTotal).toBeCloseTo((10_000 - 1100) * 0.275, 2);

    const alto = calcularEncargosProLaborePF(24_000, 2, false);
    const inssTetoPorSocio = TETO_INSS_2026 * ALIQUOTA_INSS_PRO_LABORE;
    expect(alto.inssTotal).toBeCloseTo(inssTetoPorSocio * 2, 2);
  });

  it('no padrão v2.3.0 (CLT 90% elegível + pró-labore dinâmico 30%), crava Anexo III em R$ 13.400 de pró-labore', () => {
    // Folha CLT bruta = 9.600 + 0 (sem horista) + 3.300 = 12.900 (limpeza terceirizada, fora do Fator R) -> 90% = 11.610
    expect(calcularFolhaCltElegivelBase(PREMISSAS_REFERENCIA)).toBeCloseTo(11610, 2);
    // Conferência feita com maturidade em 75% (RN-019), à vista e sem empréstimo.
    const res = simularProjeto({
      ...PREMISSAS_REFERENCIA,
      pctOcupacaoMadura: 75,
      modeloEquipamentos: 'avista',
      emprestimoValor: 0,
    });
    expect(res.regime.proLaboreAplicado).toBe(13400);
    expect(res.regime.anexoSimples).toBe('III');
    expect(res.regime.fatorR).toBeGreaterThanOrEqual(0.3);
    expect(res.mesesNoAnexoV).toBe(0);
    // 3 sócios: R$ 13.400 / 3 = R$ 4.467 por sócio, abaixo da isenção de IRRF de R$ 5.000 (Lei 15.270/2025)
    expect(res.regime.retiradaTotalSociosMensal).toBeCloseTo(26047.34, -1);
    // Com 2 sócios (R$ 6.700 cada), há IRRF: a retirada cai para o valor conferido antes
    const doisSocios = simularProjeto({
      ...PREMISSAS_REFERENCIA,
      numSocios: 2,
      pctOcupacaoMadura: 75,
      modeloEquipamentos: 'avista',
      emprestimoValor: 0,
    });
    expect(doisSocios.regime.retiradaTotalSociosMensal).toBeCloseTo(24758.25, -1);

    // Ativando outra renda alta na PF (DIRPF 27,5%)
    const comDirpf = simularProjeto({
      ...PREMISSAS_REFERENCIA,
      pctOcupacaoMadura: 75,
      modeloEquipamentos: 'avista',
      emprestimoValor: 0,
      sociosComOutraRendaPF: true,
    });
    expect(comDirpf.regime.retiradaTotalSociosMensal).toBeCloseTo(22767.69, -1);
  });

  it('se equipe for convertida p/ PJ sem pró-labore dinâmico, cai no Anexo V mas salas seguem no Anexo III', () => {
    const resPj = simularProjeto({
      ...PREMISSAS_REFERENCIA,
      vinculoResponsaveis: 'pj',
      vinculoLimpeza: 'pj',
      modoProLabore: 'fixo',
      proLaboreSocios: 0,
    });
    expect(resPj.regime.anexoSimples).toBe('V');
    expect(resPj.regime.anexoSalas).toBe('III');
  });

  it('modo manual ignora o Fator R e aplica a alíquota fixa informada', () => {
    const res = simularProjeto({
      ...PREMISSAS_REFERENCIA,
      modoSimples: 'manual',
      aliquotaSimplesManualPct: 10.5,
    });
    expect(res.regime.anexoSimples).toBe('manual');
    expect(res.regime.anexoSalas).toBe('manual');
    expect(res.regime.aliquotaSimplesEfetiva).toBeCloseTo(0.105, 9);
  });
});
