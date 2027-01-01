"use client";

import { useRef, useState } from "react";
import {
  blocosDaSemana,
  CATEGORIAS,
  deCampoHora,
  DIAS_DA_SEMANA,
  faixaDeHorario,
  paraCampoHora,
  separarCompromissos,
  tarefasPendentes,
} from "@/lib/agenda";
import { chaveDia, dataDaChave, formatarData } from "@/lib/datas";
import { mensagemErro } from "@/lib/erros";
import { repo } from "@/lib/repo";
import type { CategoriaAgenda, ItemAgenda, Materia, TipoAgenda } from "@/lib/types";
import { useConsulta } from "@/lib/useConsulta";
import { ItemTarefa } from "./ItemTarefa";
import { Abrindo, Aviso, Confirmar, Rotulo } from "./ui";

const TIPOS: { id: TipoAgenda; nome: string; ajuda: string; exemplo: string }[] = [
  {
    id: "bloco",
    nome: "Toda semana",
    ajuda: "Repete nos dias que você escolher: treino, estudo, almoço.",
    exemplo: "Opcional. Ex.: Treino de perna",
  },
  { id: "compromisso", nome: "Compromisso", ajuda: "Acontece uma vez, com dia e hora.", exemplo: "Ex.: Dentista" },
  { id: "tarefa", nome: "Tarefa", ajuda: "Um afazer para marcar como feito. O dia é opcional.", exemplo: "Ex.: Pagar a inscrição" },
];

const FEITAS_VISIVEIS = 20;

export function Rotina() {
  const [editando, setEditando] = useState<ItemAgenda | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const formulario = useRef<HTMLElement>(null);
  const { dados, pronto, erro: erroLeitura } = useConsulta(
    async () => {
      const [itens, materias] = await Promise.all([repo.agenda.listar(), repo.materias.listar()]);
      return { itens, materias, agora: Date.now() };
    },
    [],
    null,
  );

  if (!pronto) return <Abrindo texto="Abrindo a rotina…" />;
  if (erroLeitura) return <div className="px-5 py-10"><Aviso texto={erroLeitura} /></div>;
  if (!dados) return null;
  const { itens, materias, agora } = dados;

  function editar(item: ItemAgenda) {
    setErro(null);
    setEditando(item);
    formulario.current?.scrollIntoView({ block: "start" });
  }

  async function marcar(tarefa: ItemAgenda, feita: boolean) {
    setErro(null);
    try {
      await repo.agenda.marcarFeita(tarefa.id, feita);
      return true;
    } catch (falha) {
      setErro(mensagemErro(falha, "Não foi possível marcar a tarefa."));
      return false;
    }
  }

  const cabecalho = (
    <>
      <p className="olho">Semana</p>
      <h1 className="mt-2 font-serif text-5xl tracking-tight">Rotina</h1>
    </>
  );

  if (!itens) {
    return (
      <main className="mx-auto w-full max-w-3xl px-5 py-10">
        {cabecalho}
        <p className="mt-4">Falta um passo para usar a rotina: criar a tabela dela no seu Supabase. É uma vez só.</p>
        <ol className="mt-4 grid list-decimal gap-2 pl-5">
          <li>
            Abra{" "}
            <a
              href="https://github.com/josericardo03/estudos/blob/main/supabase/atualizacoes/002_agenda.sql"
              target="_blank"
              rel="noopener noreferrer"
              className="text-pine underline"
            >
              002_agenda.sql
            </a>{" "}
            e copie tudo.
          </li>
          <li>No painel do Supabase, abra o SQL Editor, cole e clique em Run.</li>
          <li>Volte aqui e recarregue a página.</li>
        </ol>
        <p className="mt-4 text-sm text-muted">O arquivo só cria uma tabela nova. O resto do app continua igual.</p>
      </main>
    );
  }

  const { proximos, passados } = separarCompromissos(itens, agora);
  const pendentes = tarefasPendentes(itens);
  const feitas = itens
    .filter((item) => item.tipo === "tarefa" && item.feitaEm !== null)
    .sort((a, b) => (b.feitaEm ?? 0) - (a.feitaEm ?? 0));
  const nomeDaMateria = new Map(materias.map((materia) => [materia.id, materia.nome]));
  const botaoEditar = (item: ItemAgenda) => (
    <button type="button" className="btn" aria-label={`Editar ${item.titulo}`} onClick={() => editar(item)}>
      Editar
    </button>
  );
  const linhaDeCompromisso = (item: ItemAgenda) => (
    <li key={item.id} className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="break-words font-medium">{item.titulo}</p>
        <p className="mt-1 text-sm text-muted">
          {item.dia ? formatarData(dataDaChave(item.dia), { weekday: "long", day: "numeric", month: "long" }) : ""} ·{" "}
          {faixaDeHorario(item)}
        </p>
      </div>
      {botaoEditar(item)}
    </li>
  );

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10">
      {cabecalho}
      <p className="mt-3 max-w-xl text-muted">
        Monte a semana uma vez. Cada dia aparece em ordem de horário na tela Hoje. Se um horário passar, nada se acumula.
      </p>

      {erro ? <div className="mt-4"><Aviso texto={erro} /></div> : null}

      <section ref={formulario} className="cartao mt-8 scroll-mt-24 p-5" aria-labelledby="titulo-formulario">
        <h2 id="titulo-formulario" className="font-serif text-2xl">
          {editando ? "Editar" : "Adicionar"}
        </h2>
        <Formulario
          key={editando?.id ?? "novo"}
          item={editando}
          hoje={chaveDia(agora)}
          materias={materias}
          onFechar={() => setEditando(null)}
        />
      </section>

      <section className="mt-10" aria-labelledby="titulo-semana">
        <h2 id="titulo-semana" className="font-serif text-3xl">
          Minha semana
        </h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {DIAS_DA_SEMANA.map((dia) => {
            const blocos = blocosDaSemana(itens, dia.id);
            return (
              <li key={dia.id} className="cartao p-4">
                <h3 className="font-serif text-xl">{dia.nome}</h3>
                {blocos.length > 0 ? (
                  <ul className="mt-2 grid gap-1">
                    {blocos.map((bloco) => {
                      const materia = bloco.materiaId ? nomeDaMateria.get(bloco.materiaId) : undefined;
                      return (
                        <li key={bloco.id}>
                          <button
                            type="button"
                            className="flex w-full cursor-pointer items-baseline gap-3 rounded-lg py-1.5 text-left hover:underline"
                            aria-label={`Editar ${bloco.titulo}, ${faixaDeHorario(bloco)}`}
                            onClick={() => editar(bloco)}
                          >
                            <span className="w-28 shrink-0 text-sm tabular-nums text-muted">{faixaDeHorario(bloco)}</span>
                            <span className="min-w-0 break-words">
                              {bloco.titulo}
                              {materia && materia !== bloco.titulo ? <span className="text-muted"> · {materia}</span> : null}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-muted">Livre</p>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-10" aria-labelledby="titulo-compromissos">
        <h2 id="titulo-compromissos" className="font-serif text-3xl">
          Compromissos
        </h2>
        {proximos.length > 0 ? (
          <ul className="cartao mt-4 divide-y divide-line px-4 py-1">{proximos.map(linhaDeCompromisso)}</ul>
        ) : (
          <p className="mt-3 text-muted">Nenhum compromisso marcado.</p>
        )}
        {passados.length > 0 ? (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm text-muted">Já passaram ({passados.length})</summary>
            <ul className="mt-2 divide-y divide-line">{passados.map(linhaDeCompromisso)}</ul>
          </details>
        ) : null}
      </section>

      <section className="mt-10" aria-labelledby="titulo-tarefas">
        <h2 id="titulo-tarefas" className="font-serif text-3xl">
          Tarefas
        </h2>
        {pendentes.length > 0 ? (
          <ul className="cartao mt-4 divide-y divide-line px-4 py-1">
            {pendentes.map((tarefa) => (
              <ItemTarefa key={tarefa.id} tarefa={tarefa} agora={agora} onMarcar={marcar}>
                {botaoEditar(tarefa)}
              </ItemTarefa>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-muted">Nenhuma tarefa pendente.</p>
        )}
        {feitas.length > 0 ? (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm text-muted">
              {feitas.length > FEITAS_VISIVEIS ? `Últimas ${FEITAS_VISIVEIS} feitas` : `Feitas (${feitas.length})`}
            </summary>
            <ul className="mt-2 divide-y divide-line">
              {feitas.slice(0, FEITAS_VISIVEIS).map((tarefa) => (
                <ItemTarefa key={tarefa.id} tarefa={tarefa} agora={agora} onMarcar={marcar} />
              ))}
            </ul>
          </details>
        ) : null}
      </section>
    </main>
  );
}

function Formulario({
  item,
  hoje,
  materias,
  onFechar,
}: {
  item: ItemAgenda | null;
  hoje: string;
  materias: Materia[];
  onFechar: () => void;
}) {
  const [tipo, setTipo] = useState<TipoAgenda>(item?.tipo ?? "bloco");
  const [titulo, setTitulo] = useState(item?.titulo ?? "");
  const [categoria, setCategoria] = useState<CategoriaAgenda>(item?.categoria ?? "estudo");
  const [dias, setDias] = useState<number[]>(item?.dias ?? []);
  const [dia, setDia] = useState(item ? (item.dia ?? "") : "");
  const [inicio, setInicio] = useState(paraCampoHora(item?.inicio ?? null));
  const [fim, setFim] = useState(paraCampoHora(item?.fim ?? null));
  const [materiaId, setMateriaId] = useState(item?.materiaId ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const escolhido = TIPOS.find((opcao) => opcao.id === tipo) ?? TIPOS[0];

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    setErro(null);
    setAviso(null);
    setSalvando(true);
    const entrada = {
      tipo,
      titulo,
      categoria,
      dias,
      dia: dia || null,
      inicio: deCampoHora(inicio),
      fim: deCampoHora(fim),
      materiaId: materiaId || null,
    };
    try {
      if (item) {
        await repo.agenda.atualizar(item.id, entrada);
        onFechar();
        return;
      }
      await repo.agenda.criar(entrada);
      // Os dias e o tipo ficam, para cadastrar vários itens seguidos.
      setTitulo("");
      setInicio("");
      setFim("");
      setMateriaId("");
      setAviso("Adicionado.");
    } catch (falha) {
      setErro(mensagemErro(falha, "Não foi possível guardar. Tente de novo."));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar} className="mt-4 grid gap-4">
      {item ? null : (
        <div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="O que adicionar">
            {TIPOS.map((opcao) => (
              <button
                key={opcao.id}
                type="button"
                className="btn btn-seletor"
                aria-pressed={tipo === opcao.id}
                onClick={() => {
                  setTipo(opcao.id);
                  setDia(opcao.id === "compromisso" ? hoje : "");
                  setErro(null);
                  setAviso(null);
                }}
              >
                {opcao.nome}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-muted">{escolhido.ajuda}</p>
        </div>
      )}

      {tipo === "bloco" ? (
        <>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Categoria">
            {CATEGORIAS.map((opcao) => (
              <button
                key={opcao.id}
                type="button"
                className="btn btn-seletor"
                aria-pressed={categoria === opcao.id}
                onClick={() => setCategoria(opcao.id)}
              >
                {opcao.nome}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Dias da semana">
            {DIAS_DA_SEMANA.map((opcao) => (
              <button
                key={opcao.id}
                type="button"
                className="btn btn-seletor"
                aria-label={opcao.nome}
                aria-pressed={dias.includes(opcao.id)}
                onClick={() =>
                  setDias((atuais) =>
                    atuais.includes(opcao.id) ? atuais.filter((id) => id !== opcao.id) : [...atuais, opcao.id],
                  )
                }
              >
                {opcao.curto}
              </button>
            ))}
          </div>
        </>
      ) : null}

      <div>
        <Rotulo htmlFor="titulo-item">Nome</Rotulo>
        <input
          id="titulo-item"
          className="campo"
          value={titulo}
          maxLength={120}
          placeholder={tipo === "bloco" && categoria === "outro" ? "Ex.: Faculdade" : escolhido.exemplo}
          onChange={(evento) => setTitulo(evento.target.value)}
        />
      </div>

      <div className="flex flex-wrap gap-4">
        {tipo !== "bloco" ? (
          <div>
            <Rotulo htmlFor="dia-item">{tipo === "tarefa" ? "Dia (opcional)" : "Dia"}</Rotulo>
            <input id="dia-item" type="date" className="campo" value={dia} onChange={(evento) => setDia(evento.target.value)} />
          </div>
        ) : null}
        {tipo !== "tarefa" ? (
          <>
            <div>
              <Rotulo htmlFor="inicio-item">Início</Rotulo>
              <input
                id="inicio-item"
                type="time"
                className="campo"
                value={inicio}
                onChange={(evento) => setInicio(evento.target.value)}
              />
            </div>
            <div>
              <Rotulo htmlFor="fim-item">{tipo === "compromisso" ? "Término (opcional)" : "Término"}</Rotulo>
              <input
                id="fim-item"
                type="time"
                className="campo"
                value={fim}
                onChange={(evento) => setFim(evento.target.value)}
              />
            </div>
          </>
        ) : null}
      </div>

      {tipo === "bloco" && categoria === "estudo" && materias.length > 0 ? (
        <div>
          <Rotulo htmlFor="materia-item">Matéria</Rotulo>
          <select
            id="materia-item"
            className="campo"
            value={materiaId}
            onChange={(evento) => setMateriaId(evento.target.value)}
          >
            <option value="">A que o plano do dia mandar</option>
            {materias.map((materia) => (
              <option key={materia.id} value={materia.id}>
                {materia.nome}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {erro ? <Aviso texto={erro} /> : null}
      {aviso ? <p className="text-sm text-pine" role="status">{aviso}</p> : null}

      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primario" disabled={salvando}>
          {salvando ? "Salvando…" : item ? "Salvar" : "Adicionar"}
        </button>
        {item ? (
          <>
            <button type="button" className="btn" onClick={onFechar}>
              Cancelar
            </button>
            <Confirmar
              rotulo="Excluir"
              confirmar={item.tipo === "bloco" && item.dias.length > 1 ? "Excluir de todos os dias" : "Excluir"}
              onConfirmar={async () => {
                await repo.agenda.remover(item.id);
                onFechar();
              }}
            />
          </>
        ) : null}
      </div>
    </form>
  );
}
