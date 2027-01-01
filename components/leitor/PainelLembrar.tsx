"use client";

import { Confirmar } from "../ui";

/** Uma rodada de lembrar: com o PDF fechado você escreve; com ele reaberto, confere e cria cards. */
export type Lembranca = { fase: "escrevendo" | "conferindo"; pagina: number; texto: string; cards: number };

export function PainelLembrar({
  lembranca,
  recados,
  formularioCard,
  aoEscrever,
  aoReabrir,
  aoVerPagina,
  aoEncerrar,
}: {
  lembranca: Lembranca;
  recados: React.ReactNode;
  /** O mesmo formulário de card do painel, para criar sem perder de vista o que você escreveu. */
  formularioCard: React.ReactNode;
  aoEscrever: (texto: string) => void;
  aoReabrir: () => void;
  aoVerPagina: () => void;
  aoEncerrar: () => void;
}) {
  const { fase, pagina, texto, cards } = lembranca;

  if (fase === "escrevendo") {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto">
        <section className="cartao shrink-0 p-4">
          <h2 className="font-serif text-2xl">O que você lembra?</h2>
          <p className="mt-1 text-sm text-muted">
            O PDF está fechado na página {pagina}. Escreva com as suas palavras o que acabou de ler, sem se preocupar com a ordem.
          </p>
          <label className="sr-only" htmlFor="texto-lembrado">
            O que você lembra
          </label>
          <textarea
            id="texto-lembrado"
            className="campo mt-3 min-h-56"
            autoFocus
            value={texto}
            onChange={(evento) => aoEscrever(evento.target.value)}
            onKeyDown={(evento) => {
              if (evento.key === "Enter" && (evento.ctrlKey || evento.metaKey)) {
                evento.preventDefault();
                aoReabrir();
              }
            }}
            placeholder="Conceitos, prazos, exceções, exemplos…"
            autoComplete="off"
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-primario" onClick={aoReabrir}>
              Reabrir e conferir
            </button>
            {texto.trim() ? (
              <Confirmar className="btn" rotulo="Desistir" confirmar="Apagar o texto e sair" onConfirmar={aoEncerrar} />
            ) : (
              <button type="button" className="btn" onClick={aoEncerrar}>
                Desistir
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto">
      <section className="cartao shrink-0 p-4">
        <h2 className="font-serif text-2xl">O que faltou?</h2>
        <p className="mt-1 text-sm text-muted">
          Compare com a página {pagina}. Para cada ponto que você esqueceu ou errou, selecione o trecho no PDF e use Card, ou
          escreva o card abaixo.
        </p>
        <div className="mt-3 md:hidden">
          <button type="button" className="btn" onClick={aoVerPagina}>
            Ver a página {pagina}
          </button>
        </div>
        <div className="mt-3 rounded-xl bg-[var(--campo-bg)] px-3 py-2">
          <h3 className="text-xs tracking-wider text-pine">VOCÊ ESCREVEU</h3>
          <p className="mt-1 max-h-60 overflow-auto whitespace-pre-wrap break-words text-sm">
            {texto.trim() || "Nada desta vez. Os cards dos pontos principais já ajudam na próxima."}
          </p>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" className="btn" onClick={aoEncerrar}>
            Terminar
          </button>
          <p className="text-sm text-muted">
            {cards === 0 ? "Nenhum card criado ainda." : cards === 1 ? "1 card criado." : `${cards} cards criados.`} Ao terminar, o
            texto some e os cards ficam.
          </p>
        </div>
      </section>
      {recados}
      {formularioCard}
    </div>
  );
}
