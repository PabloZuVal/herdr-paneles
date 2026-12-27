// Pestaña «Subir»: qué versión hay en cada rama, en uat y en main, y qué falta para llegar a cada una.
import { div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { appHome, exec, window } from "herdr";
import { avisos, cambios, enlace, leerRamas, porSubir, tabla } from "./pasos.js";
import { hace } from "./datos.js";

const VISTOS = 5;

export class Subir {
  constructor(panel) { this.panel = panel; this.repos = new Map(); this.fila = null; this.viejas = false; this.largos = new Set(); }

  leer(cx) {
    const rutas = this.panel.datos?.repos.map(r => r.ruta) ?? [], clave = rutas.join();
    // Sin repos también se olvida la lectura anterior: si no, al volver al mismo proyecto se daría por ya mostrada.
    if (!rutas.length) { this.clave = this.crudo = null; this.repos = new Map(); return; }
    if (clave !== this.clave) { this.clave = clave; this.repos = new Map(); this.crudo = null; this.fila = null; this.fallo = false; }
    cx.spawn(async cx => {
      const r = await exec("sh", [`${appHome()}/mods/repos/ramas.sh`, ...rutas]).catch(() => null);
      if (clave !== this.clave) return;
      if (!r || r.code) { if (!this.crudo && !this.fallo) { this.fallo = true; cx.notify(); } return; }
      if (r.stdout === this.crudo) return;
      this.fallo = false; this.crudo = r.stdout; this.repos = leerRamas(r.stdout); cx.notify();
    });
  }

  lista() { return (this.panel.datos?.repos ?? []).flatMap(r => { const x = this.repos.get(r.ruta); return x ? [{ ...x, nombre: r.nombre, rama: r.rama }] : []; }); }
  total() { return porSubir(this.lista()); }

  abrir(urls) {
    const mac = window()?.platform !== "linux";
    for (const u of urls) exec(mac ? "open" : "xdg-open", [u]).catch(() => { this.panel.aviso = "No se pudo abrir el navegador"; });
  }

  dibujar(t) {
    const repos = this.lista();
    if (!repos.length) return div().p(16).text_color(t.dim).child(this.fallo ? "No se pudieron leer las ramas. Se reintenta en 30 segundos." : "Leyendo ramas…");
    if (!repos.some(r => r.uat)) return div().p(16).whitespace_normal().text_color(t.muted).child("Estos repos no tienen rama uat en GitHub.");
    const actual = this.panel.repo()?.rama, d = tabla(repos, actual, this.viejas), en = [...d.filas, d.uat];
    // Sin elección, parte en la rama donde se está trabajando.
    const fila = en.find(f => f.rama === this.fila) ?? d.filas[0] ?? d.uat;
    return v_flex().id("subir").size_full().min_h(0).overflow_y_scrollbar().px(8).pb(14)
      .child(this.tabla(t, d, fila))
      .when(d.viejas > 0, e => e.child(h_flex().id("viejas").h(28).flex_none().px(10).items_center().gap(6).rounded(7).text_size(11.5).text_color(t.muted).cursor_pointer().hover(s => s.bg(t.hover))
        .tooltip("Más de 60 días sin cambios").on_click((_e, cx) => { this.viejas = !this.viejas; cx.notify(); })
        .child(`${d.viejas} ${d.viejas === 1 ? "rama antigua" : "ramas antiguas"}`).child(svg(`mods/workspace-chrome/chevron-${this.viejas ? "down" : "right"}.svg`).size(12).text_color(t.dim))))
      .child(div().h(1).flex_none().my(8).bg(t.border)).children(this.detalle(t, repos, fila));
  }

  color(t, rama) { return rama === "main" ? t.ansi5 : rama === "uat" ? t.ansi4 : rama === this.panel.repo()?.rama ? t.ansi2 : t.ansi6; }
  punto(t, rama) { return div().size(8).flex_none().rounded(8).bg(this.color(t, rama)); }

  tabla(t, d, fila) {
    const celda = (texto, color) => div().flex_1().min_w(0).truncate().text_color(color).child(texto);
    const linea = (rama, celdas, clic) => h_flex().id(`v-${rama}`).h(33).flex_none().px(10).gap(8).items_center().border_t(1).border_color(t.border).when(clic, e => e.cursor_pointer().when(fila.rama === rama, x => x.bg(t.selected)).hover(s => s.bg(fila.rama === rama ? t.selected : t.hover))
      .on_click((_e, cx) => { this.fila = rama; cx.notify(); })).tooltip(clic ? `${rama} a ${rama === "uat" ? "main" : "uat"}` : "Lo que está en producción")
      .child(h_flex().w(132).flex_none().gap(7).items_center().child(this.punto(t, rama)).child(div().flex_1().min_w(0).truncate().child(rama))).children(celdas);
    return v_flex().flex_none().rounded(9).bg(t.surface).overflow_hidden().text_size(12)
      .child(h_flex().h(30).px(10).gap(8).items_center().text_size(11.5).text_color(t.muted).child(div().w(132).flex_none().child("Versión en")).children(d.columnas.map(r => celda(r.nombre, t.muted))))
      .child(linea("main", d.columnas.map(r => celda(r.main ? r.main.ver ?? "vacía" : "–", r.main?.ver ? t.ansi5 : t.dim)), false))
      .child(linea("uat", d.columnas.map(r => celda(r.uat ? r.uat.ver ?? "sin versión" : "–", r.uat?.ver ? t.ansi4 : t.dim)), true))
      .children(d.filas.map(f => linea(f.rama, d.columnas.map(r => { const p = f.en.get(r.ruta); return celda(p ? p.ver ?? "con cambios" : "·", !p ? t.dim : avisos(r, p).length ? t.ansi3 : t.ansi2); }), true)));
  }

  detalle(t, repos, f) {
    const destino = f.rama === "uat" ? "main" : "uat", con = repos.filter(r => f.en.has(r.ruta)), urls = con.map(r => enlace(r, f.en.get(r.ruta))).filter(Boolean);
    const cabeza = h_flex().h(30).flex_none().px(10).gap(8).items_center().child(this.punto(t, f.rama)).child(div().min_w(0).truncate().font_medium().child(f.rama)).child(div().text_color(t.dim).child("→")).child(this.punto(t, destino)).child(destino);
    if (!con.length) return [cabeza, div().flex_none().px(10).text_color(t.muted).child(`Todo está en ${destino}`)];
    return [cabeza, ...con.flatMap(r => {
      const p = f.en.get(r.ruta), u = enlace(r, p), clave = `${f.rama} ${r.ruta}`, todos = this.largos.has(clave), lista = cambios(p), ver = todos ? lista : lista.slice(0, VISTOS);
      return [
        h_flex().h(32).flex_none().px(10).gap(8).items_center().child(div().flex_none().max_w(130).truncate().child(r.nombre))
          .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.muted).child(`${p.n} ${p.n === 1 ? "commit" : "commits"}, ${hace(p.fecha)}`))
          .when(Boolean(u), e => e.child(this.boton(t, `pr-${r.ruta}`, "PR ↗", [u], false))),
        ...avisos(r, p).map(a => div().flex_none().px(10).pb(3).text_size(12).text_color(a.startsWith("Choca") ? t.ansi1 : t.ansi3).child(a)),
        v_flex().flex_none().pl(22).pr(10).pb(6).gap(3).text_size(12).text_color(t.muted).children(ver.map(a => div().truncate().child(a)))
          .when(lista.length > VISTOS, e => e.child(div().id(`mas-${clave}`).text_color(t.dim).cursor_pointer().hover(s => s.text_color(t.foreground))
            .on_click((_e, cx) => { if (todos) this.largos.delete(clave); else this.largos.add(clave); cx.notify(); }).child(todos ? "Ver menos" : `${lista.length - VISTOS} más`))),
      ];
    }), ...(urls.length ? [div().flex_none().px(10).pt(4).child(this.boton(t, "todos", `Abrir ${urls.length} PR a ${destino}`, urls, true))] : [])];
  }

  boton(t, id, texto, urls, principal) {
    return div().id(id).flex_none().px(10).py(principal ? 7 : 3).rounded(7).text_size(12).cursor_pointer().tooltip("Abre GitHub con todo escrito. El PR lo creas tú.")
      .when(principal, e => e.w_full().text_center().font_medium().bg(t.solid).text_color(t.solid_foreground).hover(s => s.opacity(0.9))).when(!principal, e => e.bg(t.raised).hover(s => s.bg(t.hover)))
      .on_click(() => this.abrir(urls)).child(texto);
  }
}
