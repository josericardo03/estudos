export const CLAUDE_URL = "https://claude.ai/new";

export type TextoDePagina = { pagina: number; texto: string };

export type PedidoClaude = {
  materia: string;
  pdf: string;
  pergunta: string;
  /** Trecho que você selecionou no PDF. Vazio quando a pergunta é sobre a página toda. */
  trecho?: string;
  /** O que você escreveu de memória, para o Claude conferir. */
  resumo?: string;
  paginas: TextoDePagina[];
  /** A página é escaneada e vai como imagem, colada à parte. */
  comoImagem?: boolean;
};

export const SUGESTOES = [
  { nome: "Explicar", pergunta: "Explique este conteúdo de forma simples, com um exemplo prático." },
  { nome: "Resumir", pergunta: "Resuma os pontos que mais caem em prova, em tópicos curtos." },
  {
    nome: "Criar questões",
    pergunta: "Crie 5 questões no estilo de concurso sobre este conteúdo. Coloque o gabarito comentado só no final.",
  },
] as const;

export const PERGUNTA_CONFERIR = `Escrevi um resumo de memória depois de ler este conteúdo. Compare com o texto da página e responda:
1. O que está errado, com a correção.
2. O que faltou de importante para prova. Ignore detalhes menores e diferenças de redação.
3. Um card para cada erro ou falta, mesmo que seja um só. Cada card é uma frase curta, em uma linha, com a parte que preciso lembrar entre chaves duplas. Exemplo: O prazo é de {{5 anos}}.
Se estiver tudo certo, diga isso e não invente erros.`;

/** Junta os pedaços de texto do PDF, respeitando as quebras de linha do arquivo. */
export function textoDosItens(itens: readonly object[]) {
  return itens
    .map((item) => {
      if (!("str" in item) || typeof item.str !== "string") return "";
      return `${item.str}${"hasEOL" in item && item.hasEOL ? "\n" : " "}`;
    })
    .join("")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** A página aberta e, se pedido, a anterior e a seguinte. */
export function paginasDoPedido(pagina: number, total: number, vizinhas: boolean) {
  if (!vizinhas) return [pagina];
  return [pagina - 1, pagina, pagina + 1].filter((numero) => numero >= 1 && numero <= total);
}

/** Monta o texto que vai para a área de transferência, pronto para colar no Claude. */
export function montarPedido({ materia, pdf, pergunta, trecho, resumo, paginas, comoImagem }: PedidoClaude) {
  const partes = [
    "Estou estudando para concurso público. Responda em português e avise quando algo não estiver no material ou puder estar desatualizado.",
    `Matéria: ${materia}\nPDF: ${pdf}`,
    `Minha pergunta: ${pergunta.trim() || SUGESTOES[0].pergunta}`,
  ];
  if (trecho?.trim()) partes.push(`Trecho que selecionei:\n"""\n${trecho.trim()}\n"""`);
  if (resumo?.trim()) partes.push(`Meu resumo, de memória:\n"""\n${resumo.trim()}\n"""`);
  if (comoImagem) partes.push("A página é escaneada, e a imagem dela deve estar colada nesta conversa. Se você não recebeu a imagem, avise e espere eu colar antes de responder.");
  for (const { pagina, texto } of paginas) {
    if (texto.trim()) partes.push(`Texto da página ${pagina}:\n"""\n${texto.trim()}\n"""`);
  }
  return partes.join("\n\n");
}
