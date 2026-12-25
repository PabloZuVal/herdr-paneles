---
name: agy
description: Usar cuando el usuario pida que agy o Antigravity haga algo ("usa agy para...", "que agy revise/busque/escriba...", "dile a agy..."). Lanza agy como subagente visible en Herdr. Dentro de Herdr tiene prioridad sobre orchestration, que es de Orca.
---
# agy como subagente

Delega en agy lo que pidió el usuario. No hagas tú esa tarea, ni mientras esperas.

1. Si `$HC_TERMINAL_ID` está vacío, no estás en Herdr: avisa y detente.
2. Lanza, con un nombre libre que describa la tarea (ej. agy-tests):
   hc run --bg --name <nombre> agy -i "<tarea>"
   Lánzalo siempre en tu carpeta actual, sin `--cwd`: otra carpeta pide permiso
   de confianza de nuevo. La subcarpeta donde trabajar va escrita en la tarea.
   En la tarea incluye: qué hacer, en qué carpeta, si puede editar o es solo
   lectura, y que termine con un resumen de máximo 30 líneas con archivo:línea.
   Si el usuario no pidió cambios, es solo lectura. Nunca le pidas commit ni push.
   No uses `agy -p`, ni lo lances en segundo plano sin hc.
3. Espera con `hc wait <nombre> --timeout 600`. Sin sleep.
   Si queda blocked, mira `hc read <nombre>`. Si pide un permiso, avisa al
   usuario y no lo respondas. Si ya sigue trabajando, espera de nuevo.
4. Lee con `hc read <nombre> --lines 100`.
5. Verifica sin rehacer: si investigó, abre solo las líneas citadas; si editó,
   revisa el git diff. Para correcciones usa `hc send <nombre> "<texto>"`.
6. Entrega el resultado y lo que no pudiste confirmar. Luego
   `hc kill <nombre>` y `hc rm <nombre>`.
