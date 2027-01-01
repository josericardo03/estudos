"use client";

import { useState } from "react";
import { paraCampoHora } from "@/lib/agenda";
import { chaveDia, dataDaChave, formatarData } from "@/lib/datas";
import type { ItemAgenda } from "@/lib/types";

export type AoMarcar = (tarefa: ItemAgenda, feita: boolean) => Promise<boolean>;

/** A caixa de marcar com o nome ao lado. Usada na lista e nos horários do dia. */
export function CaixaDeTarefa({
  tarefa,
  onMarcar,
  detalhe,
}: {
  tarefa: ItemAgenda;
  onMarcar: AoMarcar;
  detalhe?: string;
}) {
  // A marca aparece no toque, sem esperar a nuvem. Vale só até o dado novo chegar.
  const [toque, setToque] = useState<{ feita: boolean; antes: number | null } | null>(null);
  const feita = toque && toque.antes === tarefa.feitaEm ? toque.feita : tarefa.feitaEm !== null;

  async function marcar(valor: boolean) {
    setToque({ feita: valor, antes: tarefa.feitaEm });
    if (!(await onMarcar(tarefa, valor))) setToque(null);
  }

  return (
    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        className="h-5 w-5 shrink-0 accent-[var(--pine)]"
        checked={feita}
        onChange={(evento) => void marcar(evento.target.checked)}
      />
      <span className="min-w-0">
        <span className={`break-words ${feita ? "text-muted line-through" : ""}`}>{tarefa.titulo}</span>
        {detalhe && !feita ? <span className="block text-sm text-muted">{detalhe}</span> : null}
      </span>
    </label>
  );
}

/** "hoje às 17:30", "ter., 5 de jan." ou nada, quando não há data. */
function quando(tarefa: ItemAgenda, agora: number) {
  if (!tarefa.dia) return undefined;
  const dia =
    tarefa.dia === chaveDia(agora)
      ? "hoje"
      : formatarData(dataDaChave(tarefa.dia), { weekday: "short", day: "numeric", month: "short" });
  return tarefa.inicio === null ? dia : `${dia} às ${paraCampoHora(tarefa.inicio)}`;
}

export function ItemTarefa({
  tarefa,
  agora,
  onMarcar,
  children,
}: {
  tarefa: ItemAgenda;
  agora: number;
  onMarcar: AoMarcar;
  children?: React.ReactNode;
}) {
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <CaixaDeTarefa tarefa={tarefa} onMarcar={onMarcar} detalhe={quando(tarefa, agora)} />
      {children}
    </li>
  );
}
