#!/bin/bash
# Trae a este repo la configuración viva de Herdr y avisa si algo delata datos de este equipo.
set -e
cd "$(dirname "$0")"; H="$HOME/.config/herdr-app"
for m in repos uso proyectos; do
  mkdir -p "herdr/mods/$m"
  for f in "$H/mods/$m"/*; do case "$f" in *gpui-kit.d.ts|*jsconfig.json) ;; *) command cp -f "$f" "herdr/mods/$m/";; esac; done
done
mkdir -p herdr/layouts claude skills/agy
command cp -f "$H/layouts/main-repos.json" herdr/layouts/
command cp -f "$HOME/.claude/statusline.sh" claude/
command cp -f "$HOME/.agents/skills/agy/SKILL.md" skills/agy/
# Lo privado se deduce de este equipo, para no escribirlo aquí: usuario, dominio de correo y local.json.
python3 - "$H/local.json" <<'P'
import getpass, json, os, re, subprocess, sys
malas = {getpass.getuser(), "/Users/", "BEGIN PRIVATE", "ghp_", "AKIA"}
correo = subprocess.run(["git", "config", "--global", "user.email"], capture_output=True, text=True).stdout.strip()
if "@" in correo: malas |= {correo, correo.split("@")[1].split(".")[0]} - {"gmail", "users", "hotmail", "outlook"}
if os.path.exists(sys.argv[1]):
    d = json.load(open(sys.argv[1]))
    malas |= {os.path.basename(c.rstrip("/")) for c in d.get("carpetas_proyectos", [])}
    malas |= {p for p in re.split(r"[^A-Za-z0-9-]+", d.get("prefijo_repos", "")) if len(p.strip("-")) > 4}
    malas |= {p.strip("-") for p in list(malas) if len(p.strip("-")) > 4}
hay = False
for c, ds, fs in os.walk("."):
    ds[:] = [x for x in ds if x != ".git"]
    for f in fs:
        for n, l in enumerate(open(os.path.join(c, f), errors="ignore"), 1):
            if f != "actualizar.sh" and any(m.lower() in l.lower() for m in malas):
                hay = True; print(f"REVISAR {c}/{f}:{n}: {l.strip()[:100]}")
print("No subas esto todavía." if hay else "Sin datos de este equipo.")
sys.exit(hay)
P
