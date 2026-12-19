"use strict";

const express = require("express");

module.exports = function criarRotasTuringExpedicao({ autenticar }) {
  const router = express.Router();

  router.use(autenticar);

  router.get("/camadas", (req, res) => {
    res.json({
      ok: true,
      sistema: "NexoTerraCore",
      jogo: "Turing Moto Brasil",
      versao: "1.0.0",
      modo: "simulacao",
      camadas: [
        { id: "terras-raras", fonte: "SGB" },
        { id: "geologia", fonte: "SGB" },
        { id: "agricultura", fonte: "INCRA/Sentinel-2" },
        { id: "rodovias", fonte: "OpenStreetMap" },
        { id: "amazonia", fonte: "INPE" },
        { id: "litoral", fonte: "IBGE" },
        { id: "satelite", fonte: "Sentinel-2" },
        { id: "hidrografia", fonte: "IBGE" }
      ].map(camada => ({
        ...camada,
        status: "pendente_integracao"
      }))
    });
  });

  return router;
};
