-- 016: EduTech Malanje (RASCUNHO) - alunos pseudonimos e progresso em missoes.
-- Sem nome, foto, telefone ou localizacao. Nao concede escopos a nenhuma API Key.
BEGIN;

CREATE TABLE IF NOT EXISTS edutech_alunos (
  id                           BIGSERIAL PRIMARY KEY,
  organizacao_id               BIGINT NOT NULL REFERENCES organizacoes(id) ON DELETE RESTRICT,
  codigo                       VARCHAR(20) NOT NULL CHECK (codigo ~ '^ALU-[0-9]{3,6}$'),
  autorizacao_responsavel_em   TIMESTAMPTZ NOT NULL,
  criado_por_usuario_id        BIGINT REFERENCES usuarios(id) ON DELETE SET NULL,
  criado_em                    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organizacao_id, codigo),
  UNIQUE (organizacao_id, id)
);

CREATE TABLE IF NOT EXISTS edutech_progresso (
  id                       BIGSERIAL PRIMARY KEY,
  organizacao_id           BIGINT NOT NULL REFERENCES organizacoes(id) ON DELETE RESTRICT,
  aluno_id                 BIGINT NOT NULL,
  missao                   VARCHAR(20) NOT NULL CHECK (missao IN ('missao-01')),
  palavra                  VARCHAR(20) NOT NULL CHECK (palavra IN ('soil','seed','planting')),
  observacao               VARCHAR(300) NOT NULL CHECK (btrim(observacao) <> ''),
  registrado_em            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  validado_em              TIMESTAMPTZ,
  validado_por_usuario_id  BIGINT REFERENCES usuarios(id) ON DELETE SET NULL,
  UNIQUE (organizacao_id, aluno_id, missao, palavra),
  -- o aluno precisa ser da mesma organizacao
  FOREIGN KEY (organizacao_id, aluno_id) REFERENCES edutech_alunos (organizacao_id, id) ON DELETE RESTRICT
);

COMMIT;
