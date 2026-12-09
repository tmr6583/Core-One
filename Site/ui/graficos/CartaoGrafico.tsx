import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';

export interface GuiaLeituraGrafico {
  responde: string;
  comoLer: string;
  investidorObserva: string;
}

interface Props {
  titulo: string;
  subtitulo: string;
  guia: GuiaLeituraGrafico;
  acaoExtra?: React.ReactNode;
  children: React.ReactNode;
}

export const CartaoGrafico: React.FC<Props> = ({
  titulo,
  subtitulo,
  guia,
  acaoExtra,
  children,
}) => {
  const [abertoToque, setAbertoToque] = useState(false);

  return (
    <div className="card">
      <div className="card-head">
        <div style={{ minWidth: 0, flex: 1 }}>
          <h3 className="card-title">{titulo}</h3>
          <p className="card-sub">{subtitulo}</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {acaoExtra}
          <div
            className={`info-wrap no-print${abertoToque ? ' aberto' : ''}`}
            onMouseLeave={() => setAbertoToque(false)}
          >
            <button
              type="button"
              className="info-btn"
              aria-label={`Como ler: ${titulo}`}
              aria-expanded={abertoToque}
              onClick={() => setAbertoToque((v) => !v)}
            >
              <HelpCircle size={14} />
              <span>Como ler</span>
            </button>
            <div className="info-popover" role="tooltip">
              <div className="info-popover-sec">
                <strong>O que responde</strong>
                <span>{guia.responde}</span>
              </div>
              <div className="info-popover-sec">
                <strong>Como ler este gráfico</strong>
                <span>{guia.comoLer}</span>
              </div>
              <div className="info-popover-sec">
                <strong>Olhar do investidor</strong>
                <span>{guia.investidorObserva}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {children}

      {/* Leitura guiada impressa junto ao gráfico (somente PDF) */}
      <div className="print-only rel-guia">
        <div>
          <b>Como ler:</b> {guia.comoLer}
        </div>
        <div>
          <b>Olhar do investidor:</b> {guia.investidorObserva}
        </div>
      </div>
    </div>
  );
};
