"use client";

import { usePreferencia } from "@/lib/preferencias";

const PASSOS = [
  { titulo: "Leia a página", detalhe: "Uma de cada vez, no PDF." },
  { titulo: "Feche e lembre", detalhe: "Clique em Fechar e lembrar e escreva o que ficou na memória." },
  { titulo: "Reabra e confira", detalhe: "Primeiro você, depois o Claude, se quiser." },
  { titulo: "Esqueceu ou errou? Crie um flashcard", detalhe: "Mesmo que seja um só. Se lembrou de tudo, siga em frente." },
];

/** O método de leitura, sempre à mão. O tempo é um guia fixo, não uma medição. */
export function ComoEstudar() {
  const [situacao, definirSituacao] = usePreferencia<"aberto" | "fechado">("foco.comoEstudar", "aberto");
  const aberto = situacao === "aberto";

  return (
    <section className="cartao mt-8 p-4" aria-labelledby="titulo-como-estudar">
      <div className="flex items-center justify-between gap-3">
        <h2 id="titulo-como-estudar" className="font-serif text-2xl">
          Como estudar cada página
        </h2>
        <button
          type="button"
          className="btn shrink-0"
          aria-expanded={aberto}
          onClick={() => definirSituacao(aberto ? "fechado" : "aberto")}
        >
          {aberto ? "Ocultar" : "Mostrar"}
        </button>
      </div>
      {aberto ? (
        <>
          <ol className="mt-3 grid gap-3 sm:grid-cols-2">
            {PASSOS.map((passo, indice) => (
              <li key={passo.titulo} className="flex gap-3">
                <span className="font-serif text-2xl leading-none text-pine" aria-hidden>
                  {indice + 1}
                </span>
                <div className="min-w-0">
                  <p className="font-medium">{passo.titulo}</p>
                  <p className="text-sm text-muted">{passo.detalhe}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-4 border-t border-line pt-3">
            <p>
              Tempo por página: mínimo <strong>4 min</strong>, máximo <strong>8 min</strong>.
            </p>
            <p className="mt-1 text-sm text-muted">
              Contando os quatro passos. É uma estimativa para começar, não uma regra: ajuste ao seu ritmo e à matéria.
            </p>
          </div>
        </>
      ) : null}
    </section>
  );
}
