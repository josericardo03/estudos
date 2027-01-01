"use client";

import { useRef, useState } from "react";
import {
  CATEGORIAS,
  deCampoHora,
  DIAS_DA_SEMANA,
  faixaDeHorario,
  feitos,
  paraCampoHora,
  pendentes,
  semanaAgrupada,
} from "@/lib/agenda";
import { mensagemErro } from "@/lib/erros";
import { repo } from "@/lib/repo";
import type { CategoriaAgenda, ItemAgenda, Materia } from "@/lib/types";
import { useConsulta } from "@/lib/useConsulta";
import { ItemTarefa } from "./ItemTarefa";
import { Abrindo, Aviso, Confirmar, Rotulo } from "./ui";

const FEITOS_VISIVEIS = 20;

export function Rotina() {
  const [editando, setEditando] = useState<ItemAgenda | null>(null);
  /** A rotina fica travada até tocar em "Alterar rotina". */
  const [alterando, setAlterando] = useState(false);
  const [blocoEditado, setBlocoEditado] = useState<ItemAgenda | null>(null);
  const formularioDoBloco = useRef<HTMLDivElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  const formulario = useRef<HTMLElement>(null);
  const {
    dados,
    pronto,
    erro: erroLeitura,
  } = useConsulta(
    async () => {
      const [itens, materias] = await Promise.all([repo.agenda.listar(), repo.materias.listar()]);
      return { itens, materias, agora: Date.now() };
    },
    [],
    null,
  );

  if (!pronto) return <Abrindo texto="Abrindo a rotina…" />;
  if (erroLeitura)
    return (
      <div className="px-5 py-10">
        <Aviso texto={erroLeitura} />
      </div>
    );
  if (!dados) return null;
  const { itens, materias, agora } = dados;

  function editar(item: ItemAgenda) {
    setErro(null);
    setEditando(item);
    formulario.current?.scrollIntoView({ block: "start" });
  }

  function editarBloco(bloco: ItemAgenda) {
    setBlocoEditado(bloco);
    formularioDoBloco.current?.scrollIntoView({ block: "start" });
  }

  function pararDeAlterar() {
    setAlterando(false);
    setBlocoEditado(null);
  }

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

  const abertos = pendentes(itens);
  const listas = [
    { nome: "Com data", itens: abertos.filter((item) => item.dia) },
    { nome: "Sem data", itens: abertos.filter((item) => !item.dia) },
  ].filter((lista) => lista.itens.length > 0);
  const concluidos = feitos(itens);
  const semana = semanaAgrupada(itens);
  const temSemana = itens.some((item) => item.tipo === "bloco");
  const nomeDaMateria = new Map(materias.map((materia) => [materia.id, materia.nome]));

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10">
      {cabecalho}
      <p className="mt-3 max-w-xl text-muted">
        Anote o que não pode esquecer, com ou sem data. Os lembretes e a sua rotina fixa aparecem na tela Hoje.
      </p>

      {erro ? (
        <div className="mt-4">
          <Aviso texto={erro} />
        </div>
      ) : null}

      <section ref={formulario} className="cartao mt-8 scroll-mt-24 p-5" aria-labelledby="titulo-formulario">
        <h2 id="titulo-formulario" className="font-serif text-2xl">
          {editando ? "Editar lembrete" : "Anotar lembrete"}
        </h2>
        <FormularioLembrete key={editando?.id ?? "novo"} item={editando} onFechar={() => setEditando(null)} />
      </section>

      <section className="mt-10" aria-labelledby="titulo-lembretes">
        <h2 id="titulo-lembretes" className="font-serif text-3xl">
          Lembretes
        </h2>
        {listas.length === 0 ? <p className="mt-3 text-muted">Nenhum lembrete pendente.</p> : null}
        {listas.map((lista) => (
          <div key={lista.nome} className="mt-4">
            <h3 className="font-serif text-xl">{lista.nome}</h3>
            <ul className="cartao mt-2 divide-y divide-line px-4 py-1">
              {lista.itens.map((lembrete) => (
                <ItemTarefa key={lembrete.id} tarefa={lembrete} agora={agora} onMarcar={marcar}>
                  <button
                    type="button"
                    className="btn shrink-0"
                    aria-label={`Editar ${lembrete.titulo}`}
                    onClick={() => editar(lembrete)}
                  >
                    Editar
                  </button>
                </ItemTarefa>
              ))}
            </ul>
          </div>
        ))}
        {concluidos.length > 0 ? (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm text-muted">
              {concluidos.length > FEITOS_VISIVEIS
                ? `Últimos ${FEITOS_VISIVEIS} feitos`
                : `Feitos (${concluidos.length})`}
            </summary>
            <ul className="mt-2 divide-y divide-line">
              {concluidos.slice(0, FEITOS_VISIVEIS).map((lembrete) => (
                <ItemTarefa key={lembrete.id} tarefa={lembrete} agora={agora} onMarcar={marcar} />
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      <section className="mt-10" aria-labelledby="titulo-semana">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="titulo-semana" className="font-serif text-3xl">
            Rotina fixa
          </h2>
          {alterando ? (
            <button type="button" className="btn btn-primario" onClick={pararDeAlterar}>
              Pronto
            </button>
          ) : (
            <button
              type="button"
              className="cursor-pointer text-sm text-pine hover:underline"
              onClick={() => setAlterando(true)}
            >
              {temSemana ? "Alterar rotina" : "Cadastrar rotina"}
            </button>
          )}
        </div>

        {alterando ? (
          <div ref={formularioDoBloco} className="cartao mt-4 scroll-mt-24 p-5">
            <h3 className="font-serif text-2xl">{blocoEditado ? "Editar horário" : "Adicionar horário"}</h3>
            {temSemana && !blocoEditado ? (
              <p className="mt-1 text-sm text-muted">Para mudar ou excluir um horário, toque nele na lista abaixo.</p>
            ) : null}
            <FormularioBloco
              key={blocoEditado?.id ?? "novo"}
              item={blocoEditado}
              materias={materias}
              onFechar={() => setBlocoEditado(null)}
            />
          </div>
        ) : null}

        {temSemana ? (
          <ul className="mt-4 grid gap-3">
            {semana.map((grupo) => (
              <li key={grupo.nome} className="cartao p-4">
                <h3 className="font-serif text-xl">{grupo.nome}</h3>
                {grupo.blocos.length > 0 ? (
                  <ul className="mt-2 grid gap-1">
                    {grupo.blocos.map((bloco) => {
                      const materia = bloco.materiaId ? nomeDaMateria.get(bloco.materiaId) : undefined;
                      const linha = (
                        <>
                          <span className="w-28 shrink-0 text-sm tabular-nums text-muted">{faixaDeHorario(bloco)}</span>
                          <span className="min-w-0 break-words">
                            {bloco.titulo}
                            {materia && materia !== bloco.titulo ? (
                              <span className="text-muted"> · {materia}</span>
                            ) : null}
                          </span>
                        </>
                      );
                      return (
                        <li key={bloco.id}>
                          {alterando ? (
                            <button
                              type="button"
                              className="flex w-full cursor-pointer items-baseline gap-3 rounded-lg py-1.5 text-left underline decoration-line underline-offset-4"
                              aria-label={`Editar ${bloco.titulo}, ${faixaDeHorario(bloco)}`}
                              onClick={() => editarBloco(bloco)}
                            >
                              {linha}
                            </button>
                          ) : (
                            <div className="flex items-baseline gap-3 py-1.5">{linha}</div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-muted">Livre</p>
                )}
              </li>
            ))}
          </ul>
        ) : !alterando ? (
          <p className="mt-3 text-muted">
            Cadastre uma vez os horários que se repetem toda semana, como treino, estudo e almoço.
          </p>
        ) : null}
      </section>
    </main>
  );
}

function FormularioLembrete({ item, onFechar }: { item: ItemAgenda | null; onFechar: () => void }) {
  const [titulo, setTitulo] = useState(item?.titulo ?? "");
  const [dia, setDia] = useState(item?.dia ?? "");
  const [hora, setHora] = useState(paraCampoHora(item?.inicio ?? null));
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    setErro(null);
    setAviso(null);
    setSalvando(true);
    const inicio = deCampoHora(hora);
    const entrada = {
      tipo: "tarefa" as const,
      titulo,
      categoria: "outro" as const,
      dias: [],
      dia: dia || null,
      inicio,
      // O término só existe em compromissos antigos: fica enquanto a hora não muda.
      fim: item && item.inicio === inicio ? item.fim : null,
      materiaId: null,
    };
    try {
      if (item) {
        await repo.agenda.atualizar(item.id, entrada);
        onFechar();
        return;
      }
      await repo.agenda.criar(entrada);
      setTitulo("");
      setDia("");
      setHora("");
      setAviso("Anotado.");
    } catch (falha) {
      setErro(mensagemErro(falha, "Não foi possível guardar. Tente de novo."));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar} className="mt-4 grid gap-4">
      <div>
        <Rotulo htmlFor="titulo-lembrete">Lembrete</Rotulo>
        <input
          id="titulo-lembrete"
          className="campo"
          value={titulo}
          maxLength={120}
          placeholder="Ex.: Pagar a inscrição"
          onChange={(evento) => setTitulo(evento.target.value)}
        />
      </div>
      <div className="flex flex-wrap gap-4">
        <div>
          <Rotulo htmlFor="dia-lembrete">Data (opcional)</Rotulo>
          <input
            id="dia-lembrete"
            type="date"
            className="campo"
            value={dia}
            onChange={(evento) => setDia(evento.target.value)}
          />
        </div>
        {dia ? (
          <div>
            <Rotulo htmlFor="hora-lembrete">Hora (opcional)</Rotulo>
            <input
              id="hora-lembrete"
              type="time"
              className="campo"
              value={hora}
              onChange={(evento) => setHora(evento.target.value)}
            />
          </div>
        ) : null}
      </div>
      <Rodape
        item={item}
        erro={erro}
        aviso={aviso}
        salvando={salvando}
        novo="Anotar"
        excluir="Confirmar exclusão"
        onFechar={onFechar}
      />
    </form>
  );
}

function FormularioBloco({
  item,
  materias,
  onFechar,
}: {
  item: ItemAgenda | null;
  materias: Materia[];
  onFechar: () => void;
}) {
  const [titulo, setTitulo] = useState(item?.titulo ?? "");
  const [categoria, setCategoria] = useState<CategoriaAgenda>(item?.categoria ?? "estudo");
  const [dias, setDias] = useState<number[]>(item?.dias ?? []);
  const [inicio, setInicio] = useState(paraCampoHora(item?.inicio ?? null));
  const [fim, setFim] = useState(paraCampoHora(item?.fim ?? null));
  const [materiaId, setMateriaId] = useState(item?.materiaId ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    setErro(null);
    setAviso(null);
    setSalvando(true);
    const entrada = {
      tipo: "bloco" as const,
      titulo,
      categoria,
      dias,
      dia: null,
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
      // Os dias e a categoria ficam, para cadastrar vários horários seguidos.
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

      <div>
        <Rotulo htmlFor="titulo-item">Nome</Rotulo>
        <input
          id="titulo-item"
          className="campo"
          value={titulo}
          maxLength={120}
          placeholder={categoria === "outro" ? "Ex.: Faculdade" : "Opcional. Ex.: Treino de perna"}
          onChange={(evento) => setTitulo(evento.target.value)}
        />
      </div>

      <div className="flex flex-wrap gap-4">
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
          <Rotulo htmlFor="fim-item">Término</Rotulo>
          <input
            id="fim-item"
            type="time"
            className="campo"
            value={fim}
            onChange={(evento) => setFim(evento.target.value)}
          />
        </div>
      </div>

      {categoria === "estudo" && materias.length > 0 ? (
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

      <Rodape
        item={item}
        erro={erro}
        aviso={aviso}
        salvando={salvando}
        novo="Adicionar"
        excluir={item && item.dias.length > 1 ? "Excluir de todos os dias" : "Confirmar exclusão"}
        onFechar={onFechar}
      />
    </form>
  );
}

/** Mensagens e botões, iguais nos dois formulários. */
function Rodape({
  item,
  erro,
  aviso,
  salvando,
  novo,
  excluir,
  onFechar,
}: {
  item: ItemAgenda | null;
  erro: string | null;
  aviso: string | null;
  salvando: boolean;
  novo: string;
  excluir: string;
  onFechar: () => void;
}) {
  return (
    <>
      {erro ? <Aviso texto={erro} /> : null}
      {aviso ? (
        <p className="text-sm text-pine" role="status">
          {aviso}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primario" disabled={salvando}>
          {salvando ? "Salvando…" : item ? "Salvar" : novo}
        </button>
        {item ? (
          <>
            <button type="button" className="btn" onClick={onFechar}>
              Cancelar
            </button>
            <Confirmar
              rotulo="Excluir"
              confirmar={excluir}
              onConfirmar={async () => {
                await repo.agenda.remover(item.id);
                onFechar();
              }}
            />
          </>
        ) : null}
      </div>
    </>
  );
}
