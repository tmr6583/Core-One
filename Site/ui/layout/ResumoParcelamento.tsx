import React from 'react';
import type { ResumoParcelamento } from '../../motor/capexFinanciamento';
import { brl, num } from '../formatadores';

/** Caixa compacta no painel de premissas: mostra o valor final logo após os campos do parcelamento. */
export const ResumoParcelamentoPainel: React.FC<{
  titulo: string;
  resumo: ResumoParcelamento;
  dicaInativo: string;
}> = ({ titulo, resumo, dicaInativo }) => (
  <div className="resumo-parc">
    <div className="resumo-parc-tit">{titulo}</div>
    {resumo.ativo ? (
      <>
        <div className="resumo-parc-linha">
          <span>Pagamento inicial</span>
          <strong className="tabular">{brl(resumo.entrada)}</strong>
        </div>
        <div className="resumo-parc-linha">
          <span>
            {resumo.qtdParcelas}x{' '}
            {resumo.tipo === 'leasing'
              ? '(leasing)'
              : resumo.taxaMensalPct > 0
                ? `(${num(resumo.taxaMensalPct, 2)}% a.m.)`
                : '(sem juros)'}
          </span>
          <strong className="tabular">{brl(resumo.parcela)}</strong>
        </div>
        {resumo.tipo === 'leasing' ? (
          <div className="resumo-parc-linha">
            <span>Valor residual (VRG)</span>
            <strong className="tabular">{brl(resumo.valorResidual)}</strong>
          </div>
        ) : (
          <div className="resumo-parc-linha">
            <span>Juros</span>
            <strong className="tabular">{brl(resumo.juros)}</strong>
          </div>
        )}
        <div className="resumo-parc-linha resumo-parc-final">
          <span>Valor final</span>
          <strong className="tabular">{brl(resumo.valorFinal)}</strong>
        </div>
        <div className="resumo-parc-nota">
          À vista: {brl(resumo.valorAVista)} ·{' '}
          {resumo.acrescimoSobreAVista >= 0.5
            ? `${brl(resumo.acrescimoSobreAVista)} a mais`
            : resumo.acrescimoSobreAVista <= -0.5
              ? `${brl(-resumo.acrescimoSobreAVista)} a menos`
              : 'mesmo valor'}
        </div>
      </>
    ) : (
      <div className="resumo-parc-nota">
        À vista: <strong className="tabular">{brl(resumo.valorAVista)}</strong>. {dicaInativo}
      </div>
    )}
  </div>
);

/** Tabela da aba Investimento: luvas e equipamentos lado a lado. */
export const TabelaParcelamentos: React.FC<{
  luvas: ResumoParcelamento;
  equip: ResumoParcelamento;
}> = ({ luvas, equip }) => {
  const col = (r: ResumoParcelamento, f: (x: ResumoParcelamento) => React.ReactNode) =>
    r.ativo ? f(r) : <span style={{ color: 'var(--muted)' }}>à vista</span>;
  const jurosMes = (r: ResumoParcelamento) =>
    r.tipo === 'leasing'
      ? 'embutidos no aluguel'
      : r.taxaMensalPct > 0
        ? `${num(r.taxaMensalPct, 2)}%`
        : 'sem juros';
  const jurosPagos = (r: ResumoParcelamento) =>
    r.tipo === 'leasing' ? `VRG ${brl(r.valorResidual)}` : brl(r.juros);
  return (
    <table className="fin tabular">
      <thead>
        <tr>
          <th>Item</th>
          <th>Luvas</th>
          <th>Equipamentos (aparelhos)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Preço à vista</td>
          <td>{brl(luvas.valorAVista)}</td>
          <td>{brl(equip.valorAVista)}</td>
        </tr>
        <tr>
          <td>Pagamento inicial (entrada)</td>
          <td>{col(luvas, (r) => brl(r.entrada))}</td>
          <td>{col(equip, (r) => brl(r.entrada))}</td>
        </tr>
        <tr>
          <td>Parcelas</td>
          <td>{col(luvas, (r) => `${r.qtdParcelas}x de ${brl(r.parcela)}`)}</td>
          <td>
            {col(
              equip,
              (r) =>
                `${r.qtdParcelas}x de ${brl(r.parcela)}${r.tipo === 'leasing' ? ' (leasing)' : ''}`
            )}
          </td>
        </tr>
        <tr>
          <td>Juros ao mês</td>
          <td>{col(luvas, jurosMes)}</td>
          <td>{col(equip, jurosMes)}</td>
        </tr>
        <tr>
          <td>Juros pagos / valor residual</td>
          <td>{col(luvas, jurosPagos)}</td>
          <td>{col(equip, jurosPagos)}</td>
        </tr>
        <tr className="total">
          <td>Valor final (entrada + parcelas{equip.tipo === 'leasing' ? ' + VRG' : ''})</td>
          <td>{brl(luvas.valorFinal)}</td>
          <td>{brl(equip.valorFinal)}</td>
        </tr>
        <tr>
          <td>Diferença sobre o à vista</td>
          <td>{col(luvas, (r) => brl(r.acrescimoSobreAVista))}</td>
          <td>{col(equip, (r) => brl(r.acrescimoSobreAVista))}</td>
        </tr>
      </tbody>
    </table>
  );
};
