// Interpreta ramas.sh y arma la tabla de versiones y los enlaces de PR. Sin dependencias de Herdr.
export function leerRamas(texto) {
  const repos = new Map(); let r = null, p = null;
  for (const l of texto.split("\n")) {
    if (l.startsWith("@@repo ")) { r = { ruta: l.slice(7), url: null, pasos: [] }; repos.set(r.ruta, r); p = null; }
    else if (!r || !l) continue;
    else if (l.startsWith("@@paso ")) {
      const [, rama, destino, n, fecha, sinPush, choca, vieja, ver] = l.split(" ");
      p = { rama, destino, n: +n, fecha: +fecha, sinPush: +sinPush, choca, vieja: vieja === "1", ver: ver || null, asuntos: [] };
      r.pasos.push(p);
    } else if (l.startsWith("- ") && p) p.asuntos.push(l.slice(2));
    else { const [k, v] = l.split(" "); if (k === "url") r.url = v || null; else if (k === "uat" || k === "main") r[k] = { ver: v || null }; }
  }
  return repos;
}

// Los cambios de versión sobran en la lista: ya están en la tabla.
export const cambios = p => p.asuntos.filter(a => !/bump version|\(release\):/i.test(a));

export function compara(a, b) {
  const x = (a ?? "").split(/[.-]/).map(Number), y = (b ?? "").split(/[.-]/).map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return Math.sign((x[i] || 0) - (y[i] || 0));
  return 0;
}

// Lo que impide o conviene mirar antes de abrir el PR.
export function avisos(repo, p) {
  const a = [], v = repo[p.destino]?.ver;
  if (p.sinPush) a.push(`Falta push: ${p.sinPush} ${p.sinPush === 1 ? "commit" : "commits"}`);
  if (p.choca === "si") a.push(`Choca con ${p.destino}`);
  if (p.ver && v && compara(p.ver, v) <= 0) a.push(p.ver === v ? `Misma versión que ${p.destino}` : `Versión menor que la de ${p.destino} (${v})`);
  return a;
}

export function tabla(repos, actual, conViejas) {
  const ramas = new Map();
  for (const r of repos) for (const p of r.pasos) {
    if (p.rama === "uat" || (p.vieja && !conViejas)) continue;
    const f = ramas.get(p.rama) ?? { rama: p.rama, fecha: 0, en: new Map() };
    f.fecha = Math.max(f.fecha, p.fecha); f.en.set(r.ruta, p); ramas.set(p.rama, f);
  }
  const filas = [...ramas.values()].sort((a, b) => (b.rama === actual) - (a.rama === actual) || b.fecha - a.fecha);
  const uat = { rama: "uat", en: new Map(repos.flatMap(r => r.pasos.filter(p => p.rama === "uat").map(p => [r.ruta, p]))) };
  // Con muchos repos solo caben los que tienen algo por subir.
  const columnas = repos.length <= 4 ? repos : repos.filter(r => uat.en.has(r.ruta) || filas.some(f => f.en.has(r.ruta)));
  const viejas = new Set(repos.flatMap(r => r.pasos.filter(p => p.vieja).map(p => p.rama)));
  return { filas, uat, columnas, viejas: viejas.size };
}

export const porSubir = repos => repos.flatMap(r => r.pasos.filter(p => !p.vieja)).length;

// Abre el formulario de GitHub con ramas, título y descripción. El PR lo crea la persona.
export function enlace(repo, p) {
  if (!repo.url?.startsWith("https://github.com/") || p.sinPush) return null;
  const titulo = p.ver ? `update ${p.ver} to ${p.destino}` : `${p.rama} to ${p.destino}`;
  const lista = cambios(p).slice(0, 25).map(a => `- ${a.slice(0, 120)}`).join("\n");
  const rama = p.rama.split("/").map(encodeURIComponent).join("/");
  return `${repo.url}/compare/${p.destino}...${rama}?expand=1&title=${encodeURIComponent(titulo)}&body=${encodeURIComponent(lista)}`;
}
