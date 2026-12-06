"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const { configAmbiente, horarioLocal, propostaDoDia, executarUmaVez } = require("../src/services/turing-daily-drafts");

const env = {
  TURING_DAILY_DRAFTS_ENABLED: "true",
  TURING_DAILY_ORG_ID: "1",
  TURING_DAILY_AUTHOR_ID: "24"
};

test("desativado por padrão", () => {
  assert.equal(configAmbiente({}), null);
});

test("rejeita configuração inválida", () => {
  assert.throws(() => configAmbiente({ ...env, TURING_DAILY_ORG_ID: "invalid" }), /Configuração/);
});

test("respeita o fuso de São Paulo e o cenário do dia 6", () => {
  const local = horarioLocal(new Date("2026-12-06T12:00:00Z"));
  assert.equal(local.data, "2026-12-06");
  assert.equal(local.hora, 9);
  assert.match(propostaDoDia(local).pergunta, /Validar isolamento entre organizações/);
});

test("insere só uma vez, sempre como rascunho", async () => {
  const inseridos = new Set();
  const chamadas = [];
  const conn = {
    async query(sql, params = []) {
      chamadas.push({ sql, params });
      if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [], rowCount: 0 };
      if (sql.includes("pg_try_advisory_xact_lock")) return { rows: [{ obtida: true }], rowCount: 1 };
      if (sql.startsWith("SELECT id FROM turing_conhecimento")) {
        const existe = inseridos.has(params[1]);
        return { rows: existe ? [{ id: 99 }] : [], rowCount: existe ? 1 : 0 };
      }
      if (sql.includes("INSERT INTO turing_conhecimento")) {
        assert.equal(params[0], 1);
        assert.equal(params[1], 24);
        assert.match(sql, /'rascunho'/);
        inseridos.add(params[3]);
        return { rows: [{ id: 99 }], rowCount: 1 };
      }
      throw new Error("SQL inesperado: " + sql);
    },
    release() {}
  };
  const pool = { async connect() { return conn; } };
  const cfg = configAmbiente(env);
  const agora = new Date("2026-12-06T12:00:00Z");
  assert.equal((await executarUmaVez(pool, cfg, agora)).estado, "rascunho_criado");
  assert.equal((await executarUmaVez(pool, cfg, agora)).estado, "ja_existia");
  assert.equal(inseridos.size, 1);
  assert.equal((await executarUmaVez(pool, cfg, new Date("2026-12-06T09:00:00Z"))).estado, "antes_do_horario");
});

test("falha segura quando outro processo possui o lock", async () => {
  let gravou = false;
  const conn = {
    async query(sql) {
      if (sql.includes("pg_try_advisory_xact_lock")) return { rows: [{ obtida: false }] };
      if (sql.includes("INSERT")) gravou = true;
      return { rows: [], rowCount: 0 };
    },
    release() {}
  };
  const r = await executarUmaVez({ async connect() { return conn; } }, configAmbiente(env), new Date("2026-12-06T12:00:00Z"));
  assert.equal(r.estado, "em_execucao");
  assert.equal(gravou, false);
});
