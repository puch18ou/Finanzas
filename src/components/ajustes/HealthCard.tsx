"use client";

/**
 * src/components/ajustes/HealthCard.tsx
 *
 * Tarjeta de SALUD de los datos automaticos: hace cuanto se actualizaron las
 * cotizaciones, los tipos de cambio, la ultima sincronizacion y la ultima
 * copia externa, mas los avisos del detector de anomalias (AnomalyService). Los proveedores
 * externos (Yahoo, BCE) fallan en silencio; esto lo hace visible de un vistazo.
 */

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity } from "lucide-react";
import { useInvestments } from "@/hooks/useInvestments";
import { useCurrencies } from "@/hooks/useSettings";
import { useRepos } from "@/contexts/DatabaseProvider";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { timeAgo, stalenessLevel, type StalenessLevel } from "@/lib/utils/staleness";
import {
  readHealthError,
  type HealthChannel,
} from "@/lib/utils/health-log";
import { cn } from "@/lib/utils/cn";
import { useExternalBackup } from "@/hooks/useExternalBackup";
import { useAnomalies } from "@/hooks/useAnomalies";

const DOT: Record<StalenessLevel, string> = {
  fresh: "bg-emerald-500",
  warn: "bg-amber-500",
  stale: "bg-red-500",
  never: "bg-muted-foreground",
};

function maxDate(dates: Array<Date | null | undefined>): Date | null {
  let max: Date | null = null;
  for (const d of dates) {
    if (d && (!max || d.getTime() > max.getTime())) max = d;
  }
  return max;
}

export function HealthCard() {
  const { investments } = useInvestments();
  const { data: currencies = [] } = useCurrencies();
  const repos = useRepos();
  const externa = useExternalBackup();
  const {
    cargado: anomaliasCargadas,
    activos: anomalias,
    descartados: anomaliasDescartadas,
    descartar: descartarAnomalia,
    restaurar: restaurarAnomalias,
  } = useAnomalies();

  const { data: syncStates = [] } = useQuery({
    queryKey: ["syncState", "health"],
    queryFn: () => repos.syncState.list(),
  });

  // Cotizaciones: la posicion cotizable (con ticker) MAS antigua manda. Si
  // alguna nunca se actualizo, se considera "nunca".
  const cotizables = useMemo(
    () =>
      investments.filter(
        (i) => !!i.ticker && i.ticker.trim() !== "" && i.tipo !== "Cuenta remunerada",
      ),
    [investments],
  );
  const cotizacionVieja = useMemo(() => {
    if (cotizables.length === 0) return undefined; // no aplica
    if (cotizables.some((i) => !i.ultimaActualizacionPrecio)) return null; // nunca
    let min: Date | null = null;
    for (const i of cotizables) {
      const d = i.ultimaActualizacionPrecio!;
      if (!min || d.getTime() < min.getTime()) min = d;
    }
    return min;
  }, [cotizables]);

  const fxUpdated = useMemo(
    () => maxDate(currencies.map((c) => c.updatedAt)),
    [currencies],
  );

  const lastSync = useMemo(
    () => maxDate(syncStates.map((s) => s.lastSyncAt)),
    [syncStates],
  );

  // Ultimos fallos silenciosos de los refrescos automaticos (si los hay).
  const ERROR_LABELS: Record<HealthChannel, string> = {
    fx: "Tipos de cambio",
    quotes: "Cotizaciones",
    snapshot: "Foto de patrimonio",
    externalBackup: "Copia externa",
  };
  const errores = (["fx", "quotes", "snapshot", "externalBackup"] as HealthChannel[])
    .map((ch) => ({ ch, err: readHealthError(ch) }))
    .filter((e) => e.err !== null);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-4 w-4" />
          Salud de los datos
        </CardTitle>
        <CardDescription>
          Cuando se actualizaron por ultima vez los datos automaticos y si hay
          datos incoherentes (aportaciones duplicadas, referencias rotas...).
          Si algo esta viejo (ambar/rojo), usa el boton de actualizar
          correspondiente.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-1">
        <HealthRow
          label="Cotizaciones"
          date={cotizacionVieja}
          notApplicable={cotizables.length === 0}
          notApplicableText="Sin posiciones cotizables"
          warnDays={3}
          staleDays={8}
        />
        <HealthRow
          label="Tipos de cambio"
          date={fxUpdated}
          warnDays={4}
          staleDays={10}
        />
        <HealthRow
          label="Ultima sincronizacion"
          date={lastSync}
          neverText="Sin sincronizar"
          warnDays={2}
          staleDays={10}
        />
        {externa.supported && (
          <HealthRow
            label="Ultima copia externa"
            date={externa.latest?.modified ?? null}
            notApplicable={!externa.dir}
            notApplicableText="Sin configurar (Copias automaticas)"
            neverText={externa.error ? "Carpeta no disponible" : "Nunca"}
            warnDays={3}
            staleDays={8}
          />
        )}

        {anomaliasCargadas && (
          <div className="flex items-center justify-between py-1.5 text-sm">
            <span className="text-muted-foreground">Coherencia de los datos</span>
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  anomalias.length === 0 ? DOT.fresh : DOT.warn,
                )}
              />
              <span>
                {anomalias.length === 0
                  ? "Sin problemas"
                  : `${anomalias.length} aviso(s)`}
                {anomaliasDescartadas.length > 0 && (
                  <button
                    type="button"
                    className="ml-2 text-xs text-muted-foreground underline"
                    onClick={restaurarAnomalias}
                    title="Volver a mostrar los avisos descartados"
                  >
                    ({anomaliasDescartadas.length} descartado(s))
                  </button>
                )}
              </span>
            </span>
          </div>
        )}
        {anomalias.length > 0 && (
          <div className="mt-1 space-y-2 rounded-md border border-amber-500/30 bg-amber-500/10 p-2.5">
            {anomalias.map((a) => (
              <div key={a.kind} className="text-xs">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium text-amber-700 dark:text-amber-400">
                    {a.titulo}
                  </span>
                  <button
                    type="button"
                    className="shrink-0 text-muted-foreground underline"
                    onClick={() => descartarAnomalia(a.clave)}
                    title="Es correcto: no volver a avisar de estos casos"
                  >
                    Descartar
                  </button>
                </div>
                <ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-muted-foreground">
                  {a.detalles.slice(0, 8).map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                  {a.detalles.length > 8 && (
                    <li>y {a.detalles.length - 8} mas…</li>
                  )}
                </ul>
              </div>
            ))}
          </div>
        )}

        {errores.length > 0 && (
          <div className="mt-3 space-y-1.5 rounded-md border border-destructive/30 bg-destructive/10 p-2.5">
            {errores.map(({ ch, err }) => (
              <div key={ch} className="text-xs">
                <span className="font-medium text-destructive">
                  {ERROR_LABELS[ch]}
                </span>{" "}
                <span className="text-muted-foreground">
                  · {timeAgo(new Date(err!.at))}
                </span>
                <div className="text-muted-foreground">{err!.message}</div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function HealthRow({
  label,
  date,
  warnDays,
  staleDays,
  notApplicable = false,
  notApplicableText = "No aplica",
  neverText = "Nunca",
}: {
  label: string;
  date: Date | null | undefined;
  warnDays: number;
  staleDays: number;
  notApplicable?: boolean;
  notApplicableText?: string;
  neverText?: string;
}) {
  const level = stalenessLevel(date ?? null, { warnDays, staleDays });
  const text = notApplicable
    ? notApplicableText
    : level === "never"
      ? neverText
      : timeAgo(date);

  return (
    <div className="flex items-center justify-between py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="flex items-center gap-2">
        {!notApplicable && (
          <span className={cn("h-2 w-2 rounded-full", DOT[level])} />
        )}
        <span className="tabular-nums">{text}</span>
      </span>
    </div>
  );
}
