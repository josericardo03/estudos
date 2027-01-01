"use client";

import { useEffect, useState } from "react";
import { CLAUDE_URL, paginasDoPedido, textoDosItens, type TextoDePagina } from "@/lib/claude";
import type { DocumentoPdf } from "@/lib/pdf";
import { Aviso } from "../ui";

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

/** Lê a página, copia o pedido e abre o Claude em outra aba. Nada é enviado pelo app: você cola lá. */
export function EnviarAoClaude({
  documento,
  pagina,
  rotulo,
  montar,
}: {
  documento: DocumentoPdf;
  pagina: number;
  rotulo: string;
  montar: (paginas: TextoDePagina[], comoImagem: boolean) => string;
}) {
  const [vizinhas, setVizinhas] = useState(false);
  const [leitura, setLeitura] = useState<Leitura | null>(null);
  const [recado, setRecado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [manual, setManual] = useState<string | null>(null);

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
    const texto = montar(pronta.paginas, semTexto);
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
    <>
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
        {pronta ? rotulo : "Lendo a página…"}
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
    </>
  );
}
