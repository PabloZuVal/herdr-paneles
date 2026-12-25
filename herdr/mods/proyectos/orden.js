// Agrupa sesiones por proyecto y decide qué se propone cerrar. Sin dependencias de Herdr.
export const PESO = { blocked: 4, done: 3, working: 2, idle: 1 };
const DIA = 86400000;

// El proyecto es la primera carpeta dentro de la que reúne proyectos, no el espacio donde se abrió la pestaña.
// `carpetas` (de local.json) son las que reúnen proyectos en este equipo.
export function proyecto(cwd, casa, carpetas = []) {
  if (!cwd) return null;
  for (const base of [...carpetas.map(c => c.replace(/^~/, casa).replace(/\/$/, "")), `${casa}/.herdr/worktrees`, `${casa}/Documents`, casa]) {
    if (cwd === base) return { ruta: base, nombre: base === casa ? "~" : base.split("/").pop() };
    if (cwd.startsWith(`${base}/`)) { const n = cwd.slice(base.length + 1).split("/")[0]; return { ruta: `${base}/${n}`, nombre: n }; }
  }
  return { ruta: cwd, nombre: cwd.split("/").pop() || cwd };
}

// `pendiente(agente)`: su sesión dejó algo por hacer, así que nunca se propone cerrarla.
export function agrupar({ paneles, agentes, casa, foco, ahora, carpetas, pendiente = () => false, esSub = () => false }) {
  const porPanel = new Map(agentes.map(a => [a.pane, a]));
  const conAgente = new Set(agentes.map(a => a.tab));
  const grupos = new Map(), cerrar = [];
  for (const p of paneles) {
    if (!p.terminal || esSub(p)) continue; // Los subagentes van debajo de quien los lanzó.
    const pr = proyecto(p.cwd, casa, carpetas) ?? { ruta: "?", nombre: "Sin carpeta" }, a = porPanel.get(p.pane) ?? null;
    if (!grupos.has(pr.ruta)) grupos.set(pr.ruta, { ...pr, sesiones: [], sueltas: [], viejas: 0 });
    const g = grupos.get(pr.ruta), x = { pane: p.pane, tab: p.tab, p, a, proyecto: pr.nombre };
    const suelta = !a && p.program?.shell;
    const vieja = a && a.status === "idle" && !a.pinned && a.since && ahora - a.since > DIA && !pendiente(a);
    if (p.pane !== foco && (vieja || (suelta && !conAgente.has(p.tab)))) cerrar.push(x);
    if (vieja) g.viejas++;
    if (suelta) g.sueltas.push(x); else if (!vieja || p.pane === foco) g.sesiones.push(x);
  }
  return { grupos: [...grupos.values()].sort((a, b) => a.nombre.localeCompare(b.nombre)), cerrar };
}

export const urgente = xs => [...xs].sort((a, b) => (PESO[b.a?.status] ?? 0) - (PESO[a.a?.status] ?? 0) || (b.a?.since ?? 0) - (a.a?.since ?? 0))[0];

export function hace(ms) {
  const m = Math.floor(ms / 60000);
  return m < 1 ? "ahora" : m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 1440)} d`;
}

export function corto(s, n) {
  if (!s || s.length <= n) return s;
  const c = s.slice(0, n), i = c.lastIndexOf(" ");
  return `${(i > n * 0.6 ? c.slice(0, i) : c).replace(/[ ,;:.]+$/, "")}…`;
}

export const limpio = s => (s ?? "").replace(/^[^\p{L}\p{N}«"(~/]+/u, "").trim();
