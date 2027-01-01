import { describe, expect, it } from "vitest";
import {
  deCampoHora,
  faixaDeHorario,
  horariosDoDia,
  lembretesDoDia,
  paraCampoHora,
  prepararItemAgenda,
  semanaAgrupada,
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
  it("lembrete só exige o texto, e só guarda a hora quando há data", () => {
    const lembrete = entrada({ tipo: "tarefa", titulo: " Pagar ", inicio: 600, fim: null });
    expect(prepararItemAgenda(lembrete)).toMatchObject({ titulo: "Pagar", dias: [], dia: null, inicio: null });
    expect(prepararItemAgenda({ ...lembrete, dia: "2027-01-04" }).inicio).toBe(600);
    expect(() => prepararItemAgenda({ ...lembrete, titulo: " " })).toThrow("Escreva");
  });
  it("compromisso antigo vira lembrete ao ser editado e mantém o término", () => {
    const antigo = entrada({ tipo: "compromisso", titulo: "Dentista", dia: "2027-01-04" });
    expect(prepararItemAgenda(antigo)).toMatchObject({ tipo: "tarefa", inicio: 420, fim: 480 });
    expect(prepararItemAgenda({ ...antigo, fim: 400 }).fim).toBeNull();
  });
});

describe("semanaAgrupada", () => {
  const nomes = (itens: ItemAgenda[]) => semanaAgrupada(itens).map((grupo) => [grupo.nome, grupo.blocos.length]);
  it("junta os dias iguais", () => {
    expect(nomes([item({ dias: [1, 2, 3, 4, 5] })])).toEqual([["Segunda a sexta", 1], ["Sábado e domingo", 0]]);
    expect(nomes([item({ dias: [1, 3, 5] })])).toEqual([
      ["Segunda, quarta e sexta", 1],
      ["Terça, quinta, sábado e domingo", 0],
    ]);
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
  it("junta blocos do dia e lembretes com hora hoje, em ordem", () => {
    const itens = [
      item({ titulo: "Estudo", inicio: 840, fim: 960 }),
      item({ titulo: "Almoço", inicio: 720, fim: 780 }),
      item({ titulo: "Terça", dias: [2] }),
      item({ titulo: "Dentista", tipo: "tarefa", dias: [], dia: "2027-01-04", inicio: 600, fim: null }),
      item({ titulo: "Antigo", tipo: "compromisso", dias: [], dia: "2027-01-04", inicio: 1000, fim: null }),
      item({ titulo: "Sem hora", tipo: "tarefa", dias: [], dia: "2027-01-04", inicio: null, fim: null }),
      item({ titulo: "Amanhã", tipo: "tarefa", dias: [], dia: "2027-01-05", inicio: 600 }),
    ];
    expect(horariosDoDia(itens, AGORA).map(({ item, situacao }) => [item.titulo, situacao])).toEqual([
      ["Dentista", "passou"],
      ["Almoço", "agora"],
      ["Estudo", "depois"],
      ["Antigo", "depois"],
    ]);
  });
  it("lista o que está aberto até hoje e o que foi feito hoje, sem repetir o que tem hora hoje", () => {
    const lembrete = (titulo: string, parcial: Partial<ItemAgenda>) =>
      item({ titulo, tipo: "tarefa", dias: [], inicio: null, fim: null, ...parcial });
    const itens = [
      lembrete("feito hoje", { feitaEm: AGORA - 1000 }),
      lembrete("feito ontem", { feitaEm: AGORA - 86_400_000 }),
      lembrete("sem data", {}),
      lembrete("de ontem", { dia: "2027-01-03", inicio: 600 }),
      lembrete("com hora hoje", { dia: "2027-01-04", inicio: 600 }),
      lembrete("de amanhã", { dia: "2027-01-05" }),
    ];
    expect(lembretesDoDia(itens, AGORA).map((t) => t.titulo)).toEqual(["de ontem", "sem data", "feito hoje"]);
  });
});
