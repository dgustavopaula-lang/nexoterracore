"use strict";

const express = require("express");

module.exports = function ({ pool, autenticar }) {
    const router = express.Router();

    router.use(autenticar);

    router.use((req, res, next) => {
        const auth = req.auth || {};

        if (
            !Number.isSafeInteger(auth.organizacaoId) ||
            !Number.isSafeInteger(auth.usuarioId) ||
            !Array.isArray(auth.scopes) ||
            !auth.scopes.includes("turing:iot")
        ) {
            return res.status(403).json({
                ok: false,
                erro: "Permissao IoT necessaria."
            });
        }

        next();
    });

    router.get("/health", (req, res) => {
        res.json({
            ok: true,
            modulo: "Turing Network IoT",
            autenticado: true
        });
    });

    router.get("/telemetria", async (req, res, next) => {
        try {
            const resultado = await pool.query(
                `SELECT *
                 FROM turing_iot_telemetria
                 WHERE organizacao_id = $1
                 ORDER BY coletado_em DESC
                 LIMIT 100`,
                [req.auth.organizacaoId]
            );

            res.json({
                ok: true,
                total: resultado.rows.length,
                registros: resultado.rows
            });
        } catch (erro) {
            next(erro);
        }
    });


    router.post("/telemetria", async (req, res, next) => {
        try {
            const d = req.body || {};
            const campos = [
                "rx_bytes", "tx_bytes",
                "rx_packets", "tx_packets",
                "rx_errors", "tx_errors",
                "rx_dropped", "tx_dropped"
            ];

            if (
                typeof d.origem !== "string" ||
                !d.origem.trim() ||
                d.origem.length > 100 ||
                typeof d.interface !== "string" ||
                !d.interface.trim() ||
                d.interface.length > 32 ||
                !["up", "down", "unknown", "dormant"].includes(d.estado) ||
                typeof d.timestamp !== "string" ||
                !Number.isFinite(Date.parse(d.timestamp)) ||
                campos.some(c =>
                    !Number.isSafeInteger(d[c]) || d[c] < 0
                )
            ) {
                return res.status(400).json({
                    ok: false,
                    erro: "Telemetria invalida."
                });
            }

            const resultado = await pool.query(
                `INSERT INTO turing_iot_telemetria (
                    organizacao_id, usuario_id,
                    origem, interface, estado,
                    rx_bytes, tx_bytes,
                    rx_packets, tx_packets,
                    rx_errors, tx_errors,
                    rx_dropped, tx_dropped,
                    coletado_em
                ) VALUES (
                    $1,$2,$3,$4,$5,$6,$7,
                    $8,$9,$10,$11,$12,$13,$14
                )
                ON CONFLICT (
                    organizacao_id, origem,
                    interface, coletado_em
                ) DO NOTHING
                RETURNING id`,
                [
                    req.auth.organizacaoId,
                    req.auth.usuarioId,
                    d.origem,
                    d.interface,
                    d.estado,
                    ...campos.map(c => d[c]),
                    d.timestamp
                ]
            );

            return res.status(
                resultado.rowCount ? 201 : 200
            ).json({
                ok: true,
                duplicado: resultado.rowCount === 0,
                mensagem: "Telemetria recebida."
            });

        } catch (erro) {
            next(erro);
        }
    });

    return router;
};
