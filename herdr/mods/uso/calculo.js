// Cálculos de la barra. Sin dependencias de Herdr. Tiempos en segundos.
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const LARGO = { h5: 5 * 3600, sem: 7 * 86400 };

export function deClaude(texto, ahora) {
  const d = JSON.parse(texto), v = x => (x ? { queda: 100 - x.used_percentage, fin: x.resets_at } : null);
  return { h5: limite(v(d.five_hour), "h5", ahora), sem: limite(v(d.seven_day), "sem", ahora), leido: d.leido };
}

export function deAgy(texto, ahora) {
  const b = JSON.parse(texto).command.data.groups.flatMap(g => g.buckets);
  const v = id => { const x = b.find(y => y.id === id); return x ? { queda: x.remaining_fraction * 100, fin: x.reset_time ? Date.parse(x.reset_time) / 1000 : null } : null; };
  return { h5: limite(v("gemini-5h"), "h5", ahora), sem: limite(v("gemini-weekly"), "sem", ahora), leido: ahora };
}

function limite(x, tipo, ahora) {
  if (!x) return null;
  // Ya se renovó desde la última lectura.
  if (x.fin && x.fin <= ahora) return { usado: 0, queda: 100, pasado: null, fin: null, acaba: null };
  const queda = Math.max(0, Math.min(100, x.queda)), usado = 100 - queda;
  if (!x.fin) return { usado, queda, pasado: null, fin: null, acaba: null };
  const pasado = Math.max(0, LARGO[tipo] - (x.fin - ahora));
  // Con menos de 5% usado la proyección no dice nada.
  const acaba = queda <= 0 ? ahora : usado >= 5 && pasado > 0 ? ahora + queda * pasado / usado : null;
  return { usado, queda, pasado: pasado / LARGO[tipo] * 100, fin: x.fin, acaba: acaba !== null && acaba < x.fin ? acaba : null };
}

export function cuando(seg, ahora) {
  const d = new Date(seg * 1000), h = new Date(ahora * 1000);
  const hora = `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  return d.toDateString() === h.toDateString() ? `a las ${hora}` : seg - ahora < 6 * 86400 ? `el ${DIAS[d.getDay()]} a las ${hora}` : `el ${d.getDate()}/${d.getMonth() + 1}`;
}

export function aviso(s, ahora) {
  const l = [["5 h", s?.h5], ["Semana", s?.sem]].filter(([, x]) => x?.acaba).sort((a, b) => a[1].acaba - b[1].acaba)[0];
  if (!l) return null;
  return l[1].queda <= 0 ? `${l[0]}: agotado, vuelve ${cuando(l[1].fin, ahora)}` : `${l[0]}: se acaba ${cuando(l[1].acaba, ahora)}`;
}

export function detalle(s, ahora) {
  if (!s) return null;
  const f = (n, x) => (x ? `${n}: usado ${Math.round(x.usado)}%${x.fin ? `, se renueva ${cuando(x.fin, ahora)}` : ""}` : null);
  const m = Math.floor((ahora - s.leido) / 60);
  return [f("5 h", s.h5), f("Semana", s.sem), m < 1 ? "Leído recién" : m < 60 ? `Leído hace ${m} min` : `Leído hace ${Math.floor(m / 60)} h`].filter(Boolean).join("\n");
}
