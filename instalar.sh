#!/bin/bash
# Copia los paneles a Herdr en este equipo. Respalda antes lo que ya exista.
set -e
cd "$(dirname "$0")"; H="$HOME/.config/herdr-app"; B="$HOME/herdr-respaldo-$(date +%Y%m%d-%H%M%S)"
[ -d "$H" ] || { echo "Abre Herdr una vez antes de instalar."; exit 1; }
for p in git python3 jq; do command -v $p >/dev/null || echo "Falta instalar: $p"; done
mkdir -p "$B" "$H/mods" "$H/layouts"
for m in repos uso proyectos; do
  [ -e "$H/mods/$m" ] && mv "$H/mods/$m" "$B/"
  cp -R "herdr/mods/$m" "$H/mods/"
done
[ -e "$H/layouts/main-repos.json" ] && cp "$H/layouts/main-repos.json" "$B/"
cp herdr/layouts/main-repos.json "$H/layouts/"
[ -e "$H/local.json" ] || cp local.ejemplo.json "$H/local.json"
# Suma el atajo sin tocar los tuyos.
if [ -e "$H/keys.json" ]; then
  cp "$H/keys.json" "$B/"
  python3 - "$H/keys.json" <<'P'
import json, sys
k = json.load(open(sys.argv[1])); k.setdefault("layout:main-repos", {})["cmd-g"] = "layout.toggle:repos"
json.dump(k, open(sys.argv[1], "w"), indent=2)
P
fi
mkdir -p "$HOME/.claude"
if [ -e "$HOME/.claude/statusline.sh" ]; then
  grep -q mods/uso "$HOME/.claude/statusline.sh" || echo "Tu statusline.sh se conservó. Agrégale la línea de mods/uso que está en claude/statusline.sh."
else cp claude/statusline.sh "$HOME/.claude/"; fi
[ -e "$HOME/.claude/skills/agy" ] || { mkdir -p "$HOME/.claude/skills"; cp -R skills/agy "$HOME/.claude/skills/"; }
echo "Listo. Respaldo en $B"
echo "Edita $H/local.json con tus carpetas y activa el layout: herdr-app do layout.switch '{\"name\":\"main-repos\"}'"
