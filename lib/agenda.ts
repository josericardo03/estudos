import { chaveDia } from "./datas";
import { ErroEstudo } from "./erros";
import type { CategoriaAgenda, ItemAgenda } from "./types";

export type EntradaAgenda = Omit<ItemAgenda, "id" | "feitaEm" | "createdAt">;

export const CATEGORIAS: { id: CategoriaAgenda; nome: string }[] = [
  { id: "estudo", nome: "Estudo" },
  { id: "treino", nome: "Treino" },
  { id: "refeicao", nome: "Refeição" },
  { id: "outro", nome: "Outro" },
];

/** Na ordem em que a semana aparece na tela. O id segue Date.getDay(). */
export const DIAS_DA_SEMANA = [
  { id: 1, curto: "Seg", nome: "Segunda" },
  { id: 2, curto: "Ter", nome: "Terça" },
  { id: 3, curto: "Qua", nome: "Quarta" },
  { id: 4, curto: "Qui", nome: "Quinta" },
  { id: 5, curto: "Sex", nome: "Sexta" },
  { id: 6, curto: "Sáb", nome: "Sábado" },
  { id: 0, curto: "Dom", nome: "Domingo" },
];

const MEIA_NOITE = 24 * 60;

/** "07:30" para minutos desde a meia-noite. */
export function deCampoHora(texto: string) {
  const partes = /^(\d{2}):(\d{2})/.exec(texto);
  if (!partes) return null;
  const minutos = Number(partes[1]) * 60 + Number(partes[2]);
  return minutos < MEIA_NOITE ? minutos : null;
}

export function paraCampoHora(minutos: number | null) {
  if (minutos === null) return "";
  const noDia = minutos % MEIA_NOITE;
  return `${String(Math.floor(noDia / 60)).padStart(2, "0")}:${String(noDia % 60).padStart(2, "0")}`;
}

export function faixaDeHorario(item: Pick<ItemAgenda, "inicio" | "fim">) {
  if (item.inicio === null) return "";
  return item.fim === null
    ? paraCampoHora(item.inicio)
    : `${paraCampoHora(item.inicio)} às ${paraCampoHora(item.fim)}`;
}

/** Confere o item e descarta os campos que não valem para o tipo dele. */
export function prepararItemAgenda(entrada: EntradaAgenda): EntradaAgenda {
  const { tipo, inicio } = entrada;
  const categoria = tipo === "bloco" ? entrada.categoria : "outro";
  const nomeDaCategoria =
    tipo === "bloco" && categoria !== "outro" ? CATEGORIAS.find((item) => item.id === categoria)?.nome : "";
  const titulo = entrada.titulo.trim() || nomeDaCategoria;
  if (!titulo) throw new ErroEstudo("Escreva um nome.");

  if (tipo === "tarefa") {
    return { tipo, titulo, categoria, dias: [], dia: entrada.dia, inicio: null, fim: null, materiaId: null };
  }

  const dias = tipo === "bloco" ? [...new Set(entrada.dias)].filter((dia) => dia >= 0 && dia <= 6).sort() : [];
  if (tipo === "bloco" && !dias.length) throw new ErroEstudo("Escolha pelo menos um dia da semana.");
  if (tipo === "compromisso" && !entrada.dia) throw new ErroEstudo("Escolha o dia do compromisso.");
  if (inicio === null) throw new ErroEstudo("Informe a hora de início.");
  // Terminar à 00:00 é terminar no fim do dia.
  const fim = entrada.fim === 0 ? MEIA_NOITE : entrada.fim;
  if (tipo === "bloco" && fim === null) throw new ErroEstudo("Informe a hora de término.");
  if (fim !== null && fim <= inicio) throw new ErroEstudo("O término precisa ser depois do início.");

  return {
    tipo,
    titulo,
    categoria,
    dias,
    dia: tipo === "compromisso" ? entrada.dia : null,
    inicio,
    fim,
    materiaId: categoria === "estudo" ? entrada.materiaId : null,
  };
}

function porHorario(a: ItemAgenda, b: ItemAgenda) {
  return (a.inicio ?? 0) - (b.inicio ?? 0) || (a.fim ?? a.inicio ?? 0) - (b.fim ?? b.inicio ?? 0);
}

export function blocosDaSemana(itens: ItemAgenda[], diaDaSemana: number) {
  return itens.filter((item) => item.tipo === "bloco" && item.dias.includes(diaDaSemana)).sort(porHorario);
}

export type Situacao = "passou" | "agora" | "depois";

/** Blocos e compromissos do dia, em ordem de horário. */
export function horariosDoDia(itens: ItemAgenda[], agora: number): { item: ItemAgenda; situacao: Situacao }[] {
  const data = new Date(agora);
  const minuto = data.getHours() * 60 + data.getMinutes();
  const hoje = chaveDia(agora);
  const compromissos = itens.filter((item) => item.tipo === "compromisso" && item.dia === hoje);
  return [...blocosDaSemana(itens, data.getDay()), ...compromissos].sort(porHorario).map((item) => {
    const inicio = item.inicio ?? 0;
    // Compromisso sem término: conta como agora só no minuto em que começa.
    const fim = item.fim ?? inicio + 1;
    return { item, situacao: minuto < inicio ? "depois" : minuto < fim ? "agora" : "passou" };
  });
}

function porPrazo(a: ItemAgenda, b: ItemAgenda) {
  return (a.dia ?? "9999").localeCompare(b.dia ?? "9999") || a.createdAt - b.createdAt;
}

export function tarefasPendentes(itens: ItemAgenda[]) {
  return itens.filter((item) => item.tipo === "tarefa" && item.feitaEm === null).sort(porPrazo);
}

/** O que dá para fazer hoje: sem prazo, com prazo até hoje, e o que já foi feito hoje. */
export function tarefasDoDia(itens: ItemAgenda[], agora: number) {
  const hoje = chaveDia(agora);
  const pendentes = tarefasPendentes(itens).filter((item) => !item.dia || item.dia <= hoje);
  const feitas = itens
    .filter((item) => item.tipo === "tarefa" && item.feitaEm !== null && chaveDia(item.feitaEm) === hoje)
    .sort((a, b) => (a.feitaEm ?? 0) - (b.feitaEm ?? 0));
  return [...pendentes, ...feitas];
}

/** Compromissos de hoje em diante e os que já passaram (os mais recentes primeiro). */
export function separarCompromissos(itens: ItemAgenda[], agora: number) {
  const hoje = chaveDia(agora);
  const todos = itens
    .filter((item) => item.tipo === "compromisso")
    .sort((a, b) => (a.dia ?? "").localeCompare(b.dia ?? "") || porHorario(a, b));
  return {
    proximos: todos.filter((item) => (item.dia ?? "") >= hoje),
    passados: todos.filter((item) => (item.dia ?? "") < hoje).reverse(),
  };
}
