# Uso: sh ramas.sh <repo>...   Qué falta subir de cada rama a uat y de uat a main. Solo lee: no escribe en los repos.
DIAS=60 # Las ramas con más días sin cambios se marcan como antiguas y no se revisan a fondo.
tmp=$(mktemp -d) || exit 1; trap 'rm -rf "$tmp"' EXIT
q() { git -C "$r" --no-optional-locks "$@" 2>/dev/null; }
ver() { q show "$1:package.json" | sed -n 's/^  "version": *"\([^"]*\)".*/\1/p' | head -1; }
hay() { q rev-parse -q --verify "$1" >/dev/null; }
# Simula la integración con los objetos nuevos en una carpeta temporal. Dice: si (conflicto), no, nada (no cambia el destino).
choca() {
  o=$(q rev-parse --git-path objects); case $o in /*) ;; *) o="$r/$o";; esac
  arbol=$(GIT_OBJECT_DIRECTORY="$tmp" GIT_ALTERNATE_OBJECT_DIRECTORIES="$o" git -C "$r" merge-tree --write-tree --name-only "$1" "$2" 2>/dev/null); s=$?
  if [ $s = 1 ]; then echo si; elif [ $s != 0 ]; then echo duda
  elif [ "$(echo "$arbol" | head -1)" = "$(q rev-parse "$1^{tree}")" ]; then echo nada; else echo no; fi
}
# paso <nombre> <referencia> <destino> <sin push>
paso() {
  n=$(q rev-list --count --no-merges "origin/$3..$2"); [ "${n:-0}" -gt 0 ] || return
  f=$(q log -1 --format=%ct "$2"); vieja=0; c=duda
  if [ "$1" != uat ] && [ $(( ($(date +%s) - f) / 86400 )) -gt $DIAS ]; then vieja=1; else c=$(choca "origin/$3" "$2"); fi
  [ "$c" = nada ] && return
  echo "@@paso $1 $3 $n $f $4 $c $vieja $(ver "$2")"
  q log --no-merges -n 40 --format='- %s' "origin/$3..$2"
}
for r in "$@"; do
  echo "@@repo $r"; echo "url $(q remote get-url origin | sed -E 's#^git@([^:]+):#https://\1/#; s#//[^/@]*@#//#; s#\.git$##')"
  for b in uat main; do hay "refs/remotes/origin/$b" && echo "$b $(ver "origin/$b")"; done
  hay refs/remotes/origin/uat || continue
  hay refs/remotes/origin/main && paso uat origin/uat main 0
  q for-each-ref --no-merged=origin/uat --format='%(refname)' refs/heads refs/remotes/origin | sed 's#^refs/heads/##; s#^refs/remotes/origin/##' | sort -u | while read -r b; do
    case $b in HEAD|uat|main|master|develop) continue;; esac
    ref="refs/heads/$b"; falta=0
    if ! hay "$ref"; then ref="refs/remotes/origin/$b"
    elif ! hay "refs/remotes/origin/$b"; then falta=$(q rev-list --count --no-merges "origin/uat..$ref")
    else falta=$(q rev-list --count "refs/remotes/origin/$b..$ref"); [ "$falta" = 0 ] && ref="refs/remotes/origin/$b"; fi
    paso "$b" "$ref" uat "$falta" </dev/null
  done
done
