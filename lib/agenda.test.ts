import { describe, expect, it } from "vitest";
import {
  deCampoHora,
  faixaDeHorario,
  horariosDoDia,
  paraCampoHora,
  prepararItemAgenda,
  separarCompromissos,
  tarefasDoDia,
  type EntradaAgenda,
} from "./agenda";
import type { ItemAgenda } from "./types";

// Segunda-feira, 4 de janeiro de 2027, 12:30.
const AGORA = new Date(2027, 0, 4, 12, 30).getTime();

const entrada = (parcial: Partial<EntradaAgenda>): EntradaAgenda => ({
  tipo: "bloco",
  titulo: "",
  categoria: "treino",
  dias: [1],
  dia: null,
  inicio: 420,
  fim: 480,
  materiaId: null,
  ...parcial,
});
let conta = 0;
const item = (parcial: Partial<ItemAgenda>): ItemAgenda => ({
  ...entrada({}),
  id: String(++conta),
  feitaEm: null,
  createdAt: conta,
  ...parcial,
});

describe("prepararItemAgenda", () => {
  it("usa o nome da categoria quando o bloco não tem nome", () => {
    expect(prepararItemAgenda(entrada({})).titulo).toBe("Treino");
    expect(() => prepararItemAgenda(entrada({ categoria: "outro" }))).toThrow("nome");
  });
  it("exige dias, horas e término depois do início", () => {
    expect(() => prepararItemAgenda(entrada({ dias: [] }))).toThrow("dia da semana");
    expect(() => prepararItemAgenda(entrada({ inicio: null }))).toThrow("início");
    expect(() => prepararItemAgenda(entrada({ fim: null }))).toThrow("término");
    expect(() => prepararItemAgenda(entrada({ fim: 420 }))).toThrow("depois do início");
  });
  it("aceita terminar à meia-noite", () => {
    expect(prepararItemAgenda(entrada({ inicio: 1380, fim: 0 })).fim).toBe(1440);
  });
  it("só guarda a matéria em bloco de estudo", () => {
    expect(prepararItemAgenda(entrada({ materiaId: "m" })).materiaId).toBeNull();
    expect(prepararItemAgenda(entrada({ categoria: "estudo", materiaId: "m" })).materiaId).toBe("m");
  });
  it("compromisso exige o dia, mas não o término; tarefa só precisa do nome", () => {
    const compromisso = entrada({ tipo: "compromisso", titulo: "Dentista", fim: null });
    expect(() => prepararItemAgenda(compromisso)).toThrow("dia do compromisso");
    expect(prepararItemAgenda({ ...compromisso, dia: "2027-01-04" })).toMatchObject({ dias: [], fim: null });
    expect(prepararItemAgenda(entrada({ tipo: "tarefa", titulo: " Pagar " }))).toMatchObject({
      titulo: "Pagar",
      dias: [],
      inicio: null,
      fim: null,
    });
  });
});

describe("horas", () => {
  it("vai e volta do campo de hora", () => {
    expect(deCampoHora("07:05")).toBe(425);
    expect(paraCampoHora(425)).toBe("07:05");
    expect(paraCampoHora(1440)).toBe("00:00");
    expect(deCampoHora("")).toBeNull();
    expect(faixaDeHorario({ inicio: 720, fim: null })).toBe("12:00");
  });
});

describe("dia", () => {
  it("junta blocos do dia da semana e compromissos da data, em ordem", () => {
    const itens = [
      item({ titulo: "Estudo", inicio: 840, fim: 960 }),
      item({ titulo: "Almoço", inicio: 720, fim: 780 }),
      item({ titulo: "Terça", dias: [2] }),
      item({ titulo: "Dentista", tipo: "compromisso", dias: [], dia: "2027-01-04", inicio: 600, fim: null }),
      item({ titulo: "Amanhã", tipo: "compromisso", dias: [], dia: "2027-01-05", inicio: 600 }),
    ];
    expect(horariosDoDia(itens, AGORA).map(({ item, situacao }) => [item.titulo, situacao])).toEqual([
      ["Dentista", "passou"],
      ["Almoço", "agora"],
      ["Estudo", "depois"],
    ]);
  });
  it("mostra tarefas abertas até hoje e as feitas hoje", () => {
    const tarefa = (titulo: string, parcial: Partial<ItemAgenda>) => item({ titulo, tipo: "tarefa", dias: [], ...parcial });
    const itens = [
      tarefa("feita hoje", { feitaEm: AGORA - 1000 }),
      tarefa("feita ontem", { feitaEm: AGORA - 86_400_000 }),
      tarefa("sem prazo", {}),
      tarefa("de ontem", { dia: "2027-01-03" }),
      tarefa("de amanhã", { dia: "2027-01-05" }),
    ];
    expect(tarefasDoDia(itens, AGORA).map((t) => t.titulo)).toEqual(["de ontem", "sem prazo", "feita hoje"]);
  });
  it("separa compromissos passados dos próximos", () => {
    const itens = ["2027-01-05", "2027-01-03", "2027-01-04"].map((dia) => item({ tipo: "compromisso", dia }));
    const { proximos, passados } = separarCompromissos(itens, AGORA);
    expect(proximos.map((i) => i.dia)).toEqual(["2027-01-04", "2027-01-05"]);
    expect(passados.map((i) => i.dia)).toEqual(["2027-01-03"]);
  });
});
