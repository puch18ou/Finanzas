"use client";

/**
 * src/components/forms/MonthCloseDialog.tsx
 *
 * CIERRE DE MES (primer paso): conciliar TODAS las cuentas de una vez. Una
 * tabla con cuenta / saldo de la app / saldo del banco; el usuario escribe el
 * saldo real de las que quiera revisar y "Crear ajustes" crea un movimiento de
 * ajuste por cada diferencia (misma logica que la conciliacion de una cuenta,
 * ver domain/reconcile). Las filas en blanco no se tocan.
 *
 * Los importes se muestran siempre (como el resto de dialogos de edicion,
 * aunque el modo privacidad este activo): se opera con ellos.
 */

import { useMemo, useState } from "react";
import { CalendarCheck } from "lucide-react";
import type { Account } from "@/lib/db/schema";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatAmount } from "@/lib/domain/currency";
import { parseImporteES, reconcileDiff } from "@/lib/domain/reconcile";
import { cn } from "@/lib/utils/cn";

export type MonthCloseEntry = { account: Account; saldoActual: number; saldoReal: number };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Cuentas a conciliar (activas), en el orden en que se muestran. */
  accounts: Account[];
  saldoDe: (a: Account) => number;
  /** Crea los ajustes de las cuentas con diferencia. */
  onConfirm: (entries: MonthCloseEntry[]) => Promise<void>;
  loading?: boolean;
};

/**
 * Texto del input -> numero en formato de banco espanol ("1.234,56", "1.234"
 * = mil doscientos treinta y cuatro). "" = sin rellenar; no valido = null.
 */
function parseImporte(s: string): number | null {
  const n = parseImporteES(s);
  return n === null || Number.isNaN(n) ? null : n;
}

export function MonthCloseDialog({
  open,
  onOpenChange,
  accounts,
  saldoDe,
  onConfirm,
  loading = false,
}: Props) {
  const [valores, setValores] = useState<Record<string, string>>({});

  // Arranca en blanco: solo se ajusta lo que el usuario rellena. (El padre
  // monta el dialogo con una key distinta al abrir para reiniciarlo.)

  const filas = useMemo(
    () =>
      accounts.map((account) => {
        const saldoActual = saldoDe(account);
        const saldoReal = parseImporte(valores[account.id] ?? "");
        const diff = saldoReal === null ? 0 : reconcileDiff(saldoActual, saldoReal);
        const invalido = (valores[account.id] ?? "").trim() !== "" && saldoReal === null;
        return { account, saldoActual, saldoReal, diff, invalido };
      }),
    [accounts, saldoDe, valores],
  );

  const conAjuste = filas.filter((f) => f.saldoReal !== null && f.diff !== 0);
  const revisadas = filas.filter((f) => f.saldoReal !== null).length;
  const hayInvalidos = filas.some((f) => f.invalido);

  const handleConfirm = async () => {
    await onConfirm(
      conAjuste.map((f) => ({
        account: f.account,
        saldoActual: f.saldoActual,
        saldoReal: f.saldoReal!,
      })),
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarCheck className="h-5 w-5" />
            Cierre de mes
          </DialogTitle>
          <DialogDescription>
            Escribe el saldo que marca el banco en cada cuenta (vale el
            formato del banco, p. ej. 1.234,56). Donde no
            coincida con la app se creara un ajuste por la diferencia. Las
            cuentas que dejes en blanco no se tocan.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[60vh] overflow-y-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cuenta</TableHead>
                <TableHead className="text-right">Saldo en la app</TableHead>
                <TableHead className="w-[180px]">Saldo del banco</TableHead>
                <TableHead className="text-right">Diferencia</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filas.map((f) => (
                <TableRow key={f.account.id}>
                  <TableCell>
                    <div className="font-medium">{f.account.alias}</div>
                    <div className="text-xs text-muted-foreground">
                      {f.account.entidad} · {f.account.moneda}
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatAmount(f.saldoActual, f.account.moneda)}
                  </TableCell>
                  <TableCell>
                    <Input
                      inputMode="decimal"
                      placeholder="Sin revisar"
                      aria-label={`Saldo del banco de ${f.account.alias}`}
                      value={valores[f.account.id] ?? ""}
                      onChange={(e) =>
                        setValores((v) => ({ ...v, [f.account.id]: e.target.value }))
                      }
                      className={cn("tabular-nums", f.invalido && "border-destructive")}
                      disabled={loading}
                    />
                  </TableCell>
                  <TableCell
                    className={cn(
                      "text-right tabular-nums",
                      f.diff > 0 && "font-medium text-primary",
                      f.diff < 0 && "font-medium text-destructive",
                    )}
                  >
                    {f.saldoReal === null
                      ? "—"
                      : f.diff === 0
                        ? "OK"
                        : `${f.diff > 0 ? "+" : "−"}${formatAmount(Math.abs(f.diff), f.account.moneda)}`}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <p className="text-sm text-muted-foreground">
          {revisadas === 0
            ? "Aun no has escrito ningun saldo."
            : `${revisadas} cuenta(s) revisada(s): ${conAjuste.length} con diferencia.`}
          {hayInvalidos && (
            <span className="text-destructive"> Hay algun importe que no es un numero.</span>
          )}
        </p>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={loading || conAjuste.length === 0 || hayInvalidos}
          >
            {loading
              ? "Creando..."
              : conAjuste.length === 0
                ? "Crear ajustes"
                : `Crear ${conAjuste.length} ajuste(s)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
