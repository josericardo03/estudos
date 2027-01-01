#!/bin/bash
# Backup completo do Foco: banco (pg_dump), login, PDFs e figuras.
#
#   bash foco-backup.sh                     faz o backup em ~/Backups-Foco
#   bash foco-backup.sh restaurar <pasta>   devolve um backup a um projeto Supabase NOVO e vazio
#
# O backup só lê do Supabase. A senha e a chave são pedidas na hora, não aparecem na tela
# e não são gravadas em lugar nenhum. Nunca coloque a pasta de backup no GitHub: ela tem os
# seus PDFs e o seu e-mail.
#
# Compatível com o bash 3.2, que é o que vem no Mac.

set -euo pipefail
umask 077
export LC_ALL=C

DESTINO="$HOME/Backups-Foco"

erro() {
  printf '\n❌ %s\n' "$1" >&2
  exit 1
}

# ---------- ferramentas ----------

# O pg_dump precisa ser da mesma versão do servidor ou mais novo: usa o mais novo que achar.
achar_postgres() {
  local pasta versao melhor=0
  PGBIN=""
  for pasta in \
    "$(dirname "$(command -v pg_dump 2>/dev/null || echo /nenhum/x)")" \
    /Applications/Postgres.app/Contents/Versions/*/bin \
    "$HOME"/Applications/Postgres.app/Contents/Versions/*/bin \
    /opt/homebrew/opt/libpq/bin /opt/homebrew/opt/postgresql@*/bin \
    /usr/local/opt/libpq/bin /usr/local/opt/postgresql@*/bin; do
    [ -x "$pasta/pg_dump" ] && [ -x "$pasta/psql" ] || continue
    versao=$("$pasta/pg_dump" --version 2>/dev/null | sed -E 's/^[^0-9]*([0-9]+).*/\1/') || continue
    case "$versao" in '' | *[!0-9]*) continue ;; esac
    if [ "$versao" -gt "$melhor" ]; then
      melhor=$versao
      PGBIN=$pasta
    fi
  done
  [ -n "$PGBIN" ] || erro "Não achei o pg_dump neste computador.
   Baixe o Postgres.app em https://postgresapp.com/downloads.html, arraste para a pasta
   Aplicativos, abra uma vez e rode este script de novo."
}

# ---------- acesso ----------

pedir_acesso() {
  local texto
  printf '\n1/3 Cole o endereço "Session pooler" do projeto (Connect, no topo do Supabase) e tecle Enter:\n> '
  read -r texto
  # postgresql://postgres.REF:[SENHA]@HOST:PORTA/postgres (a senha colada junto é ignorada)
  local padrao='^postgres(ql)?://(postgres\.([a-z0-9]+))(:.*)?@([a-z0-9.-]+\.pooler\.supabase\.com)(:[0-9]+)?/postgres'
  texto=$(printf '%s' "$texto" | tr -d "[:space:]\"'")
  [[ "$texto" =~ $padrao ]] || erro 'Esse endereço não é o "Session pooler". Ele começa com postgresql://postgres. e tem pooler.supabase.com no meio.'
  export PGUSER="${BASH_REMATCH[2]}"
  REF="${BASH_REMATCH[3]}"
  export PGHOST="${BASH_REMATCH[5]}"
  # 5432 é a porta do modo sessão; a 6543 (transação) não serve para o pg_dump.
  export PGPORT=5432 PGDATABASE=postgres PGSSLMODE=require PGCONNECT_TIMEOUT=20
  API="https://$REF.supabase.co/storage/v1"

  printf '\n2/3 Cole a senha do banco (ela não aparece na tela) e tecle Enter:\n> '
  read -r -s PGPASSWORD
  export PGPASSWORD
  [ -n "$PGPASSWORD" ] || erro "A senha ficou vazia."

  printf '\n\n3/3 Cole a chave secreta, que começa com sb_secret_ (ela não aparece na tela) e tecle Enter:\n> '
  read -r -s CHAVE
  printf '\n\n'
  CHAVE=$(printf '%s' "$CHAVE" | tr -d '[:space:]')
  case "$CHAVE" in
    sb_publishable_*) erro "Essa é a chave pública (publishable). Preciso da secreta, que começa com sb_secret_." ;;
    sb_secret_* | eyJ*) ;;
    *) erro "Essa chave não parece a secreta, que começa com sb_secret_." ;;
  esac
  [[ "$CHAVE" =~ ^[A-Za-z0-9._-]+$ ]] || erro "A chave tem caracteres estranhos. Copie de novo."

  sql 'select 1' >/dev/null || erro "Não consegui entrar no banco. Confira a senha e se o projeto não está pausado."
}

sql() {
  "$PGBIN/psql" -X -q -At -F '	' -v ON_ERROR_STOP=1 -c "$1" </dev/null
}

# curl com a chave pela entrada padrão, para ela não aparecer na lista de processos.
pedir_api() {
  {
    printf 'header = "apikey: %s"\n' "$CHAVE"
    # A chave antiga (service_role, um JWT) também precisa ir no Authorization; a nova não pode.
    case "$CHAVE" in eyJ*) printf 'header = "Authorization: Bearer %s"\n' "$CHAVE" ;; esac
  } | curl -K - -sS --fail --connect-timeout 20 --retry 3 "$@"
}

# ---------- apoio ----------

tamanho() { echo $(($(wc -c <"$1"))); }

nome_seguro() {
  [[ "$1" =~ ^[A-Za-z0-9._/-]+$ ]] && [[ "$1" != *..* ]] && [[ "$1" != /* ]]
}

# Linhas de cada tabela, contadas dentro do próprio banco.sql.
contar_no_dump() {
  awk '
    /^COPY public\./ && !dentro { split($2, p, "."); tabela = p[2]; n = 0; dentro = 1; next }
    dentro && $0 == "\\." { print tabela "\t" n; dentro = 0; next }
    dentro { n++ }
  ' "$1" | sort
}

LISTA_ARQUIVOS="select bucket_id, name, coalesce((metadata->>'size')::bigint, -1) from storage.objects where name not like '%.emptyFolderPlaceholder' order by 1, 2"

# ---------- backup ----------

fazer_backup() {
  local nome pasta pronta bucket arquivo bytes total n=0 falhas=0
  achar_postgres
  echo "Backup completo do Foco. Nada é alterado no seu Supabase."
  pedir_acesso

  nome="foco-$(date +%Y-%m-%d-%H%M%S)"
  pronta="$DESTINO/$nome"
  pasta="$pronta-incompleto"
  mkdir -p "$pasta/arquivos"

  echo "→ Baixando o banco..."
  "$PGBIN/pg_dump" --schema=public --no-owner >"$pasta/banco.bruto" </dev/null ||
    erro "O pg_dump falhou (mensagem acima). Se falar em \"version mismatch\", instale o Postgres.app mais novo."
  # O esquema public já vem pronto em todo projeto, e só a Supabase pode mudar os padrões dela.
  sed -E -e 's/^((CREATE|COMMENT ON) SCHEMA public|(GRANT|REVOKE) .* ON SCHEMA public )/-- \1/' \
    -e 's/^(ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin )/-- \1/' \
    "$pasta/banco.bruto" >"$pasta/banco.sql"
  rm "$pasta/banco.bruto"
  grep -q '^-- PostgreSQL database dump complete' "$pasta/banco.sql" || erro "O arquivo do banco veio cortado. Rode de novo."
  contar_no_dump "$pasta/banco.sql" >"$pasta/contagem.txt"
  grep -q '^materias	' "$pasta/contagem.txt" || erro "Não achei as tabelas do Foco nesse projeto. É o projeto certo?"

  echo "→ Baixando o seu login..."
  "$PGBIN/pg_dump" --data-only --no-owner --table=auth.users --table=auth.identities >"$pasta/login.sql" </dev/null ||
    erro "Não consegui copiar o login."

  # Buckets e regras de acesso dos arquivos.
  {
    sql "select format('insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values (%L, %L, %L, %L, %L) on conflict (id) do nothing;', id, name, public, file_size_limit, allowed_mime_types) from storage.buckets order by id"
    sql "select format('create policy %I on storage.objects as %s for %s to %s%s%s;', policyname, permissive, cmd,
           (select string_agg(quote_ident(r), ', ') from unnest(roles) r),
           ' using (' || qual || ')', ' with check (' || with_check || ')')
         from pg_policies where schemaname = 'storage' and tablename = 'objects' order by policyname"
  } >"$pasta/armazenamento.sql"

  sql "$LISTA_ARQUIVOS" >"$pasta/lista-arquivos.txt"
  total=$(($(wc -l <"$pasta/lista-arquivos.txt")))
  echo "→ Baixando $total PDFs e figuras..."
  while IFS='	' read -r bucket arquivo bytes; do
    n=$((n + 1))
    printf '\r   %s de %s' "$n" "$total"
    if ! nome_seguro "$bucket/$arquivo"; then
      printf '\n   nome que não sei baixar: %s/%s\n' "$bucket" "$arquivo"
      falhas=$((falhas + 1))
      continue
    fi
    mkdir -p "$(dirname "$pasta/arquivos/$bucket/$arquivo")"
    if ! pedir_api -o "$pasta/arquivos/$bucket/$arquivo" "$API/object/$bucket/$arquivo"; then
      printf '\n   falhou: %s/%s\n' "$bucket" "$arquivo"
      falhas=$((falhas + 1))
    elif [ "$bytes" -ge 0 ] && [ "$(tamanho "$pasta/arquivos/$bucket/$arquivo")" -ne "$bytes" ]; then
      printf '\n   veio cortado: %s/%s\n' "$bucket" "$arquivo"
      falhas=$((falhas + 1))
    fi
  done <"$pasta/lista-arquivos.txt"
  [ "$total" -eq 0 ] || echo
  [ "$falhas" -eq 0 ] || erro "$falhas de $total arquivos não vieram. O que baixou está em $pasta, mas o backup está INCOMPLETO. Confira a chave secreta e rode de novo."

  cp "$0" "$pasta/foco-backup.sh"
  mv "$pasta" "$pronta"

  echo
  echo "✅ Backup completo em: $pronta"
  echo
  sed 's/^/   /' "$pronta/contagem.txt"
  echo "   PDFs e figuras	$total"
  echo "   Tamanho	$(du -sh "$pronta" | cut -f1)"
  echo
  echo "Copie essa pasta também para um HD externo ou pendrive. Não coloque no GitHub."
  if command -v open >/dev/null 2>&1; then open "$DESTINO" || true; fi
}

# ---------- restauração ----------

restaurar() {
  local origem="${1:-}" resposta ocupado bucket arquivo bytes tipo total n=0 falhas=0 jatem depois
  local so_arquivos=0
  [ "${2:-}" = "--so-arquivos" ] && so_arquivos=1
  [ -f "$origem/banco.sql" ] && [ -f "$origem/login.sql" ] && [ -f "$origem/lista-arquivos.txt" ] ||
    erro "Diga a pasta do backup: bash foco-backup.sh restaurar ~/Backups-Foco/foco-AAAA-MM-DD-HHMMSS"
  case "${origem%/}" in *-incompleto) erro "Esse backup ficou incompleto. Use outro." ;; esac
  achar_postgres
  echo "Restauração do Foco. Use os dados de um projeto Supabase NOVO e vazio, não os do projeto atual."
  pedir_acesso

  if [ "$so_arquivos" -eq 0 ]; then
    ocupado=$(sql "select (select count(*) from pg_tables where schemaname = 'public') + (select count(*) from auth.users) + (select count(*) from storage.objects)")
    [ "$ocupado" -eq 0 ] || erro "O projeto $REF já tem dados, então não mexi em nada. Crie um projeto novo e tente com ele."
    printf 'Vou restaurar no projeto %s. Digite sim para continuar: ' "$REF"
    read -r resposta
    [ "$resposta" = "sim" ] || erro "Cancelado. Nada foi alterado."

    echo "→ Restaurando o banco e o login..."
    # Tudo numa transação: se algo falhar, o projeto continua vazio.
    "$PGBIN/psql" -X -q -v ON_ERROR_STOP=1 --single-transaction \
      -c 'set session_replication_role = replica' \
      -f "$origem/banco.sql" -f "$origem/login.sql" -f "$origem/armazenamento.sql" \
      -c "notify pgrst, 'reload schema'" >/dev/null </dev/null ||
      erro "A restauração do banco falhou e foi desfeita. O projeto continua vazio."
  fi

  depois=$(while IFS='	' read -r tabela _; do
    printf '%s\t%s\n' "$tabela" "$(sql "select count(*) from public.\"$tabela\"")"
  done <"$origem/contagem.txt")
  [ "$depois" = "$(cat "$origem/contagem.txt")" ] || erro "As contagens não batem com as do backup."

  total=$(($(wc -l <"$origem/lista-arquivos.txt")))
  echo "→ Enviando $total PDFs e figuras..."
  jatem=$(sql "$LISTA_ARQUIVOS")
  while IFS='	' read -r bucket arquivo bytes; do
    n=$((n + 1))
    printf '\r   %s de %s' "$n" "$total"
    if grep -qxF "$bucket	$arquivo	$bytes" <<<"$jatem"; then continue; fi
    case "$arquivo" in
      *.pdf) tipo=application/pdf ;;
      *.png) tipo=image/png ;;
      *) tipo=application/octet-stream ;;
    esac
    if ! pedir_api -o /dev/null -X POST -H "Content-Type: $tipo" \
      --data-binary "@$origem/arquivos/$bucket/$arquivo" "$API/object/$bucket/$arquivo"; then
      printf '\n   falhou: %s/%s\n' "$bucket" "$arquivo"
      falhas=$((falhas + 1))
    fi
  done <"$origem/lista-arquivos.txt"
  [ "$total" -eq 0 ] || echo
  [ "$falhas" -eq 0 ] || erro "O banco voltou, mas $falhas arquivos não subiram. Repita o comando com --so-arquivos no fim."

  echo
  echo "✅ Tudo restaurado no projeto $REF."
  echo "Falta apontar o app para ele: troque NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
  echo "na Vercel, publique de novo, e ponha o endereço do app em Authentication → URL Configuration."
}

case "${1:-}" in
  '') fazer_backup ;;
  restaurar) restaurar "${2:-}" "${3:-}" ;;
  *) erro "Uso: bash foco-backup.sh   ou   bash foco-backup.sh restaurar <pasta>" ;;
esac
