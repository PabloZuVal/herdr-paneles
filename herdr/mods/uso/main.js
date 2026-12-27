// Pie del sidebar: lo usado de Claude Code y de agy, y si alcanza hasta la renovación.
import { View, div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { checking, exec, home, layout, readTextFile, run, theme, window } from "herdr";
import { aviso, cuando, deAgy, deClaude, detalle } from "./calculo.js";

const ALTO = 92, FRASE = 17; // El alto del bloque crece solo cuando hay un aviso.
const buscar = (n, id) => (n?.id === id ? n : (n?.children ?? []).reduce((r, c) => r ?? buscar(c, id), null));
const seg = () => Date.now() / 1000;

export default class Uso extends View {
  init(_p, cx) {
    this.crudo = {}; this.vuelta = 0;
    if (checking()) return;
    this.claude(cx); this.agy(cx);
    cx.timer.every(10000, cx => {
      if (window()?.visible === false) return;
      this.vuelta++;
      this.ajustar();
      this.claude(cx);
      if (this.vuelta % 30 === 0 || !this.crudo.agy && this.vuelta % 6 === 0) this.agy(cx);
      if (this.vuelta % 6 === 0) cx.notify();
    });
  }

  poner(cx, quien, texto) {
    if (!texto || texto === this.crudo[quien]) return;
    this.crudo[quien] = texto;
    if (quien === "agy") this.leidoAgy = seg();
    this.ajustar(); cx.notify();
  }

  claude(cx) {
    cx.spawn(async cx => this.poner(cx, "claude", await readTextFile(`${home()}/.claude/limites-herdr.json`).catch(() => null)));
  }

  agy(cx) {
    cx.spawn(async cx => {
      const r = await exec("agy", ["usage", "--json"], { timeout: 30000 }).catch(() => null);
      if (r?.code === 0) this.poner(cx, "agy", r.stdout);
    });
  }

  datos() {
    const a = seg(), leer = (f, t) => { try { return t ? f(t, a) : null; } catch { return null; } };
    const agy = leer(deAgy, this.crudo.agy);
    if (agy) agy.leido = this.leidoAgy;
    return [
      { id: "claude", nombre: "Claude", icono: "icons/claude.svg", s: leer(deClaude, this.crudo.claude), falta: "Aparece cuando Claude Code responda" },
      { id: "agy", nombre: "agy", icono: "icons/antigravity.svg", s: agy, falta: "No se pudo leer agy usage" },
    ];
  }

  ajustar() {
    const px = ALTO + FRASE * this.datos().filter(d => aviso(d.s, seg())).length, n = buscar(layout(), "uso");
    if (n && n.size?.px !== px) run("layout.resize", { id: "uso", px });
  }

  render() {
    const t = theme(), a = seg(), ancho = buscar(layout(), "sidebar")?.size?.px ?? 268, todo = this.datos();
    const base = v_flex().id("uso").size_full().min_h(0).overflow_hidden().border_t(1).border_color(t.border).text_size(12).text_color(t.foreground);
    if (ancho < 160) return base.py(10).gap(10).items_center().children(todo.map(d => {
      const x = [d.s?.h5, d.s?.sem].filter(Boolean).sort((p, q) => q.usado - p.usado)[0];
      return v_flex().id(`uso-${d.id}`).items_center().gap(3).tooltip(detalle(d.s, a) ?? d.falta)
        .child(image(d.icono).size(14)).child(div().text_size(11).text_color(x?.acaba ? t.ansi3 : t.muted).child(x ? `${Math.round(x.usado)}%` : "–"));
    }));
    return base.px(16).pt(12).gap(14).children(todo.map(d => {
      const frase = aviso(d.s, a);
      return v_flex().id(`uso-${d.id}`).flex_none().tooltip(detalle(d.s, a) ?? d.falta)
        .child(h_flex().h(16).gap(7).items_center().child(image(d.icono).size(13).flex_none()).child(d.nombre).child(div().flex_1())
          .children([["5 h", d.s?.h5], ["sem", d.s?.sem]].flatMap(([n, x]) => [
            div().text_color(t.dim).child(n),
            div().font_medium().text_color(x?.acaba ? t.ansi3 : x ? t.foreground : t.dim).child(x ? `${Math.round(x.usado)}%` : "–")])))
        .child(h_flex().h(9).mt(4).gap(6).items_center().children([d.s?.h5, d.s?.sem].map(x => this.linea(t, x))))
        .when(Boolean(frase), e => e.child(div().h(FRASE).pt(2).truncate().text_size(11.5).text_color(t.ansi3).child(frase ?? "")));
    }));
  }

  // La marca es el tiempo ya transcurrido: si la línea la pasa, se gasta más rápido que el tiempo.
  linea(t, x) {
    return div().relative().flex_1().h(9)
      .child(div().absolute().left(0).right(0).top(3).h(3).rounded(3).bg(t.input))
      .when(Boolean(x), e => e.child(div().absolute().left(0).top(3).h(3).rounded(3).w(`${x.usado}%`).bg(x.acaba ? t.ansi3 : t.muted)))
      .when(x?.pasado != null, e => e.child(div().absolute().top(0).h(9).w(1.5).left(`${Math.min(99, x.pasado)}%`).bg(t.dim)));
  }
}
