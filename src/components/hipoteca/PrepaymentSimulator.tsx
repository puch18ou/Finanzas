"use client";

/**
 * src/components/hipoteca/PrepaymentSimulator.tsx
 *
 * SIMULADOR de amortizaciones anticipadas (no guarda nada ni crea
 * movimientos). El usuario anade amortizaciones (año y mes del prestamo +
 * importe), elige si reducir cuota o plazo, y ve la comparacion con no
 * amortizar: intereses, comisiones (con el % de los parametros de la
 * hipoteca), ahorro neto y cuota o fin del prestamo.
 *
 * El estado (lista y modo) vive en la pagina: el grafico y el plan de
 * amortizacion de abajo tambien reflejan la simulacion.
 */

import { Plus, Trash2, PiggyBank } from "lucide-react";
import { addMonths } from "date-fns";
import { es } from "date-fns/locale";
import { format } from "date-fns";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatAmount } from "@/lib/domain/currency";
import type { PrepaymentMode, PrepaymentSimulation } from "@/lib/domain/mortgage";
import { useMaskMoney } from "@/contexts/PrivacyProvider";
import { cn } from "@/lib/utils/cn";

/** Amortizacion tal como la edita el usuario (año y mes del prestamo). */
export type PrepaymentDraft = { id: string; anio: number; mes: number; importe: number };

export function draftToMes(d: PrepaymentDraft): number {
  return (Math.max(1, Math.round(d.anio)) - 1) * 12 + Math.min(12, Math.max(1, Math.round(d.mes)));
}

type Props = {
  plazoAnios: number;
  moneda: string;
  /** Fecha de inicio: la cuota 1 se toma en ese mes (para mostrar fechas). */
  fechaInicio: Date | null;
  /** Comision % (decimal) de los parametros de la hipoteca. */
  comisionPct: number;
  drafts: PrepaymentDraft[];
  onDraftsChange: (d: PrepaymentDraft[]) => void;
  modo: PrepaymentMode;
  onModoChange: (m: PrepaymentMode) => void;
  /** Simulacion sin amortizaciones (referencia). */
  base: PrepaymentSimulation;
  /** Simulacion con las amortizaciones. */
  sim: PrepaymentSimulation;
};

function plural(n: number, uno: string, varios: string) {
  return `${n} ${n === 1 ? uno : varios}`;
}

function duracion(meses: number): string {
  const a = Math.floor(meses / 12);
  const m = meses % 12;
  if (a === 0) return plural(m, "mes", "meses");
  if (m === 0) return plural(a, "año", "años");
  return `${plural(a, "año", "años")} y ${plural(m, "mes", "meses")}`;
}

export function PrepaymentSimulator({
  plazoAnios,
  moneda,
  fechaInicio,
  comisionPct,
  drafts,
  onDraftsChange,
  modo,
  onModoChange,
  base,
  sim,
}: Props) {
  const mask = useMaskMoney();
  const money = (n: number) => mask(formatAmount(n, moneda));

  const fechaDeCuota = (mes: number) =>
    fechaInicio ? format(addMonths(fechaInicio, mes - 1), "MMM yyyy", { locale: es }) : null;

  const anadir = () => {
    const ultimo = drafts.at(-1);
    onDraftsChange([
      ...drafts,
      {
        id: crypto.randomUUID(),
        anio: ultimo ? Math.min(plazoAnios, ultimo.anio + 1) : 2,
        mes: ultimo?.mes ?? 1,
        importe: ultimo?.importe ?? 10_000,
      },
    ]);
  };
  const cambiar = (id: string, patch: Partial<PrepaymentDraft>) =>
    onDraftsChange(drafts.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  const quitar = (id: string) => onDraftsChange(drafts.filter((d) => d.id !== id));

  const hay = drafts.length > 0 && sim.amortizadoExtra > 0;
  const ahorroIntereses = base.interesesTotales - sim.interesesTotales;
  const ahorroNeto = ahorroIntereses - sim.comisiones;
  const fueraDePlazo = drafts.some((d) => draftToMes(d) > plazoAnios * 12);

  return (
    <Card data-tour="hip-amortizaciones">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PiggyBank className="h-5 w-5" />
          Simular amortizaciones anticipadas
        </CardTitle>
        <CardDescription>
          Prueba que pasa si amortizas antes de tiempo. Es solo una simulacion:
          no se guarda ni crea movimientos. Comision aplicada:{" "}
          <strong>{(comisionPct * 100).toLocaleString("es-ES", { maximumFractionDigits: 3 })} %</strong>{" "}
          (cambiala en los parametros de arriba).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs">Al amortizar, reducir</Label>
            <Select value={modo} onValueChange={(v) => v && onModoChange(v as PrepaymentMode)}>
              <SelectTrigger className="w-[220px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="plazo">El plazo (misma cuota)</SelectItem>
                <SelectItem value="cuota">La cuota (mismo plazo)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="button" variant="outline" onClick={anadir}>
            <Plus className="mr-2 h-4 w-4" />
            Anadir amortizacion
          </Button>
        </div>

        {drafts.length > 0 && (
          <div className="space-y-2">
            {drafts.map((d) => {
              const mes = draftToMes(d);
              const fecha = fechaDeCuota(mes);
              const fila = sim.rows[mes - 1];
              return (
                <div key={d.id} className="flex flex-wrap items-end gap-2 rounded-md border p-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Año del prestamo</Label>
                    <Input
                      type="number"
                      min={1}
                      max={plazoAnios}
                      className="w-24"
                      value={d.anio}
                      onChange={(e) => cambiar(d.id, { anio: Number(e.target.value) || 1 })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Mes (1-12)</Label>
                    <Input
                      type="number"
                      min={1}
                      max={12}
                      className="w-20"
                      value={d.mes}
                      onChange={(e) => cambiar(d.id, { mes: Number(e.target.value) || 1 })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Importe ({moneda})</Label>
                    <Input
                      type="number"
                      min={0}
                      step={500}
                      className="w-36"
                      value={d.importe}
                      onChange={(e) => cambiar(d.id, { importe: Number(e.target.value) || 0 })}
                    />
                  </div>
                  <div className="min-w-[160px] flex-1 pb-2 text-xs text-muted-foreground">
                    Cuota #{mes}
                    {fecha ? ` · ${fecha}` : ""}
                    {fila && fila.comision > 0 ? ` · comision ${money(fila.comision)}` : ""}
                    {!fila ? " · el prestamo ya estaria pagado" : ""}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => quitar(d.id)}
                    aria-label="Quitar amortizacion"
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              );
            })}
            {fueraDePlazo && (
              <p className="text-xs text-destructive">
                Alguna amortizacion cae despues del plazo del prestamo y no se aplica.
              </p>
            )}
          </div>
        )}

        {hay ? (
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead></TableHead>
                  <TableHead className="text-right">Sin amortizar</TableHead>
                  <TableHead className="text-right">Con tus amortizaciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>Intereses totales</TableCell>
                  <TableCell className="text-right tabular-nums">{money(base.interesesTotales)}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(sim.interesesTotales)}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>Amortizado de mas</TableCell>
                  <TableCell className="text-right text-muted-foreground">—</TableCell>
                  <TableCell className="text-right tabular-nums">{money(sim.amortizadoExtra)}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>Comisiones</TableCell>
                  <TableCell className="text-right text-muted-foreground">—</TableCell>
                  <TableCell className="text-right tabular-nums text-destructive/80">{money(sim.comisiones)}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>{modo === "plazo" ? "Duracion" : "Cuota tras amortizar"}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {modo === "plazo" ? duracion(base.meses) : money(base.cuotaInicial)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {modo === "plazo" ? (
                      <>
                        {duracion(sim.meses)}
                        {fechaDeCuota(sim.meses) ? ` (acaba ${fechaDeCuota(sim.meses)})` : ""}
                      </>
                    ) : (
                      money(sim.cuotaFinal)
                    )}
                  </TableCell>
                </TableRow>
                <TableRow className="font-medium">
                  <TableCell>Ahorro neto</TableCell>
                  <TableCell className="text-right text-xs font-normal text-muted-foreground">
                    intereses ahorrados − comisiones
                  </TableCell>
                  <TableCell
                    className={cn(
                      "text-right tabular-nums",
                      ahorroNeto >= 0 ? "text-primary" : "text-destructive",
                    )}
                  >
                    {money(ahorroNeto)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Anade una amortizacion para ver cuanto ahorrarias.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
