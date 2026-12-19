CREATE TABLE IF NOT EXISTS public.turing_games_partidas (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id BIGINT NOT NULL,
    organizacao_id BIGINT NOT NULL,

    jogo VARCHAR(30) NOT NULL
        CHECK (jogo IN ('damas', 'xadrez', 'paciencia')),

    status VARCHAR(20) NOT NULL DEFAULT 'em_andamento'
        CHECK (status IN (
            'em_andamento', 'concluida', 'abandonada'
        )),

    estado JSONB NOT NULL DEFAULT '{}'::jsonb,
    pontuacao INTEGER NOT NULL DEFAULT 0,
    revisao BIGINT NOT NULL DEFAULT 1,

    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),

    FOREIGN KEY (usuario_id, organizacao_id)
        REFERENCES usuarios_organizacoes
        (usuario_id, organizacao_id)
        ON DELETE RESTRICT,

    CHECK (jsonb_typeof(estado) = 'object'),
    CHECK (pontuacao >= 0),
    CHECK (revisao >= 1)
);

CREATE INDEX IF NOT EXISTS idx_turing_games_usuario
ON public.turing_games_partidas (
    organizacao_id,
    usuario_id,
    jogo,
    atualizado_em DESC
);
