"use client";

import Link from "next/link";
import { useState } from "react";
import { ehLembrete, faixaDeHorario, horariosDoDia, lembretesDoDia } from "@/lib/agenda";
import { useAgora } from "@/lib/cronometro";
import { mensagemErro } from "@/lib/erros";
import { repo } from "@/lib/repo";
import type { ItemAgenda, Materia } from "@/lib/types";
import { useConsulta } from "@/lib/useConsulta";
import { CaixaDeTarefa, ItemTarefa } from "./ItemTarefa";
import { Aviso } from "./ui";

/** A rotina de hoje, em ordem de horário. Lê os dados à parte: se ela falhar, a revisão e o plano continuam. */
export function MeuDia({ materias }: { materias: Materia[] }) {
  const relogio = useAgora(true, 30_000);
  const [erro, setErro] = useState<string | null>(null);
  const { dados: itens, pronto, erro: erroLeitura } = useConsulta(() => repo.agenda.listar(), [], null);

  if (!pronto || relogio === 0) return null;
  // Sem a tabela no Supabase, a tela Hoje fica como era. A tela Rotina explica o que falta.
  if (!itens && !erroLeitura) return null;

  const horarios = horariosDoDia(itens ?? [], relogio);
  const tarefas = lembretesDoDia(itens ?? [], relogio);
  const nomeDaMateria = new Map(materias.map((materia) => [materia.id, materia.nome]));

  async function marcar(tarefa: ItemAgenda, feita: boolean) {
    setErro(null);
    try {
      await repo.agenda.marcarFeita(tarefa.id, feita);
      return true;
    } catch (falha) {
      setErro(mensagemErro(falha, "Não foi possível marcar o lembrete."));
      return false;
    }
  }

  return (
    <section className="mt-8" aria-labelledby="titulo-dia">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="titulo-dia" className="font-serif text-3xl">
          Meu dia
        </h2>
        <Link href="/rotina" className="text-sm text-pine no-underline hover:underline">
          Anotar lembrete
        </Link>
      </div>
      {erro || erroLeitura ? <div className="mt-3"><Aviso texto={erro ?? erroLeitura ?? ""} /></div> : null}

      {horarios.length > 0 ? (
        <ol className="cartao mt-4 divide-y divide-line px-4 py-2">
          {horarios.map(({ item, situacao }) => {
            const materia = item.materiaId ? nomeDaMateria.get(item.materiaId) : undefined;
            return (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
                aria-current={situacao === "agora" ? "time" : undefined}
              >
                <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className="w-28 shrink-0 text-sm tabular-nums text-muted">{faixaDeHorario(item)}</span>
                  {ehLembrete(item) ? (
                    <CaixaDeTarefa tarefa={item} onMarcar={marcar} />
                  ) : (
                    <span className={`min-w-0 break-words ${situacao === "passou" ? "text-muted" : "font-medium"}`}>
                      {item.titulo}
                      {materia && materia !== item.titulo ? (
                        <span className="font-normal text-muted"> · {materia}</span>
                      ) : null}
                    </span>
                  )}
                  {situacao === "agora" ? <span className="selo selo-pine">Agora</span> : null}
                </div>
                {item.categoria === "estudo" && materia ? (
                  <Link href={`/estudo?materia=${item.materiaId}`} className="btn">
                    Cronometrar
                  </Link>
                ) : item.categoria === "estudo" && materias.length > 0 ? (
                  <a href="#plano" className="btn">
                    Ver o plano
                  </a>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : !erroLeitura ? (
        <p className="mt-3 text-muted">
          {itens?.length ? "Nenhum horário marcado para hoje." : "Cadastre a sua rotina uma vez e ela aparece aqui todo dia."}
        </p>
      ) : null}

      {tarefas.length > 0 ? (
        <>
          <h3 className="mt-5 font-serif text-xl">Lembretes</h3>
          <ul className="cartao mt-2 divide-y divide-line px-4 py-1">
            {tarefas.map((tarefa) => (
              <ItemTarefa key={tarefa.id} tarefa={tarefa} agora={relogio} onMarcar={marcar} />
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
