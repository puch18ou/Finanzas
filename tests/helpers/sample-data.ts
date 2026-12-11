/**
 * tests/helpers/sample-data.ts — Datos de EJEMPLO (inventados) que tocan todas
 * las tablas del backup, con los casos raros que han dado guerra: transferencia
 * entre divisas con importe_destino fijado, devolucion asociada a un gasto,
 * aportacion en otra divisa (importe_cuenta), retirada con plusvalia, reglas
 * 'varios-mes', tramos de objetivo y de presupuesto...
 *
 * Se usa en el test de ida y vuelta del backup y para generar el fixture de una
 * version antigua (tests/fixtures/README.md). Usa solo Drizzle (sin repos) para
 * que funcione igual con el esquema de versiones anteriores: las columnas que
 * una version no tenga, Drizzle las ignora al insertar.
 */
import type { DrizzleDb } from "@/lib/db/proxy-driver";
import {
  accounts,
  categories,
  currencies,
  goals,
  investmentContributions,
  investments,
  mortgage,
  movements,
  objetivoAhorroTramos,
  otherDebts,
  presupuestoTramos,
  recurringRules,
  settings,
} from "@/lib/db/schema";

/** Instante fijo para que el fixture sea reproducible. */
const T0 = new Date(Date.UTC(2026, 7, 1, 12)); // 2026-08-01 12:00 UTC
const dia = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d, 12));

const ts = { createdAt: T0, updatedAt: T0 };

export async function populateSample(db: DrizzleDb): Promise<void> {
  await db.insert(currencies).values([
    { code: "EUR", nombre: "Euro", simbolo: "€", tipoCambioVista: 1, orden: 1, ...ts },
    { code: "USD", nombre: "Dolar USA", simbolo: "$", tipoCambioVista: 0.92, orden: 2, ...ts },
    { code: "SGD", nombre: "Dolar Singapur", simbolo: "S$", tipoCambioVista: 0.69, orden: 3, ...ts },
  ]);

  await db.insert(categories).values([
    { id: "cat-super", nombre: "Supermercado", tipo: "Variable", presupuestoMensual: 400, presupuestoMoneda: "EUR", orden: 1, color: "#22c55e", ...ts },
    { id: "cat-casa", nombre: "Vivienda", tipo: "Fijo", presupuestoMensual: 900, presupuestoMoneda: "EUR", orden: 2, ...ts },
    { id: "cat-nomina", nombre: "Nomina", tipo: "Ingreso", presupuestoMensual: 0, presupuestoMoneda: "EUR", orden: 3, ...ts },
    { id: "cat-vieja", nombre: "Borrada", tipo: "Variable", presupuestoMoneda: "EUR", ...ts, deletedAt: dia(2026, 7, 20) },
  ]);

  await db.insert(accounts).values([
    { id: "acc-banco", entidad: "Banco Ejemplo", tipo: "Corriente", alias: "Cuenta nomina", saldoInicial: 2500, moneda: "EUR", orden: 1, ...ts },
    { id: "acc-efectivo", entidad: "Cartera", tipo: "Cash", alias: "Efectivo", saldoInicial: 120, moneda: "EUR", orden: 2, ...ts },
    { id: "acc-usd", entidad: "Broker Ejemplo", tipo: "Brokerage", alias: "Broker USD", saldoInicial: 1000, moneda: "USD", orden: 3, ...ts },
    { id: "acc-archivada", entidad: "Banco Viejo", tipo: "Corriente", alias: "Antigua", saldoInicial: 0, moneda: "EUR", activa: false, ...ts },
  ]);

  await db.insert(settings).values({
    id: "singleton",
    monedaLocal: "EUR",
    monedaVista: "EUR",
    anioActual: 2026,
    mesActual: 8,
    objetivoAhorroPct: 0.2,
    objetivoAhorroImporte: 500,
    objetivoAhorroDesde: dia(2026, 1, 1),
    tieneHipoteca: true,
    monedaHipoteca: "EUR",
    categoriaHipotecaId: "cat-casa",
    patrimonioInicial: 10000,
    patrimonioInicialMoneda: "EUR",
    cuentaPorDefectoId: "acc-banco",
    ...ts,
  } as never);

  await db.insert(investments).values([
    { id: "inv-fondo", tipo: "Fondo indexado", isin: "ES0000000001", nombre: "Fondo Mundial Ejemplo", participaciones: 10.5, precioCompra: 100, precioActual: 112.3, moneda: "EUR", fechaCompra: dia(2026, 2, 1), cuentaId: "acc-banco", ultimaActualizacionPrecio: dia(2026, 7, 31), ...ts },
    { id: "inv-accion", tipo: "Accion", ticker: "EJMP", nombre: "Accion Ejemplo", participaciones: 3, precioCompra: 150, precioActual: 170, moneda: "USD", cuentaId: "acc-usd", ...ts },
    { id: "inv-remunerada", tipo: "Cuenta remunerada", nombre: "Remunerada Ejemplo", participaciones: 1, precioCompra: 5000, precioActual: 5050, moneda: "EUR", tasaInteres: 0.025, frecuenciaInteres: "mensual", interesCompuesto: true, ...ts },
  ] as never);

  await db.insert(movements).values([
    { id: "mov-nomina", tipo: "ingreso", fecha: dia(2026, 7, 1), concepto: "Nomina julio", importe: 2400, moneda: "EUR", cuentaDestinoId: "acc-banco", categoriaId: "cat-nomina", mes: 7, anio: 2026, ...ts },
    { id: "mov-super", tipo: "gasto", fecha: dia(2026, 7, 3), concepto: "Supermercado", importe: 85.4, moneda: "EUR", cuentaOrigenId: "acc-banco", categoriaId: "cat-super", mes: 7, anio: 2026, etiquetas: "casa,comida", ...ts },
    { id: "mov-devol", tipo: "devolucion", fecha: dia(2026, 7, 5), concepto: "Devolucion producto", importe: 12.5, moneda: "EUR", cuentaDestinoId: "acc-banco", gastoAsociadoId: "mov-super", notas: "Producto roto", mes: 7, anio: 2026, ...ts },
    { id: "mov-transf", tipo: "transferencia", fecha: dia(2026, 7, 10), concepto: "Al broker", importe: 500, moneda: "EUR", cuentaOrigenId: "acc-banco", cuentaDestinoId: "acc-usd", importeDestino: 545.2, mes: 7, anio: 2026, ...ts },
    { id: "mov-ajuste", tipo: "ajuste", fecha: dia(2026, 7, 31), concepto: "Conciliacion", importe: 3.1, moneda: "USD", cuentaDestinoId: "acc-usd", mes: 7, anio: 2026, ...ts },
    { id: "mov-aport", tipo: "transferencia", fecha: dia(2026, 7, 15), concepto: "Aportacion Accion Ejemplo", importe: 140, moneda: "EUR", cuentaOrigenId: "acc-banco", mes: 7, anio: 2026, esAutomatico: false, ...ts },
    { id: "mov-cuota", tipo: "cuota", fecha: dia(2026, 7, 1), concepto: "Cuota hipoteca", importe: 750, moneda: "EUR", cuentaOrigenId: "acc-banco", categoriaId: "cat-casa", esAutomatico: true, origenAutomatico: "mortgage", origenAutomaticoId: "mortgage-1", mes: 7, anio: 2026, ...ts },
    { id: "mov-borrado", tipo: "gasto", fecha: dia(2026, 7, 6), concepto: "Gasto en papelera", importe: 9.99, moneda: "EUR", cuentaOrigenId: "acc-efectivo", categoriaId: "cat-vieja", mes: 7, anio: 2026, ...ts, deletedAt: dia(2026, 7, 20) },
  ] as never);

  await db.insert(investmentContributions).values([
    { id: "ctb-1", investmentId: "inv-fondo", fecha: dia(2026, 2, 1), participaciones: 10.5, precioUnitario: 100, comision: 1.5, cuentaOrigenId: "acc-banco", ...ts },
    { id: "ctb-2", investmentId: "inv-accion", fecha: dia(2026, 7, 15), participaciones: 1, precioUnitario: 152, cuentaOrigenId: "acc-banco", movimientoId: "mov-aport", importeCuenta: 140, ...ts },
    { id: "ctb-3", investmentId: "inv-accion", fecha: dia(2026, 7, 20), participaciones: 0.5, precioUnitario: 168, esRetirada: true, plusvaliaRealizada: 9, notas: "Venta parcial", ...ts },
  ] as never);

  await db.insert(goals).values({
    id: "goal-1", nombre: "Viaje", importeObjetivo: 3000, yaAhorrado: 800, moneda: "EUR", fechaObjetivo: dia(2027, 6, 1), cuentaVinculadaId: "acc-efectivo", ...ts,
  } as never);

  await db.insert(mortgage).values({
    id: "mortgage-1", activa: true, precioVivienda: 250000, entrada: 50000, gastosAsociados: 20000, plazoAnios: 30, tin: 0.025, tipo: "Mixta", diferencial: 0.008, tipoReferencia: 0.03, aniosTipoFijo: 10, moneda: "EUR", cuentaPagoId: "acc-banco", fechaInicio: dia(2024, 1, 1), ...ts,
  } as never);

  await db.insert(otherDebts).values({
    id: "debt-1", concepto: "Prestamo coche", tipo: "Prestamo", importeInicial: 12000, capitalPendiente: 8000, tin: 0.05, plazoRestanteMeses: 30, moneda: "EUR", cuentaPagoId: "acc-banco", fechaInicio: dia(2025, 1, 1), ...ts,
  } as never);

  await db.insert(recurringRules).values([
    { id: "rule-alquiler", nombre: "Alquiler", tipoMovimiento: "gasto", importe: 900, moneda: "EUR", cuentaOrigenId: "acc-banco", categoriaId: "cat-casa", diaDelMes: 1, fechaInicio: dia(2026, 1, 1), frecuencia: "mensual", activa: true, ...ts },
    { id: "rule-quincena", nombre: "Ingreso quincenal", tipoMovimiento: "ingreso", importe: 300, moneda: "EUR", cuentaDestinoId: "acc-banco", diaDelMes: 1, diasDelMes: "1,15", fechaInicio: dia(2026, 3, 1), frecuencia: "varios-mes", activa: true, ...ts },
    { id: "rule-seguro", nombre: "Seguro anual", tipoMovimiento: "gasto", importe: 250, moneda: "EUR", cuentaOrigenId: "acc-banco", diaDelMes: 10, mesDelAnio: 3, fechaInicio: dia(2026, 3, 10), fechaFin: dia(2030, 3, 10), frecuencia: "anual", activa: false, ...ts },
  ] as never);

  await db.insert(objetivoAhorroTramos).values({
    id: "obj-1", desdeAnio: 2026, desdeMes: 1, pct: 0.2, importe: 500, moneda: "EUR", ...ts,
  } as never);

  await db.insert(presupuestoTramos).values({
    id: "pres-1", categoriaId: "cat-super", desdeAnio: 2026, desdeMes: 6, importe: 450, moneda: "EUR", ...ts,
  } as never);
}
