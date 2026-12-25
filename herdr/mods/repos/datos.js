// Interpreta la salida de leer.sh y calcula los carriles del árbol. Sin dependencias de Herdr.
const S = "\x1f";

export function leer(texto, prefijo) {
  const res = { raiz: null, actual: null, repos: [] };
  let repo = null, zona = "";
  for (const l of texto.split("\n")) {
    if (l.startsWith("@@raiz ")) res.raiz = l.slice(7) || null;
    else if (l.startsWith("@@actual ")) res.actual = l.slice(9) || null;
    else if (l.startsWith("@@repo ")) {
      repo = { ruta: l.slice(7), archivos: [], commits: [], uat: null, main: null, base: null, faltan: 0, propios: 0, sube: 0, baja: 0 };
      res.repos.push(repo); zona = "datos";
    } else if (l === "@@archivos" || l === "@@log") zona = l.slice(2);
    else if (!repo || !l) continue;
    else if (zona === "datos") {
      const [k, a, b, c] = l.split(/\s+/);
      if (k === "rama") repo.rama = a;
      else if (k === "ver") repo.ver = a || null;
      else if (k === "uat" || k === "main") repo[k] = { fecha: +a, ver: b || null };
      else if (k === "base") { repo.base = a; repo.faltan = +b || 0; repo.propios = +c || 0; }
      else if (k === "sube" || k === "baja") repo[k] = +a || 0;
      else if (k === "fetch") repo.fetch = +a || null;
    } else if (zona === "archivos") {
      let ruta = l.slice(3);
      if (/[RC]/.test(l.slice(0, 2)) && ruta.includes(" -> ")) ruta = ruta.split(" -> ")[1];
      const x = l.slice(0, 2);
      repo.archivos.push({ ruta: ruta.replace(/^"|"$/g, ""), nuevo: x === "??", letra: x === "??" ? "N" : x.trim()[0] });
    } else {
      const [hash, padres, refs, autor, fecha, asunto = ""] = l.split(S);
      repo.commits.push({ hash, padres: padres ? padres.split(" ") : [], refs: leerRefs(refs), autor, fecha: +fecha, asunto });
    }
  }
  nombrar(res.repos, prefijo);
  return res;
}

function leerRefs(texto) {
  const r = { head: false, nombres: [] };
  for (const p of (texto || "").split(", ").filter(Boolean)) {
    if (p.startsWith("HEAD")) r.head = true;
    const n = p.replace(/^HEAD -> /, "");
    if (n.endsWith("/HEAD") || n === "HEAD") continue;
    const local = n.startsWith("refs/heads/");
    const nombre = n.replace(/^tag: /, "").replace(/^refs\/(heads|tags|remotes\/origin|remotes)\//, "");
    const ya = r.nombres.find(x => x.nombre === nombre);
    if (ya) { ya.local ||= local; ya.remoto ||= !local; }
    else r.nombres.push({ nombre, local, remoto: !local });
  }
  return r;
}

// "tienda-pagos-bff" -> "bff": quita el prefijo configurado y lo que todos los repos comparten.
function nombrar(repos, prefijo) {
  const inicio = prefijo ? new RegExp(prefijo) : null;
  const partes = repos.map(r => r.ruta.split("/").pop().replace(inicio ?? "", "").split("-"));
  repos.forEach((r, i) => {
    const propias = repos.length > 1 ? partes[i].filter(p => !partes.every(o => o.includes(p))) : partes[i];
    r.nombre = (propias.length ? propias : partes[i]).join("-");
  });
}

export const version = asunto => /(?:bump version to|\(release\):) v?(\d+\.\d+\S*)/i.exec(asunto)?.[1] ?? null;

// Colores con significado: uat, main, y la rama actual siempre se ven igual.
export function carriles(commits) {
  const libres = ["c1", "c2", "c3"];
  let sig = 0;
  const activos = []; // cada carril espera { hash, color }
  const es = (c, n) => c.refs.nombres.some(r => r.nombre === n && r.remoto);
  const fijos = new Map(commits.map(c => [c.hash, es(c, "uat") ? "uat" : c.refs.head ? "mia" : es(c, "main") ? "main" : null]));
  const poner = v => { let i = activos.findIndex(x => !x); if (i < 0) i = activos.length; activos[i] = v; return i; };
  return commits.map(c => {
    const antes = activos.map(x => x && { ...x });
    const esperan = activos.flatMap((x, i) => (x?.hash === c.hash ? [i] : []));
    const fijo = fijos.get(c.hash);
    const lugar = esperan.length ? esperan[0] : poner({ hash: c.hash, color: fijo ?? libres[sig++ % 3] });
    const color = fijo ?? activos[lugar].color;
    for (const i of esperan) activos[i] = null;
    activos[lugar] = null;
    const salen = [];
    c.padres.forEach((p, n) => {
      const ya = activos.findIndex(x => x?.hash === p);
      if (ya >= 0) salen.push({ a: ya, color: n ? activos[ya].color : color });
      else if (!n) activos[lugar] = { hash: p, color };
      else { const k = fijos.get(p) ?? libres[sig++ % 3]; salen.push({ a: poner({ hash: p, color: k }), color: k, nuevo: true }); }
    });
    while (activos.length && !activos.at(-1)) activos.pop();
    return {
      lugar, color,
      arriba: antes.flatMap((x, i) => (x && !(esperan.includes(i) && i !== lugar) ? [{ i, color: x.color }] : [])),
      entran: esperan.filter(i => i !== lugar).map(i => ({ a: i, color: antes[i].color })),
      abajo: activos.flatMap((x, i) => (x && !salen.some(s => s.nuevo && s.a === i) ? [{ i, color: x.color }] : [])),
      salen,
      ancho: Math.max(antes.length, activos.length, lugar + 1),
    };
  });
}

export function hace(seg, ahora = Date.now() / 1000) {
  const s = Math.max(0, ahora - seg);
  if (s < 60) return "ahora";
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h`;
  if (s < 86400 * 60) return `${Math.floor(s / 86400)} d`;
  return `${Math.floor(s / 86400 / 30)} meses`;
}
