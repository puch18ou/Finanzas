/**
 * ============================================================================
 *  src/lib/help/changelog.ts — Novedades por versión
 * ============================================================================
 *
 *  Lista de versiones (mas reciente primero) con sus cambios, CORTOS y
 *  concisos. Se usa para:
 *    - El aviso "Novedades" al actualizar (muestra las versiones que te has
 *      saltado desde la ultima que viste en este dispositivo).
 *    - El historial completo en Ajustes.
 *
 *  Al publicar una version nueva: añade su entrada ARRIBA y sube la version en
 *  package.json / tauri.conf.json / Cargo.toml a la misma.
 * ============================================================================
 */

export type ChangelogEntry = {
  version: string;
  fecha: string; // "AAAA-MM"
  cambios: string[];
};

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "0.1.36",
    fecha: "2026-12",
    cambios: [
      "Hipoteca: nuevo simulador de amortizaciones anticipadas. Añade amortizaciones (año y mes del préstamo e importe), elige reducir cuota o plazo y compara con no amortizar: intereses, comisiones, ahorro neto y cuándo acabarías. La comisión del banco se pone en los parámetros de la hipoteca. No se guarda nada ni crea movimientos.",
      "Cierre de mes: entiende los importes como los escribe el banco (1.234,56 o 1.234 = mil doscientos treinta y cuatro). Antes «1.234» se leía como 1,234 y creaba un ajuste enorme.",
      "Cierre de mes: si falla un ajuste a medias, el diálogo se cierra y avisa de qué cuentas quedaron hechas, para no duplicar ajustes al reintentar.",
      "Copias de seguridad: ya no se guarda copia de una base vacía, se conserva además la primera copia de cada mes durante un año, y al elegir la carpeta externa no se pisa la copia de hoy que ya tuviera. Aviso de que la copia externa no va cifrada.",
      "Copia externa: si OneDrive/Drive bloquea el fichero mientras sincroniza, ya no se pierde la copia del día ni quedan ficheros .tmp sueltos.",
      "Detector de problemas: ya no avisa por tener varios planes de aportación periódica distintos para la misma inversión (solo si son idénticos), y cada aviso se puede descartar.",
    ],
  },
  {
    version: "0.1.35",
    fecha: "2026-12",
    cambios: [
      "Cierre de mes (PC): en Cuentas, el botón «Cierre de mes» muestra todas las cuentas con su saldo en la app. Escribe el saldo que marca el banco y «Crear ajustes» cuadra de una vez las que no coincidan.",
      "Copia de seguridad externa (PC): en Ajustes > Copias automáticas puedes elegir una carpeta de OneDrive o Google Drive. Cada día se deja ahí también la copia, así tienes una fuera del equipo. En Salud de los datos verás cuándo se hizo la última.",
      "Móvil: en Ajustes aparece la tarjeta «Salud de los datos» (cotizaciones, tipos de cambio, última sincronización y avisos). La lista de movimientos muestra las etiquetas.",
      "Gasto rápido: al escribir el concepto se propone la categoría que sueles usar para gastos parecidos.",
      "La guía de bienvenida arranca sola la primera vez que se abre la app en un PC sin datos.",
      "Detector de problemas en los datos: al abrir la app se comprueba si hay aportaciones duplicadas, varias aportaciones periódicas activas para la misma inversión, movimientos con una cuenta borrada o referencias rotas. Si encuentra algo, avisa y lo detalla en Ajustes > Salud de los datos.",
      "Arreglo: vaciar la papelera ya no falla si una inversión seguía asociada a una cuenta borrada.",
      "Publicación más segura: cada versión pasa antes las comprobaciones automáticas (tipos, tests y lint) y al final se verifica que incluye el instalador del PC y el APK del móvil.",
    ],
  },
  {
    version: "0.1.34",
    fecha: "2026-11",
    cambios: [
      "Movimientos: la tabla ya no se sale de la pantalla en el PC. Las columnas Concepto y Categoría/Cuentas se ajustan y recortan con «…» (el texto completo al pasar el ratón); fecha, tipo, importe y acciones mantienen su tamaño. Ya no se pierde el botón de añadir.",
      "Aportaciones a inversiones: al editar una ya creada, el tipo de cambio se muestra fijo (el del momento), no uno que cambia solo. El dinámico es solo al crearla.",
    ],
  },
  {
    version: "0.1.33",
    fecha: "2026-11",
    cambios: [
      "Aportaciones a inversiones en otra divisa: si la inversión cotiza en una moneda (p. ej. $) y pagas desde una cuenta en otra (€), ahora ves la conversión al cambio actual y puedes editar el importe que sale de la cuenta (en €). Ese cambio queda fijado y el saldo ya no fluctúa.",
      "Gastos: la moneda del gasto sigue a la cuenta con la que pagas. Si pagas con una cuenta de otra divisa, el gasto pasa a esa moneda y el importe se convierte al cambio actual (editable).",
    ],
  },
  {
    version: "0.1.32",
    fecha: "2026-09",
    cambios: [
      "Arreglo en la publicación de la app de Android (la versión anterior no llegó a generar el APK del móvil).",
    ],
  },
  {
    version: "0.1.31",
    fecha: "2026-09",
    cambios: [
      "Móvil: al exportar la copia de seguridad ahora se abre el selector de compartir de Android, así eliges dónde guardarla (Archivos, Drive…) o a dónde enviarla, en vez de que caiga en una carpeta desconocida.",
    ],
  },
  {
    version: "0.1.30",
    fecha: "2026-08",
    cambios: [
      "Proyección: la gráfica ahora empieza en el mes que eliges en «Contar ahorro desde». Los meses ya pasados se muestran con su patrimonio real (línea sólida) y desde hoy sigue la proyección (línea discontinua), con un marcador «Hoy».",
    ],
  },
  {
    version: "0.1.29",
    fecha: "2026-08",
    cambios: [
      "El calendario para elegir fecha ahora está en castellano y la semana empieza en lunes.",
    ],
  },
  {
    version: "0.1.28",
    fecha: "2026-08",
    cambios: [
      "Transferencias entre cuentas de distinta divisa: ahora se muestra el tipo de cambio actual y puedes editarlo (por si la hiciste con otro cambio). Se ve cuánto sale del origen y cuánto entra en el destino.",
      "El cambio queda fijado con la transferencia: el saldo del destino ya no fluctúa con el tipo de cambio de cada día.",
    ],
  },
  {
    version: "0.1.27",
    fecha: "2026-08",
    cambios: [
      "Arreglo importante de sincronización: al propagarse un borrado entre dispositivos, la sync ya no falla cuando el dato borrado (un movimiento, una cuenta o una categoría) todavía estaba referenciado por otros datos; ahora esas referencias se descuelgan igual que al vaciar la papelera.",
    ],
  },
  {
    version: "0.1.26",
    fecha: "2026-08",
    cambios: [
      "Arreglo: ya se puede vaciar la papelera (y borrar elementos definitivamente) sin que falle por referencias entre datos.",
      "Movimientos: si un movimiento usa una cuenta archivada, ahora se puede editar sin quedarse atascado (la cuenta aparece marcada como «archivada» y puedes mantenerla o cambiarla).",
      "Devoluciones: puedes añadir una anotación a cada devolución (y se ve en la lista).",
    ],
  },
  {
    version: "0.1.25",
    fecha: "2026-08",
    cambios: [
      "Guía interactiva de bienvenida: un recorrido práctico donde TÚ creas las cuentas, movimientos, devoluciones y reglas recurrentes paso a paso (rellenando y validando cada campo), sobre una base de datos de ejemplo aislada — tus datos reales no se tocan.",
      "Se lanza desde Ajustes › «Guía inicial».",
      "Arreglo: una devolución (botón ↩ de un gasto) ahora exige elegir la cuenta donde entra el dinero; ya no se puede dejar «sin cuenta».",
      "Arreglo: el gráfico de gasto por categoría agrupa las categorías borradas en una sola porción (antes podían duplicarse).",
    ],
  },
  {
    version: "0.1.24",
    fecha: "2026-08",
    cambios: [
      "Categorías: el «Gastado» del mes ahora incluye los gastos previstos (recurrentes aún no cargados), igual que Dashboard y Presupuestos.",
      "Ajustes: nuevo interruptor «Incluir gastos previstos del mes» que activa o desactiva contar los previstos en Dashboard, Presupuestos, Categorías y Evolución.",
      "El botón flotante de gasto rápido queda desactivado por defecto en el escritorio (se activa en Ajustes); en el móvil sigue siempre disponible.",
    ],
  },
  {
    version: "0.1.23",
    fecha: "2026-08",
    cambios: [
      "Ayuda guiada («?») en cada pantalla: un recorrido que resalta cada elemento y explica para qué sirve.",
      "Botón de guía del menú (junto a «Finanzas») que recorre todas las secciones.",
      "Aviso de novedades al actualizar, con las versiones que te has saltado.",
      "Historial completo de versiones en Ajustes.",
      "Cuentas: se pueden archivar (cerrar, con saldo a 0) en vez de borrarlas.",
      "No se pueden borrar cuentas, categorías ni monedas que estén en uso (solo editar), con aviso del motivo.",
      "Divisa por defecto EUR y presupuestos de categoría a 0 en instalaciones nuevas.",
      "Al crear una moneda, su tipo de cambio se actualiza solo.",
      "Arreglo: los tipos de cambio ya no fallan por monedas no cubiertas (p. ej. peso argentino).",
      "El botón de ocultar importes pasa a la barra lateral.",
    ],
  },
  {
    version: "0.1.22",
    fecha: "2026-08",
    cambios: [
      "Recurrentes flexibles: además de mensual, ahora semanal, anual y «varios días al mes» (p. ej. días 1 y 15).",
      "Los gastos previstos de estas reglas se reflejan en dashboard, presupuestos y movimientos.",
      "Evolución: nueva vista para comparar años (una línea por año) con tabla de variación %.",
      "Evolución: nueva vista por categoría, para ver el gasto mes a mes de una o varias categorías.",
      "No se pueden borrar categorías ni monedas que estén en uso.",
    ],
  },
  {
    version: "0.1.21",
    fecha: "2026-08",
    cambios: [
      "Modo privacidad: un botón oculta todos los importes de la app (se ven como ••••), manteniendo nombres, fechas y porcentajes.",
      "Es local de cada dispositivo y afecta también a gráficas y participaciones.",
    ],
  },
  {
    version: "0.1.19",
    fecha: "2026-08",
    cambios: [
      "Android: las actualizaciones se descargan e instalan dentro de la propia app, sin pasar por el navegador.",
    ],
  },
  {
    version: "0.1.18",
    fecha: "2026-08",
    cambios: [
      "Presupuestos desplegables: puedes abrir cada presupuesto para ver en qué se ha gastado.",
      "Las devoluciones se descuentan del gasto (coste real).",
      "Movimientos: ordenar por fecha/concepto/importe/categoría, buscar, y filtrar por rango de fechas, con total de gasto neto.",
    ],
  },
  {
    version: "0.1.13",
    fecha: "2026-06",
    cambios: [
      "Devoluciones asociadas a un gasto: se reflejan como coste real del gasto, sin contar como ingreso.",
    ],
  },
  {
    version: "0.1.11",
    fecha: "2026-06",
    cambios: ["Los presupuestos se definen en su moneda local."],
  },
  {
    version: "0.1.10",
    fecha: "2026-06",
    cambios: ["Copias de seguridad separadas por usuario (privacidad multiusuario)."],
  },
  {
    version: "0.1.8",
    fecha: "2026-06",
    cambios: ["Sincronización PC–móvil más rápida y estable al arrancar."],
  },
  {
    version: "0.1.1",
    fecha: "2026-06",
    cambios: ["Auto-actualización de la app (descarga e instala las versiones nuevas)."],
  },
  {
    version: "0.1.0",
    fecha: "2026-06",
    cambios: [
      "Primera versión: cuentas, movimientos, presupuestos, inversiones, hipoteca, deudas y metas.",
      "Multi-moneda y sincronización directa PC–móvil por red local (sin nube).",
    ],
  },
];

export const LATEST_VERSION = CHANGELOG[0]?.version ?? "";

/** Compara versiones "x.y.z": >0 si a>b, <0 si a<b, 0 si iguales. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * Entradas más nuevas que `version` (la última vista). Si es null (primera vez
 * con esta función), devuelve solo la última, a modo de bienvenida.
 */
export function entriesNewerThan(version: string | null): ChangelogEntry[] {
  if (!version) return CHANGELOG.length > 0 ? [CHANGELOG[0]!] : [];
  return CHANGELOG.filter((e) => compareVersions(e.version, version) > 0);
}
