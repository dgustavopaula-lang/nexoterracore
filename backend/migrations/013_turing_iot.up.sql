CREATE TABLE turing_iot_telemetria (
    id BIGSERIAL PRIMARY KEY,
    organizacao_id BIGINT NOT NULL,
    usuario_id BIGINT NOT NULL,
    origem VARCHAR(100) NOT NULL,
    interface VARCHAR(32) NOT NULL,
    estado VARCHAR(20) NOT NULL,
    rx_bytes BIGINT NOT NULL CHECK (rx_bytes >= 0),
    tx_bytes BIGINT NOT NULL CHECK (tx_bytes >= 0),
    rx_packets BIGINT NOT NULL CHECK (rx_packets >= 0),
    tx_packets BIGINT NOT NULL CHECK (tx_packets >= 0),
    rx_errors BIGINT NOT NULL CHECK (rx_errors >= 0),
    tx_errors BIGINT NOT NULL CHECK (tx_errors >= 0),
    rx_dropped BIGINT NOT NULL CHECK (rx_dropped >= 0),
    tx_dropped BIGINT NOT NULL CHECK (tx_dropped >= 0),
    coletado_em TIMESTAMPTZ NOT NULL,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_turing_iot_vinculo
        FOREIGN KEY (usuario_id, organizacao_id)
        REFERENCES usuarios_organizacoes
        (usuario_id, organizacao_id)
        ON DELETE RESTRICT,
    UNIQUE (
        organizacao_id,
        origem,
        interface,
        coletado_em
    )
);

CREATE INDEX idx_turing_iot_organizacao_data
ON turing_iot_telemetria
(organizacao_id, coletado_em DESC);
