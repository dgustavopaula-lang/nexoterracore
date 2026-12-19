"use strict";

const express = require("express");

module.exports = function ({ autenticar }) {
    const router = express.Router();

    router.get("/catalogo", (req, res) => {
        res.json({
            ok: true,
            aplicativo: "English Edutech 3x3",
            versao: "1.0.0",
            plataforma: "NexoTerraCore",
            metodologia: {
                meses: 3,
                aulas_semanais: 3,
                total_aulas: 36,
                fases: [
                    "Destravar",
                    "Construir",
                    "Conversar"
                ]
            },
            planos: [
                {
                    nome: "Experimental",
                    valor_centavos: 0,
                    minutos: 25
                },
                {
                    nome: "Metodo 3x3",
                    valor_centavos: 84000,
                    aulas_mensais: 12
                },
                {
                    nome: "Plano leve",
                    valor_centavos: 56000,
                    aulas_mensais: 8
                }
            ]
        });
    });

    router.get("/health", autenticar, (req, res) => {
        res.json({
            ok: true,
            modulo: "English Edutech",
            autenticado: true
        });
    });

    return router;
};
