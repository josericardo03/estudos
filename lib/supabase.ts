import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

export function chaveSupabase() {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  );
}

/**
 * Decidido na hora do build: as variáveis NEXT_PUBLIC_* viram texto fixo no código,
 * então o empacotador descarta o lado que não vale (Dexie na nuvem, Supabase no local).
 */
export const SUPABASE_CONFIGURADO = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
);

export function supabaseConfigurado() {
  return SUPABASE_CONFIGURADO;
}

/** A tabela ainda não foi criada (falta rodar uma atualização de supabase/atualizacoes). */
export function tabelaNaoExiste(erro: { code?: string } | null) {
  // PGRST205: a API não conhece a tabela. 42P01: o próprio Postgres não a encontrou.
  return erro?.code === "PGRST205" || erro?.code === "42P01";
}

let cliente: SupabaseClient | null = null;

export function supabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = chaveSupabase();
  if (!url || !chave) {
    throw new Error("Supabase sem URL ou chave.");
  }
  if (!cliente) cliente = createBrowserClient(url, chave);
  return cliente;
}
