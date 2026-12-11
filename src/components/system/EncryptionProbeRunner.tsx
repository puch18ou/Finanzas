"use client";

/**
 * PRUEBA de cifrado (rama prueba/cifrado-libsql): al arrancar la app ejecuta
 * runEncryptionProbe() una vez y ensena el resultado en un recuadro fijo (asi
 * se ve tambien en el movil sin cable). No toca las bases reales.
 */
import { useEffect, useRef, useState } from "react";
import { runEncryptionProbe, type InformeCifrado } from "@/lib/db/encryption-probe";

export function EncryptionProbeRunner() {
  const [informe, setInforme] = useState<InformeCifrado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [visible, setVisible] = useState(true);
  const lanzado = useRef(false);

  useEffect(() => {
    if (lanzado.current) return;
    if (typeof window === "undefined" || !("__TAURI_INTERNALS__" in window)) return;
    lanzado.current = true;
    runEncryptionProbe()
      .then(setInforme)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  if (!visible || (!informe && !error)) return null;

  return (
    <div
      style={{ zIndex: 99999 }}
      className="fixed inset-x-2 top-2 max-h-[70vh] overflow-auto rounded-md border bg-background p-3 text-xs shadow-lg"
      data-testid="prueba-cifrado"
    >
      <div className="mb-1 flex items-center justify-between font-semibold">
        <span>
          Prueba de cifrado:{" "}
          {error ? "ERROR" : informe!.ok ? "OK ✅" : "FALLO ❌"}
        </span>
        <button type="button" className="underline" onClick={() => setVisible(false)}>
          cerrar
        </button>
      </div>
      {error && <div className="text-destructive">{error}</div>}
      {informe?.pasos.map((p) => (
        <div key={p.paso} className={p.ok ? "" : "text-destructive"}>
          {p.ok ? "✔" : "✘"} {p.paso} ({p.ms} ms){p.detalle ? ` — ${p.detalle}` : ""}
        </div>
      ))}
    </div>
  );
}
