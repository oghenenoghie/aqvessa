import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Document, Font, Image, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import { currencyLabel, invoiceDate, invoiceMoney, paymentTerms, showHundredths, showRate, totals, type InvoiceDocument } from "@/lib/monitor/invoice";

/**
 * The owner's Word invoice template, measured in points: same blocks, sizes and colours. Its Arial is
 * drawn with Liberation Sans, which has the same letter widths, the naira sign and a free licence.
 */
const INK = "#101318";
const MUTED = "#687078";
const LIME = "#B7FF62";
const LINE = "#E3E7E1";
const PANEL = "#F7F8F6";

const s = StyleSheet.create({
  page: { paddingTop: 37.5, paddingHorizontal: 44.65, paddingBottom: 40, fontFamily: "Invoice", fontSize: 8, color: INK },
  body: { fontSize: 8, lineHeight: 1.3 },
  label: { fontSize: 7, fontWeight: 700, color: MUTED },
  bold: { fontWeight: 700 },
  muted: { color: MUTED },
  meta: { flexDirection: "row", backgroundColor: PANEL, borderBottomWidth: 0.6, borderColor: LINE, marginTop: 11, paddingVertical: 4.75 },
  metaCell: { flex: 1, paddingHorizontal: 4.5, gap: 2.5 },
  row: { flexDirection: "row", alignItems: "center", borderBottomWidth: 0.6, borderColor: LINE, paddingVertical: 7 },
  cell: { paddingHorizontal: 6 },
  right: { textAlign: "right" },
  sum: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2.4, paddingLeft: 7.5, paddingRight: 4.5 },
});

const asset = (name: string) => join(process.cwd(), "src/assets/invoice", name);
let registered = false;
function registerFonts() {
  if (registered) return;
  Font.register({ family: "Invoice", fonts: [{ src: asset("LiberationSans-Regular.ttf"), fontWeight: 400 }, { src: asset("LiberationSans-Bold.ttf"), fontWeight: 700 }] });
  // Never hyphenate names or addresses. Only a run too long for any column is cut.
  Font.registerHyphenationCallback((word) => (word.length > 36 ? (word.match(/.{1,24}/gu) ?? [word]) : [word]));
  registered = true;
}

const joined = (...parts: (string | false)[]) => parts.filter(Boolean).join("  |  ");

function InvoicePdf({ invoice, logo }: { invoice: InvoiceDocument; logo: Buffer }) {
  const { issuer, billTo, currency } = invoice;
  const t = totals(invoice.lines, invoice.discountMinor, invoice.vatBasisPoints);
  const money = (minor: number) => invoiceMoney(minor, currency);
  // With a discount, VAT is worked out on the reduced total, so a figure per line would not add up.
  const vatColumn = invoice.vatBasisPoints > 0 && invoice.discountMinor === 0;
  const number = invoice.number ?? "DRAFT";
  const width = vatColumn ? ["41%", "10%", "17.5%", "14%", "17.5%"] : ["53.8%", "10.2%", "17.4%", "0%", "18.6%"];
  const vatLabel = `VAT (${showRate(invoice.vatBasisPoints)}%)`;
  return (
    <Document title={`Invoice ${number}`} author="AQVESSA LIMITED" language="en-NG">
      <Page size="A4" style={s.page}>
        <View style={s.body}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 2 }}>
          <Image src={logo} style={{ width: 162, height: 50.9, marginLeft: 9 }} />
          <View style={{ alignItems: "flex-end", gap: 4 }}>
            <Text style={{ fontSize: 25, fontWeight: 700, lineHeight: 1.1 }}>INVOICE</Text>
            <Text style={s.label}>{issuer.headerLine}</Text>
          </View>
        </View>
        <View style={{ height: 10, backgroundColor: LIME }} />

        <View style={s.meta}>
          {[
            ["INVOICE NUMBER", invoice.status === "void" ? `${number} (VOID)` : number],
            ["ISSUE DATE", invoiceDate(invoice.issuedOn)],
            ["DUE DATE", invoiceDate(invoice.dueOn)],
            ["CURRENCY", currencyLabel(currency)],
          ].map(([label, value]) => (
            <View key={label} style={s.metaCell}><Text style={s.label}>{label}</Text><Text style={{ fontSize: 9, fontWeight: 700 }}>{value}</Text></View>
          ))}
        </View>

        <View style={{ flexDirection: "row", marginTop: 12 }}>
          <Party label="FROM" name="AQVESSA LIMITED" rows={[
            issuer.address, issuer.city,
            joined(issuer.rcNumber && `RC No. ${issuer.rcNumber}`, issuer.tin && `TIN ${issuer.tin}`),
            joined(issuer.email, issuer.website),
          ]} />
          <Party label="BILL TO" name={billTo.name} rows={[
            billTo.address, billTo.city, billTo.contact && `Attn: ${billTo.contact}`, billTo.tin && `Client TIN: ${billTo.tin}`,
          ]} />
        </View>

        <Text style={{ fontWeight: 700, marginTop: 14, marginBottom: 6 }}>INVOICE DETAILS</Text>
        <View>
          <View fixed style={{ flexDirection: "row", backgroundColor: INK, color: "#FFFFFF", fontSize: 7, fontWeight: 700, paddingVertical: 5.2 }}>
            <Text style={[s.cell, { width: width[0] }]}>DESCRIPTION</Text>
            <Text style={[s.cell, s.right, { width: width[1] }]}>QTY</Text>
            <Text style={[s.cell, s.right, { width: width[2] }]}>UNIT PRICE</Text>
            {vatColumn ? <Text style={[s.cell, s.right, { width: width[3] }]}>{vatLabel}</Text> : null}
            <Text style={[s.cell, s.right, { width: width[4] }]}>AMOUNT</Text>
          </View>
          {invoice.lines.map((l, i) => (
            <View key={i} wrap={false} style={[s.row, { backgroundColor: i % 2 ? PANEL : "#FFFFFF" }]}>
              <View style={[s.cell, { width: width[0], gap: 2 }]}>
                <Text style={{ fontSize: 8.5, fontWeight: 700 }}>{l.name}</Text>
                {l.detail ? <Text style={{ fontSize: 7, color: MUTED }}>{l.detail}</Text> : null}
              </View>
              <Text style={[s.cell, s.right, { width: width[1] }]}>{showHundredths(l.quantity)}</Text>
              <Text style={[s.cell, s.right, { width: width[2] }]}>{money(l.unitMinor)}</Text>
              {vatColumn ? <Text style={[s.cell, s.right, { width: width[3] }]}>{money(t.lines[i].vat)}</Text> : null}
              <Text style={[s.cell, s.right, s.bold, { width: width[4] }]}>{money(t.lines[i].amount)}</Text>
            </View>
          ))}
        </View>

        <View wrap={false} style={{ width: 216, marginLeft: "auto", marginTop: 12 }}>
          {([["Subtotal", t.subtotal], ["Discount", t.discount], [vatLabel, t.vat]] as const).map(([label, value]) => (
            <View key={label} style={s.sum}><Text style={s.muted}>{label}</Text><Text style={s.bold}>{money(value)}</Text></View>
          ))}
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: INK, borderLeftWidth: 3, borderColor: LIME, paddingHorizontal: 4.5, height: 24 }}>
            <Text style={[s.bold, { color: LIME, lineHeight: 1 }]}>TOTAL DUE</Text>
            <Text style={{ fontSize: 13, fontWeight: 700, color: "#FFFFFF", lineHeight: 1 }}>{money(t.total)}</Text>
          </View>
        </View>

        <View wrap={false} style={{ marginTop: 16 }}>
          <View style={{ flexDirection: "row", gap: 9 }}>
            <View style={{ width: 247, backgroundColor: PANEL, borderWidth: 0.6, borderColor: LINE, padding: 7.2, gap: 3.4 }}>
              <Text style={[s.label, { marginBottom: 3 }]}>PAYMENT DETAILS</Text>
              {[["Bank", issuer.bankName], ["Account name", issuer.accountName], ["Account number", issuer.accountNumber], ["Payment reference", number]].map(([label, value]) =>
                value ? <Text key={label} style={[s.muted, { fontSize: 7.5 }]}>{label}:  <Text style={{ fontSize: 8, fontWeight: 700, color: INK }}>{value}</Text></Text> : null)}
            </View>
            <View style={{ flex: 1, paddingVertical: 7.2, gap: 4.5, fontSize: 7.5, color: MUTED }}>
              <Text style={[s.label, { marginBottom: 2 }]}>TERMS & NOTES</Text>
              <Text><Text style={{ fontWeight: 700, color: INK }}>Payment terms: </Text>{paymentTerms(invoice.issuedOn, invoice.dueOn)}</Text>
              <Text>Please quote the invoice number as your payment reference.</Text>
              {issuer.email ? <Text>For billing questions, contact {issuer.email}.</Text> : null}
              {invoice.notes ? <Text>{invoice.notes}</Text> : null}
            </View>
          </View>
          <View style={{ borderTopWidth: 0.75, borderColor: LINE, marginTop: 15, paddingTop: 7, gap: 4 }}>
            <Text style={{ fontSize: 7, fontWeight: 700 }}>THANK YOU FOR YOUR BUSINESS</Text>
            <View style={{ fontSize: 6.5, color: MUTED }}>
              <Text>{joined("AQVESSA LIMITED", (issuer.address || issuer.city) && `Registered office: ${[issuer.address, issuer.city].filter(Boolean).join(", ")}`, issuer.rcNumber && `RC No. ${issuer.rcNumber}`, issuer.tin && `TIN ${issuer.tin}`)}</Text>
              <Text>{joined(issuer.email, issuer.website, issuer.phone)}</Text>
            </View>
          </View>
        </View>
        </View>
        {/* No line height here or on the page: with one, this library drops text it works out per page. */}
        <Text fixed style={{ position: "absolute", bottom: 18, left: 44.65, right: 44.65, fontSize: 6.5, color: MUTED, textAlign: "right" }} render={({ pageNumber, totalPages }) => (totalPages > 1 ? `${number}  |  Page ${pageNumber} of ${totalPages}` : "")} />
      </Page>
    </Document>
  );
}

function Party({ label, name, rows }: { label: string; name: string; rows: string[] }) {
  return (
    <View style={{ width: "50%", paddingHorizontal: 5, color: MUTED }}>
      <Text style={s.label}>{label}</Text>
      <Text style={{ fontSize: 10, fontWeight: 700, color: INK, marginTop: 5, marginBottom: 2 }}>{name}</Text>
      {rows.filter(Boolean).map((r, i) => <Text key={i}>{r}</Text>)}
    </View>
  );
}

export async function renderInvoice(invoice: InvoiceDocument): Promise<Buffer> {
  registerFonts();
  return renderToBuffer(<InvoicePdf invoice={invoice} logo={await readFile(asset("logo.png"))} />);
}
