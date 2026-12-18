/**
 * ============================================================================
 *  src/lib/domain/mortgage.ts — Calculos de hipoteca / amortizacion
 * ============================================================================
 *
 *  Funciones puras para hipotecas y otras deudas tipo prestamo frances.
 *
 *  API publica (estable, compatible con tests existentes):
 *    - calculateMonthlyPayment(p, tin, anios)
 *    - buildAmortizationTable(p, tin, anios) → AmortizationRow[]
 *      Cada fila lleva: mes, cuota, intereses, amortizacion,
 *      capitalInicio, capitalFinal, pctAmortizado
 *    - summarizeMortgage({precioVivienda, entrada, gastosAsociados, plazoAnios, tin})
 *
 *  AÑADIDO EN LOTE 8:
 *    - buildAnnualSummary(rows) → agrupa la tabla por años para mostrar
 *      25 filas en lugar de 300, con expansion mes a mes.
 *    - summarizeLoan(principal, tin, meses) → para "Otras deudas" donde
 *      se da el capital ya prestado y el plazo en meses, sin pasar por
 *      precioVivienda/entrada.
 *
 *  CONCEPTOS
 *  ---------
 *  - Cuota fija (sistema frances): cada mes pagas el mismo importe, pero
 *    la proporcion capital/intereses va cambiando.
 *
 *  - Formula PMT:
 *      cuota = P * r / (1 - (1+r)^-n)
 *      donde:
 *        P = capital prestado
 *        r = tipo de interes mensual (TIN_anual / 12)
 *        n = numero total de cuotas
 *
 *  IMPORTANTE: el parametro `aniosOMeses` de las funciones del prestamo
 *  hipotecario se interpreta como AÑOS (multiplica por 12 internamente).
 *  La nueva funcion summarizeLoan() acepta MESES directamente para
 *  prestamos personales/coche.
 * ============================================================================
 */

/**
 * Calcula la cuota mensual de un prestamo frances.
 *
 *   - principal: capital prestado
 *   - tinAnual: tipo de interes nominal anual (0.032 = 3.2%)
 *   - anios: plazo en ANIOS (no meses)
 *
 * Si tinAnual es 0, devuelve principal/(anios*12).
 * Si principal o anios es 0, devuelve 0.
 */
export function calculateMonthlyPayment(
  principal: number,
  tinAnual: number,
  anios: number,
): number {
  if (principal <= 0 || anios <= 0) return 0;
  const meses = anios * 12;
  if (tinAnual === 0) return principal / meses;
  const r = tinAnual / 12;
  return (principal * r) / (1 - Math.pow(1 + r, -meses));
}

/**
 * Una fila de la tabla de amortizacion (mes a mes).
 *
 * Campos (estables, los tests dependen de estos nombres):
 *   - mes: numero de cuota (1, 2, 3...)
 *   - cuota: importe total del mes
 *   - intereses: parte que va a intereses
 *   - amortizacion: parte que va a capital
 *   - capitalInicio: capital pendiente ANTES de pagar la cuota
 *   - capitalFinal: capital pendiente DESPUES de pagar la cuota
 *   - pctAmortizado: porcentaje del principal ya amortizado (0..1)
 */
export type AmortizationRow = {
  mes: number;
  cuota: number;
  intereses: number;
  amortizacion: number;
  capitalInicio: number;
  capitalFinal: number;
  pctAmortizado: number;
};

/**
 * Construye la tabla de amortizacion completa.
 *
 *   - principal: capital prestado
 *   - tinAnual: tipo de interes anual decimal
 *   - anios: plazo en ANIOS
 */
export function buildAmortizationTable(
  principal: number,
  tinAnual: number,
  anios: number,
): AmortizationRow[] {
  if (principal <= 0 || anios <= 0) return [];

  const meses = anios * 12;
  const cuota = calculateMonthlyPayment(principal, tinAnual, anios);
  const r = tinAnual / 12;

  const rows: AmortizationRow[] = [];
  let capitalInicio = principal;

  for (let mes = 1; mes <= meses; mes++) {
    const intereses = capitalInicio * r;
    let amortizacion = cuota - intereses;

    // Ajuste de redondeo en la ultima cuota: la amortizacion absorbe
    // cualquier residuo para que capitalFinal acabe exactamente en 0.
    if (mes === meses) {
      amortizacion = capitalInicio;
    }

    const capitalFinal = Math.max(0, capitalInicio - amortizacion);
    const pctAmortizado = 1 - capitalFinal / principal;

    rows.push({
      mes,
      cuota: amortizacion + intereses,
      intereses,
      amortizacion,
      capitalInicio,
      capitalFinal,
      pctAmortizado,
    });

    capitalInicio = capitalFinal;
  }

  return rows;
}

// ============================================================================
//  summarizeMortgage — resumen de una hipoteca completa
// ============================================================================

/**
 * Input para summarizeMortgage. Refleja los campos que el usuario
 * realmente introduce: precio, entrada, gastos.
 */
export type MortgageInput = {
  precioVivienda: number;
  entrada: number;
  gastosAsociados: number;
  plazoAnios: number;
  tin: number;
};

/**
 * Resumen calculado de una hipoteca.
 */
export type MortgageSummary = {
  capitalPrestado: number;
  cuotaMensual: number;
  numeroCuotas: number;
  totalAPagar: number;
  totalIntereses: number;
};

/**
 * Calcula el resumen de una hipoteca a partir de sus parametros.
 *
 * capitalPrestado = precioVivienda - entrada + gastosAsociados
 *   (los gastos asociados se financian junto con la hipoteca; si no se
 *    financian, el usuario los pondria a 0 aqui y a parte como entrada)
 */
export function summarizeMortgage(input: MortgageInput): MortgageSummary {
  const capitalPrestado =
    input.precioVivienda - input.entrada + input.gastosAsociados;

  const cuotaMensual = calculateMonthlyPayment(
    capitalPrestado,
    input.tin,
    input.plazoAnios,
  );

  const numeroCuotas = input.plazoAnios * 12;
  const totalAPagar = cuotaMensual * numeroCuotas;
  const totalIntereses = totalAPagar - capitalPrestado;

  return {
    capitalPrestado,
    cuotaMensual,
    numeroCuotas,
    totalAPagar,
    totalIntereses,
  };
}

// ============================================================================
//  summarizeLoan — variante para prestamos en meses
// ============================================================================

export type LoanSummary = {
  cuotaMensual: number;
  totalAPagar: number;
  totalIntereses: number;
  numCuotas: number;
};

/**
 * Resumen para un prestamo donde ya conoces el capital prestado y el
 * plazo en meses. Util para "Otras deudas".
 */
export function summarizeLoan(
  principal: number,
  tinAnual: number,
  meses: number,
): LoanSummary {
  if (principal <= 0 || meses <= 0) {
    return { cuotaMensual: 0, totalAPagar: 0, totalIntereses: 0, numCuotas: 0 };
  }
  const anios = meses / 12;
  const cuota = calculateMonthlyPayment(principal, tinAnual, anios);
  const totalAPagar = cuota * meses;
  return {
    cuotaMensual: cuota,
    totalAPagar,
    totalIntereses: totalAPagar - principal,
    numCuotas: meses,
  };
}

// ============================================================================
//  buildAnnualSummary — agrupacion anual de la tabla de amortizacion
// ============================================================================

/**
 * Una fila del resumen anual.
 */
export type AnnualSummaryRow = {
  /** Numero de año (1, 2, 3...) */
  anio: number;
  /** Suma de cuotas pagadas en el año */
  cuotaAnual: number;
  /** Suma de intereses del año */
  interesesAnio: number;
  /** Suma de capital amortizado en el año */
  capitalAnio: number;
  /** Capital pendiente a final de año (capitalFinal del ultimo mes) */
  capitalPendiente: number;
  /** Capital amortizado acumulado a final de año */
  capitalAmortizado: number;
  /** Las filas mensuales que componen este año */
  meses: AmortizationRow[];
};

/**
 * Agrupa una tabla de amortizacion mensual en filas anuales.
 */
export function buildAnnualSummary(
  rows: AmortizationRow[],
): AnnualSummaryRow[] {
  if (rows.length === 0) return [];

  const result: AnnualSummaryRow[] = [];
  const totalMeses = rows.length;
  const totalAnios = Math.ceil(totalMeses / 12);
  const principal = rows[0]!.capitalInicio;

  for (let anio = 1; anio <= totalAnios; anio++) {
    const startIdx = (anio - 1) * 12;
    const endIdx = Math.min(anio * 12, totalMeses);
    const meses = rows.slice(startIdx, endIdx);
    if (meses.length === 0) continue;

    const cuotaAnual = meses.reduce((s, r) => s + r.cuota, 0);
    const interesesAnio = meses.reduce((s, r) => s + r.intereses, 0);
    const capitalAnio = meses.reduce((s, r) => s + r.amortizacion, 0);
    const last = meses[meses.length - 1]!;
    const capitalAmortizado = principal - last.capitalFinal;

    result.push({
      anio,
      cuotaAnual,
      interesesAnio,
      capitalAnio,
      capitalPendiente: last.capitalFinal,
      capitalAmortizado,
      meses,
    });
  }

  return result;
}

// ============================================================================
//  simulatePrepayments — amortizaciones anticipadas (simulacion)
// ============================================================================

/** Una amortizacion anticipada: `importe` al final de la cuota numero `mes`. */
export type Prepayment = { mes: number; importe: number };

/**
 * Que se reduce al amortizar:
 *   - "cuota": se mantiene el plazo y baja la cuota (se recalcula con el
 *     capital y los meses que quedan).
 *   - "plazo": se mantiene la cuota y se acaba antes.
 */
export type PrepaymentMode = "cuota" | "plazo";

/** Fila mensual de la simulacion (la de siempre + lo amortizado de mas). */
export type PrepaymentRow = AmortizationRow & {
  /** Capital amortizado de mas ese mes (ya incluido en `amortizacion`). */
  amortizacionExtra: number;
  /** Comision cobrada por esa amortizacion. */
  comision: number;
};

export type PrepaymentSimulation = {
  rows: PrepaymentRow[];
  /** Intereses pagados en total. */
  interesesTotales: number;
  /** Comisiones por amortizacion anticipada. */
  comisiones: number;
  /** Capital amortizado de mas (suma de las amortizaciones aplicadas). */
  amortizadoExtra: number;
  /** Cuotas que se pagan hasta liquidar. */
  meses: number;
  cuotaInicial: number;
  /** Cuota tras la ultima amortizacion (igual a la inicial en modo plazo). */
  cuotaFinal: number;
};

/**
 * Simula el prestamo frances con amortizaciones anticipadas.
 *
 *   - Cada mes: intereses = capital * TIN/12; la cuota paga intereses y el
 *     resto va a capital.
 *   - Al final de la cuota `mes` se aplican las amortizaciones de ese mes (con
 *     tope en el capital pendiente) y se cobra `comisionPct` sobre lo
 *     amortizado (0.01 = 1 %).
 *   - Modo "cuota": la cuota se recalcula con el capital y los meses que
 *     quedan. Modo "plazo": la cuota se mantiene y el prestamo acaba antes.
 *
 * Sin amortizaciones da lo mismo que buildAmortizationTable.
 */
export function simulatePrepayments(
  principal: number,
  tinAnual: number,
  anios: number,
  prepagos: Prepayment[],
  modo: PrepaymentMode,
  comisionPct: number,
): PrepaymentSimulation {
  const vacio: PrepaymentSimulation = {
    rows: [],
    interesesTotales: 0,
    comisiones: 0,
    amortizadoExtra: 0,
    meses: 0,
    cuotaInicial: 0,
    cuotaFinal: 0,
  };
  if (principal <= 0 || anios <= 0) return vacio;

  const totalMeses = anios * 12;
  const r = tinAnual / 12;
  const pmt = (capital: number, n: number) =>
    n <= 0 ? capital : r === 0 ? capital / n : (capital * r) / (1 - Math.pow(1 + r, -n));

  // Importe a amortizar por mes (varias el mismo mes se suman).
  const extraPorMes = new Map<number, number>();
  for (const p of prepagos) {
    if (!(p.importe > 0) || !Number.isFinite(p.importe)) continue;
    const mes = Math.round(p.mes);
    if (mes < 1 || mes > totalMeses) continue;
    extraPorMes.set(mes, (extraPorMes.get(mes) ?? 0) + p.importe);
  }

  const cuotaInicial = pmt(principal, totalMeses);
  let cuota = cuotaInicial;
  let capital = principal;
  const rows: PrepaymentRow[] = [];
  let interesesTotales = 0;
  let comisiones = 0;
  let amortizadoExtra = 0;
  const EPS = 0.005; // medio centimo: por debajo se da por liquidado

  for (let mes = 1; mes <= totalMeses && capital > EPS; mes++) {
    const capitalInicio = capital;
    const intereses = capital * r;
    let amortizacion = cuota - intereses;
    if (mes === totalMeses || amortizacion >= capital) amortizacion = capital;
    capital -= amortizacion;
    const cuotaPagada = amortizacion + intereses;

    let extra = Math.min(extraPorMes.get(mes) ?? 0, capital);
    if (extra < 0) extra = 0;
    const comision = extra * Math.max(0, comisionPct);
    capital -= extra;
    if (capital < EPS) capital = 0;

    interesesTotales += intereses;
    comisiones += comision;
    amortizadoExtra += extra;

    rows.push({
      mes,
      cuota: cuotaPagada,
      intereses,
      amortizacion: amortizacion + extra,
      capitalInicio,
      capitalFinal: capital,
      pctAmortizado: 1 - capital / principal,
      amortizacionExtra: extra,
      comision,
    });

    if (extra > 0 && modo === "cuota" && capital > 0) {
      cuota = pmt(capital, totalMeses - mes);
    }
  }

  return {
    rows,
    interesesTotales,
    comisiones,
    amortizadoExtra,
    meses: rows.length,
    cuotaInicial,
    cuotaFinal: cuota,
  };
}
