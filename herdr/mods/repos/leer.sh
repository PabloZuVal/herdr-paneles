# Uso: sh leer.sh <carpeta> [repo]   Solo lee. Sin [repo] entrega todos los repos del proyecto.
hijos() ( for d in "$1"/*/; do case "${d%/}" in */_*|*/node_modules) ;; *) [ -e "$d.git" ] && echo "${d%/}";; esac; done )
# Una carpeta que contiene proyectos (carpetas con repos adentro) no es un proyecto.
contenedor() ( for d in "$1"/*/; do case "${d%/}" in */_*|*/node_modules) continue;; esac
  [ -e "$d.git" ] && continue; for g in "$d"*/.git; do [ -d "$g" ] && exit 0; done; done; exit 1 )
proyecto() { [ "$1" != "$HOME" ] && [ "$1" != / ] && [ -n "$(hijos "$1")" ] && ! contenedor "$1"; }
g() { git -C "$r" --no-optional-locks -c core.fsmonitor=false "$@" 2>/dev/null; }
ver() { sed -n 's/^  "version": *"\([^"]*\)".*/\1/p' | head -1; }
repo() {
  r=$1; echo "@@repo $r"
  echo "rama $(g symbolic-ref --short -q HEAD || g rev-parse --short HEAD)"
  echo "ver $([ -f "$r/package.json" ] && ver < "$r/package.json")"
  base=; for b in uat main; do if g rev-parse -q --verify "refs/remotes/origin/$b" >/dev/null; then
    [ -z "$base" ] && base=$b
    echo "$b $(g log -1 --format=%ct "origin/$b") $(g show "origin/$b:package.json" | ver)"; fi; done
  [ -n "$base" ] && echo "base $base $(g rev-list --no-merges --left-right --count "origin/$base...HEAD")"
  echo "sube $(g rev-list --count '@{u}..HEAD')"; echo "baja $(g rev-list --count 'HEAD..@{u}')"
  f=$(g rev-parse --git-path FETCH_HEAD); case $f in /*) ;; *) f="$r/$f";; esac
  echo "fetch $(stat -f %m "$f" 2>/dev/null || stat -c %Y "$f" 2>/dev/null)"
  echo "@@archivos"; g -c core.quotePath=false status --porcelain -uall | head -200
  echo "@@log"; g log --date-order -n 80 --decorate=full --format='%H%x1f%P%x1f%D%x1f%an%x1f%ct%x1f%s' HEAD --branches --remotes=origin
}
if [ -n "$2" ]; then repo "$2"; exit; fi
d=$1; raiz=; top=$(git -C "$d" rev-parse --show-toplevel 2>/dev/null)
if [ -n "$top" ]; then
  if proyecto "$top"; then raiz=$top; elif proyecto "$(dirname "$top")"; then raiz=$(dirname "$top"); fi
else while [ "$d" != / ] && [ "$d" != "$HOME" ] && [ -n "$d" ]; do proyecto "$d" && { raiz=$d; break; }; d=$(dirname "$d"); done; fi
echo "@@raiz ${raiz:-$top}"; echo "@@actual $top"
if [ -n "$raiz" ]; then [ "$raiz" = "$top" ] || [ -e "$raiz/.git" ] && repo "$raiz"; hijos "$raiz" | while read -r x; do repo "$x" </dev/null; done
elif [ -n "$top" ]; then repo "$top"; fi
