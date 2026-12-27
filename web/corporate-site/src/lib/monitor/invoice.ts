/** Pure rules behind an invoice: amounts, VAT, dates and what the PDF can print. No database, so each one is tested. */

export const INVOICE_STATUSES = ["draft", "issued", "paid", "void"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export type InvoiceLine = { name: string; detail: string; /** Hundredths: 1.5 is 150. */ quantity: number; unitMinor: number };
export type Totals = { lines: { amount: number; vat: number }[]; subtotal: number; discount: number; vat: number; total: number };

/** Who the invoice is from and how to pay. Kept in the database, never in this public repository. */
export type Issuer = {
  headerLine: string; address: string; city: string; rcNumber: string; tin: string; email: string; website: string; phone: string;
  bankName: string; accountName: string; accountNumber: string;
};
export type BillTo = { name: string; address: string; city: string; contact: string; tin: string };

export type InvoiceDocument = {
  number: string | null; status: InvoiceStatus; issuedOn: string; dueOn: string; currency: string; vatBasisPoints: number;
  discountMinor: number; notes: string; issuer: Issuer; billTo: BillTo; lines: InvoiceLine[];
};

const divide = (a: bigint, b: bigint) => (2n * a + b) / (2n * b); // rounds half up; both are positive

/** VAT is charged after the discount. The VAT on each line always adds up to the VAT total when there is no discount. */
export function totals(lines: readonly Pick<InvoiceLine, "quantity" | "unitMinor">[], discountMinor: number, vatBasisPoints: number): Totals {
  const rate = BigInt(vatBasisPoints);
  const amounts = lines.map((l) => divide(BigInt(l.quantity) * BigInt(l.unitMinor), 100n));
  let running = 0n;
  const rows = amounts.map((amount) => {
    const before = divide(running * rate, 10_000n);
    running += amount;
    return { amount: Number(amount), vat: Number(divide(running * rate, 10_000n) - before) };
  });
  const taxable = running - BigInt(discountMinor);
  const vat = taxable > 0n ? divide(taxable * rate, 10_000n) : 0n;
  return { lines: rows, subtotal: Number(running), discount: discountMinor, vat: Number(vat), total: Number(taxable + vat) };
}

/** "1.5" to 150. Null unless it is above zero with at most two decimal places. */
export function parseHundredths(input: string): number | null {
  const match = input.trim().replace(/,/g, "").match(/^(\d{1,6})(?:\.(\d{1,2}))?$/);
  return match ? Number(match[1] + (match[2] ?? "").padEnd(2, "0")) : null;
}

export const showHundredths = (value: number) => (value / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** 750 to "7.5". */
export const showRate = (basisPoints: number) => String(basisPoints / 100);

const SYMBOLS: Record<string, string> = { NGN: "₦", USD: "$", GBP: "£", EUR: "€" };
export const currencyLabel = (currency: string) => (SYMBOLS[currency] ? `${currency} (${SYMBOLS[currency]})` : currency);

const places = (currency: string) => new Intl.NumberFormat("en-GB", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;

/** Always shows the minor units, unlike the rounded figures on the dashboard: "₦24,000.00", "KWD 1.500". */
export function invoiceMoney(minor: number, currency: string): string {
  const digits = places(currency);
  const amount = (minor / 10 ** digits).toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return currency === "NGN" ? `₦${amount}` : `${currency} ${amount}`;
}

/** Minor units as typed in a field: 2400000 to "24000.00". */
export const plainAmount = (minor: number, currency: string) => (minor / 10 ** places(currency)).toFixed(places(currency));

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-12-03" to "03 Dec 2026", the style of the invoice template. */
export function invoiceDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day} ${SHORT_MONTHS[Number(month) - 1]} ${year}`;
}

export const addDays = (iso: string, days: number) => new Date(Date.parse(iso) + days * 86_400_000).toISOString().slice(0, 10);
export const todayInLagos = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

export function paymentTerms(issuedOn: string, dueOn: string): string {
  const days = Math.round((Date.parse(dueOn) - Date.parse(issuedOn)) / 86_400_000);
  if (days <= 0) return "Payment due on the issue date.";
  return `Payment due within ${days} ${days === 1 ? "day" : "days"} of issue date.`;
}

/** The invoice font has Latin letters (Yoruba, Igbo and Hausa included), Greek and Cyrillic, but not Arabic. */
export const printable = (text: string) => /^[\u0020-\u007E\u00A0-\u024F\u0300-\u0304\u0323\u0370-\u04FF\u1E00-\u1EFF\u2010-\u2026\u20A6\u20AC]*$/.test(text);

export const invoiceFileName = (number: string | null, id: string) => `Aqvessa_Invoice_${number ? number.replace(/[^\w.-]/g, "-") : `Draft_${id}`}.pdf`;
