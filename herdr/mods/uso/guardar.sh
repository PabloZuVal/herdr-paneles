# Lo llama ~/.claude/statusline.sh: guarda los límites de Claude Code para la barra de Herdr. No imprime nada.
f="$HOME/.claude/limites-herdr.json"; t="$f.$$"
jq -c --slurpfile viejo <(cat "$f" 2>/dev/null) '
  # Una sesión inactiva puede traer datos atrasados: dentro de una misma ventana el uso solo sube.
  def mejor($v; $n): if $n == null then $v elif $v == null then $n
    elif $v.resets_at > $n.resets_at then $v
    elif $v.resets_at == $n.resets_at and $v.used_percentage > $n.used_percentage then $v else $n end;
  ($viejo[0] // {}) as $o | .rate_limits // empty
  | { five_hour: mejor($o.five_hour; .five_hour), seven_day: mejor($o.seven_day; .seven_day), leido: (now | floor) }' > "$t" 2>/dev/null
if [ -s "$t" ]; then mv -f "$t" "$f"; else rm -f "$t"; fi
