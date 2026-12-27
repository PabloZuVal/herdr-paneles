# Herdr Paneles

**Varios proyectos, varios repos y varios agentes en una sola ventana, sin perder el hilo.**

Una configuración para la app de escritorio de [Herdr](https://herdr.dev) que te dice en qué quedó cada sesión, cuánto te queda de tus suscripciones y qué falta subir a producción. Con los colores de siempre y sin adornos.

![Herdr con los tres paneles](docs/img/herdr-paneles.png)

> *English: a Herdr layout for people running coding agents across many projects and repos. It groups sessions by project with a recap of what was done and what's next, tracks Claude Code and Antigravity limits, shows every repo's versions and pending pull requests, and puts sub-agents side by side with their orchestrator. The interface is in Spanish.*

[Instalar](#instalar) · [Qué trae](#qué-trae) · [Uso](#uso) · [Privacidad](#privacidad)

## Antes y después

| Herdr base | Con Herdr Paneles |
|---|---|
| ![Herdr base](docs/img/antes.png) | ![Herdr Paneles](docs/img/herdr-paneles.png) |

| | Herdr base | Herdr Paneles |
|---|---|---|
| **Sesiones** | Agrupadas por estado o por espacio | Por proyecto, con lo que se hizo y lo que sigue |
| **Al terminar un agente** | Pasa a «Idle», que viene plegado | Se queda en su lugar |
| **Pestañas olvidadas** | Las buscas tú | Una lista «Para cerrar», con confirmación |
| **Límites de Claude y Antigravity** | No se muestran | Uso de 5 horas y semanal, y si te alcanza |
| **Git** | Cambios del repo de la terminal activa | Todos los repos del proyecto, versiones y árbol de commits |
| **Pull requests** | No incluye | Qué falta llevar a `uat` y a `main`, con el PR listo para crear |
| **Subagentes** | En la lista; los abres de a uno | Sus consolas aparecen solas junto al orquestador |

## Qué trae

### Sabes en qué quedó cada sesión

<img src="docs/img/proyectos.png" align="right" width="268" alt="Lista de proyectos">

El proyecto abierto muestra sus sesiones con un resumen: qué se hizo y, con una flecha, qué sigue. Los demás ocupan una línea con su estado.

- **Nada desaparece** cuando un agente termina.
- Se agrupa por la carpeta donde trabaja cada sesión.
- **Para cerrar** junta terminales sin agente y sesiones viejas sin pendientes. Una sesión con algo por hacer nunca se propone.

El resumen es el que Claude Code ya escribe cuando te alejas; el panel solo lo lee.

<br clear="right">

### Sabes si te alcanza la suscripción

<img src="docs/img/uso.png" align="right" width="268" alt="Uso de las suscripciones">

La barra es lo que usaste; la marca vertical, el tiempo que ha pasado. Si la barra pasa la marca, vas más rápido de lo que alcanza: se pone ámbar y te dice cuándo se acabaría.

Funciona con los límites de 5 horas y semanal de **Claude Code** y **Antigravity**.

<br clear="right">

### Todos los repos del proyecto, juntos

<img src="docs/img/git.png" align="right" width="380" alt="Pestaña Git">

Front, back y bff a la vez: rama, versión y archivos sin commit, sin cambiar de carpeta.

- Compara tu rama con `uat` y `main`.
- Un clic en un archivo abre su diff.
- El árbol usa siempre los mismos colores: azul `uat`, verde tu rama, morado `main`.
- Se actualiza solo.

<br clear="right">

### Llevas cambios a producción sin olvidar un repo

<img src="docs/img/subir.png" align="right" width="380" alt="Pestaña Subir">

Una tabla con la versión de cada rama en cada repo. Eliges una, ves sus commits y abres los PR de todos los repos juntos, con título y descripción escritos.

- **El PR lo creas tú**, en GitHub. El panel nunca hace push, crea ni integra.
- Avisa si falta el push, si hay conflictos o si la versión quedó atrasada.
- Pensado para el flujo `rama → uat → main`.

[Guía completa de Git y Subir](docs/git-y-subir.md)

<br clear="right">

### Ves trabajar a tus subagentes

Cuando un agente lanza a otros con `hc run`, él queda en la mitad izquierda y las consolas reales de los demás, a la derecha. Hasta tres, en partes iguales, y el teclado se queda en el orquestador. Al terminar, todo vuelve a su lugar.

![Tres subagentes junto a su orquestador](docs/img/subagentes.png)

## Instalar

Probado en macOS con Herdr 0.1.21. En Linux y Windows no está probado, y los atajos usan `⌘`.

**1. Requisitos:** [Herdr](https://herdr.dev/download/) abierto al menos una vez, `git`, `python3` y `jq` (`brew install jq`). Claude Code y Antigravity son opcionales; sin ellos, sus datos aparecen vacíos.

**2. Instala:**

```sh
git clone https://github.com/PabloZuVal/herdr-paneles.git
cd herdr-paneles
./instalar.sh
```

Respalda lo que reemplaza en `~/herdr-respaldo-<fecha>`, y suma el atajo `⌘G` sin tocar los tuyos. Los layouts originales de Herdr no cambian.

**3. Di dónde están tus proyectos** en `~/.config/herdr-app/local.json`:

```json
{
  "carpetas_proyectos": ["~/Documents/proyectos"],
  "prefijo_repos": "^empresa-"
}
```

Cada subcarpeta de `carpetas_proyectos` es un proyecto y puede tener varios repos. `prefijo_repos` es una expresión regular que se quita de los nombres; déjala en `""` si no la necesitas.

**4. Para ver los límites de Claude,** activa la barra de estado en `~/.claude/settings.json`:

```json
"statusLine": { "type": "command", "command": "bash \"$HOME/.claude/statusline.sh\"" }
```

Si ya tenías un `statusline.sh`, el instalador lo conserva: agrégale la línea de `mods/uso` que está en `claude/statusline.sh`.

**5. Actívalo:**

```sh
herdr-app do layout.switch '{"name":"main-repos"}'
```

¿No te convence? `⌘⇧L` recorre los layouts y vuelves al original.

## Uso

| Acción | Cómo |
|---|---|
| Mostrar u ocultar el panel de repos | `⌘G` |
| Ir a una sesión o a otro proyecto | Clic |
| Ver las sesiones de otro proyecto sin salir | Flecha `›` |
| Leer el resumen completo de una sesión | Pasa el mouse |
| Ver un diff o los archivos de un commit | Clic |
| Consultar GitHub (`git fetch` en todos los repos) | **Traer** |

## Privacidad

Los paneles leen datos de tu equipo: git, las conversaciones de Claude Code y sus límites. No envían nada a terceros. Usan la red en dos casos: `agy usage`, cada 5 minutos, para consultar tu cuota, y el botón **Traer**.

Son mods de Herdr: código que corre con tus permisos. Son pocos archivos; léelos antes de instalar.

## Modificarlo

Edita en `~/.config/herdr-app` y Herdr se actualiza al guardar. `./actualizar.sh` trae los cambios a este repo y avisa si se cuela algún dato de tu equipo.

```text
herdr/mods/proyectos    sesiones por proyecto y pantalla dividida
herdr/mods/uso          suscripciones
herdr/mods/repos        Git y Subir
herdr/layouts           distribución de la ventana
claude/statusline.sh    guarda los límites de Claude
skills/agy              skill para lanzar Antigravity como subagente
```

**Desinstalar:** cambia de layout con `⌘⇧L` y borra `repos`, `uso` y `proyectos` de `~/.config/herdr-app/mods`, además de `layouts/main-repos.json` y `local.json`. Quita también la línea de `mods/uso` de `statusline.sh`.

<sub>Las capturas usan proyectos y conversaciones ficticios. Este proyecto no es oficial de Herdr.</sub>
