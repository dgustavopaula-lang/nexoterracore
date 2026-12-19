"use strict";

const express = require("express");

module.exports = function ({ pool, autenticar }) {
    const router = express.Router();

    router.use((req, res, next) => {
        res.set("Cache-Control", "no-store");
        next();
    });

    router.use(autenticar);

    router.use((req, res, next) => {
        const a = req.auth || {};

        if (
            a.tipo === "api_key" ||
            !Number.isSafeInteger(a.sessaoId) ||
            !Number.isSafeInteger(a.usuarioId) ||
            !Number.isSafeInteger(a.organizacaoId) ||
            a.usuarioId <= 0 ||
            a.organizacaoId <= 0
        ) {
            return res.status(403).json({
                ok: false,
                erro: "Sessao individual necessaria."
            });
        }

        next();
    });

    router.get("/health", (req, res) => {
        res.json({
            ok: true,
            sistema: "NexoTerraCore",
            modulo: "Jardim Interno Gold",
            versao: "4.1.0",
            autenticado: true
        });
    });

    router.get("/jardim", async (req, res, next) => {
        try {
            const { rows } = await pool.query(
                `SELECT estado, revisao, atualizado_em
                 FROM public.saude_jardim
                 WHERE usuario_id = $1
                 AND organizacao_id = $2`,
                [
                    req.auth.usuarioId,
                    req.auth.organizacaoId
                ]
            );

            res.json({
                ok: true,
                registro: rows[0] || null
            });

        } catch (erro) {
            next(erro);
        }
    });


    router.post("/jardim", async (req, res, next) => {
        try {
            const { estado, revisao } = req.body || {};

            if (
                !estado ||
                typeof estado !== "object" ||
                Array.isArray(estado) ||
                !estado.dias ||
                typeof estado.dias !== "object" ||
                Array.isArray(estado.dias) ||
                !Number.isSafeInteger(revisao) ||
                revisao < 0
            ) {
                return res.status(400).json({
                    erro: "Registro ou revisao invalida."
                });
            }

            const dados = {
                dias: estado.dias,
                inicio: estado.inicio
            };

            const json = JSON.stringify(dados);

            if (Buffer.byteLength(json) > 1000000) {
                return res.status(413).json({
                    erro: "Registro muito grande."
                });
            }

            const parametros = [
                req.auth.usuarioId,
                req.auth.organizacaoId,
                json
            ];

            let resultado;

            if (revisao === 0) {
                resultado = await pool.query(
                    `INSERT INTO public.saude_jardim
                    (usuario_id, organizacao_id, estado)
                    VALUES ($1, $2, $3::jsonb)
                    ON CONFLICT DO NOTHING
                    RETURNING revisao, atualizado_em`,
                    parametros
                );
            } else {
                resultado = await pool.query(
                    `UPDATE public.saude_jardim
                    SET estado = $3::jsonb,
                        revisao = revisao + 1,
                        atualizado_em = now()
                    WHERE usuario_id = $1
                      AND organizacao_id = $2
                      AND revisao = $4
                    RETURNING revisao, atualizado_em`,
                    [...parametros, revisao]
                );
            }

            if (!resultado.rowCount) {
                return res.status(409).json({
                    erro: "Conflito de sincronizacao."
                });
            }

            res.json({
                ok: true,
                registro: resultado.rows[0]
            });
        } catch (erro) {
            next(erro);
        }
    });

    return router;
};
