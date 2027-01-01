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

/** Confere o item e descarta os campos que não valem para o tipo dele. O que não é bloco vira lembrete (tarefa). */
export function prepararItemAgenda(entrada: EntradaAgenda): EntradaAgenda {
  const { categoria } = entrada;
  if (entrada.tipo !== "bloco") {
    const titulo = entrada.titulo.trim();
    if (!titulo) throw new ErroEstudo("Escreva o lembrete.");
    // Sem data não há hora, e um término antes do início não vale.
    const inicio = entrada.dia ? entrada.inicio : null;
    const fim = inicio !== null && entrada.fim !== null && entrada.fim > inicio ? entrada.fim : null;
    return { tipo: "tarefa", titulo, categoria: "outro", dias: [], dia: entrada.dia, inicio, fim, materiaId: null };
  }

  const nomeDaCategoria = categoria === "outro" ? "" : CATEGORIAS.find((item) => item.id === categoria)?.nome;
  const titulo = entrada.titulo.trim() || nomeDaCategoria;
  if (!titulo) throw new ErroEstudo("Escreva um nome.");
  const dias = [...new Set(entrada.dias)].filter((dia) => dia >= 0 && dia <= 6).sort();
  if (!dias.length) throw new ErroEstudo("Escolha pelo menos um dia da semana.");
  const { inicio } = entrada;
  // Terminar à 00:00 é terminar no fim do dia.
  const fim = entrada.fim === 0 ? MEIA_NOITE : entrada.fim;
  if (inicio === null) throw new ErroEstudo("Informe a hora de início.");
  if (fim === null) throw new ErroEstudo("Informe a hora de término.");
  if (fim <= inicio) throw new ErroEstudo("O término precisa ser depois do início.");
  const materiaId = categoria === "estudo" ? entrada.materiaId : null;
  return { tipo: "bloco", titulo, categoria, dias, dia: null, inicio, fim, materiaId };
}

function porHorario(a: ItemAgenda, b: ItemAgenda) {
  return (a.inicio ?? 0) - (b.inicio ?? 0) || (a.fim ?? a.inicio ?? 0) - (b.fim ?? b.inicio ?? 0);
}

export function blocosDaSemana(itens: ItemAgenda[], diaDaSemana: number) {
  return itens.filter((item) => item.tipo === "bloco" && item.dias.includes(diaDaSemana)).sort(porHorario);
}

/** Junta os dias com os mesmos horários: "Segunda a sexta" em vez de cinco listas iguais. */
export function semanaAgrupada(itens: ItemAgenda[]): { nome: string; blocos: ItemAgenda[] }[] {
  const grupos: { chave: string; posicoes: number[]; blocos: ItemAgenda[] }[] = [];
  DIAS_DA_SEMANA.forEach((dia, posicao) => {
    const blocos = blocosDaSemana(itens, dia.id);
    const chave = blocos.map((bloco) => bloco.id).join();
    const igual = grupos.find((grupo) => grupo.chave === chave);
    if (igual) igual.posicoes.push(posicao);
    else grupos.push({ chave, posicoes: [posicao], blocos });
  });
  return grupos.map(({ posicoes, blocos }) => {
    const nomes = posicoes.map((posicao, i) => (i ? DIAS_DA_SEMANA[posicao].nome.toLowerCase() : DIAS_DA_SEMANA[posicao].nome));
    const ultimo = nomes.length - 1;
    const seguidos = posicoes[ultimo] - posicoes[0] === ultimo;
    if (ultimo === 0) return { nome: nomes[0], blocos };
    if (seguidos && ultimo >= 2) return { nome: `${nomes[0]} a ${nomes[ultimo]}`, blocos };
    return { nome: `${nomes.slice(0, -1).join(", ")} e ${nomes[ultimo]}`, blocos };
  });
}

/** Tudo o que não é bloco da semana. Os compromissos antigos entram aqui. */
export function ehLembrete(item: ItemAgenda) {
  return item.tipo !== "bloco";
}

export type Situacao = "passou" | "agora" | "depois";

/** Blocos da semana e lembretes com hora marcada para hoje, em ordem de horário. */
export function horariosDoDia(itens: ItemAgenda[], agora: number): { item: ItemAgenda; situacao: Situacao }[] {
  const data = new Date(agora);
  const minuto = data.getHours() * 60 + data.getMinutes();
  const hoje = chaveDia(agora);
  const comHora = itens.filter((item) => ehLembrete(item) && item.dia === hoje && item.inicio !== null);
  return [...blocosDaSemana(itens, data.getDay()), ...comHora].sort(porHorario).map((item) => {
    const inicio = item.inicio ?? 0;
    // Sem término: conta como agora só no minuto em que começa.
    const fim = item.fim ?? inicio + 1;
    return { item, situacao: minuto < inicio ? "depois" : minuto < fim ? "agora" : "passou" };
  });
}

function porPrazo(a: ItemAgenda, b: ItemAgenda) {
  return (
    (a.dia ?? "9999").localeCompare(b.dia ?? "9999") ||
    (a.inicio ?? 1440) - (b.inicio ?? 1440) ||
    a.createdAt - b.createdAt
  );
}

export function pendentes(itens: ItemAgenda[]) {
  return itens.filter((item) => ehLembrete(item) && item.feitaEm === null).sort(porPrazo);
}

export function feitos(itens: ItemAgenda[]) {
  return itens
    .filter((item) => ehLembrete(item) && item.feitaEm !== null)
    .sort((a, b) => (b.feitaEm ?? 0) - (a.feitaEm ?? 0));
}

/** A lista de hoje: sem data, com data até hoje e o que já foi feito hoje. Com hora hoje, fica nos horários do dia. */
export function lembretesDoDia(itens: ItemAgenda[], agora: number) {
  const hoje = chaveDia(agora);
  const foraDoHorario = (item: ItemAgenda) => item.dia !== hoje || item.inicio === null;
  return [
    ...pendentes(itens).filter((item) => !item.dia || item.dia <= hoje),
    ...feitos(itens).filter((item) => chaveDia(item.feitaEm ?? 0) === hoje),
  ].filter(foraDoHorario);
}
