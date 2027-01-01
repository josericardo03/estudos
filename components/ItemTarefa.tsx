"use client";

import { useState } from "react";
import { chaveDia, dataDaChave, formatarData } from "@/lib/datas";
import type { ItemAgenda } from "@/lib/types";

/** Uma tarefa com a caixa de marcar. Usada na tela Hoje e na Rotina. */
export function ItemTarefa({
  tarefa,
  agora,
  onMarcar,
  children,
}: {
  tarefa: ItemAgenda;
  agora: number;
  onMarcar: (tarefa: ItemAgenda, feita: boolean) => Promise<boolean>;
  children?: React.ReactNode;
}) {
  // A marca aparece no toque, sem esperar a nuvem. Vale só até o dado novo chegar.
  const [toque, setToque] = useState<{ feita: boolean; antes: number | null } | null>(null);
  const feita = toque && toque.antes === tarefa.feitaEm ? toque.feita : tarefa.feitaEm !== null;

  async function marcar(valor: boolean) {
    setToque({ feita: valor, antes: tarefa.feitaEm });
    if (!(await onMarcar(tarefa, valor))) setToque(null);
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          className="h-5 w-5 shrink-0 accent-[var(--pine)]"
          checked={feita}
          onChange={(evento) => void marcar(evento.target.checked)}
        />
        <span className={`min-w-0 break-words ${feita ? "text-muted line-through" : ""}`}>{tarefa.titulo}</span>
        {tarefa.dia && !feita ? (
          <span className="shrink-0 text-sm text-muted">
            {tarefa.dia === chaveDia(agora)
              ? "hoje"
              : formatarData(dataDaChave(tarefa.dia), { day: "numeric", month: "short" })}
          </span>
        ) : null}
      </label>
      {children}
    </li>
  );
}
