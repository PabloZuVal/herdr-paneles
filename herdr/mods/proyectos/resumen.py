# Uso: python3 resumen.py t1 t2 ...   Solo lee. Entrega en JSON en qué quedó la sesión de Claude de cada terminal.
import glob, json, os, re, subprocess, sys
CL = os.path.expanduser("~/.claude")
COLA = 4_000_000  # Los transcritos pesan decenas de MB: basta el final.
SIGUE = re.compile(r"(?:(?<=[.;:] )|(?<=, )|^)(?=(?:y |pero |solo |sólo )?(?:falta|queda pendiente|quedan pendientes|lo siguiente|el siguiente paso|siguiente paso|próxim[oa] (?:paso|acción)|sigue que|no queda nada|next(?: step)?:))", re.I)


def sesion(t):
    try:
        d = json.loads(subprocess.run(["hc", "get", t, "--json"], capture_output=True, text=True, timeout=5).stdout)
        s = json.load(open(f"{CL}/sessions/{d['foreground']['pid']}.json"))
        return glob.glob(f"{CL}/projects/*/{s['sessionId']}.jsonl")[0]
    except Exception:
        return None


def limpio(s):
    return re.sub(r"\s+", " ", s).strip()


def leer(ruta):
    with open(ruta, "rb") as f:
        f.seek(max(0, os.path.getsize(ruta) - COLA))
        lineas = f.read().decode("utf8", "ignore").split("\n")
    resumen = pedido = None
    for l in lineas:
        if '"away_summary"' not in l and '"last-prompt"' not in l and '"type":"user"' not in l:
            continue
        try:
            o = json.loads(l)
        except ValueError:
            continue
        if o.get("subtype") == "away_summary":
            resumen = limpio(re.sub(r"\((?:turn off|disable) recaps[^)]*\)?\s*$", "", o["content"]))
        elif o.get("type") == "last-prompt":
            pedido = limpio(o.get("lastPrompt") or "") or pedido
        elif o.get("type") == "user" and not o.get("isMeta") and not o.get("isSidechain"):
            c = (o.get("message") or {}).get("content")
            if isinstance(c, list):
                c = " ".join(p.get("text", "") for p in c if p.get("type") == "text")
            # Un mensaje nuevo tuyo deja viejo el resumen anterior.
            if c and c.strip() and not c.lstrip().startswith(("<", "[Request interrupted", "Caveat:")):
                resumen = None
    r = {"pedido": pedido}
    if resumen:
        m = SIGUE.search(resumen)
        r["hecho"] = resumen[: m.start()].rstrip(" ;,:") if m and m.start() > 10 else (None if m else resumen)
        if m:
            s = re.sub(r"^(?:y|pero) ", "", resumen[m.start():], flags=re.I)
            s = re.sub(r"^(?:lo siguiente es(?: que)?|el siguiente paso(?: es)?:?|siguiente paso:?|próxim[oa] (?:paso|acción):|next(?: step)?:) ?", "", s, flags=re.I)
            r["sigue"] = s[:1].upper() + s[1:]
    return r


print(json.dumps({t: leer(p) for t in sys.argv[1:] if (p := sesion(t))}, ensure_ascii=False))
