/**
 * ============================================================================
 *  src/lib/help/tours.ts — Contenido de los tours guiados por pantalla
 * ============================================================================
 *
 *  Registro central: ruta -> pasos del tour. Cada paso puede apuntar a un
 *  elemento (selector `[data-tour="..."]`) o ser un paso centrado (sin target).
 *  Anadir una pantalla = anadir su entrada aqui + marcar sus elementos con
 *  data-tour en el JSX.
 * ============================================================================
 */

import type { TourStep } from "@/contexts/TourProvider";

/**
 * Tour del MENU izquierdo: recorre cada seccion explicando que es. Lo lanza el
 * boton "?" junto a "Finanzas" en la cabecera del sidebar. Los items del menu
 * estan siempre montados, asi que no hace falta cambiar de pagina.
 */
export const MENU_TOUR: TourStep[] = [
  {
    title: "Guía del menú",
    content:
      "A la izquierda tienes todas las secciones, agrupadas. Te cuento en unos pasos qué encontrarás en cada una.",
  },
  {
    target: '[data-tour="menu-dashboard"]',
    title: "Dashboard",
    content:
      "Tu resumen del mes: ingresos, gastos, ahorro y patrimonio, con avisos y previsión de liquidez.",
    placement: "right",
  },
  {
    target: '[data-tour="menu-evolucion"]',
    title: "Evolución",
    content:
      "Cómo evolucionan tus finanzas mes a mes, y comparativas por año y por categoría.",
    placement: "right",
  },
  {
    target: '[data-tour="menu-proyeccion"]',
    title: "Proyección",
    content:
      "Estimación de tu patrimonio futuro según tu ahorro medio, y cuándo alcanzarías tus metas.",
    placement: "right",
  },
  {
    target: '[data-tour="menu-presupuestos"]',
    title: "Presupuestos",
    content:
      "Seguimiento del consumo de cada categoría frente a su presupuesto (mes y acumulado).",
    placement: "right",
  },
  {
    target: '[data-tour="menu-movimientos"]',
    title: "Movimientos",
    content:
      "Todos tus gastos, ingresos, transferencias y ajustes. Buscar, ordenar y filtrar.",
    placement: "right",
  },
  {
    target: '[data-tour="menu-recurrentes"]',
    title: "Recurrentes",
    content:
      "Reglas que generan movimientos automáticamente (nómina, alquiler, suscripciones…).",
    placement: "right",
  },
  {
    target: '[data-tour="menu-cuentas"]',
    title: "Cuentas",
    content: "Tus cuentas de banco, broker y efectivo, con su saldo calculado.",
    placement: "right",
  },
  {
    target: '[data-tour="menu-inversiones"]',
    title: "Inversiones",
    content:
      "Tu cartera: valor, plusvalía, cotizaciones automáticas y aportaciones.",
    placement: "right",
  },
  {
    target: '[data-tour="menu-metas"]',
    title: "Metas",
    content: "Objetivos de ahorro con fecha y seguimiento del progreso.",
    placement: "right",
  },
  {
    target: '[data-tour="menu-hipoteca"]',
    title: "Hipoteca",
    content:
      "Simulador y seguimiento de tu hipoteca: cuota, intereses y amortización.",
    placement: "right",
  },
  {
    target: '[data-tour="menu-deudas"]',
    title: "Otras deudas",
    content: "Préstamos personales, coche, tarjetas… con su cuota y progreso.",
    placement: "right",
  },
  {
    target: '[data-tour="menu-categorias"]',
    title: "Categorías",
    content: "Organiza tus gastos por categoría, con presupuesto opcional.",
    placement: "right",
  },
  {
    target: '[data-tour="menu-monedas"]',
    title: "Monedas",
    content: "Catálogo de monedas y tipos de cambio.",
    placement: "right",
  },
  {
    target: '[data-tour="menu-ajustes"]',
    title: "Ajustes",
    content:
      "Monedas base y de vista, seguridad (PIN), copias de seguridad y sincronización con el móvil.",
    placement: "right",
  },
  {
    target: '[data-tour="menu-papelera"]',
    title: "Papelera",
    content: "Elementos borrados que puedes recuperar.",
    placement: "right",
  },
];

const TOURS: Record<string, TourStep[]> = {
  "/dashboard": [
    {
      title: "Bienvenido a tu panel",
      content:
        "El Dashboard resume tu situación del mes: ingresos, gastos, ahorro y patrimonio. Te enseño lo principal en unos pasos.",
    },
    {
      target: '[data-tour="dashboard-period"]',
      title: "Mes que estás viendo",
      content:
        "Cambia aquí el mes y año. Todo el panel (KPIs, gráficas y listas) se recalcula para ese periodo.",
    },
    {
      target: '[data-tour="dashboard-kpis"]',
      title: "Tus cifras clave",
      content:
        "Ingresos, gastos, ahorro (con su tasa) y patrimonio neto. Incluyen los movimientos previstos del mes (recurrentes que aún no han ocurrido).",
    },
    {
      target: '[data-tour="dashboard-ahorro"]',
      title: "Ahorro acumulado vs objetivo",
      content:
        "Si tienes fijado un objetivo de ahorro, aquí ves cuánto llevas acumulado desde esa fecha y si vas cumpliendo el objetivo (por importe y por tasa).",
    },
    {
      target: '[data-tour="dashboard-avisos"]',
      title: "Avisos",
      content:
        "Te avisa cuando una categoría se acerca a su presupuesto (ámbar) o lo supera (rojo). Solo aparece si hay algo que avisar.",
    },
    {
      target: '[data-tour="dashboard-cashflow"]',
      title: "Previsión de liquidez",
      content:
        "Proyecta tu saldo de las próximas semanas con los recurrentes previstos: saldo de hoy, previsto a fin de mes y aviso si te pondrías en números rojos.",
    },
    {
      target: '[data-tour="dashboard-categoria"]',
      title: "Gasto por categoría",
      content:
        "El reparto del gasto del mes por categoría. Pasa el ratón por cada porción para ver su importe.",
    },
    {
      target: '[data-tour="dashboard-categoria-tipo"]',
      title: "Cambiar el tipo de gráfica",
      content:
        "Con este botón eliges cómo ver el gasto por categoría: Tarta, Donut o Barras horizontales. Púlsalo y quédate con el que más te guste.",
      placement: "bottom",
    },
    {
      target: '[data-tour="dashboard-presupuesto"]',
      title: "Presupuesto del mes",
      content:
        "Progreso de cada categoría con presupuesto: cuánto llevas gastado respecto al límite del mes.",
    },
    {
      target: '[data-tour="dashboard-recientes"]',
      title: "Movimientos recientes",
      content:
        "Los últimos movimientos registrados. Para verlos todos, filtrar u ordenar, ve a la pantalla Movimientos.",
    },
  ],

  "/evolucion": [
    {
      preClick: '[data-tour="evo-tab-general"]',
      target: '[data-tour="evo-tabs"]',
      title: "Tres vistas",
      content:
        "Evolución tiene tres pestañas: General, Comparar años y Por categoría. Te las enseño una a una.",
    },
    // --- General ---
    {
      preClick: '[data-tour="evo-tab-general"]',
      target: '[data-tour="evo-general-anio"]',
      title: "General · año a mostrar",
      content:
        "Elige el año (o «Desde objetivo de ahorro»). Todo el resumen mensual se recalcula para ese periodo.",
      placement: "bottom",
    },
    {
      preClick: '[data-tour="evo-tab-general"]',
      target: '[data-tour="evo-general-tipo"]',
      title: "General · tipo de gráfica",
      content:
        "Con este botón cambias cómo se ven los datos: líneas, barras agrupadas o apiladas, áreas o combo.",
      placement: "bottom",
    },
    // --- Comparar años ---
    {
      preClick: '[data-tour="evo-tab-comparar"]',
      target: '[data-tour="evo-comparar-anios"]',
      title: "Comparar años · años",
      content:
        "Activa o desactiva los años que quieras comparar. Se dibuja una línea por año sobre el eje enero–diciembre.",
    },
    {
      preClick: '[data-tour="evo-tab-comparar"]',
      target: '[data-tour="evo-comparar-metrica"]',
      title: "Comparar años · qué comparar",
      content: "Elige la métrica de la comparación: gastos, ingresos o ahorro.",
      placement: "bottom",
    },
    // --- Por categoría ---
    {
      preClick: '[data-tour="evo-tab-categorias"]',
      target: '[data-tour="evo-categoria-anio"]',
      title: "Por categoría · año",
      content: "Elige el año que quieres desglosar por categorías.",
      placement: "bottom",
    },
    {
      preClick: '[data-tour="evo-tab-categorias"]',
      target: '[data-tour="evo-categoria-select"]',
      title: "Por categoría · categorías",
      content:
        "Elige una o varias categorías (multiselección) para ver su gasto neto mes a mes, una línea por categoría.",
    },
    // --- Cierre: volver a General en silencio (sin burbuja) ---
    {
      preClick: '[data-tour="evo-tab-general"]',
      auto: true,
      title: "",
      content: "",
    },
  ],

  "/proyeccion": [
    {
      target: '[data-tour="proy-desde"]',
      title: "Contar el ahorro desde",
      content:
        "Elige desde qué mes se calcula tu ahorro. El mínimo es tu primer mes con datos; no se cuenta nada anterior a esa fecha.",
      placement: "bottom",
    },
    {
      target: '[data-tour="proy-objetivo"]',
      title: "Proyectar hasta",
      content:
        "La fecha objetivo: la proyección del patrimonio llega hasta ese mes.",
      placement: "bottom",
    },
    {
      target: '[data-tour="proy-ahorro"]',
      title: "Ahorro mensual medio",
      content:
        "Tu ahorro medio en el periodo elegido. Es el ritmo con el que se estima el crecimiento del patrimonio.",
      placement: "bottom",
    },
    {
      target: '[data-tour="proy-grafica"]',
      title: "La proyección",
      content:
        "Estimación lineal de tu patrimonio hasta la fecha objetivo (sin inflación ni rendimiento de inversiones). Las líneas punteadas marcan tus metas.",
    },
    {
      target: '[data-tour="proy-metas"]',
      title: "Metas",
      content:
        "Para cada meta, la fecha estimada en la que la alcanzarías con tu ahorro medio, y si vas a tiempo o con retraso.",
    },
  ],

  "/presupuestos": [
    {
      target: '[data-tour="presu-periodo"]',
      title: "Mes que ves",
      content:
        "Elige el mes y año. El seguimiento de cada presupuesto se recalcula para ese periodo.",
      placement: "bottom",
    },
    {
      target: '[data-tour="presu-consumo"]',
      title: "Consumo por categoría",
      content:
        "Cada categoría con presupuesto: lo gastado este mes y el acumulado del año, con su barra. Se incluyen los gastos previstos del mes (recurrentes aún no cargados).",
    },
    {
      target: '[data-tour="presu-flecha"]',
      title: "Ver el detalle",
      content:
        "Cuando una categoría tiene gastos, pulsa la flecha para desplegar en qué se ha ido el dinero. Los previstos aparecen marcados con su fecha.",
    },
  ],

  "/movimientos": [
    {
      target: '[data-tour="mov-modo"]',
      title: "Mes o rango",
      content:
        "Elige ver un solo mes o un rango de fechas. En modo Rango aparecen «Desde/Hasta» y unos atajos (últimos 3/6/12 meses, este año, año pasado).",
      placement: "bottom",
    },
    {
      target: '[data-tour="mov-nuevo"]',
      title: "Nuevo movimiento",
      content:
        "Crea un gasto, ingreso, transferencia o ajuste. También puedes usar el botón flotante «+».",
      placement: "bottom",
    },
    {
      target: '[data-tour="mov-proximos"]',
      title: "Próximos en el periodo",
      content:
        "Movimientos recurrentes que aún no han ocurrido este mes (previstos). Se materializan solos al llegar su día.",
    },
    {
      target: '[data-tour="mov-tabs"]',
      title: "Filtrar por tipo",
      content:
        "Todos, gastos, ingresos, transferencias o ajustes. El número es cuántos hay de cada uno.",
    },
    {
      target: '[data-tour="mov-buscar"]',
      title: "Buscar",
      content: "Filtra por concepto, categoría o etiqueta.",
    },
    {
      target: '[data-tour="mov-total"]',
      title: "Total en gasto neto",
      content:
        "El total de lo que estás viendo: los gastos cuentan a coste real (con devoluciones restadas); ingresos, transferencias y ajustes no suman.",
    },
    {
      target: '[data-tour="mov-ordenar"]',
      title: "Ordenar",
      content:
        "Pulsa las cabeceras (fecha, concepto, categoría o importe) para ordenar la lista.",
    },
    {
      target: '[data-tour="mov-devolucion"]',
      title: "Devoluciones de un gasto",
      content:
        "En cada gasto, este botón registra devoluciones (reembolsos). Se restan del gasto y verás su «coste real» sin que cuenten como ingreso.",
    },
  ],

  "/recurrentes": [
    {
      target: '[data-tour="rec-nuevo"]',
      title: "Nueva regla",
      content:
        "Crea una regla que genera movimientos automáticamente. Puede ser diaria, semanal, mensual, anual o de varios días al mes (p. ej. días 1 y 15).",
      placement: "bottom",
    },
    {
      target: '[data-tour="rec-manuales"]',
      title: "Tus reglas",
      content:
        "Las reglas que has creado tú (salario, alquiler, suscripciones…). Aquí ves su frecuencia, periodo y estado, y puedes editarlas o borrarlas.",
    },
    {
      target: '[data-tour="rec-vinculadas"]',
      title: "Reglas vinculadas",
      content:
        "Reglas creadas automáticamente al configurar la hipoteca, deudas o intereses de cuentas. Para cambiarlas, ve a su pantalla (no se editan aquí).",
    },
  ],

  "/categorias": [
    {
      target: '[data-tour="cat-nueva"]',
      title: "Nueva categoría",
      content:
        "Crea una categoría de gasto, con presupuesto mensual opcional. El seguimiento del presupuesto se ve en Presupuestos y en el Dashboard.",
      placement: "bottom",
    },
    {
      target: '[data-tour="cat-editar"]',
      title: "Editar categoría",
      content:
        "Cambia el nombre, color, icono o el presupuesto de la categoría.",
    },
    {
      target: '[data-tour="cat-tramos"]',
      title: "Cambios de presupuesto con fecha",
      content:
        "Define cómo cambia el presupuesto de una categoría a lo largo del tiempo (tramos con fecha). Para cada mes se aplica el tramo vigente.",
    },
  ],

  "/ajustes": [
    {
      target: '[data-tour="aj-monedas"]',
      title: "Monedas",
      content:
        "Tu moneda LOCAL (la base, en la que sueles operar) y la de VISTA (en la que se muestran los totales convertidos). Cambiar la de vista recalcula los tipos de cambio.",
      placement: "bottom",
    },
    {
      target: '[data-tour="aj-guardar"]',
      title: "Guardar ajustes",
      content:
        "Los cambios de este formulario (monedas, hipoteca, patrimonio inicial, apariencia…) se aplican al pulsar aquí.",
    },
    {
      target: '[data-tour="aj-seguridad"]',
      title: "Seguridad",
      content: "Cambia tu PIN de acceso.",
    },
    {
      target: '[data-tour="aj-salud"]',
      title: "Estado de los datos",
      content:
        "Frescura de cotizaciones y tipos de cambio, última sincronización y avisos de errores recientes.",
    },
    {
      target: '[data-tour="aj-backup"]',
      title: "Copias de seguridad",
      content:
        "Exporta o importa una copia completa. Además, la app guarda copias automáticas rotadas en tu dispositivo.",
    },
    {
      target: '[data-tour="aj-sync"]',
      title: "Sincronización",
      content:
        "Sincroniza tus datos entre el PC y el móvil por la red local (sin nube). Aquí emparejas los dispositivos.",
    },
    {
      target: '[data-tour="aj-novedades"]',
      title: "Novedades y versiones",
      content:
        "El historial de cambios de la app. Al actualizar también verás un aviso con lo nuevo.",
    },
  ],

  "/monedas": [
    {
      target: '[data-tour="mon-nueva"]',
      title: "Añadir moneda",
      content:
        "Crea una moneda con su código (EUR, USD…), símbolo y un tipo de cambio inicial. Luego pulsa «Actualizar tipos» para fijar el real.",
      placement: "bottom",
    },
    {
      target: '[data-tour="mon-actualizar"]',
      title: "Actualizar tipos",
      content:
        "Descarga los tipos de cambio actuales del proveedor (BCE) respecto a tu moneda de visualización. Cubre las principales; las que no cubre (p. ej. ARS) mantienen el tipo que pongas a mano.",
      placement: "bottom",
    },
    {
      target: '[data-tour="mon-tabla"]',
      title: "Tipos de cambio",
      content:
        "Cada moneda con su cambio (cuánto vale 1 unidad en tu moneda de vista). Puedes editarla; no se puede borrar si está en uso o es la moneda de visualización.",
    },
  ],

  "/deudas": [
    {
      target: '[data-tour="deudas-nueva"]',
      title: "Añadir deuda",
      content:
        "Registra un préstamo (personal, coche, tarjeta…) con su capital, cuota y plazo. Para la hipoteca usa su sección propia.",
      placement: "bottom",
    },
    {
      target: '[data-tour="deudas-resumen"]',
      title: "Resumen",
      content:
        "Deuda total pendiente y suma de cuotas mensuales de todos los préstamos activos, en tu moneda de vista.",
    },
    {
      target: '[data-tour="deudas-lista"]',
      title: "Tus préstamos",
      content:
        "Cada préstamo con su progreso de amortización. Puedes editarlo o borrarlo. La cuota genera un movimiento automático.",
    },
  ],

  "/hipoteca": [
    {
      target: '[data-tour="hip-parametros"]',
      title: "Parámetros",
      content:
        "Precio, entrada, TIN, plazo… Cambia los valores para ver al momento el efecto en la cuota y la amortización. El interruptor «Hipoteca activa» la incluye en tus cálculos.",
    },
    {
      target: '[data-tour="hip-cuenta"]',
      title: "Cuenta de pago",
      content:
        "La cuenta de la que sale la cuota. Si la asignas, la cuota mensual se genera como movimiento automático desde esa cuenta.",
    },
    {
      target: '[data-tour="hip-kpis"]',
      title: "Resultados",
      content:
        "Cuota mensual, capital prestado, total de intereses y total a pagar según los parámetros.",
    },
    {
      target: '[data-tour="hip-amortizaciones"]',
      title: "Simular amortizaciones",
      content:
        "Prueba amortizaciones anticipadas: año y mes del préstamo e importe. Eliges si reducir cuota o plazo y ves el ahorro neto, ya descontada la comisión que pongas en los parámetros. No se guarda nada.",
    },
    {
      target: '[data-tour="hip-amortizacion"]',
      title: "Amortización",
      content:
        "Cómo evoluciona la deuda año a año (capital vs intereses). Debajo tienes el plan de amortización detallado.",
    },
  ],

  "/metas": [
    {
      target: '[data-tour="metas-nueva"]',
      title: "Nueva meta",
      content:
        "Crea un objetivo de ahorro (entrada de un piso, viaje, fondo de emergencia…) con su importe y fecha objetivo.",
      placement: "bottom",
    },
    {
      target: '[data-tour="metas-tasa"]',
      title: "Tu ahorro medio",
      content:
        "Tu ritmo de ahorro, que se usa para estimar cuándo alcanzarás cada meta (el detalle por meta está en Proyección).",
    },
    {
      target: '[data-tour="metas-card"]',
      title: "Una meta",
      content:
        "Progreso de la meta (ya ahorrado vs objetivo) y su estado. Si vinculas una cuenta, el ahorrado se toma automáticamente de su saldo.",
    },
  ],

  "/inversiones": [
    {
      target: '[data-tour="inv-nueva"]',
      title: "Añadir inversión",
      content:
        "Crea una posición (acción/ETF, fondo, cripto, cuenta remunerada…). Al crearla registras la primera aportación (compra).",
      placement: "bottom",
    },
    {
      target: '[data-tour="inv-resumen"]',
      title: "Resumen de la cartera",
      content:
        "Valor actual de la cartera, coste total invertido y plusvalía (con su %). Se recalcula al actualizar cotizaciones.",
    },
    {
      target: '[data-tour="inv-valor-manual"]',
      title: "Actualizar valor a mano",
      content:
        "Pon el valor actual de la posición manualmente. Útil cuando la inversión no tiene cotización automática (sin ticker ni ISIN), como una cuenta remunerada o un activo no cotizado.",
    },
    {
      target: '[data-tour="inv-aportaciones"]',
      title: "Aportaciones",
      content:
        "En cada posición, este botón abre su historial de aportaciones y te permite configurar aportaciones periódicas automáticas.",
    },
  ],

  "/cuentas": [
    {
      target: '[data-tour="cuentas-nueva"]',
      title: "Añadir cuenta",
      content:
        "Crea una cuenta (banco, broker o efectivo) con su moneda y saldo inicial. Los saldos se calculan a partir de los movimientos.",
      placement: "bottom",
    },
    {
      target: '[data-tour="cuentas-conciliar"]',
      title: "Conciliar saldo",
      content:
        "Si el saldo real de la cuenta no coincide con el calculado, este botón crea un ajuste para cuadrarlo con lo que dice el banco.",
    },
    {
      target: '[data-tour="cuentas-cierre"]',
      title: "Cierre de mes",
      content:
        "Concilia todas las cuentas de una vez: escribe el saldo que marca el banco en cada una y se crean los ajustes de las que no cuadren.",
      placement: "bottom",
    },
  ],
};

/**
 * Devuelve los pasos del tour para una ruta, o [] si no hay tour definido.
 * Normaliza la barra final (/dashboard/ == /dashboard).
 */
export function getTourForRoute(pathname: string | null | undefined): TourStep[] {
  if (!pathname) return [];
  const key = pathname.replace(/\/+$/, "") || "/";
  return TOURS[key] ?? [];
}

/** ¿Hay tour para esta ruta? (para mostrar/ocultar el boton "?"). */
export function hasTourForRoute(pathname: string | null | undefined): boolean {
  return getTourForRoute(pathname).length > 0;
}
