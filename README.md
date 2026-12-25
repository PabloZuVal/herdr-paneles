# Paneles para Herdr

Mi configuración de la app de escritorio de [Herdr](https://herdr.dev), que reúne terminales y agentes de código (Claude Code, Antigravity) en una ventana. Agrega tres paneles pensados para trabajar en varios proyectos a la vez, cada uno con varios repos.

```text
┌ Proyectos ────────┬ Terminal ────────────────┬ Repos ─────────────┐
│ ● tienda-web      │                          │ frontend  ±2 0.0.9 │
│    Refactor cobro │                          │ back         0.1.8 │
│    → Correr tests │                          │ uat          0.1.0 │
│ ● reportes    ›   │                          │ Te faltan 6 commits│
│ Para cerrar 3     │                          │ Sin commit 2       │
├ Suscripciones ────┤                          │ Árbol              │
│ Claude  5 h  12%  │                          │ ●─┐ uat            │
│ agy     5 h   0%  │                          │ │ ● feature/web-3  │
└───────────────────┴──────────────────────────┴────────────────────┘
```

| Panel | Qué muestra |
|---|---|
| **Proyectos** | Sesiones agrupadas por proyecto, con lo que se hizo y lo que sigue. Propone cerrar terminales sin uso, siempre con confirmación |
| **Suscripciones** | Porcentaje usado en 5 horas y en la semana. La marca vertical es el tiempo transcurrido: si la barra la pasa, se pone ámbar y dice cuándo se acabaría |
| **Repos** | Todos los repos del proyecto, archivos sin commit, distancia con `uat` (o `main`) y árbol de commits |

### Pestaña Subir

El panel de repos tiene dos pestañas: **Git** y **Subir**. La segunda está pensada para un flujo `rama → uat → main`:

- Una tabla con la versión de cada repo en `main`, en `uat` y en cada rama con cambios que aún no están en `uat`. A `main` solo se llega desde `uat`.
- Al elegir una fila se ven sus commits y los botones que abren el formulario de PR en GitHub, con ramas, título y descripción escritos. **El PR lo creas e integras tú.**
- Avisa si falta el push, si la rama choca con el destino o si su versión no es mayor que la de `uat`. Las ramas con más de 60 días sin cambios quedan plegadas.
- Compara contra el último `git fetch`; el botón **Traer** lo actualiza.

Guía completa: [cómo usar el panel de repos](docs/git-y-subir.md).

### Pantalla dividida para subagentes

Cuando un agente lanza subagentes con `hc run` (por ejemplo Claude con Antigravity), él queda en la mitad izquierda y las consolas reales de los subagentes, a la derecha:

- Uno ocupa toda la mitad derecha; dos o tres se la reparten por igual. Del cuarto en adelante esperan en el sidebar hasta que se libere un lugar.
- El panel de repos se oculta mientras tanto y vuelve al final. `⌘G` lo muestra antes.
- Al cerrar un subagente, los demás ocupan su espacio. El teclado se mantiene en el orquestador.
- Solo cuenta lo que es un agente: tests o servidores lanzados en segundo plano no abren consola.

## Instalar en otro equipo

Probado en macOS con Herdr 0.1.21. En Linux o Windows no está probado y los atajos usan `⌘`.

**1. Requisitos**

- [Herdr](https://herdr.dev/download/), abierto al menos una vez.
- `git`, `python3` y `jq` (`brew install jq`).
- Claude Code y, si lo usas, Antigravity (`agy`), con la sesión iniciada.

**2. Clonar e instalar**

```sh
git clone https://github.com/PabloZuVal/herdr-paneles.git
cd herdr-paneles
./instalar.sh
```

El instalador respalda lo que reemplaza en `~/herdr-respaldo-<fecha>`, suma el atajo `⌘G` sin tocar los demás y avisa si falta algún programa.

**3. Indicar tus carpetas** en `~/.config/herdr-app/local.json`

```json
{
  "carpetas_proyectos": ["~/Documents/proyectos"],
  "prefijo_repos": "^empresa-"
}
```

- `carpetas_proyectos`: carpetas que contienen tus proyectos. Cada subcarpeta se muestra como un proyecto.
- `prefijo_repos`: expresión regular que se quita del nombre de los repos. Déjala en `""` si no la necesitas.

**4. Activar la barra de estado de Claude Code** en `~/.claude/settings.json`. De ahí salen los porcentajes de Claude:

```json
"statusLine": { "type": "command", "command": "bash \"$HOME/.claude/statusline.sh\"" }
```

Si ya tenías un `statusline.sh`, el instalador lo conserva: agrégale la línea de `mods/uso` que está en `claude/statusline.sh`.

**5. Cambiar al layout**

```sh
herdr-app do layout.switch '{"name":"main-repos"}'
```

También sirve `⌘⇧L`, que recorre los layouts.

## Uso

| Acción | Cómo |
|---|---|
| Mostrar u ocultar los repos | `⌘G` |
| Ir a una sesión | Clic en ella |
| Ver las sesiones de otro proyecto sin salir | Flecha `›` |
| Ver el diff de un archivo | Clic en el archivo |
| Ver los archivos de un commit | Clic en el commit |
| Consultar GitHub (`git fetch` en todos los repos) | Botón **Traer** |

## Qué contiene

```text
herdr/mods/proyectos    panel de proyectos y sesiones
herdr/mods/uso          barras de suscripciones
herdr/mods/repos        panel de repos y árbol de commits
herdr/layouts           distribución de la ventana
claude/statusline.sh    barra de estado que guarda los límites de Claude
skills/agy              skill para lanzar Antigravity como subagente
instalar.sh             copia todo a este equipo
actualizar.sh           trae a este repo la configuración en uso
```

## Guardar cambios

Después de modificar los paneles en Herdr:

```sh
./actualizar.sh   # copia los cambios y avisa si aparece algún dato del equipo
git diff
```

`local.json` nunca se copia. No subas capturas de tu Herdr: muestran nombres de proyectos y resúmenes de sesiones.

## Privacidad

Los paneles leen datos locales: git, las conversaciones de Claude Code y sus límites. No envían nada a terceros. Usan la red solo `agy usage`, cada 5 minutos, para consultar tu cuota, y el botón **Traer**.

## Desinstalar

Vuelve a otro layout con `⌘⇧L` y borra `repos`, `uso` y `proyectos` de `~/.config/herdr-app/mods`, `layouts/main-repos.json` y `local.json`. Quita también de `statusline.sh` la línea de `mods/uso`.
