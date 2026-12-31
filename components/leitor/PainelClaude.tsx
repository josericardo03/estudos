"use client";

import { useEffect, useState } from "react";
import { CLAUDE_URL, SUGESTOES, montarPedido, paginasDoPedido, textoDosItens, type TextoDePagina } from "@/lib/claude";
import type { DocumentoPdf } from "@/lib/pdf";
import { Aviso } from "../ui";

type Trecho = { pagina: number; texto: string };
type Leitura = { documento: DocumentoPdf; pagina: number; vizinhas: boolean; paginas: TextoDePagina[] };

const LADO_MAIOR_DA_IMAGEM = 2000;

async function lerPagina(documento: DocumentoPdf, numero: number): Promise<TextoDePagina> {
  const pagina = await documento.getPage(numero);
  const conteudo = await pagina.getTextContent();
  return { pagina: numero, texto: textoDosItens(conteudo.items) };
}

/** Desenha a página à parte, para a imagem não depender do zoom do leitor. */
async function imagemDaPagina(documento: DocumentoPdf, numero: number) {
  const pagina = await documento.getPage(numero);
  const base = pagina.getViewport({ scale: 1 });
  const viewport = pagina.getViewport({ scale: LADO_MAIOR_DA_IMAGEM / Math.max(base.width, base.height) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await pagina.render({ canvas, viewport }).promise;
  return new Promise<Blob>((resolver, recusar) => {
    canvas.toBlob((blob) => (blob ? resolver(blob) : recusar(new Error("Imagem vazia."))), "image/png");
  });
}

/** Leva a página e a pergunta para o Claude, em outra aba. Nada é enviado pelo app: você cola lá. */
export function PainelClaude({
  documento,
  pagina,
  materia,
  pdf,
  selecao,
}: {
  documento: DocumentoPdf;
  pagina: number;
  materia: string;
  pdf: string;
  selecao: string | null;
}) {
  const [pergunta, setPergunta] = useState("");
  const [vizinhas, setVizinhas] = useState(false);
  const [leitura, setLeitura] = useState<Leitura | null>(null);
  const [trecho, setTrecho] = useState<Trecho | null>(selecao ? { pagina, texto: selecao } : null);
  const [selecaoVista, setSelecaoVista] = useState(selecao);
  const [recado, setRecado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [manual, setManual] = useState<string | null>(null);

  // A seleção some ao clicar no painel, então o último trecho fica guardado aqui.
  if (selecao !== selecaoVista) {
    setSelecaoVista(selecao);
    if (selecao) setTrecho({ pagina, texto: selecao });
  }

  useEffect(() => {
    let ativo = true;
    void Promise.all(paginasDoPedido(pagina, documento.numPages, vizinhas).map((numero) => lerPagina(documento, numero)))
      .then((paginas) => {
        if (ativo) setLeitura({ documento, pagina, vizinhas, paginas });
      })
      .catch(() => {
        if (ativo) setLeitura({ documento, pagina, vizinhas, paginas: [] });
      });
    return () => {
      ativo = false;
    };
  }, [documento, pagina, vizinhas]);

  const pronta =
    leitura && leitura.documento === documento && leitura.pagina === pagina && leitura.vizinhas === vizinhas ? leitura : null;
  const semTexto = pronta !== null && !pronta.paginas.some((item) => item.pagina === pagina && item.texto);
  const trechoAtual = trecho?.pagina === pagina ? trecho.texto : "";

  async function copiarImagem() {
    setErro(null);
    setRecado(null);
    try {
      // A promessa vai dentro do ClipboardItem porque o Safari exige a chamada no próprio clique.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": imagemDaPagina(documento, pagina) })]);
      setRecado("Imagem copiada. Cole no Claude e depois volte para copiar a pergunta.");
    } catch {
      setErro("O navegador não deixou copiar a imagem. Tire um print da página e cole no Claude.");
    }
  }

  async function copiarEAbrir() {
    if (!pronta) return;
    const texto = montarPedido({ materia, pdf, pergunta, trecho: trechoAtual, paginas: pronta.paginas, comoImagem: semTexto });
    setErro(null);
    setRecado(null);
    setManual(null);
    try {
      // Copia antes de abrir: com o foco na outra aba, o navegador recusa a cópia.
      await navigator.clipboard.writeText(texto);
    } catch {
      setManual(texto);
      setErro("O navegador não deixou copiar. Copie o texto abaixo e cole no Claude.");
      return;
    }
    const aba = window.open(CLAUDE_URL, "_blank");
    if (aba) aba.opener = null;
    setRecado(aba ? "Copiado. Na aba do Claude, cole e envie." : "Copiado. O navegador segurou a nova aba: use o link abaixo.");
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto">
      <section className="cartao shrink-0 p-4">
        <h2 className="font-serif text-2xl">Perguntar ao Claude</h2>
        <p className="mt-1 text-sm text-muted">
          Copia a página {pagina} com a sua pergunta e abre o Claude em outra aba. Lá, é só colar e enviar.
        </p>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Perguntas prontas">
          {SUGESTOES.map((sugestao) => (
            <button
              key={sugestao.nome}
              type="button"
              className="btn"
              aria-pressed={pergunta === sugestao.pergunta}
              onClick={() => setPergunta(sugestao.pergunta)}
            >
              {sugestao.nome}
            </button>
          ))}
        </div>

        <label className="rotulo mt-3" htmlFor="pergunta-claude">
          Sua pergunta
        </label>
        <textarea
          id="pergunta-claude"
          className="campo"
          rows={4}
          value={pergunta}
          onChange={(evento) => setPergunta(evento.target.value)}
          placeholder="Em branco, pede uma explicação simples"
        />

        {trechoAtual ? (
          <div className="mt-3 rounded-xl bg-[var(--campo-bg)] px-3 py-2">
            <p className="text-xs tracking-wider text-pine">TRECHO SELECIONADO</p>
            <p className="mt-1 line-clamp-4 text-sm">{trechoAtual}</p>
            <button type="button" className="btn mt-2" onClick={() => setTrecho(null)}>
              Tirar o trecho
            </button>
          </div>
        ) : null}

        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={vizinhas} onChange={(evento) => setVizinhas(evento.target.checked)} />
          Incluir a página anterior e a seguinte
        </label>

        {semTexto ? (
          <div className="mt-3">
            <p className="text-sm text-muted">
              Esta página não tem texto para copiar, deve ser escaneada. Copie a imagem, cole no Claude e depois copie a pergunta.
            </p>
            <button type="button" className="btn mt-2" onClick={() => void copiarImagem()}>
              Copiar imagem da página
            </button>
          </div>
        ) : null}

        <button type="button" className="btn btn-primario mt-4" disabled={!pronta} onClick={() => void copiarEAbrir()}>
          {pronta ? "Copiar e abrir o Claude" : "Lendo a página…"}
        </button>

        <div aria-live="polite">{recado ? <p className="mt-3 text-sm text-pine">{recado}</p> : null}</div>
        {erro ? (
          <div className="mt-3">
            <Aviso texto={erro} />
          </div>
        ) : null}
        {manual ? (
          <textarea
            className="campo mt-3"
            rows={6}
            readOnly
            value={manual}
            aria-label="Texto para copiar"
            onFocus={(evento) => evento.currentTarget.select()}
          />
        ) : null}
        <p className="mt-3 text-sm">
          <a href={CLAUDE_URL} target="_blank" rel="noopener noreferrer">
            Abrir o Claude sem copiar
          </a>
        </p>
      </section>
    </div>
  );
}
