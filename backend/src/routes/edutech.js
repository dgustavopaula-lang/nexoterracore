"use strict";

// EduTech Malanje (migração 016) - RASCUNHO para revisão.
// Acesso: API Key com edutech.read / edutech.write ou sessão de usuário da organização.
const express = require("express");

const PALAVRAS = ["soil", "seed", "planting"];

module.exports = function criarRotasEduTech({ pool, autenticar }) {
  const router = express.Router();
  router.use(autenticar);
  router.use((req, res, next) => {
    if (req.auth?.tipo !== "api_key") return next();
    const escopo = req.method === "GET" ? "edutech.read" : "edutech.write";
    if (Array.isArray(req.auth.scopes) && req.auth.scopes.includes(escopo)) return next();
    return res.status(403).json({ ok: false, erro: "Scope insuficiente.", escopo_necessario: escopo });
  });

  const org = (req) => Number(req.auth.organizacaoId);
  const usuario = (req) => (Number(req.auth.usuarioId) > 0 ? Number(req.auth.usuarioId) : null);
  const ruim = (res, erro, status = 400) => res.status(status).json({ ok: false, erro });
  const inteiro = (v) => (Number.isSafeInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);

  router.get("/alunos", async (req, res, next) => {
    try {
      const r = await pool.query(
        `SELECT a.id, a.codigo, COUNT(p.validado_em)::int AS creditos_formativos
           FROM edutech_alunos a
           LEFT JOIN edutech_progresso p ON p.organizacao_id = a.organizacao_id AND p.aluno_id = a.id
          WHERE a.organizacao_id = $1
          GROUP BY a.id ORDER BY a.id`, [org(req)]);
      res.json({ ok: true, alunos: r.rows });
    } catch (e) { next(e); }
  });

  router.post("/alunos", async (req, res, next) => {
    const b = req.body || {};
    if (typeof b.codigo !== "string" || !/^ALU-[0-9]{3,6}$/.test(b.codigo)) return ruim(res, "Código no formato ALU-001 (não use nome).");
    if (b.autorizacao_responsavel !== true) return ruim(res, "Autorização do responsável é obrigatória.");
    try {
      const r = await pool.query(
        `INSERT INTO edutech_alunos (organizacao_id, codigo, autorizacao_responsavel_em, criado_por_usuario_id)
         VALUES ($1,$2,NOW(),$3) ON CONFLICT (organizacao_id, codigo) DO NOTHING RETURNING id, codigo`,
        [org(req), b.codigo, usuario(req)]);
      if (!r.rows[0]) return ruim(res, "Código já cadastrado.", 409);
      res.status(201).json({ ok: true, aluno: r.rows[0] });
    } catch (e) { next(e); }
  });

  router.post("/alunos/:id/progresso", async (req, res, next) => {
    const id = inteiro(req.params.id);
    const b = req.body || {};
    const obs = typeof b.observacao === "string" ? b.observacao.trim() : "";
    if (!id) return ruim(res, "id inválido");
    if (!PALAVRAS.includes(b.palavra)) return ruim(res, "palavra inválida");
    if (!obs || obs.length > 300) return ruim(res, "observação obrigatória (máx. 300)");
    try {
      const r = await pool.query(
        `INSERT INTO edutech_progresso (organizacao_id, aluno_id, missao, palavra, observacao)
         SELECT organizacao_id, id, 'missao-01', $3, $4 FROM edutech_alunos WHERE organizacao_id = $1 AND id = $2
         ON CONFLICT (organizacao_id, aluno_id, missao, palavra) DO NOTHING RETURNING id`,
        [org(req), id, b.palavra, obs]);
      if (!r.rows[0]) return ruim(res, "Aluno não encontrado ou palavra já registrada.", 409);
      res.status(201).json({ ok: true, progresso_id: Number(r.rows[0].id) });
    } catch (e) { next(e); }
  });

  // Validação só por pessoa logada: API Key não concede crédito.
  router.post("/progresso/:id/validar", async (req, res, next) => {
    if (req.auth?.tipo === "api_key" || !usuario(req)) return ruim(res, "Validação exige login de um responsável.", 403);
    const id = inteiro(req.params.id);
    if (!id) return ruim(res, "id inválido");
    try {
      const r = await pool.query(
        `UPDATE edutech_progresso SET validado_em = NOW(), validado_por_usuario_id = $3
          WHERE organizacao_id = $1 AND id = $2 AND validado_em IS NULL RETURNING id`,
        [org(req), id, usuario(req)]);
      if (!r.rows[0]) return ruim(res, "Registro não encontrado ou já validado.", 404);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  return router;
};
