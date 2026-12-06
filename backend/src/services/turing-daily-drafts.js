"use strict";

// Executor diário da Nexora. Apenas cria 1 rascunho/dia por organização configurada.
// Nunca aprova, publica, altera conhecimentos existentes ou acessa outras organizações.
const FUSO = "America/Sao_Paulo";
const FONTES = "Turing · geração automática controlada · cenário de avaliação (revisão humana)";
const MODELOS = [
  { area: "Segurança da API", tipo: "normal", titulo: "Monitorar disponibilidade da Nexora",
    resposta: "Verificar status HTTP, tempo e hora das rotas públicas de saúde. Registrar evidências de indisponibilidade e sugerir investigação sem declarar invasão, bloquear tráfego ou alterar serviços automaticamente." },
  { area: "Agro", tipo: "normal", titulo: "Conferir divergências de insumos agrícolas",
    resposta: "Somente com dados autorizados, comparar entrada, saída e aplicação por produto, unidade e talhão. Identificar diferenças verificáveis. Sem dados suficientes, registrar pendência e nunca inventar valores nem atribuir culpa." },
  { area: "SEO", tipo: "informativo", titulo: "Propor conteúdo original de tecnologia e agronegócio",
    resposta: "Produzir pauta regional com público-alvo, intenção de busca, fontes e data. Não inventar métricas de volume, resultados comerciais ou posições no Google. Manter publicação dependente de revisão." },
  { area: "Edutech Angola", tipo: "normal", titulo: "Criar uma aula curta de inglês técnico para agro",
    resposta: "Propor exercício original com objetivo, vocabulário contextualizado e gabarito. Identificar conteúdos demonstrativos. Não matricular alunos, emitir créditos ou publicar sem aprovação." },
  { area: "Agro", tipo: "normal", titulo: "Avaliar consistência de dados do Play Farm",
    resposta: "Confrontar comportamento esperado do jogo com simulações de teste; diferenciar claramente valores simulados de dados reais; não afetar saves ou partidas." },
  { area: "Contexto NexoTerraCore", tipo: "normal", titulo: "Validar isolamento entre organizações",
    resposta: "Descrever casos de teste positivos e negativos com dados sintéticos, validar que uma organização não acessa registros de outra e preservar o princípio do menor privilégio. Nunca consultar dados de terceiros." },
  { area: "Contexto NexoTerraCore", tipo: "normal", titulo: "Avaliar a qualidade das respostas do Turing",
    resposta: "Usar critérios verificáveis e conjunto independente de testes. Registrar dúvidas e falhas como propostas; não confundir quantidade de conhecimentos aprovados com precisão do modelo." }
];

function configAmbiente(env = process.env) {
  if (env.TURING_DAILY_DRAFTS_ENABLED !== "true") return null;
  const org = Number(env.TURING_DAILY_ORG_ID);
  const autor = Number(env.TURING_DAILY_AUTHOR_ID);
  const hora = env.TURING_DAILY_HOUR === undefined ? 8 : Number(env.TURING_DAILY_HOUR);
  if (!Number.isSafeInteger(org) || org < 1 || org > 2147483647 ||
      !Number.isSafeInteger(autor) || autor < 1 ||
      !Number.isInteger(hora) || hora < 0 || hora > 23) {
    throw new Error("Configuração TURING_DAILY_* incompleta/inválida; executor não iniciado.");
  }
  return { org, autor, hora };
}

function horarioLocal(agora = new Date()) {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23"
  }).formatToParts(agora);
  const campo = nome => partes.find(x => x.type === nome)?.value;
  return { data: campo("year") + "-" + campo("month") + "-" + campo("day"),
    dia: Number(campo("day")), hora: Number(campo("hour")) };
}

function propostaDoDia(local) {
  const modelo = MODELOS[(local.dia - 1) % MODELOS.length];
  const codigo = "NX-DIARIO-" + local.data;
  return {
    area: modelo.area,
    pergunta: "[" + modelo.tipo + "] [" + codigo + "] " + modelo.titulo + "?",
    resposta: modelo.resposta,
    fonte: FONTES + " · " + codigo
  };
}

async function executarUmaVez(pool, cfg, agora = new Date()) {
  const local = horarioLocal(agora);
  if (local.hora < cfg.hora) return { estado: "antes_do_horario", data: local.data };
  const proposta = propostaDoDia(local);
  const cliente = await pool.connect();
  try {
    await cliente.query("BEGIN");
    // Trava transacional por organização: evita duplicação entre processos concorrentes.
    const lock = await cliente.query(
      "SELECT pg_try_advisory_xact_lock(hashtext($1), $2::integer) AS obtida",
      ["nexora-turing-daily", cfg.org]
    );
    if (!lock.rows[0]?.obtida) {
      await cliente.query("ROLLBACK");
      return { estado: "em_execucao", data: local.data };
    }
    const existe = await cliente.query(
      "SELECT id FROM turing_conhecimento WHERE organizacao_id=$1 AND pergunta=$2 LIMIT 1",
      [cfg.org, proposta.pergunta]
    );
    if (existe.rowCount) {
      await cliente.query("COMMIT");
      return { estado: "ja_existia", data: local.data };
    }
    const registro = await cliente.query(
      `INSERT INTO turing_conhecimento
       (organizacao_id, autor_usuario_id, area, pergunta, resposta, fonte, status)
       VALUES ($1,$2,$3,$4,$5,$6,'rascunho') RETURNING id`,
      [cfg.org, cfg.autor, proposta.area, proposta.pergunta, proposta.resposta, proposta.fonte]
    );
    await cliente.query("COMMIT");
    return { estado: "rascunho_criado", data: local.data, id: registro.rows[0]?.id };
  } catch (erro) {
    try { await cliente.query("ROLLBACK"); } catch (_) { /* preservar erro original */ }
    throw erro;
  } finally {
    cliente.release();
  }
}

function iniciarTreinosDiarios({ pool, env = process.env, setIntervalFn = setInterval, agoraFn = () => new Date(), log = console } = {}) {
  const cfg = configAmbiente(env);
  if (!cfg) {
    log.info("[turing-diario] desativado; aguardando configuração validada.");
    return { ativo: false, parar() {} };
  }
  if (!pool || typeof pool.connect !== "function") throw new Error("Pool PostgreSQL obrigatório.");
  let executando = false;
  let interrompido = false;
  async function ciclo() {
    if (executando || interrompido) return;
    executando = true;
    try {
      const resultado = await executarUmaVez(pool, cfg, agoraFn());
      log.info("[turing-diario] " + JSON.stringify({ ...resultado, organizacao_id: cfg.org }));
    } catch (erro) {
      log.error("[turing-diario] erro: " + (erro?.message || "erro desconhecido"));
    } finally { executando = false; }
  }
  void ciclo();
  const timer = setIntervalFn(ciclo, 60 * 60 * 1000);
  timer.unref?.();
  return { ativo: true, parar() { interrompido = true; clearInterval(timer); } };
}

module.exports = { configAmbiente, horarioLocal, propostaDoDia, executarUmaVez, iniciarTreinosDiarios };
