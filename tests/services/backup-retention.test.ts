import { describe, expect, it } from "vitest";
import { backupDaysToRemove } from "@/lib/services/local-backup-service";

const dia = (m: number, d: number) => `2026-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

describe("backupDaysToRemove (retencion de copias)", () => {
  it("con pocas copias no borra nada", () => {
    expect(backupDaysToRemove([dia(3, 3), dia(3, 2), dia(3, 1)], 10, 12)).toEqual([]);
  });

  it("conserva las 10 recientes y la primera de cada mes", () => {
    const dias: string[] = [];
    for (let d = 28; d >= 1; d--) dias.push(dia(2, d));
    for (let d = 31; d >= 20; d--) dias.push(dia(1, d));
    const quitar = new Set(backupDaysToRemove(dias, 10, 12));
    const quedan = dias.filter((d) => !quitar.has(d));
    expect(quedan).toHaveLength(12);
    expect(quedan).toContain(dia(2, 1));
    expect(quedan).toContain(dia(1, 20));
    expect(quedan).not.toContain(dia(2, 5));
  });

  it("solo guarda las mensuales de los ultimos N meses", () => {
    const dias = [dia(5, 1), dia(4, 1), dia(3, 1), dia(2, 1), dia(1, 1)];
    expect(backupDaysToRemove(dias, 1, 2)).toEqual([dia(3, 1), dia(2, 1), dia(1, 1)]);
  });
});
