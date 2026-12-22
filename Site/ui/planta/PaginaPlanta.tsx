import React from 'react';
import { ArrowLeft, Maximize2, TriangleAlert } from 'lucide-react';
import {
  ANDARES,
  COTAS_DIVERGENTES,
  METRAGEM_BASE,
  NOTAS_PROPOSTA,
  PENDENCIAS_METRAGEM,
  PROPOSTA_4_SALAS,
  type Andar,
} from '../../dados/metragem';
import { brl, num } from '../formatadores';
import imgTerreo from './img/planta_terreo_cotada.png';
import imgSuperior from './img/planta_1pav_cotada.png';
import imgProposta from './img/esboco_1pav_4salas_7_5m2.svg';

const m2 = (v: number, casas = 2) => `${num(v, casas)} m²`;
const ROTULO_CONFERIR = { fora: 'Fora', parcial: 'Parcial', dentro: 'Dentro' } as const;
const IMAGEM_ANDAR: Record<Andar['id'], string> = { terreo: imgTerreo, superior: imgSuperior };

/** Imagem da planta: clicar abre em tamanho real numa nova aba (zoom no celular). */
const FiguraPlanta: React.FC<{ src: string; alt: string; largura: number; altura: number }> = ({
  src,
  alt,
  largura,
  altura,
}) => (
  <figure className="planta-figura">
    <a
      href={src}
      target="_blank"
      rel="noopener"
      className="planta-img-link"
      title="Abrir em tamanho real"
    >
      <img src={src} alt={alt} width={largura} height={altura} loading="lazy" decoding="async" />
      <span className="planta-img-zoom" aria-hidden="true">
        <Maximize2 size={14} />
      </span>
    </a>
    <figcaption>Toque ou clique na imagem para ampliar.</figcaption>
  </figure>
);

const DIMENSOES: Record<Andar['id'], [number, number]> = {
  terreo: [1561, 2089],
  superior: [1870, 1804],
};

const CartaoAndar: React.FC<{ andar: Andar }> = ({ andar }) => {
  const [w, h] = DIMENSOES[andar.id];
  return (
    <section className="card planta-andar" aria-labelledby={`andar-${andar.id}`}>
      <h3 className="card-title" id={`andar-${andar.id}`}>
        {andar.nome} <span className="planta-andar-area">{m2(andar.areaTotal, 0)}</span>
      </h3>
      <p className="card-sub">
        {andar.subtitulo} · obra estimada {brl(andar.obraEstimada)}
      </p>

      <div className="planta-andar-grid">
        <FiguraPlanta
          src={IMAGEM_ANDAR[andar.id]}
          alt={`Planta cotada do ${andar.nome}`}
          largura={w}
          altura={h}
        />

        <div>
          <div className="table-scroll">
            <table className="fin planta-tabela">
              <thead>
                <tr>
                  <th>Ambiente</th>
                  <th>Área</th>
                  <th>Zona CONFERIR</th>
                </tr>
              </thead>
              <tbody>
                {andar.ambientes.map((a) => (
                  <tr key={a.nome}>
                    <td>{a.nome}</td>
                    <td className="tabular">
                      {a.aproximada ? '~' : ''}
                      {m2(a.area)}
                    </td>
                    <td>
                      <span className={`planta-sit sit-${a.conferir}`}>
                        {ROTULO_CONFERIR[a.conferir]}
                      </span>
                    </td>
                  </tr>
                ))}
                <tr className="total">
                  <td>Total</td>
                  <td className="tabular">{m2(andar.areaTotal)}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
          <p className="planta-aviso">
            <TriangleAlert size={14} aria-hidden="true" /> <span>{andar.aviso}</span>
          </p>
        </div>
      </div>
    </section>
  );
};

export const PaginaPlanta: React.FC<{ onVoltar: () => void }> = ({ onVoltar }) => {
  const areaTotal = ANDARES.reduce((a, an) => a + an.areaTotal, 0);
  const areaProposta = PROPOSTA_4_SALAS.reduce((a, s) => a + s.largura * s.comprimento, 0);

  return (
    <div className="planta-pagina">
      <div className="planta-alerta-topo" role="alert">
        <TriangleAlert size={16} aria-hidden="true" />
        <strong>Metragem carece de confirmação!</strong>
      </div>

      <section className="card planta-cabecalho">
        <div className="planta-cabecalho-txt">
          <h2>Planta e Metragem</h2>
          <p>{METRAGEM_BASE.endereco}</p>
          <p className="planta-meta">Base: {METRAGEM_BASE.base}</p>
        </div>
        <button type="button" className="btn" onClick={onVoltar}>
          <ArrowLeft size={15} /> Voltar ao simulador
        </button>
      </section>

      <div className="planta-kpis">
        {ANDARES.map((an) => (
          <div key={an.id} className="kpi-card">
            <span className="kpi-label">{an.nome}</span>
            <span className="kpi-valor tabular">{m2(an.areaTotal, 0)}</span>
          </div>
        ))}
        <div className="kpi-card">
          <span className="kpi-label">Total do imóvel</span>
          <span className="kpi-valor tabular">{m2(areaTotal, 0)}</span>
        </div>
      </div>

      {ANDARES.map((an) => (
        <CartaoAndar key={an.id} andar={an} />
      ))}

      <section className="card" aria-labelledby="planta-proposta">
        <h3 className="card-title" id="planta-proposta">
          Proposta: 4 salas de 7,5 m² no 1º pavimento
        </h3>
        <p className="card-sub">Esboço esquemático. Não é projeto executivo.</p>

        <div className="planta-andar-grid">
          <FiguraPlanta
            src={imgProposta}
            alt="Esboço do 1º pavimento com 4 salas de 7,5 m²"
            largura={1100}
            altura={1450}
          />

          <div>
            <div className="table-scroll">
              <table className="fin">
                <thead>
                  <tr>
                    <th>Sala</th>
                    <th>Dimensões</th>
                    <th>Área</th>
                  </tr>
                </thead>
                <tbody>
                  {PROPOSTA_4_SALAS.map((s) => (
                    <tr key={s.sala}>
                      <td>{s.sala}</td>
                      <td className="tabular">
                        {num(s.largura, 2)} × {num(s.comprimento, 2)} m
                      </td>
                      <td className="tabular">{m2(s.largura * s.comprimento)}</td>
                    </tr>
                  ))}
                  <tr className="total">
                    <td>Total</td>
                    <td />
                    <td className="tabular">{m2(areaProposta)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <ul className="planta-notas">
              {NOTAS_PROPOSTA.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="card" aria-labelledby="planta-pendencias">
        <h3 className="card-title" id="planta-pendencias">
          Pontos a confirmar
        </h3>
        <ol className="planta-pendencias">
          {PENDENCIAS_METRAGEM.map((pd) => (
            <li key={pd.titulo}>
              <strong>{pd.titulo}:</strong> {pd.texto}
            </li>
          ))}
        </ol>

        <details className="planta-cotas">
          <summary>Ver cotas que não batem com as áreas indicadas</summary>
          <div className="table-scroll">
            <table className="fin">
              <thead>
                <tr>
                  <th>Ambiente</th>
                  <th>Cotas na planta</th>
                  <th>Área pelas cotas</th>
                  <th>Área indicada</th>
                </tr>
              </thead>
              <tbody>
                {COTAS_DIVERGENTES.map((c) => (
                  <tr key={c.ambiente}>
                    <td>{c.ambiente}</td>
                    <td className="tabular">{c.cotas}</td>
                    <td className="tabular">{m2(c.areaPelasCotas)}</td>
                    <td className="tabular">{m2(c.areaIndicada)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
    </div>
  );
};
