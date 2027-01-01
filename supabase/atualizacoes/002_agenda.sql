-- Rotina: blocos que se repetem na semana, compromissos com dia e hora, e tarefas.
-- Só cria uma tabela nova. Não altera nem apaga nada. Pode rodar mais de uma vez.
-- No Supabase: SQL Editor, New query, cole este arquivo inteiro e clique em Run.

-- Horas em minutos desde a meia-noite. Em "dias", 0 é domingo e 6 é sábado.
create table if not exists agenda (
  id uuid primary key,
  user_id uuid not null default auth.uid(),
  tipo text not null check (tipo in ('bloco', 'compromisso', 'tarefa')),
  titulo text not null,
  categoria text not null default 'outro' check (categoria in ('estudo', 'treino', 'refeicao', 'outro')),
  dias smallint[] not null default '{}' check (dias <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  dia date,
  inicio integer check (inicio between 0 and 1439),
  fim integer check (fim between 1 and 1440 and fim > inicio),
  materia_id uuid references materias (id) on delete set null,
  feita_em timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists agenda_materia_id_idx on agenda (materia_id);

-- Só o dono lê e altera as próprias linhas.
alter table agenda enable row level security;
drop policy if exists agenda_dono on agenda;
create policy agenda_dono on agenda
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
grant select, insert, update, delete on agenda to authenticated;

-- Faz a API enxergar a tabela na hora.
notify pgrst, 'reload schema';
