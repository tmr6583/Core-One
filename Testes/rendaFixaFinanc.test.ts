import { describe, expect, it } from 'vitest';
import {
  codificarOverridesUrl,
  decodificarOverridesUrl,
  lerArquivoCenarioJson,
  montarArquivoCenarioJson,
} from '../Site/cenarios/persistencia';
import { PREMISSAS_REFERENCIA } from './fixtures/premissasReferencia';
import { calcularPMT, calcularSaldoDevedorPrice } from '../Site/motor/capexFinanciamento';
import { aliquotaIrRegressivoMeses, calcularTIRAnual, calcularVPL } from '../Site/motor/rendaFixa';
import { simularProjeto } from '../Site/motor';

describe('Renda Fixa, Financiamentos, TIR e Persistência', () => {
  it('tabela regressiva de IR respeita os degraus de 180/360/720 dias', () => {
    expect(aliquotaIrRegressivoMeses(5)).toBe(0.225);
    expect(aliquotaIrRegressivoMeses(6)).toBe(0.2);
    expect(aliquotaIrRegressivoMeses(11)).toBe(0.2);
    expect(aliquotaIrRegressivoMeses(12)).toBe(0.175);
    expect(aliquotaIrRegressivoMeses(23)).toBe(0.175);
    expect(aliquotaIrRegressivoMeses(24)).toBe(0.15);
    expect(aliquotaIrRegressivoMeses(60)).toBe(0.15);
  });

  it('TIR zera o VPL na taxa encontrada e retorna null quando não há retorno', () => {
    const fluxo = [-100000, ...Array(24).fill(6000)];
    const tir = calcularTIRAnual(fluxo);
    expect(tir).not.toBeNull();
    expect(Math.abs(calcularVPL(fluxo, tir! * 100))).toBeLessThan(0.5);

    expect(calcularTIRAnual([-1000, -100, -100])).toBeNull();
    expect(calcularTIRAnual([1000, 100, 100])).toBeNull();
  });

  it('financiamento CDC quita no prazo e desconta saldo devedor quando horizonte é menor', () => {
    const pmt = calcularPMT(100000, 0.02, 36);
    expect(pmt).toBeCloseTo(3923.285, 2);
    expect(calcularSaldoDevedorPrice(100000, 0.02, 36, 36)).toBe(0);
    expect(calcularSaldoDevedorPrice(100000, 0.02, 36, 0)).toBeCloseTo(100000, 2);

    const curto = simularProjeto({
      ...PREMISSAS_REFERENCIA,
      modeloEquipamentos: 'financiado',
      financPrazoMeses: 48,
      horizonteMeses: 24,
    });
    expect(curto.dividasFinaisEmAberto).toBeGreaterThan(20000);

    const longo = simularProjeto({
      ...PREMISSAS_REFERENCIA,
      modeloEquipamentos: 'financiado',
      financPrazoMeses: 24,
      horizonteMeses: 60,
    });
    expect(longo.dividasFinaisEmAberto).toBe(0);
    expect(longo.regime.resultadoCaixaPosQuitacao).toBeGreaterThan(
      longo.regime.retiradaTotalSociosMensal
    );

    // CDC bancário (taxa > 0) incide sobre o preço à vista; parcelamento sem juros (taxa = 0) usa preço a prazo
    const cdcComJuros = simularProjeto({
      ...PREMISSAS_REFERENCIA,
      modeloEquipamentos: 'financiado',
      financTaxaMensal: 1.95,
      equipMusculacaoAvista: 74527.2,
      equipMusculacaoPrazo: 84690,
    });
    const parcSemJuros = simularProjeto({
      ...PREMISSAS_REFERENCIA,
      modeloEquipamentos: 'financiado',
      financTaxaMensal: 0,
      equipMusculacaoAvista: 74527.2,
      equipMusculacaoPrazo: 84690,
    });
    expect(cdcComJuros.capex.equipamentosTotalLista).toBeLessThan(
      parcSemJuros.capex.equipamentosTotalLista
    );
  });

  it('codificação e decodificação de link compartilhável (#c=...) preserva overrides exatamente', () => {
    const custom = {
      ...PREMISSAS_REFERENCIA,
      aluguelMensal: 19500,
      numSalas: 6,
      proLaboreSocios: 12000,
    };
    const codigo = codificarOverridesUrl(custom);
    expect(codigo.length).toBeGreaterThan(10);
    const restaurado = decodificarOverridesUrl(codigo);
    expect(restaurado).toEqual(custom);
    expect(decodificarOverridesUrl('invalido!!!')).toBeNull();
  });

  it('exportação e importação JSON valida e recusa arquivos corrompidos', () => {
    const custom = { ...PREMISSAS_REFERENCIA, numSalas: 0, preco2x: 410 };
    const arq = montarArquivoCenarioJson('Sem Salas', custom);
    const lido = lerArquivoCenarioJson(JSON.parse(JSON.stringify(arq)));
    expect(lido.nome).toBe('Sem Salas');
    expect(lido.premissas.numSalas).toBe(0);
    expect(lido.premissas.preco2x).toBe(410);

    expect(() => lerArquivoCenarioJson({})).toThrow();
    expect(() => lerArquivoCenarioJson({ foo: 'bar' })).toThrow();
    expect(() => lerArquivoCenarioJson(null)).toThrow();
  });
});
