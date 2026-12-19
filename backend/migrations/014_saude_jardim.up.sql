CREATE TABLE public.saude_jardim (
    usuario_id BIGINT NOT NULL,
    organizacao_id BIGINT NOT NULL,
    estado JSONB NOT NULL,
    revisao BIGINT NOT NULL DEFAULT 1,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now(),

    PRIMARY KEY (usuario_id, organizacao_id),

    FOREIGN KEY (usuario_id, organizacao_id)
        REFERENCES usuarios_organizacoes
        (usuario_id, organizacao_id)
        ON DELETE RESTRICT,

    CHECK (jsonb_typeof(estado) = 'object')
);
