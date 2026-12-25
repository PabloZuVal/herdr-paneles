# Cómo usar el panel de repos

Está a la derecha y tiene dos pestañas: **Git**, para ver en qué estás, y **Subir**, para llevar cambios a `uat` y a `main`. `⌘G` lo muestra u oculta.

El panel sigue a la terminal activa: ábrela en la carpeta del proyecto o dentro de cualquiera de sus repos.

## Git

| Zona | Qué ves |
|---|---|
| Lista de repos | Rama, versión, `±2` archivos sin commit, `↑2` commits sin push, `↓2` commits que te faltan de tu rama |
| Comparación | Versión y antigüedad de `uat`, tu rama y `main`, y cuántos commits te faltan |
| Sin commit | Los archivos cambiados. Un clic abre el diff; `Esc` lo cierra |
| Árbol | Azul es `uat`, verde tu rama, morado `main`. Un clic en un commit muestra sus archivos |

## Subir

Sigue el flujo `rama → uat → main`. A `uat` se llega desde cualquier rama; a `main`, solo desde `uat`.

**La tabla** muestra la versión de cada repo en `main`, en `uat` y en cada rama con cambios pendientes.

| Color o texto | Significado |
|---|---|
| Verde | Lista para subir |
| Ámbar | Hay un aviso: elige la fila para leerlo |
| `·` | Esa rama no tiene cambios en ese repo |
| `vacía` | `main` todavía no tiene versión |

**El número** junto a «Subir» cuenta los cambios pendientes por rama y repo, sin las ramas antiguas.

### De tu rama a uat

1. Haz commit y push de tu rama.
2. Abre **Subir** y aprieta **Traer**, para comparar con lo último de GitHub.
3. Elige la fila de tu rama y revisa los commits y avisos.
4. Aprieta **Abrir N PR a uat**. Se abre una pestaña de GitHub por repo, con título y descripción escritos.
5. Crea e integra cada PR en GitHub.
6. Aprieta **Traer**: la rama sale de la tabla y sus cambios pasan a la fila `uat`.

### De uat a main

Igual, eligiendo la fila `uat`. El botón dice **Abrir N PR a main**.

### Avisos

| Aviso | Qué hacer |
|---|---|
| Falta push | Sube la rama. Mientras tanto no se ofrece el PR |
| Choca con uat | Integra `uat` en tu rama y resuelve el conflicto |
| Versión menor o igual que la de uat | Sube la versión en `package.json` |

Las ramas con más de 60 días sin cambios quedan en «ramas antiguas». No aparecen las ramas cuyo contenido ya está en `uat`.

## Límites

- Compara contra el último `git fetch`. No consulta GitHub por su cuenta.
- No sabe si ya existe un PR abierto: GitHub te lo muestra al abrirlo.
- Nunca hace commit, push ni crea PR. Lo único que cambia es la copia local de las ramas remotas, al apretar **Traer**.
- La versión sale de `package.json`. Los repos sin ese archivo muestran «con cambios».
