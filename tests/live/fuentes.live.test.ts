/**
 * tests/live/fuentes.live.test.ts — Vigilancia de las fuentes EXTERNAS reales.
 *
 * NO va en el `npm test` normal (depende de internet y de terceros). Se lanza
 * con `npm run test:live` (o `test.cmd live`) y cada semana desde el workflow
 * `.github/workflows/sources.yml`, que abre un issue si algo falla.
 *
 * Llama a las funciones REALES de la app (parser incluido). Solo cambia el
 * transporte: el fetch del plugin HTTP de Tauri por el fetch de Node.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/plugin-http", () => ({
  fetch: (input: string, init?: RequestInit) =>
    globalThis.fetch(input, {
      ...init,
      // Algunas fuentes rechazan peticiones sin navegador aparente.
      headers: { "User-Agent": "Mozilla/5.0 (Finanzas; vigilancia semanal)", ...(init?.headers ?? {}) },
    }),
}));

import { fetchFundNavByIsin, fetchQuote } from "@/lib/services/quote-service";
import { fetchFxRates } from "@/lib/services/fx-service";

/** Fondo espanol real que cotiza por ISIN en FT (CaixaBank Pro 0/30 RV). */
const ISIN_FONDO = "ES0158976037";

describe("Financial Times (VL de fondos por ISIN)", () => {
  it("devuelve un valor liquidativo en EUR razonable", async () => {
    const q = await fetchFundNavByIsin(ISIN_FONDO);
    expect(q.moneda).toBe("EUR");
    expect(q.precio).toBeGreaterThan(1);
    expect(q.precio).toBeLessThan(100_000);
  });
});

describe("Frankfurter (tipos de cambio del BCE)", () => {
  it("da EUR->USD y EUR->SGD en un rango creible", async () => {
    const rates = await fetchFxRates("EUR", ["USD", "SGD", "ARS"]);
    expect(rates.USD).toBeGreaterThan(0.5);
    expect(rates.USD).toBeLessThan(2.5);
    expect(rates.SGD).toBeGreaterThan(0.8);
    expect(rates.SGD).toBeLessThan(3);
    // ARS no lo cubre: se omite sin romper el resto.
    expect(rates.ARS).toBeUndefined();
  });

  it("los datos son recientes (menos de 7 dias)", async () => {
    const res = await fetch("https://api.frankfurter.dev/v1/latest?base=EUR&symbols=USD");
    const json = (await res.json()) as { date?: string };
    const dias = (Date.now() - new Date(json.date + "T00:00:00Z").getTime()) / 86_400_000;
    expect(dias).toBeLessThan(7);
  });
});

describe("Yahoo Finance (cotizaciones)", () => {
  it("cotiza una accion de EE. UU. en USD", async () => {
    const q = await fetchQuote("AAPL");
    expect(q.moneda).toBe("USD");
    expect(q.precio).toBeGreaterThan(1);
  });

  it("normaliza peniques a GBP en Londres", async () => {
    const q = await fetchQuote("VUSA.L");
    expect(q.moneda).toBe("GBP");
    expect(q.precio).toBeGreaterThan(1);
    expect(q.precio).toBeLessThan(1000);
  });
});

// Solo para probar el aviso del workflow (input forzar_fallo).
describe.runIf(process.env.FORZAR_FALLO === "1")("prueba del aviso", () => {
  it("fallo forzado a proposito", () => {
    expect("fuente rota").toBe("fuente sana");
  });
});
