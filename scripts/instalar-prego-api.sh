#!/usr/bin/env bash
# Prego no Cerrado: acrescenta SOMENTE a rota /api/jogos e a tabela jogos_partidas.
# Não usa git, não altera outras rotas, faz backup antes e desfaz o server.js se algo falhar.
set -euo pipefail
# uso: bash -s PASTA_BASE NOME_DO_SERVICO [ARQUIVOS_PENDENTES_AUTORIZADOS,separados,por,virgula]
BASE="${1:?informe a pasta base}"; SVC="${2:?informe o nome do serviço}"; LIBERADOS=",${3:-},"
APP="$BASE/app"; ENVFILE="$BASE/.env"; BKROOT="$BASE/backups"
SRV="$APP/backend/src/server.js"
MOD="$APP/backend/src/modules/jogos.js"
UP="$APP/database/migrations/026_jogos_partidas.up.sql"
DOWN="$APP/database/migrations/026_jogos_partidas.down.sql"
parar(){ echo "PAROU: $1"; echo "Nada foi alterado."; exit 1; }
# usa as mesmas variáveis do serviço que está no ar, sem mostrá-las
carregar(){
  local pid; pid="$(systemctl show "$SVC" -p MainPID --value)"
  while IFS= read -r -d '' kv; do case "$kv" in DATABASE_URL=*|PORT=*|NODE_ENV=*) export "$kv";; esac; done < "/proc/$pid/environ"
  [ -n "${DATABASE_URL:-}" ] || { set -a; . "$ENVFILE"; set +a; }
}

echo "[1/5] Conferindo o servidor..."
[ -f "$SRV" ] || parar "server.js não encontrado"
[ -f "$ENVFILE" ] || parar ".env não encontrado"
grep -q '"/api/jogos"' "$SRV" && parar "a rota /api/jogos já existe"
[ -e "$MOD" ] && parar "já existe modules/jogos.js"
[ "$(grep -c 'Rota não encontrada' "$SRV")" = 1 ] || parar "ponto de inserção não é único"
grep -q '^const pool\b' "$SRV" || parar "variável pool não encontrada"
grep -q 'criarLimitador' "$SRV" || parar "limitador não encontrado"
systemctl is-active --quiet "$SVC" || parar "o serviço não está ativo"
DESDE="$(systemctl show "$SVC" -p ActiveEnterTimestamp --value)"
NOVOS="$(find "$APP/backend/src" "$APP/database/migrations" -type f \( -name '*.js' -o -name '*.sql' \) -newermt "$DESDE")" || parar "não consegui comparar datas"
FORA=""; while IFS= read -r f; do [ -z "$f" ] || case "$LIBERADOS" in *",$(basename "$f"),"*) ;; *) FORA="$FORA$f"$'\n';; esac; done <<< "$NOVOS"
[ -z "$FORA" ] || { echo "$FORA"; parar "há outros arquivos alterados depois do último início; reiniciar os colocaria no ar"; }
carregar || parar "não consegui ler as variáveis do serviço"
[ -n "${DATABASE_URL:-}" ] || parar "DATABASE_URL não encontrada"
# testa o que está pendente ANTES de reiniciar (sem executar o código e sem gravar no banco)
while IFS= read -r f; do case "$f" in
  *.js) node --check "$f" || parar "erro em $(basename "$f")"
    node -e 'const f=process.argv[1],r=require("module").createRequire(f);for(const m of require("fs").readFileSync(f,"utf8").matchAll(/\brequire\(\s*["\x27]([^"\x27]+)["\x27]\s*\)/g))r.resolve(m[1])' "$f" 2>/dev/null || parar "falta uma dependência de $(basename "$f")"
    echo "pendente ok: $(basename "$f")";;
  *.up.sql) grep -qiE '^\s*(commit|end)\s*;' "$f" && parar "$(basename "$f") tem COMMIT próprio"
    ( cd "$APP/backend"; node - "$f" <<'JS'
const fs=require("fs"),path=require("path");const {Client}=require(process.cwd()+"/node_modules/pg");
(async()=>{const f=process.argv[2],v=path.basename(f,".up.sql");const c=new Client({connectionString:process.env.DATABASE_URL,ssl:process.env.NODE_ENV==="production"?{rejectUnauthorized:false}:false});
await c.connect();const ja=(await c.query("SELECT 1 FROM schema_migrations WHERE versao=$1",[v])).rowCount;
if(!ja){await c.query("BEGIN");await c.query("SET LOCAL lock_timeout='5s'");await c.query(fs.readFileSync(f,"utf8"));await c.query("ROLLBACK")}
await c.end();console.log("pendente ok: "+v+(ja?" (já aplicada)":" (testada)"))})().catch(e=>{console.error("banco: "+e.message);process.exit(1)});
JS
    ) || parar "a migration $(basename "$f") falhou no teste";;
esac; done <<< "$NOVOS"

echo "[2/5] Backup do código e do banco..."
umask 077
BK="$BKROOT/prego-$(date +%Y%m%d-%H%M%S)"; mkdir -p "$BK"
tar -czf "$BK/codigo.tar.gz" -C "$APP" backend/src database
cp -p "$SRV" "$BK/server.js.antes"
( node -e 'const u=new URL(process.env.DATABASE_URL);const r=require("child_process").spawnSync("pg_dump",["-Fc","-f",process.argv[1]],{stdio:"inherit",env:{...process.env,PGHOST:u.searchParams.get("host")||u.hostname,PGPORT:u.port||"5432",PGUSER:decodeURIComponent(u.username),PGPASSWORD:decodeURIComponent(u.password),PGDATABASE:u.pathname.slice(1),...(u.searchParams.get("sslmode")&&{PGSSLMODE:u.searchParams.get("sslmode")})}});process.exit(r.status===0?0:1)' "$BK/banco.dump"
) || parar "o backup do banco falhou"
pg_restore --list "$BK/banco.dump" >/dev/null || parar "o backup do banco está inválido"
echo "Backup em $BK"
PORTA="${PORT:-3000}"
curl -fsS -m 10 "http://127.0.0.1:$PORTA/api/health" >/dev/null || parar "a API não respondeu na porta $PORTA"

echo "[3/5] Instalando a rota do jogo..."
desfazer(){
  journalctl -u "$SVC" -n 60 --no-pager -o cat 2>/dev/null | grep -iE "error|falha|cannot" | tail -5 || true
  echo "FALHOU. Voltando o server.js anterior..."
  cp -p "$BK/server.js.antes" "$SRV"; rm -f "$MOD" "$UP" "$DOWN"
  systemctl restart "$SVC"; sleep 5; systemctl is-active "$SVC" || true
  echo "Desfeito. Me mande esta tela."; exit 1
}
trap desfazer ERR
mkdir -p "$(dirname "$MOD")"; chmod 755 "$(dirname "$MOD")"
cat > "$MOD" <<'ARQ_MOD'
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
ARQ_MOD
cat > "$UP" <<'ARQ_UP'
CREATE TABLE IF NOT EXISTS jogos_partidas (
  id BIGSERIAL PRIMARY KEY,
  jogo VARCHAR(40) NOT NULL,
  versao VARCHAR(20) NOT NULL,
  fase SMALLINT NOT NULL CHECK (fase BETWEEN 1 AND 99),
  concluida BOOLEAN NOT NULL,
  pequis INTEGER NOT NULL CHECK (pequis BETWEEN 0 AND 10000),
  letras VARCHAR(4) NOT NULL DEFAULT '',
  tempo_segundos INTEGER NOT NULL CHECK (tempo_segundos BETWEEN 0 AND 86400),
  vidas_restantes SMALLINT NOT NULL CHECK (vidas_restantes BETWEEN 0 AND 99),
  registrado_no_cliente_em TIMESTAMPTZ,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jogos_partidas_jogo_criado_em
  ON jogos_partidas (jogo, criado_em DESC);
ARQ_UP
cat > "$DOWN" <<'ARQ_DOWN'
DROP TABLE IF EXISTS jogos_partidas;
ARQ_DOWN
chmod 644 "$MOD" "$UP" "$DOWN"
# cria a tabela direto no banco e testa uma gravação que é desfeita (ROLLBACK)
( cd "$APP/backend"
  node - "$UP" <<'JS'
const fs=require("fs");const {Client}=require(process.cwd()+"/node_modules/pg");
(async()=>{const c=new Client({connectionString:process.env.DATABASE_URL,ssl:process.env.NODE_ENV==="production"?{rejectUnauthorized:false}:false});
await c.connect();await c.query(fs.readFileSync(process.argv[2],"utf8"));
await c.query("BEGIN");await c.query("INSERT INTO jogos_partidas(jogo,versao,fase,concluida,pequis,tempo_segundos,vidas_restantes) VALUES('prego-no-cerrado','0.3',1,false,0,0,0)");
await c.query("ROLLBACK");await c.end();console.log("tabela jogos_partidas: ok")})().catch(e=>{console.error("banco: "+e.message);process.exit(1)});
JS
)
node - "$SRV" <<'JS'
const fs=require("fs"),f=process.argv[2];let s=fs.readFileSync(f,"utf8");
const i=s.lastIndexOf("app.use((req, res) =>",s.indexOf("Rota não encontrada"));
if(i<0){console.error("ponto de inserção não encontrado");process.exit(1)}
const bloco='// Jogo Prego no Cerrado: registro de partidas\napp.use("/api/jogos", require("./modules/jogos").criarRouterJogos({ pool, limite: criarLimitador({ nome: "jogos", janelaMs: 60_000, max: 20 }) }));\n\n';
fs.writeFileSync(f,s.slice(0,i)+bloco+s.slice(i));
JS
node --check "$SRV"; node --check "$MOD"

echo "[4/5] Reiniciando a API..."
systemctl restart "$SVC"
OK=""; for _ in $(seq 1 30); do sleep 1; curl -fsS -m 3 "http://127.0.0.1:$PORTA/api/health" >/dev/null 2>&1 && { OK=1; break; }; done
[ -n "$OK" ] || false

echo "[5/5] Testando..."
# corpo vazio deve ser recusado (400) sem gravar nada
C="$(curl -s -o /dev/null -w '%{http_code}' -m 10 -X POST "http://127.0.0.1:$PORTA/api/jogos/partidas" -H 'Content-Type: application/json' -d '{}')"
echo "rota do jogo: $C (esperado 400)"; [ "$C" = 400 ] || false
trap - ERR
P="$(curl -s -o /dev/null -w '%{http_code}' -m 10 -X OPTIONS "http://127.0.0.1:$PORTA/api/jogos/partidas" -H 'Origin: https://painel.gustavopaulasantos.com.br' -H 'Access-Control-Request-Method: POST' -H 'Access-Control-Request-Headers: content-type' || true)"
echo "acesso do painel: $P (esperado 204)"
if [ "$P" = 204 ]; then echo "PRONTO: API atualizada."; else echo "ROTA INSTALADA, mas falta liberar o painel. Me mande esta tela."; fi
