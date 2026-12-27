import { describe, expect, it } from "vitest";
import { addDays, invoiceDate, invoiceFileName, invoiceMoney, parseHundredths, paymentTerms, plainAmount, printable, showRate, todayInLagos, totals } from "@/lib/monitor/invoice";

const line = (quantity: number, unitMinor: number) => ({ quantity, unitMinor });

describe("invoice totals", () => {
  it("adds VAT per line and in total", () => {
    const t = totals([line(100, 2_400_000), line(1200, 150_000)], 0, 750);
    expect(t.lines).toEqual([{ amount: 2_400_000, vat: 180_000 }, { amount: 1_800_000, vat: 135_000 }]);
    expect(t).toMatchObject({ subtotal: 4_200_000, vat: 315_000, total: 4_515_000 });
  });
  it("keeps the VAT on each line adding up to the total when single lines round", () => {
    const t = totals(Array.from({ length: 7 }, () => line(100, 107)), 0, 750);
    expect(t.lines.reduce((sum, l) => sum + l.vat, 0)).toBe(t.vat);
  });
  it("charges VAT after the discount", () => {
    expect(totals([line(100, 100_000)], 20_000, 750)).toMatchObject({ vat: 6_000, total: 86_000 });
  });
  it("handles no VAT, part quantities and a full discount", () => {
    expect(totals([line(150, 1_001)], 0, 0)).toMatchObject({ subtotal: 1_502, vat: 0, total: 1_502 });
    expect(totals([line(100, 500)], 500, 750)).toMatchObject({ vat: 0, total: 0 });
  });
  it("stays exact beyond the safe range of ordinary multiplication", () => {
    expect(totals([line(99_999_999, 900_000_001)], 0, 0).subtotal).toBe(899_999_992_000_000);
  });
});

describe("invoice text", () => {
  it("reads quantities and rates", () => {
    expect(parseHundredths("1")).toBe(100);
    expect(parseHundredths("1,200.5")).toBe(120_050);
    for (const bad of ["", "-1", "1.234", "x"]) expect(parseHundredths(bad)).toBeNull();
    expect(showRate(750)).toBe("7.5");
  });
  it("shows money with every minor unit", () => {
    expect(invoiceMoney(2_400_000, "NGN")).toBe("₦24,000.00");
    expect(invoiceMoney(1_500, "KWD")).toBe("KWD 1.500");
    expect(plainAmount(2_400_050, "NGN")).toBe("24000.50");
  });
  it("writes dates and terms as the template does", () => {
    expect(invoiceDate("2026-12-03")).toBe("03 Dec 2026");
    expect(addDays("2026-12-27", 10)).toBe("2027-01-06");
    expect(paymentTerms("2026-11-23", "2026-12-03")).toBe("Payment due within 10 days of issue date.");
    expect(paymentTerms("2026-11-23", "2026-11-23")).toBe("Payment due on the issue date.");
    expect(todayInLagos(new Date("2026-12-27T23:30:00Z"))).toBe("2026-12-28");
  });
  it("knows what the PDF font can print", () => {
    expect(printable("Ọláìyá & Sons – ₦5,000")).toBe(true);
    expect(printable("شركة")).toBe(false);
  });
  it("makes a safe file name", () => {
    expect(invoiceFileName("INV-0001", "7")).toBe("Aqvessa_Invoice_INV-0001.pdf");
    expect(invoiceFileName("A/1", "7")).toBe("Aqvessa_Invoice_A-1.pdf");
    expect(invoiceFileName(null, "7")).toBe("Aqvessa_Invoice_Draft_7.pdf");
  });
});
