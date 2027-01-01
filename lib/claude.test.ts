import { describe, expect, it } from "vitest";
import { PERGUNTA_CONFERIR, SUGESTOES, montarPedido, paginasDoPedido, textoDosItens } from "./claude";

const base = { materia: "Direito Administrativo", pdf: "Aula 01", pergunta: "O que é autotutela?" };

describe("pedido para o Claude", () => {
  it("leva a matéria, a pergunta, o trecho e o texto da página", () => {
    const pedido = montarPedido({ ...base, trecho: "poder de autotutela", paginas: [{ pagina: 7, texto: "Súmula 473" }] });
    expect(pedido).toContain("Matéria: Direito Administrativo");
    expect(pedido).toContain("Minha pergunta: O que é autotutela?");
    expect(pedido).toContain("poder de autotutela");
    expect(pedido).toContain('Texto da página 7:\n"""\nSúmula 473');
  });

  it("sem pergunta, pede uma explicação", () => {
    expect(montarPedido({ ...base, pergunta: "  ", paginas: [] })).toContain(SUGESTOES[0].pergunta);
  });

  it("leva o resumo de memória para conferir, com a página", () => {
    const pedido = montarPedido({
      ...base,
      pergunta: PERGUNTA_CONFERIR,
      resumo: " anulação é ex nunc ",
      paginas: [{ pagina: 2, texto: "ex tunc" }],
    });
    expect(pedido).toContain("O que está errado");
    expect(pedido).toContain('Meu resumo, de memória:\n"""\nanulação é ex nunc\n"""');
    expect(pedido).toContain("Texto da página 2");
  });

  it("não cria bloco para página sem texto e avisa quando ela vai como imagem", () => {
    const pedido = montarPedido({ ...base, comoImagem: true, paginas: [{ pagina: 3, texto: " " }] });
    expect(pedido).not.toContain("Texto da página");
    expect(pedido).toContain("escaneada");
    expect(pedido).toContain("Se você não recebeu a imagem");
  });

  it("não passa do começo nem do fim do PDF", () => {
    expect(paginasDoPedido(1, 10, true)).toEqual([1, 2]);
    expect(paginasDoPedido(10, 10, true)).toEqual([9, 10]);
    expect(paginasDoPedido(5, 10, true)).toEqual([4, 5, 6]);
    expect(paginasDoPedido(5, 10, false)).toEqual([5]);
  });

  it("mantém as quebras de linha e ignora marcações sem texto", () => {
    const itens = [{ str: "Art. 5º", hasEOL: false }, { type: "beginMarkedContent" }, { str: "Todos", hasEOL: true }, { str: "são iguais" }];
    expect(textoDosItens(itens)).toBe("Art. 5º Todos\nsão iguais");
  });
});
