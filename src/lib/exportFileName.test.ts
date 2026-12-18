// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { backupFileName } from "./backup";
import { exportFileName } from "./export";
import { pdfExportFileName } from "./pdfExport";

describe("export file names", () => {
  const day = new Date(2026, 7, 31);

  it("names the PNG after the product, with the day's stamp", () => {
    expect(exportFileName(day)).toBe("unblended-map-2026-08-31.png");
  });

  it("names the PDF after the product, with the day's stamp", () => {
    expect(pdfExportFileName(day)).toBe("unblended-map-parts-2026-08-31.pdf");
  });

  it("gives the PNG the same stem as the backup, so the two sort together", () => {
    const stem = (name: string) => name.slice(0, name.lastIndexOf("."));
    expect(stem(exportFileName(day))).toBe(stem(backupFileName(day)));
  });
});
