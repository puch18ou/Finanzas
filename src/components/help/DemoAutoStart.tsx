"use client";

/**
 * src/components/help/DemoAutoStart.tsx
 *
 * Arranca SOLA la guia de bienvenida la primera vez: solo en el PC, si la guia
 * no se ha visto nunca en este equipo (localStorage finanzas.demo.seen, que
 * DemoProvider marca al terminar o salir) y la BD del usuario esta VACIA (sin
 * cuentas ni movimientos). A quien ya tiene datos no le salta. Desde Ajustes >
 * "Guia inicial" se puede lanzar cuando se quiera.
 */
import { useEffect, useRef } from "react";
import { useDemo } from "@/contexts/DemoProvider";
import { useRepos, useDbControl } from "@/contexts/DatabaseProvider";
import { isMobileApp } from "@/lib/utils/platform";

export const DEMO_SEEN_KEY = "finanzas.demo.seen";

export function DemoAutoStart() {
  const { running, startDemo } = useDemo();
  const repos = useRepos();
  const { demoActive } = useDbControl();
  const lanzado = useRef(false);

  useEffect(() => {
    if (lanzado.current || running || demoActive || isMobileApp()) return;
    lanzado.current = true;
    try {
      if (window.localStorage.getItem(DEMO_SEEN_KEY)) return;
    } catch {
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const [cuentas, movs] = await Promise.all([
          repos.accounts.listAll(),
          repos.movements.list({}),
        ]);
        if (cuentas.length === 0 && movs.length === 0) startDemo();
      } catch (e) {
        console.error("[demo] no se pudo comprobar si arrancar la guia", e);
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [running, demoActive, repos, startDemo]);

  return null;
}
