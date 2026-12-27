// Pantalla dividida: el orquestador queda a la izquierda y las consolas de sus subagentes, a la derecha.
import { agents, focused, hc, layout, panes, run, settings, terminals } from "herdr";

const MAX = 3, GIT = "repos";
const buscar = (n, id) => (n?.id === id ? n : (n?.children ?? []).reduce((r, c) => r ?? buscar(c, id), null));

// Subagentes vivos que un agente lanzó con `hc run`. Un proceso cualquiera (tests, un servidor) no cuenta.
export function subagentes(padre) {
  const conEstado = new Set(agents().map(a => a.address));
  return terminals().filter(k => k.parent === padre && k.state === "live" && (k.program?.agent || k.status || conEstado.has(k.address)));
}

export class Division {
  constructor() { this.puestos = new Set(); this.firma = ""; this.rondas = 0; this.volver = null; this.leidas = ""; }

  // Se llama cada medio segundo. Coloca de a uno y solo en la pestaña que se está mirando.
  paso(cx) {
    const foco = focused();
    if (!foco?.tab) return;
    const todos = panes(), aqui = todos.filter(p => p.tab === foco.tab && p.terminal), visibles = new Set(todos.map(p => p.terminal));
    const padreDe = new Map(terminals().map(k => [k.address, k.parent]));
    // El panel nuevo toma el teclado al aparecer: se devuelve a donde estaba.
    if (this.volver) {
      const p = aqui.find(q => q.terminal === this.volver.terminal);
      if (p) { if (this.volver.nombre) run("pane.rename", { pane: p.pane, name: this.volver.nombre }); if (p.pane === foco.pane) run("pane.focus", { pane: this.volver.pane }); this.volver = null; }
      else if (--this.volver.espera < 0) this.volver = null;
      else return;
    }
    let columna = [], padre = null;
    for (const p of aqui.filter(p => p.status && !visibles.has(padreDe.get(p.terminal)))) {
      const subs = subagentes(p.terminal), lado = aqui.filter(q => subs.some(k => k.address === q.terminal));
      const nuevo = subs.find(k => !visibles.has(k.address) && !this.puestos.has(k.address));
      if (nuevo && lado.length < MAX) { this.colocar(p, lado.at(-1), nuevo, foco); return; }
      if (lado.length) { columna = lado; padre = p; }
    }
    this.git(columna.length > 0);
    const firma = columna.map(p => p.terminal).join();
    if (firma !== this.firma) { this.firma = firma; this.rondas = columna.length > 1 ? 20 : 0; this.leidas = ""; }
    else if (this.rondas > 0) { this.rondas--; this.igualar(cx, padre, columna); }
  }

  colocar(padre, ultimo, sub, foco) {
    const terminal = sub.address;
    this.puestos.add(terminal);
    // Si se lanzan varios seguidos, el foco aún puede estar en el anterior: se vuelve a donde estaba antes de todos.
    const seguido = this.puestos.has(foco.terminal) && Date.now() - (this.previo?.t ?? 0) < 4000;
    this.previo = { pane: seguido ? this.previo.pane : foco.pane ?? padre.pane, t: Date.now() };
    this.git(true);
    run("pane.focus", { pane: (ultimo ?? padre).pane });
    run("terminal.keep", { terminal, place: ultimo ? "down" : "right" });
    this.volver = { terminal, nombre: sub.name, pane: this.previo.pane, espera: 10 };
  }

  // Deja las consolas del mismo alto, solo tras abrirse o cerrarse una: después se pueden arrastrar.
  igualar(cx, padre, columna) {
    cx.spawn(async () => {
      const filas = [];
      for (const p of [padre, ...columna]) {
        const r = await hc(["get", p.terminal, "--json"]).catch(() => null);
        if (!r || r.code) return;
        filas.push(JSON.parse(r.stdout).rows);
      }
      const total = filas.shift(), n = filas.length, suma = filas.reduce((a, b) => a + b, 0), lectura = filas.join();
      // Con la ventana tapada las medidas llegan tarde: se espera una nueva y que calce con el alto del orquestador.
      if (lectura === this.leidas || Math.abs(total - 4.4 * (n - 1) - suma) > 3) return;
      this.leidas = lectura;
      const meta = suma / n, alto = (settings().font_size ?? 14) * 1.32;
      let hasta = 0;
      for (let i = 0; i < n - 1; i++) {
        hasta += filas[i];
        const d = hasta - meta * (i + 1);
        // El primer panel solo tiene borde inferior y el último, superior: así no hay duda de cuál se mueve.
        if (Math.abs(d) >= 1) { run("pane.resize", { pane: (i ? columna[n - 1] : columna[0]).pane, direction: d > 0 ? "up" : "down", px: Math.round(Math.abs(d) * alto) }); return; }
      }
      this.rondas = 0;
    });
  }

  // Oculta el panel de git mientras hay consolas y lo devuelve al final, solo si lo ocultó él.
  // Si la persona lo muestra antes con el atajo, no se vuelve a ocultar.
  git(hay) {
    if (hay === this.hay) return;
    this.hay = hay;
    const n = buscar(layout(), GIT), mio = localStorage.getItem("git.oculto") === "si";
    if (!n) return;
    if (hay && !n.hidden) { localStorage.setItem("git.oculto", "si"); run("layout.hide", { id: GIT }); }
    if (!hay && mio) { localStorage.setItem("git.oculto", "no"); if (n.hidden) run("layout.show", { id: GIT }); }
  }
}
