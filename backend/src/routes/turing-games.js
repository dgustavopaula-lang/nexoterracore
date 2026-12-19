const express = require("express");

module.exports = function ({ pool, autenticar }) {
    const router = express.Router();

    const jogos = Object.freeze([
        "damas",
        "xadrez",
        "paciencia"
    ]);

    router.use(autenticar);

    router.use((req, res, next) => {
        const a = req.auth || {};

        if (!a.usuarioId || !a.organizacaoId) {
            return res.status(403).json({
                erro: "Contexto de usuario ou organizacao ausente"
            });
        }

        next();
    });

    router.get("/health", (req, res) => {
        res.json({
            modulo: "Turing Games",
            versao: "1.0.0",
            status: "online",
            jogos
        });
    });

    router.get("/catalogo", (req, res) => {
        res.json({
            jogos: [
                { id: "damas", nome: "Turing Damas" },
                { id: "xadrez", nome: "Turing Chess" },
                { id: "paciencia", nome: "Turing Cards" }
            ]
        });
    });

    router.get("/partidas", async (req, res, next) => {
        try {
            const { rows } = await pool.query(
                `SELECT id, jogo, status, pontuacao,
                        revisao, criado_em, atualizado_em
                 FROM public.turing_games_partidas
                 WHERE usuario_id = $1
                   AND organizacao_id = $2
                 ORDER BY atualizado_em DESC
                 LIMIT 100`,
                [
                    req.auth.usuarioId,
                    req.auth.organizacaoId
                ]
            );

            res.json({ partidas: rows });
        } catch (erro) {
            next(erro);
        }
    });


    // Criar partida
    router.post("/partidas", async (req, res, next) => {
        try {
            const { jogo, estado = {} } = req.body || {};

            if (!jogos.includes(jogo) ||
                !estado || typeof estado !== "object" ||
                Array.isArray(estado)) {
                return res.status(400).json({
                    erro: "Jogo ou estado invalido"
                });
            }

            const { rows } = await pool.query(
                `INSERT INTO public.turing_games_partidas
                    (usuario_id, organizacao_id, jogo, estado)
                 VALUES ($1, $2, $3, $4::jsonb)
                 RETURNING *`,
                [
                    req.auth.usuarioId,
                    req.auth.organizacaoId,
                    jogo,
                    JSON.stringify(estado)
                ]
            );

            res.status(201).json(rows[0]);
        } catch (erro) {
            next(erro);
        }
    });

    // Recuperar partida
    router.get("/partidas/:id", async (req, res, next) => {
        try {
            if (!/^[1-9][0-9]{0,17}$/.test(req.params.id)) {
                return res.status(400).json({
                    erro: "ID invalido"
                });
            }

            const { rows } = await pool.query(
                `SELECT *
                 FROM public.turing_games_partidas
                 WHERE id = $1
                   AND usuario_id = $2
                   AND organizacao_id = $3`,
                [
                    req.params.id,
                    req.auth.usuarioId,
                    req.auth.organizacaoId
                ]
            );

            if (!rows.length) {
                return res.status(404).json({
                    erro: "Partida nao encontrada"
                });
            }

            res.json(rows[0]);
        } catch (erro) {
            next(erro);
        }
    });

    // Atualizar progresso
    router.patch("/partidas/:id", async (req, res, next) => {
        try {
            const {
                estado,
                revisao,
                status = "em_andamento"
            } = req.body || {};

            if (!/^[1-9][0-9]{0,17}$/.test(req.params.id) ||
                !estado || typeof estado !== "object" ||
                Array.isArray(estado) ||
                !Number.isSafeInteger(revisao) ||
                revisao < 1 ||
                !["em_andamento", "concluida",
                  "abandonada"].includes(status)) {
                return res.status(400).json({
                    erro: "Dados invalidos"
                });
            }

            const { rows } = await pool.query(
                `UPDATE public.turing_games_partidas
                 SET estado = $1::jsonb,
                     status = $2,
                     revisao = revisao + 1,
                     atualizado_em = now()
                 WHERE id = $3
                   AND usuario_id = $4
                   AND organizacao_id = $5
                   AND revisao = $6
                   AND status = 'em_andamento'
                 RETURNING *`,
                [
                    JSON.stringify(estado),
                    status,
                    req.params.id,
                    req.auth.usuarioId,
                    req.auth.organizacaoId,
                    revisao
                ]
            );

            if (!rows.length) {
                return res.status(409).json({
                    erro: "Partida indisponivel ou revisao desatualizada"
                });
            }

            res.json(rows[0]);
        } catch (erro) {
            next(erro);
        }
    });

    return router;
};
