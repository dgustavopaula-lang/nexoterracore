CREATE TABLE IF NOT EXISTS jogos_partidas (
  id BIGSERIAL PRIMARY KEY,
  jogo VARCHAR(40) NOT NULL,
  versao VARCHAR(20) NOT NULL,
  fase SMALLINT NOT NULL CHECK (fase BETWEEN 1 AND 99),
  concluida BOOLEAN NOT NULL,
  pequis INTEGER NOT NULL CHECK (pequis BETWEEN 0 AND 10000),
  letras VARCHAR(4) NOT NULL DEFAULT '',
  tempo_segundos INTEGER NOT NULL CHECK (tempo_segundos BETWEEN 0 AND 86400),
  vidas_restantes SMALLINT NOT NULL CHECK (vidas_restantes BETWEEN 0 AND 99),
  registrado_no_cliente_em TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jogos_partidas_jogo_criado_em
  ON jogos_partidas (jogo, criado_em DESC);
