#!/bin/bash
input=$(cat)
# Guarda los límites de la suscripción para la barra de Herdr (mods/uso)
echo "$input" | bash "$HOME/.config/herdr-app/mods/uso/guardar.sh" >/dev/null 2>&1

MODEL=$(echo "$input" | jq -r '.model.display_name')
PCT=$(echo "$input" | jq -r '.context_window.used_percentage // 0' | cut -d. -f1)
CTX_SIZE=$(echo "$input" | jq -r '.context_window.context_window_size // 200000')

USED_TOKENS=$((CTX_SIZE * PCT / 100))

if [ "$USED_TOKENS" -ge 1000 ]; then
  TOKEN_DISPLAY=$(awk "BEGIN {printf \"%.1fk\", $USED_TOKENS/1000}")
else
  TOKEN_DISPLAY="${USED_TOKENS}"
fi
CTX_DISPLAY=$(awk "BEGIN {printf \"%.0fk\", $CTX_SIZE/1000}")

BAR_WIDTH=25
FILLED=$((PCT * BAR_WIDTH / 100))
EMPTY=$((BAR_WIDTH - FILLED))
BAR=$(printf '%0.s⣿' $(seq 1 $FILLED 2>/dev/null))
BAR="${BAR}$(printf '%0.s⠀' $(seq 1 $EMPTY 2>/dev/null))"

echo "${MODEL} [${BAR}] ${PCT}% ${TOKEN_DISPLAY}/${CTX_DISPLAY} tokens"
