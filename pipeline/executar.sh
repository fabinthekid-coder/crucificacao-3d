#!/usr/bin/env bash
# Gera dados/anatomia.json e dados/malha.json a partir dos atlas originais.
# Requer Node 20+, Python 3.12+ e os pacotes de requirements.txt.
set -euo pipefail
cd "$(dirname "$0")"
PY="${PYTHON:-python3}"
mkdir -p trabalho
[ -d node_modules ] || npm ci --ignore-scripts
node 0_pulmoes.mjs
for etapa in 1_pecas 2_esqueleto 3_pele 4_pulmoes 5_latissimo 6_medidas_e_pacote; do
  echo "== $etapa"
  "$PY" -W ignore "$etapa.py"
done
