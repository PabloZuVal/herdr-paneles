// Sidebar: el proyecto abierto con el detalle de sus sesiones, los demás en una línea y lo que se puede cerrar.
import { View, div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { agents, appHome, checking, exec, focused, home, keys, layout, openOverlay, panes, readTextFile, run, setAgentOrder, spaces, terminals, theme, window } from "herdr";
import { Division, subagentes } from "./division.js";
import { agrupar, corto, hace, limpio, urgente } from "./orden.js";

const buscar = (n, id) => (n?.id === id ? n : (n?.children ?? []).reduce((r, c) => r ?? buscar(c, id), null));
const COLORES = ["ansi6", "ansi2", "ansi5", "ansi4", "ansi3", "ansi1"];
const VISTAS = 4; // Filas de «Para cerrar» antes de «más».
const nota = (k, v) => { if (!checking()) localStorage.setItem(k, v); };

export default class Proyectos extends View {
  init(_p, cx) {
    this.resumen = {}; this.abiertos = new Set(); this.confirma = null; this.vuelta = 0; this.todas = false;
    this.verCerrar = localStorage.getItem("cerrar") !== "no";
    if (checking()) return;
    cx.spawn(async cx => {
      this.local = await readTextFile(`${appHome()}/local.json`).then(JSON.parse).catch(() => ({}));
      cx.notify();
    });
    this.leer(cx);
    this.division = new Division();
    cx.timer.every(500, cx => this.division.paso(cx));
    cx.timer.every(5000, cx => {
      if (window()?.visible === false) return;
      if (this.firma() !== this.leida || ++this.vuelta % 6 === 0) this.leer(cx);
      if (this.vuelta % 12 === 0) cx.notify();
    });
  }

  // Cambia cuando un agente empieza, termina o se cierra: ahí conviene volver a leer.
  firma() { return agents().map(a => `${a.address}${a.status}`).join(); }

  leer(cx) {
    this.leida = this.firma();
    const t = agents().filter(a => a.program?.key === "claude" && !a.address.includes("/")).map(a => a.address);
    if (!t.length) return;
    cx.spawn(async cx => {
      const r = await exec("python3", [`${appHome()}/mods/proyectos/resumen.py`, ...t]).catch(() => null);
      if (!r || r.code || r.stdout === this.crudo) return;
      this.crudo = r.stdout; this.resumen = JSON.parse(r.stdout); cx.notify();
    });
  }

  // El primer clic pide confirmar; el segundo cierra, y solo lo que sigue inactivo en ese momento.
  cerrar(cx, id, xs) {
    if (this.confirma !== id) {
      this.confirma = id; cx.notify();
      cx.spawn(async cx => { await cx.sleep(4000); if (this.confirma === id) { this.confirma = null; cx.notify(); } });
      return;
    }
    this.confirma = null;
    const ahora = new Set(this.datos().cerrar.map(x => x.pane));
    for (const x of xs) if (ahora.has(x.pane)) run("pane.close", { pane: x.pane });
    cx.notify();
  }

  // Sin resumen de una sesión de Claude no se sabe si quedó algo: se trata como pendiente.
  pendiente(a) {
    if (a.program?.key !== "claude") return false;
    const r = this.resumen[a.address];
    return !r?.hecho && !r?.sigue || Boolean(r.sigue && !/^no queda nada/i.test(r.sigue));
  }

  datos() {
    const ps = panes(), en = new Map(ps.filter(p => p.terminal).map(p => [p.terminal, p])), padre = new Map(terminals().map(k => [k.address, k.parent]));
    const esSub = p => Boolean(p.status && en.get(padre.get(p.terminal))?.status);
    let f = ps.find(p => p.focused);
    if (f && esSub(f)) f = en.get(padre.get(f.terminal));
    const foco = f?.pane ?? null;
    return { foco, ...agrupar({ esSub, paneles: ps, agentes: agents(), casa: home(), foco, ahora: Date.now(), carpetas: this.local?.carpetas_proyectos, pendiente: a => this.pendiente(a) }) };
  }

  render() {
    const t = theme(), d = this.datos(), ancho = buscar(layout(), "sidebar")?.size?.px ?? 268;
    const actual = d.grupos.find(g => [...g.sesiones, ...g.sueltas].some(x => x.pane === d.foco)) ?? d.grupos.find(g => g.ruta === this.ultimo) ?? d.grupos[0];
    this.ultimo = actual?.ruta;
    const orden = [actual, ...d.grupos.filter(g => g !== actual)].filter(Boolean);
    setAgentOrder(orden.flatMap(g => g.sesiones).filter(x => x.a).map(x => x.a.address));
    if (ancho < 160) return this.angosto(t, orden, d.foco);
    const mac = window()?.platform === "macos" && !window()?.fullscreen;
    return v_flex().size_full().min_h(0).text_size(13).text_color(t.foreground)
      .when(mac, e => e.child(h_flex().flex_none().px(8).child(this.buscador(t))))
      .child(h_flex().h(30).flex_none().mt(4).px(16).gap(6).items_center().text_size(11.5).font_medium().text_color(t.dim)
        .child("Proyectos").child(div().opacity(0.8).child(String(d.grupos.length))).child(div().flex_1())
        .child(div().id("nuevo").px(6).py(3).rounded(6).cursor_pointer().hover(s => s.bg(t.hover).text_color(t.foreground)).tooltip("Nuevo espacio").on_click(() => run("space.new")).child(svg("mods/workspace-chrome/plus.svg").size(14))))
      .child(v_flex().id("lista").flex_1().min_h(0).px(8).pb(8).overflow_y_scrollbar().mode("hover")
        .children(actual ? this.abierto(t, actual, d.foco, true) : [])
        .when(orden.length > 1, e => e.child(div().h(1).flex_none().my(8).bg(t.border)))
        .children(orden.slice(1).flatMap(g => (this.abiertos.has(g.ruta) ? this.abierto(t, g, d.foco, false) : [this.linea(t, g)])))
        .children(this.paraCerrar(t, d.cerrar)));
  }

  buscador(t) {
    const k = keys().find(x => x.section === "global" && x.action === "app.palette")?.keys;
    return h_flex().id("buscar").h(28).flex_1().min_w(0).items_center().px(9).gap(8).rounded(7).bg(t.hover).text_color(t.dim).cursor_pointer()
      .hover(s => s.bg(t.selected).text_color(t.foreground)).on_click(() => run("app.palette"))
      .child(image("frame/welcome/herdr.png").size(16).rounded(4).flex_none()).child(div().flex_1().min_w(0).truncate().text_size(12.5).child("Buscar o ejecutar"))
      .when(Boolean(k), e => e.child(div().flex_none().text_size(11).child(k.replace("cmd-", "⌘").replace("shift-", "⇧").toUpperCase())));
  }

  punto(t, g) {
    const n = [...g.nombre].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
    return div().size(8).flex_none().rounded(8).bg(t[COLORES[n % COLORES.length]]);
  }

  estado(t, g) {
    const s = g.sesiones.map(x => x.a?.status), n = k => s.filter(x => x === k).length, w = n("working");
    const [c, texto] = n("blocked") ? [t.blocked, "te necesita"] : w ? [t.working, `${w} trabajando`] : n("done") ? [t.done, "terminó"]
      : s.length ? [t.dim, `${s.length} ${s.length === 1 ? "sesión" : "sesiones"}`] : [t.dim, g.viejas ? "inactivo" : "sin agentes"];
    return div().flex_none().text_size(11.5).text_color(c).child(texto);
  }

  flecha(t, g, abierta) {
    return div().id(`f-${g.ruta}`).flex_none().p(3).rounded(4).text_color(t.dim).hover(s => s.bg(t.hover).text_color(t.foreground)).tooltip(abierta ? "Plegar" : "Ver sus sesiones aquí")
      .on_click((_e, cx) => { cx.stop_propagation(); if (abierta) this.abiertos.delete(g.ruta); else this.abiertos.add(g.ruta); cx.notify(); })
      .child(svg(`mods/workspace-chrome/chevron-${abierta ? "down" : "right"}.svg`).size(12));
  }

  linea(t, g) {
    const x = urgente(g.sesiones.length ? g.sesiones : g.sueltas);
    return h_flex().id(`g-${g.ruta}`).h(30).flex_none().pl(8).pr(4).gap(8).items_center().rounded(7).cursor_pointer().hover(s => s.bg(t.hover))
      .tooltip(g.ruta).on_click(() => run("pane.focus", { pane: x.pane }))
      .child(this.punto(t, g)).child(div().flex_1().min_w(0).truncate().text_color(g.sesiones.length ? t.foreground : t.muted).child(g.nombre))
      .child(this.estado(t, g)).when(g.sesiones.length > 0, e => e.child(this.flecha(t, g, false)));
  }

  abierto(t, g, foco, es) {
    return [
      h_flex().id(`g-${g.ruta}`).h(30).flex_none().pl(8).pr(es ? 8 : 4).gap(8).items_center().tooltip(g.ruta)
        .child(this.punto(t, g)).child(div().flex_1().min_w(0).truncate().font_medium().child(g.nombre)).child(this.estado(t, g)).when(!es, e => e.child(this.flecha(t, g, true))),
      ...g.sesiones.flatMap(x => [this.sesion(t, x, x.pane === foco), ...this.ayudantes(t, x)]),
      ...(g.sesiones.length ? [] : [div().flex_none().pl(24).pb(4).text_size(12).text_color(t.dim).child(`Sin agentes, ${g.sueltas.length} ${g.sueltas.length === 1 ? "terminal" : "terminales"}`)]),
    ];
  }

  titulo(x) {
    const tab = spaces().flatMap(s => s.tabs).find(c => c.id === x.tab), vivo = limpio(x.p.title), prog = x.p.program?.name ?? "";
    return x.p.name || (tab?.named ? tab.name : vivo && vivo !== prog && !/^[~/]/.test(vivo) && !vivo.includes("@") ? vivo : prog || "Terminal");
  }

  icono(p, n, t) {
    if (!p?.icon) return div().w(n).flex_none();
    return p.tint ? svg(p.icon).size(n).flex_none().text_color(t.foreground) : image(p.icon).size(n).flex_none();
  }

  marca(t, s) {
    const c = h_flex().w(14).flex_none().items_center().justify_center(), p = div().size(7).rounded_full();
    if (s === "working") return c.child(svg("mods/workspace-chrome/spinner.svg").size(12).text_color(t.working).spin(900));
    return s === "blocked" ? c.child(p.bg(t.blocked)) : s === "done" ? c.child(p.bg(t.done)) : s === "idle" ? c.child(p.border(1.5).border_color(t.idle ?? t.dim)) : c;
  }

  sesion(t, x, activa) {
    const r = (x.a && this.resumen[x.a.address]) || {}, trabaja = x.a?.status === "working";
    // Mientras trabaja, el resumen anterior ya no vale: se muestra lo que le pediste.
    const hecho = trabaja ? null : r.hecho, sigue = trabaja ? null : r.sigue, pedido = hecho || sigue ? null : r.pedido;
    const todo = [r.hecho && `Hecho: ${r.hecho}`, r.sigue && `Sigue: ${r.sigue}`, r.pedido && `Tu último mensaje: ${corto(r.pedido, 300)}`].filter(Boolean).join("\n\n");
    const texto = (s, c) => div().pl(22).pt(2).text_size(12).line_height("17px").whitespace_normal().text_color(c).child(s);
    return v_flex().id(`s-${x.pane}`).flex_none().pl(16).pr(8).py(6).rounded(7).cursor_pointer().when(activa, e => e.bg(t.selected)).hover(s => s.bg(activa ? t.selected : t.hover))
      .when(Boolean(todo), e => e.tooltip(todo)).on_click(() => run("pane.focus", { pane: x.pane }))
      .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); openOverlay({ mod: "menu", kind: "popup", width: 200, props: { tab: "tab", target: { id: x.tab } } }); })
      .child(h_flex().gap(8).items_center().child(this.icono(x.p.program, 14, t)).child(div().flex_1().min_w(0).truncate().child(this.titulo(x)))
        .when(Boolean(x.a?.since), e => e.child(div().flex_none().text_size(11.5).text_color(t.dim).child(hace(Date.now() - x.a.since)))).child(this.marca(t, x.a?.status)))
      .when(Boolean(hecho), e => e.child(texto(corto(hecho, 58), t.muted)))
      .when(Boolean(sigue), e => e.child(texto(`→ ${corto(sigue, 54)}`, t.foreground)))
      .when(Boolean(pedido), e => e.child(texto(`Pediste: ${corto(pedido, 48)}`, t.dim)));
  }

  ayudantes(t, x) {
    if (!x.a) return [];
    const estados = new Map(agents().map(a => [a.address, a.status])), en = new Map(panes().map(p => [p.terminal, p.pane])), subs = new Set(subagentes(x.a.address).map(k => k.address));
    return terminals().filter(k => k.parent === x.a.address && k.state === "live" && (subs.has(k.address) || !en.has(k.address))).map(k => h_flex().id(`h-${k.address}`).h(27).flex_none().pl(38).pr(8).gap(8).items_center().rounded(7).cursor_pointer()
      .hover(s => s.bg(t.hover)).on_click(() => (en.has(k.address) ? run("pane.focus", { pane: en.get(k.address) }) : run("terminal.peek", { terminal: k.address })))
      .child(this.icono(k.program, 14, t)).child(div().flex_1().min_w(0).truncate().text_color(t.muted).child(k.name || k.program?.name || k.address)).child(this.marca(t, estados.get(k.address) ?? k.status)));
  }

  boton(t, id, texto, xs) {
    const pide = this.confirma === id;
    return div().id(`b-${id}`).flex_none().px(8).py(2).rounded(6).text_size(11.5).cursor_pointer().bg(pide ? `${t.blocked}2e` : t.raised).text_color(pide ? t.blocked : t.foreground).hover(s => s.bg(pide ? `${t.blocked}40` : t.hover))
      .on_click((_e, cx) => { cx.stop_propagation(); this.cerrar(cx, id, xs); }).child(pide ? (xs.length > 1 ? `¿Cerrar ${xs.length}?` : "¿Seguro?") : texto);
  }

  paraCerrar(t, xs) {
    if (!xs.length) return [];
    const ver = this.todas ? xs : xs.slice(0, VISTAS);
    return [
      div().h(1).flex_none().my(8).bg(t.border),
      h_flex().id("cerrar-titulo").h(28).flex_none().px(8).gap(6).items_center().rounded(7).text_size(11.5).text_color(t.muted).cursor_pointer().hover(s => s.bg(t.hover))
        .tooltip("Sesiones sin pendientes ni actividad hace más de un día, y terminales sin agente")
        .on_click((_e, cx) => { this.verCerrar = !this.verCerrar; nota("cerrar", this.verCerrar ? "si" : "no"); cx.notify(); })
        .child("Para cerrar").child(div().text_color(t.dim).child(String(xs.length))).child(svg(`mods/workspace-chrome/chevron-${this.verCerrar ? "down" : "right"}.svg`).size(12).text_color(t.dim)).child(div().flex_1())
        .when(this.verCerrar && xs.length > 1, e => e.child(this.boton(t, "todas", "Cerrar todas", xs))),
      ...(this.verCerrar ? ver.map(x => h_flex().id(`x-${x.pane}`).h(29).flex_none().px(8).gap(8).items_center().rounded(7).cursor_pointer().hover(s => s.bg(t.hover))
        .tooltip(`${x.p.cwd ?? ""}\nClic para verla antes de cerrar`).on_click(() => run("pane.focus", { pane: x.pane }))
        .child(x.a ? this.icono(x.p.program, 14, t) : div().w(14).flex_none().text_size(11).text_color(t.dim).child("›_"))
        .child(div().flex_1().min_w(0).truncate().text_color(t.muted).child(x.a ? this.titulo(x) : x.proyecto))
        .child(div().flex_none().text_size(11.5).text_color(t.dim).child(x.a ? hace(Date.now() - x.a.since) : "sin agente")).child(this.boton(t, x.pane, "Cerrar", [x]))) : []),
      ...(this.verCerrar && xs.length > VISTAS ? [div().id("mas").flex_none().px(8).py(5).text_size(11.5).text_color(t.dim).cursor_pointer().hover(s => s.text_color(t.foreground))
        .on_click((_e, cx) => { this.todas = !this.todas; cx.notify(); }).child(this.todas ? "Ver menos" : `${xs.length - VISTAS} más`)] : []),
    ];
  }

  angosto(t, orden, foco) {
    return v_flex().id("riel").size_full().min_h(0).pt(8).gap(3).items_center().overflow_y_scroll().children(orden.flatMap(g => g.sesiones).map(x => h_flex().id(`n-${x.pane}`).w(44).h(28).flex_none().gap(4).items_center().justify_center().rounded(6)
      .when(x.pane === foco, e => e.bg(t.selected)).hover(s => s.bg(t.hover)).cursor_pointer().tooltip(`${x.proyecto} · ${this.titulo(x)}`).on_click(() => run("pane.focus", { pane: x.pane }))
      .child(this.icono(x.p.program, 15, t)).child(this.marca(t, x.a?.status))));
  }
}
