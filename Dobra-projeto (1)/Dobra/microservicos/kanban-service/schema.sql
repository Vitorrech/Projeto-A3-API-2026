BEGIN;

CREATE SCHEMA IF NOT EXISTS kanban;
REVOKE ALL ON SCHEMA kanban FROM PUBLIC;

CREATE TABLE kanban.quadros (
  id serial PRIMARY KEY,
  dono_id varchar(128) NOT NULL,
  nome text NOT NULL CHECK (length(trim(nome)) BETWEEN 1 AND 120),
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX quadros_por_dono ON kanban.quadros (dono_id, criado_em, id);

CREATE TABLE kanban.tarefas (
  id serial PRIMARY KEY,
  quadro_id integer NOT NULL REFERENCES kanban.quadros(id) ON DELETE CASCADE,
  titulo text NOT NULL CHECK (length(trim(titulo)) BETWEEN 1 AND 200),
  descricao text NOT NULL DEFAULT '' CHECK (length(descricao) <= 5000),
  prazo date,
  etapa text NOT NULL DEFAULT 'a_fazer' CHECK (etapa IN ('a_fazer', 'em_andamento', 'concluido')),
  criado_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tarefas_por_quadro ON kanban.tarefas (quadro_id, criado_em, id);

COMMIT;
