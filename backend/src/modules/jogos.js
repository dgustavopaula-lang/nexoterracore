const express = require("express");

// Jogos aceitos e letras válidas de cada um.
const JOGOS = {
  "prego-no-cerrado": { letras: ["N", "E", "X", "O"] }
};

const inteiroEntre = (valor, min, max) =>
  Number.isInteger(valor) && valor >= min && valor <= max;

function validarPartida(corpo) {
  if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) {
    return { erro: "Corpo da requisição inválido." };
  }

  const jogo = JOGOS[corpo.jogo];
  if (!jogo) return { erro: "Jogo desconhecido." };

  if (typeof corpo.versao !== "string" || !/^[0-9]{1,3}(\.[0-9]{1,3}){0,2}$/.test(corpo.versao)) {
    return { erro: "Versão inválida." };
  }
  if (!inteiroEntre(corpo.fase, 1, 99)) return { erro: "Fase inválida." };
  if (typeof corpo.concluida !== "boolean") return { erro: "Campo concluida deve ser booleano." };
  if (!inteiroEntre(corpo.pequis, 0, 10000)) return { erro: "Quantidade de pequis inválida." };
  if (!inteiroEntre(corpo.tempo_segundos, 0, 86400)) return { erro: "Tempo inválido." };
  if (!inteiroEntre(corpo.vidas_restantes, 0, 99)) return { erro: "Vidas restantes inválidas." };

  const letras = corpo.letras;
  if (
    !Array.isArray(letras) ||
    letras.length > jogo.letras.length ||
    new Set(letras).size !== letras.length ||
    !letras.every((letra) => jogo.letras.includes(letra))
  ) {
    return { erro: "Letras inválidas." };
  }

  let registradoNoCliente = null;
  if (corpo.registrado_em !== undefined) {
    const data = typeof corpo.registrado_em === "string" ? new Date(corpo.registrado_em) : null;
    const agora = Date.now();
    if (
      !data ||
      Number.isNaN(data.getTime()) ||
      data.getTime() > agora + 24 * 3600_000 ||
      data.getTime() < agora - 30 * 24 * 3600_000
    ) {
      return { erro: "Data de registro inválida." };
    }
    registradoNoCliente = data.toISOString();
  }

  return {
    partida: {
      jogo: corpo.jogo,
      versao: corpo.versao,
      fase: corpo.fase,
      concluida: corpo.concluida,
      pequis: corpo.pequis,
      letras: jogo.letras.filter((letra) => letras.includes(letra)).join(""),
      tempoSegundos: corpo.tempo_segundos,
      vidasRestantes: corpo.vidas_restantes,
      registradoNoCliente
    }
  };
}

// Rota pública: os jogadores não fazem login. Proteções: limitador por IP,
// validação estrita de cada campo e nenhum dado pessoal armazenado.
function criarRouterJogos({ pool, limite }) {
  const router = express.Router();

  router.post("/partidas", limite, async (req, res, next) => {
    const { erro, partida } = validarPartida(req.body);
    if (erro) {
      return res.status(400).json({ ok: false, erro });
    }

    try {
      const resultado = await pool.query(
        `
          INSERT INTO jogos_partidas (
            jogo, versao, fase, concluida, pequis, letras,
            tempo_segundos, vidas_restantes, registrado_no_cliente_em
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          RETURNING id
        `,
        [
          partida.jogo,
          partida.versao,
          partida.fase,
          partida.concluida,
          partida.pequis,
          partida.letras,
          partida.tempoSegundos,
          partida.vidasRestantes,
          partida.registradoNoCliente
        ]
      );

      res.status(201).json({ ok: true, id: Number(resultado.rows[0].id) });
    } catch (erroBanco) {
      next(erroBanco);
    }
  });

  return router;
}

module.exports = { criarRouterJogos, validarPartida };
