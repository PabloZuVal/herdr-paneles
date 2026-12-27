// Panel derecho: todos los repos del proyecto, su distancia con uat, lo que falta commitear y el árbol.
import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { appHome, checking, exec, focused, openOverlay, panes, props, readTextFile, settings, theme, window } from "herdr";
import { carriles, hace, leer, version } from "./datos.js";
import { Subir } from "./subir.js";

const FILA = 26, MEDIO = FILA / 2, PASO = 13, PUNTO = 9, MAX = 7;
const guion = () => `${appHome()}/mods/repos/leer.sh`;
const x = i => Math.min(i, MAX - 1) * PASO + PASO / 2;
const tinta = (t, c) => ({ uat: t.ansi4, main: t.ansi5, mia: t.ansi2, c1: t.ansi3, c2: t.ansi6, c3: t.ansi1 })[c];

export default class Repos extends View {
  init(_p, cx) {
    this.datos = null; this.elegido = null; this.abierto = null; this.lineas = null; this.vuelta = 0;
    const d = props()?.diff;
    if (d) { this.cargarDiff(d, cx); return; }
    this.subir = new Subir(this); this.vista = localStorage.getItem("vista") === "subir" ? "subir" : "git";
    // Todos los repos se leen juntos: cambiar de repo no espera ni necesita refrescar.
    // La carpeta de una terminal nueva llega después de dibujar, por eso se mira cada medio segundo (sin redibujar).
    cx.timer.every(500, cx => {
      if (window()?.visible === false || this.seguir(cx) || !this.cwd) return;
      this.vuelta++;
      if (this.vuelta % 60 === 0) { this.cargar(cx); this.subir.leer(cx); } else if (this.vuelta % 8 === 0 && this.repo()) this.cargarUno(cx, this.repo().ruta);
    });
  }

  seguir(cx) {
    const foco = focused(), cwd = foco?.cwd ?? panes().find(p => p.tab === foco?.tab && p.cwd)?.cwd;
    if (!cwd || cwd === this.cwd || checking()) return false;
    this.cwd = cwd; this.cargar(cx);
    return true;
  }

  repo() { return this.datos?.repos.find(r => r.ruta === this.elegido) ?? this.datos?.repos[0] ?? null; }

  cargar(cx) {
    const cwd = this.cwd, n = (this.lectura = (this.lectura ?? 0) + 1);
    cx.spawn(async cx => {
      // Preferencias de este equipo: `prefijo_repos` se quita de los nombres.
      this.local ??= await readTextFile(`${appHome()}/local.json`).then(JSON.parse).catch(() => ({}));
      const r = await exec("sh", [guion(), cwd]).catch(e => ({ code: 1, stdout: "", stderr: String(e) }));
      if (n !== this.lectura) return;
      this.error = r.code ? r.stderr || "No se pudo leer" : null;
      const listo = () => this.subir.leer(cx);
      if (r.stdout === this.crudo && this.crudoDe === cwd) return;
      this.crudo = r.stdout; this.crudoDe = cwd;
      const d = leer(r.stdout, this.local.prefijo_repos), cambio = d.raiz !== this.datos?.raiz;
      for (const q of d.repos) q.carriles = carriles(q.commits);
      this.datos = d;
      if (cambio || !d.repos.some(q => q.ruta === this.elegido)) this.elegido = d.repos.some(q => q.ruta === d.actual) ? d.actual : d.repos[0]?.ruta ?? null;
      listo(); cx.notify();
    });
  }

  cargarUno(cx, ruta) {
    const n = this.lectura;
    cx.spawn(async cx => {
      const r = await exec("sh", [guion(), "", ruta]).catch(() => null);
      if (!r || r.code || n !== this.lectura || r.stdout === this.ultimo?.[ruta]) return;
      (this.ultimo ??= {})[ruta] = r.stdout;
      const nuevo = leer(r.stdout).repos[0], i = this.datos.repos.findIndex(q => q.ruta === ruta);
      if (!nuevo || i < 0) return;
      nuevo.nombre = this.datos.repos[i].nombre; nuevo.carriles = carriles(nuevo.commits);
      this.datos.repos[i] = nuevo; this.crudo = null;
      cx.notify();
    });
  }

  // Lo único que usa la red: git fetch, y solo cuando la persona lo pide.
  traer(cx) {
    if (this.trayendo || !this.datos) return;
    this.trayendo = true; this.aviso = null; cx.notify();
    cx.spawn(async cx => {
      const fallan = [];
      await Promise.all(this.datos.repos.map(async r => {
        const s = await exec("env", ["GIT_TERMINAL_PROMPT=0", "GIT_SSH_COMMAND=ssh -o BatchMode=yes", "git", "-C", r.ruta, "fetch", "--quiet", "origin"], { timeout: 60000 }).catch(() => ({ code: 1 }));
        if (s.code) fallan.push(r.nombre);
      }));
      this.trayendo = false;
      this.aviso = fallan.length ? `No se pudo traer: ${fallan.join(", ")}` : null;
      this.cargar(cx); this.subir.leer(cx); cx.notify();
    });
  }

  abrirCommit(cx, r, c) {
    this.abierto = this.abierto === c.hash ? null : c.hash; this.detalle = null; cx.notify();
    if (!this.abierto) return;
    cx.spawn(async cx => {
      const s = await exec("git", ["-C", r.ruta, "--no-optional-locks", "-c", "core.quotePath=false", "show", "-m", "--first-parent", "--name-status", "--format=", c.hash]);
      if (this.abierto !== c.hash) return;
      this.detalle = s.stdout.split("\n").filter(Boolean).slice(0, 100).map(l => { const p = l.split("\t"); return { letra: p[0][0], ruta: p.at(-1) }; });
      cx.notify();
    });
  }

  verDiff(r, f, commit) {
    openOverlay({ mod: "repos", kind: "dialog", width: 0.7, height: 0.8, props: { diff: { repo: r.ruta, ruta: f.ruta, nuevo: !!f.nuevo, commit: commit ?? null } } });
  }

  cargarDiff(d, cx) {
    cx.spawn(async cx => {
      const g = ["-C", d.repo, "--no-optional-locks"], q = ["--no-ext-diff", "--no-textconv", "--no-color"];
      const a = d.commit ? [...g, "show", "-m", "--first-parent", "--format=", ...q, d.commit, "--", d.ruta]
        : d.nuevo ? [...g, "diff", "--no-index", ...q, "--", "/dev/null", d.ruta] : [...g, "diff", ...q, "HEAD", "--", d.ruta];
      const s = await exec("git", a).catch(e => ({ stdout: "", stderr: String(e) }));
      const l = s.stdout.split("\n"), i = l.findIndex(z => z.startsWith("@@"));
      this.lineas = i < 0 ? [s.stderr || "Sin diferencias de texto (archivo binario o vacío)"] : l.slice(i, i + 1500).map(z => z.slice(0, 400));
      cx.notify();
    });
  }

  // ---- dibujo ----
  render(cx) {
    const t = theme(), d = props()?.diff;
    if (d) return this.dibujarDiff(t, d);
    this.seguir(cx);
    const r = this.repo(), base = v_flex().id("repos").size_full().min_h(0).overflow_hidden().text_size(12.5).text_color(t.foreground);
    if (!r) return base.p(16).gap(6).child(div().font_medium().child(this.datos ? "Aquí no hay repos" : "Leyendo repos…"))
      .when(Boolean(this.datos), e => e.child(div().text_color(t.dim).child(this.error ?? "Abre una terminal en la carpeta de un proyecto.")));
    if (this.vista === "subir") return base.child(this.encabezado(t)).child(div().flex_1().min_h(0).child(this.subir.dibujar(t)));
    return base.child(this.encabezado(t))
      .child(v_flex().flex_none().px(6).pb(8).children(this.datos.repos.map(q => this.filaRepo(t, q, q === r))))
      .child(this.comparar(t, r))
      .child(div().flex_1().min_h(0).relative().child(v_flex().id(`cuerpo-${r.ruta}`).absolute().inset_0().overflow_y_scrollbar().px(6).pb(12)
        .child(this.titulo(t, "Sin commit", r.archivos.length || ""))
        .children(r.archivos.length ? r.archivos.map(f => this.filaArchivo(t, r, f)) : [div().px(8).pb(4).text_color(t.dim).child("Todo commiteado")])
        .child(this.titulo(t, "Árbol", ""))
        .children(this.arbol(t, r))));
  }

  encabezado(t) {
    const f = Math.min(...this.datos.repos.map(r => r.fetch ?? Infinity));
    return h_flex().flex_none().h(40).px(8).gap(4).items_center()
      .child(this.pestana(t, "git", "Git", 0)).child(this.pestana(t, "subir", "Subir", this.subir.total())).child(div().flex_1())
      .child(div().text_size(11.5).text_color(this.aviso ? t.ansi1 : t.dim).truncate().child(this.aviso ?? (Number.isFinite(f) ? `GitHub: hace ${hace(f)}`.replace("hace ahora", "ahora") : "")))
      .child(div().id("traer").flex_none().px(8).py(3).rounded(6).text_size(11.5).bg(t.raised).cursor_pointer().hover(s => s.bg(t.hover))
        .tooltip("Consulta GitHub en todos los repos (git fetch). No toca tus archivos ni tus ramas.")
        .on_click((_e, cx) => this.traer(cx)).child(this.trayendo ? "Trayendo…" : "Traer"));
  }

  pestana(t, id, texto, n) {
    const activa = this.vista === id;
    return h_flex().id(`p-${id}`).flex_none().h(26).px(10).gap(5).items_center().rounded(7).cursor_pointer().text_color(activa ? t.foreground : t.muted).when(activa, e => e.bg(t.selected)).hover(s => s.bg(activa ? t.selected : t.hover))
      .tooltip(id === "git" ? "Repos, cambios sin commit y árbol" : "Lo que falta llevar a uat y a main")
      .on_click((_e, cx) => { this.vista = id; if (!checking()) localStorage.setItem("vista", id); if (id === "subir") this.subir.leer(cx); cx.notify(); })
      .child(texto).when(n > 0, e => e.child(div().text_size(11.5).text_color(t.ansi3).child(String(n))));
  }

  filaRepo(t, r, activo) {
    return h_flex().id(`r-${r.ruta}`).h(30).flex_none().px(8).gap(8).items_center().rounded(7).cursor_pointer()
      .when(activo, e => e.bg(t.selected)).hover(s => s.bg(activo ? t.selected : t.hover))
      .on_click((_e, cx) => { this.elegido = r.ruta; this.abierto = null; cx.notify(); this.cargarUno(cx, r.ruta); })
      .child(div().flex_none().max_w(150).truncate().when(activo, e => e.font_medium()).child(r.nombre))
      .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.dim).child(r.rama ?? ""))
      .when(r.archivos.length > 0, e => e.child(div().flex_none().text_size(11.5).text_color(t.ansi3).tooltip("Archivos sin commit").child(`±${r.archivos.length}`)))
      .when(r.sube > 0, e => e.child(div().flex_none().text_size(11.5).text_color(t.ansi2).tooltip("Commits sin push").child(`↑${r.sube}`)))
      .when(r.baja > 0, e => e.child(div().flex_none().text_size(11.5).text_color(t.ansi1).tooltip("Commits de tu rama en GitHub que no tienes").child(`↓${r.baja}`)))
      .child(div().flex_none().text_size(11.5).text_color(t.muted).child(r.ver ?? ""));
  }

  comparar(t, r) {
    const fila = (color, nombre, ver, cuando) => h_flex().h(22).gap(8).items_center()
      .child(div().w(8).h(8).rounded(8).flex_none().bg(tinta(t, color)))
      .child(div().flex_1().min_w(0).truncate().child(nombre))
      .child(div().flex_none().text_size(11.5).text_color(t.dim).child(cuando))
      .child(div().w(58).flex_none().text_right().font_semibold().text_color(tinta(t, color)).child(ver ?? "–"));
    const cabeza = r.commits.find(c => c.refs.head), n = (k, s) => `${k} ${k === 1 ? "commit" : "commits"}${s}`;
    const frase = !r.base ? "Este repo no tiene uat ni main en GitHub"
      : !r.faltan && !r.propios ? `Al día con ${r.base}`
      : [r.faltan && `Te faltan ${n(r.faltan, ` de ${r.base}`)}`, r.propios && `${n(r.propios, ` ${r.propios === 1 ? "tuyo" : "tuyos"} fuera de ${r.base}`)}`].filter(Boolean).join(" · ");
    return v_flex().flex_none().px(14).py(8).border_t(1).border_b(1).border_color(t.border)
      .when(Boolean(r.uat), e => e.child(fila("uat", "uat", r.uat?.ver, hace(r.uat?.fecha))))
      .child(fila("mia", r.rama ?? "tu rama", r.ver, cabeza ? hace(cabeza.fecha) : ""))
      .when(Boolean(r.main), e => e.child(fila("main", "main", r.main?.ver, hace(r.main?.fecha))))
      .child(div().pt(4).text_color(r.faltan ? t.ansi3 : t.muted).child(frase));
  }

  titulo(t, texto, n) {
    return h_flex().h(30).flex_none().px(8).gap(6).items_center().text_size(11.5).text_color(t.muted).child(texto).child(div().text_color(t.dim).child(String(n)));
  }

  filaArchivo(t, r, f, commit) {
    const p = f.ruta.split("/"), nombre = p.pop() || p.pop();
    return h_flex().id(`f-${commit ?? ""}-${f.ruta}`).h(25).flex_none().px(8).gap(8).items_center().rounded(6).cursor_pointer().hover(s => s.bg(t.hover))
      .tooltip(f.ruta).on_click((_e, cx) => { cx.stop_propagation(); this.verDiff(r, f, commit); })
      .child(div().w(12).flex_none().text_size(11).font_semibold().text_color({ N: t.ansi2, A: t.ansi2, D: t.ansi1, U: t.ansi1 }[f.letra] ?? t.ansi3).child(f.letra))
      .child(div().flex_none().max_w(310).truncate().child(nombre))
      .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.dim).child(p.join("/")));
  }

  arbol(t, r) {
    const ancho = Math.min(MAX, Math.max(1, ...r.carriles.map(c => c.ancho))) * PASO;
    return r.commits.flatMap((c, i) => {
      const k = r.carriles[i], abierto = this.abierto === c.hash, ver = version(c.asunto);
      const pr = /^Merge pull request #(\d+) from [^/]+\/(\S+)/.exec(c.asunto), union = c.padres.length > 1;
      const fila = h_flex().id(`c-${c.hash}`).h(FILA).flex_none().pr(8).gap(6).items_center().rounded(6).cursor_pointer()
        .when(abierto, e => e.bg(t.selected)).hover(s => s.bg(abierto ? t.selected : t.hover))
        .tooltip(`${c.hash.slice(0, 7)} · ${c.autor}\n${c.asunto}`).on_click((_e, cx) => this.abrirCommit(cx, r, c))
        .child(this.dibujo(t, k, ancho, c.refs.head))
        .children(c.refs.nombres.slice(0, 2).map(n => this.etiqueta(t, r, n, k)))
        .when(Boolean(ver), e => e.child(div().flex_none().font_semibold().text_color(tinta(t, k.color)).child(ver)))
        .child(div().flex_1().min_w(0).truncate().text_color(union || ver ? t.dim : t.foreground).child(ver ? "versión" : pr ? `PR #${pr[1]} · ${pr[2]}` : c.asunto))
        .child(div().flex_none().text_size(11).text_color(t.dim).child(hace(c.fecha)));
      if (!abierto) return [fila];
      return [fila, h_flex().flex_none().items_stretch()
        .child(div().relative().flex_none().w(ancho).children(k.abajo.concat(k.salen.filter(s => s.nuevo).map(s => ({ i: s.a, color: s.color }))).map(b => div().absolute().left(x(b.i) - 1).top(0).bottom(0).w(2).bg(tinta(t, b.color)))))
        .child(v_flex().flex_1().min_w(0).py(4).children(this.detalle ? this.detalle.map(f => this.filaArchivo(t, r, f, c.hash)) : [div().px(8).text_color(t.dim).child("Leyendo…")]))];
    });
  }

  etiqueta(t, r, n, k) {
    const c = n.nombre === "uat" && n.remoto ? "uat" : n.nombre === "main" && n.remoto ? "main" : n.nombre === r.rama ? "mia" : k.color, color = tinta(t, c);
    return div().flex_none().max_w(130).truncate().px(6).py(1).rounded(5).text_size(11).font_medium().bg(`${color}2e`).text_color(color)
      .child(n.local && !n.remoto ? `${n.nombre} (local)` : n.nombre);
  }

  dibujo(t, k, ancho, head) {
    const recta = (b, y) => div().absolute().left(x(b.i) - 1).top(y).w(2).h(MEDIO).bg(tinta(t, b.color));
    const curva = (b, sale) => {
      const de = x(k.lugar), a = x(b.a), der = a > de, w = Math.abs(a - de);
      if (!w) return sale ? recta({ i: b.a, color: b.color }, MEDIO) : div();
      const e = div().absolute().left(der ? de : a - 1).top(sale ? MEDIO - 1 : 0).w(w + 1).h(MEDIO + 1).border_color(tinta(t, b.color));
      const lado = der ? e.border_r(2) : e.border_l(2);
      return sale ? (der ? lado.border_t(2).rounded_tr(7) : lado.border_t(2).rounded_tl(7)) : (der ? lado.border_b(2).rounded_br(7) : lado.border_b(2).rounded_bl(7));
    };
    const color = tinta(t, k.color);
    return div().relative().flex_none().w(ancho).h(FILA).overflow_hidden()
      .children([...k.arriba.map(b => recta(b, 0)), ...k.abajo.map(b => recta(b, MEDIO)), ...k.entran.map(b => curva(b, false)), ...k.salen.map(b => curva(b, true)),
        div().absolute().left(x(k.lugar) - PUNTO / 2).top(MEDIO - PUNTO / 2).w(PUNTO).h(PUNTO).rounded(PUNTO).when(head, e => e.bg(t.background).border(2.5).border_color(color)).when(!head, e => e.bg(color))]);
  }

  dibujarDiff(t, d) {
    return v_flex().size_full().min_h(0).text_color(t.foreground)
      .child(h_flex().flex_none().h(42).px(16).gap(10).items_center().border_b(1).border_color(t.border).text_size(13)
        .child(div().flex_1().min_w(0).truncate().font_medium().child(d.ruta)).child(div().text_size(11.5).text_color(t.dim).child(d.commit ? d.commit.slice(0, 7) : "Sin commit")).child(div().text_size(11.5).text_color(t.dim).child("Esc para cerrar")))
      .child(v_flex().id("diff").flex_1().min_h(0).overflow_y_scrollbar().py(6).font_family(settings().font_family ?? "JetBrains Mono").text_size(12)
        .children((this.lineas ?? ["Leyendo…"]).map(l => div().flex_none().px(16).min_h(19)
          .when(l[0] === "+", e => e.bg(`${t.ansi2}18`)).when(l[0] === "-", e => e.bg(`${t.ansi1}18`)).when(l.startsWith("@@"), e => e.text_color(t.dim).pt(8)).child(l || " "))));
  }
}
