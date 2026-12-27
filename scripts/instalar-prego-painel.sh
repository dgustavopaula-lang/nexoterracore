#!/usr/bin/env bash
# Coloca o jogo Prego no Cerrado no painel, logo abaixo da Mini Fazenda.
# uso: bash -s DOMINIO_DO_PAINEL URL_DA_API
set -euo pipefail
DOM="${1:?informe o domínio do painel}"; API="${2:?informe a URL da API}"
RAW="https://raw.githubusercontent.com/dgustavopaula-lang/nexoterracore/3a70855b443613b6cc41f2e82be6e8706a22cd75/jogos/prego-no-cerrado"
parar(){ echo "PAROU: $1"; echo "O painel não foi alterado."; exit 1; }

echo "[1/4] Localizando o painel..."
RAIZ="$(nginx -T 2>/dev/null | node -e '
const dom=process.argv[1],t=require("fs").readFileSync(0,"utf8").replace(/^\s*#.*$/gm,"");const re=/\bserver\s*\{/g;let m;const r=new Set();
while((m=re.exec(t))){let n=1,i=re.lastIndex;for(;i<t.length&&n;i++){if(t[i]==="{")n++;else if(t[i]==="}")n--}const b=t.slice(re.lastIndex,i);
const nomes=[...b.matchAll(/\bserver_name\s+([^;]+);/g)].flatMap(x=>x[1].trim().split(/\s+/));if(!nomes.includes(dom))continue;const q=b.match(/\broot\s+([^;]+);/);if(q)r.add(q[1].trim().replace(/["\x27]/g,""))}
if(r.size!==1)process.exit(1);console.log([...r][0])' "$DOM")" || parar "não achei uma pasta única do painel no nginx"
IDX="$RAIZ/index.html"; [ -f "$IDX" ] || parar "index.html não encontrado em $RAIZ"
echo "Pasta: $RAIZ"
grep -q 'jogos/prego-no-cerrado' "$IDX" && parar "o jogo já está na sidebar"
[ "$(grep -c '<a class="nav-item" href="https://minifazenda' "$IDX")" = 1 ] || parar "não achei a Mini Fazenda na sidebar"
DEST="$RAIZ/jogos/prego-no-cerrado"; [ -e "$DEST" ] && parar "a pasta do jogo já existe"

echo "[2/4] Baixando e conferindo o jogo..."
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
curl -fsSL -m 30 "$RAW/index.html" -o "$TMP/index.html" || parar "falha ao baixar o jogo"
curl -fsSL -m 30 "$RAW/jogo.js" -o "$TMP/jogo.js" || parar "falha ao baixar o jogo"
printf '%s  %s\n' a90afe017ecaa43131ad81beb45d2d262ce9504308975e354778fb667bf14c48 "$TMP/index.html" 4e32f9729a4e538842200d413f6f9d84bb80bbf1a5149698d2adb75a40ccad29 "$TMP/jogo.js" | sha256sum -c --quiet || parar "arquivo do jogo diferente do esperado"

echo "[3/4] Colocando no painel..."
BK="/root/backup-painel-index-$(date +%Y%m%d-%H%M%S).html"; cp -p "$IDX" "$BK" || parar "falha no backup"
[ -d "$RAIZ/jogos" ] || { mkdir "$RAIZ/jogos"; chown --reference="$RAIZ" "$RAIZ/jogos"; chmod 755 "$RAIZ/jogos"; }
mkdir "$DEST"; cp "$TMP/index.html" "$TMP/jogo.js" "$DEST/"
chown -R --reference="$RAIZ" "$DEST"; chmod 755 "$DEST"; chmod 644 "$DEST"/*
sed '/<a class="nav-item" href="https:\/\/minifazenda/a\      <a class="nav-item" id="nav-prego-cerrado" href="/jogos/prego-no-cerrado/index.html" target="_blank" rel="noopener"><i class="ph ph-game-controller"></i> Prego no Cerrado ↗</a>' "$IDX" > "$TMP/novo.html"
if [ "$(diff "$IDX" "$TMP/novo.html" | grep -c '^[<>]')" != 1 ]; then rm -rf "$DEST"; parar "a alteração não ficou como esperado"; fi
cat "$TMP/novo.html" > "$IDX"

echo "[4/4] Testando..."
T="${TESTE:-https://$DOM}"
S="$(curl -s -m 15 "$T/index.html" | grep -c nav-prego-cerrado || true)"
J="$(curl -s -m 15 -o /dev/null -w '%{http_code}' "$T/jogos/prego-no-cerrado/index.html" || true)"
P="$(curl -s -m 15 -o /dev/null -w '%{http_code}' -X POST "$API/api/jogos/partidas" -H 'Content-Type: application/json' -d '{}' || true)"
echo "botão na sidebar: $S (esperado 1)"; echo "página do jogo: $J (esperado 200)"
if [ "$S" = 1 ] && [ "$J" = 200 ]; then echo "PRONTO: o jogo está no painel."
else cat "$BK" > "$IDX"; rm -rf "$DEST"; echo "FALHOU: voltei a sidebar anterior. Me mande esta tela."; exit 1; fi
[ "$P" = 400 ] && echo "API do jogo: instalada." || echo "API do jogo: ainda não instalada (código $P)."
