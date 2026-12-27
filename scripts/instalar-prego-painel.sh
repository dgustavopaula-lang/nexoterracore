#!/usr/bin/env bash
# Coloca o jogo Prego no Cerrado no painel, logo abaixo da Mini Fazenda.
# uso: bash -s DOMINIO_DO_PAINEL URL_DA_API
set -euo pipefail
DOM="${1:?informe o domínio do painel}"; API="${2:?informe a URL da API}"
RAW="https://raw.githubusercontent.com/dgustavopaula-lang/nexoterracore/3a70855b443613b6cc41f2e82be6e8706a22cd75/jogos/prego-no-cerrado"
parar(){ echo "PAROU: $1"; echo "O painel não foi alterado."; exit 1; }

echo "[1/4] Localizando o painel..."
# acha as cópias do painel no disco e descobre qual é a publicada: grava um arquivo
# de teste em cada pasta, tenta abri-lo pelo site e apaga em seguida
T="${TESTE:-https://$DOM}"; RAIZ=""; VISTAS=""
while IFS= read -r f; do
  d="$(dirname "$f")"; n="teste-prego-$$-$RANDOM.txt"; VISTAS="$VISTAS $d"
  ( set -C; echo "$n" > "$d/$n" ) 2>/dev/null || continue
  chmod 644 "$d/$n"; r="$(curl -s -m 10 "$T/$n" || true)"; rm -f "$d/$n"
  if [ "$r" = "$n" ]; then RAIZ="$d"; break; fi
done < <(find "${BUSCA:-/}" \( -path /proc -o -path /sys -o -path /dev -o -path /run \) -prune -o -type f -name index.html -size +20k -exec grep -l '<a class="nav-item" href="https://minifazenda' {} + 2>/dev/null)
if [ -z "$RAIZ" ]; then
  echo "Pastas testadas:${VISTAS:- nenhuma}"
  echo "Este servidor: $(hostname -I 2>/dev/null | cut -d' ' -f1) | painel aponta para: $(getent ahostsv4 "$DOM" | awk 'NR==1{print $1}')"
  { nginx -T 2>/dev/null || true; } | grep -A25 "server_name.*$DOM" | grep -E 'root|proxy_pass|alias' | sort -u | head -6 || true
  parar "não achei a pasta publicada do painel. Me mande esta tela"
fi
IDX="$RAIZ/index.html"; echo "Pasta: $RAIZ"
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
S="$(curl -s -m 15 "$T/index.html" | grep -c nav-prego-cerrado || true)"
J="$(curl -s -m 15 -o /dev/null -w '%{http_code}' "$T/jogos/prego-no-cerrado/index.html" || true)"
P="$(curl -s -m 15 -o /dev/null -w '%{http_code}' -X POST "$API/api/jogos/partidas" -H 'Content-Type: application/json' -d '{}' || true)"
echo "botão na sidebar: $S (esperado 1)"; echo "página do jogo: $J (esperado 200)"
if [ "$S" = 1 ] && [ "$J" = 200 ]; then echo "PRONTO: o jogo está no painel."
else cat "$BK" > "$IDX"; rm -rf "$DEST"; echo "FALHOU: voltei a sidebar anterior. Me mande esta tela."; exit 1; fi
[ "$P" = 400 ] && echo "API do jogo: instalada." || echo "API do jogo: ainda não instalada (código $P)."
