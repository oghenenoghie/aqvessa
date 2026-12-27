import { requireAdmin } from "@/lib/monitor/auth";
import { invoiceFileName } from "@/lib/monitor/invoice";
import { getInvoice } from "@/lib/monitor/invoice-data";
import { renderInvoice } from "@/lib/monitor/invoice-pdf";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const invoice = await getInvoice((await params).id);
  if (!invoice) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(await renderInvoice(invoice)), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${invoiceFileName(invoice.number, invoice.id)}"` },
  });
}
