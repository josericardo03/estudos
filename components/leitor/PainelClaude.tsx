"use client";

import { useState } from "react";
import { SUGESTOES, montarPedido } from "@/lib/claude";
import type { DocumentoPdf } from "@/lib/pdf";
import { EnviarAoClaude } from "./EnviarAoClaude";

type Trecho = { pagina: number; texto: string };

/** Leva a página e a pergunta para o Claude, em outra aba. Nada é enviado pelo app: você cola lá. */
export function PainelClaude({
  documento,
  pagina,
  materia,
  pdf,
  selecao,
}: {
  documento: DocumentoPdf;
  pagina: number;
  materia: string;
  pdf: string;
  selecao: string | null;
}) {
  const [pergunta, setPergunta] = useState("");
  const [trecho, setTrecho] = useState<Trecho | null>(selecao ? { pagina, texto: selecao } : null);
  const [selecaoVista, setSelecaoVista] = useState(selecao);

  // A seleção some ao clicar no painel, então o último trecho fica guardado aqui.
  if (selecao !== selecaoVista) {
    setSelecaoVista(selecao);
    if (selecao) setTrecho({ pagina, texto: selecao });
  }

  const trechoAtual = trecho?.pagina === pagina ? trecho.texto : "";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto">
      <section className="cartao shrink-0 p-4">
        <h2 className="font-serif text-2xl">Perguntar ao Claude</h2>
        <p className="mt-1 text-sm text-muted">
          Copia a página {pagina} com a sua pergunta e abre o Claude em outra aba. Lá, é só colar e enviar.
        </p>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Perguntas prontas">
          {SUGESTOES.map((sugestao) => (
            <button
              key={sugestao.nome}
              type="button"
              className="btn"
              aria-pressed={pergunta === sugestao.pergunta}
              onClick={() => setPergunta(sugestao.pergunta)}
            >
              {sugestao.nome}
            </button>
          ))}
        </div>

        <label className="rotulo mt-3" htmlFor="pergunta-claude">
          Sua pergunta
        </label>
        <textarea
          id="pergunta-claude"
          className="campo"
          rows={4}
          value={pergunta}
          onChange={(evento) => setPergunta(evento.target.value)}
          placeholder="Em branco, pede uma explicação simples"
        />

        {trechoAtual ? (
          <div className="mt-3 rounded-xl bg-[var(--campo-bg)] px-3 py-2">
            <p className="text-xs tracking-wider text-pine">TRECHO SELECIONADO</p>
            <p className="mt-1 line-clamp-4 text-sm">{trechoAtual}</p>
            <button type="button" className="btn mt-2" onClick={() => setTrecho(null)}>
              Tirar o trecho
            </button>
          </div>
        ) : null}

        <EnviarAoClaude
          documento={documento}
          pagina={pagina}
          rotulo="Copiar e abrir o Claude"
          montar={(paginas, comoImagem) => montarPedido({ materia, pdf, pergunta, trecho: trechoAtual, paginas, comoImagem })}
        />
      </section>
    </div>
  );
}
