import type {
  DeliveryDocumentRecord,
  PlatformBankGstConfig,
  TallyBridgeConfig,
  WorkspaceBootstrap,
} from '../types/kaamnear.ts';

export const DEFAULT_TALLY_CONFIG: TallyBridgeConfig = {
  serverUrl: 'http://localhost:9000',
  companyName: 'Daily Jobs Workforce Solutions Pvt Ltd',
  wagesLedgerName: 'Daily Shift Wages Expense',
  escrowLedgerName: 'UPI Escrow Nodal A/c',
  petrolAdvanceLedgerName: 'Staff Petrol & Travel Advance',
  platformFeeLedgerName: 'Platform Facilitation Fee',
  cgstLedgerName: 'Output CGST @9%',
  sgstLedgerName: 'Output SGST @9%',
  bankLedgerName: 'HDFC Bank Escrow A/c',
  deliveryPartyLedgerName: 'Sundry Debtors — Delivery Parties',
  defaultGodown: 'Main Location',
  defaultVoucherSeries: 'DJ-TALLY-',
  autoIncludeDeliveryNotes: true,
  lastSyncedAt: null,
  lastSyncSummary: null,
};

export interface TallyVoucherPreviewRow {
  voucherKey: string;
  voucherType: 'Payment' | 'Journal' | 'Delivery Note' | 'Receipt';
  voucherNumber: string;
  dateIso: string;
  partyLedger: string;
  contraLedger: string;
  amountInr: number;
  narration: string;
  reference: string;
  gstAmountInr?: number;
  weightKg?: number | null;
  vehicleNumber?: string;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toTallyDate(dateStr: string): string {
  const clean = (dateStr || '').slice(0, 10).replace(/[^0-9]/g, '');
  if (clean.length === 8) return clean;
  return new Date().toISOString().slice(0, 10).replace(/-/g, '');
}

function csvCell(value: string | number | null | undefined): string {
  const str = value == null ? '' : String(value);
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildTallyVoucherPreview(
  workspace: WorkspaceBootstrap,
  config: TallyBridgeConfig,
  deliveryDocs: DeliveryDocumentRecord[] = workspace.deliveryDocuments ?? [],
  platformSettings?: PlatformBankGstConfig
): TallyVoucherPreviewRow[] {
  const rows: TallyVoucherPreviewRow[] = [];
  const gstRate = platformSettings?.gstRatePct ?? workspace.platformSettings?.gstRatePct ?? 18;
  const prefix = config.defaultVoucherSeries || 'DJ-TALLY-';

  // 1. Released & Locked UPI Escrow Shift Payouts -> Payment / Journal
  for (const entry of workspace.escrowEntries) {
    const dateIso = (entry.releasedAt || entry.createdAt).slice(0, 10);
    const fee = entry.platformFeeInr || 0;
    const gst = fee > 0 ? Math.round((fee * gstRate) / (100 + gstRate)) : 0;
    rows.push({
      voucherKey: `escrow-${entry.id}`,
      voucherType: entry.status === 'released' ? 'Payment' : 'Journal',
      voucherNumber: `${prefix}ESC-${String(entry.id).padStart(4, '0')}`,
      dateIso,
      partyLedger: entry.status === 'released' ? config.wagesLedgerName : config.escrowLedgerName,
      contraLedger: config.bankLedgerName,
      amountInr: entry.amountInr,
      gstAmountInr: gst,
      reference: entry.upiReference || `ESCROW-${entry.id}`,
      narration: `${entry.status === 'released' ? 'UPI Shift Wage Settled' : 'Escrow Hold'} · ${
        entry.shiftTitle || `Shift #${entry.shiftId}`
      } · Ref: ${entry.upiReference || 'Pending'}`,
    });
  }

  // 2. Petrol & Travel Advances -> Payment Vouchers
  for (const adv of workspace.advanceRequests ?? []) {
    if (adv.status !== 'approved_paid') continue;
    rows.push({
      voucherKey: `adv-${adv.id}`,
      voucherType: 'Payment',
      voucherNumber: `${prefix}ADV-${String(adv.id).padStart(4, '0')}`,
      dateIso: (adv.approvedAt || adv.createdAt).slice(0, 10),
      partyLedger: config.petrolAdvanceLedgerName,
      contraLedger: config.bankLedgerName,
      amountInr: adv.amountInr,
      reference: adv.upiReference || `ADV-${adv.id}`,
      narration: `Petrol/Travel Advance (${adv.purpose}) paid to ${adv.workerName} (${adv.workerUpiId}) · ${adv.workTitle}`,
    });
  }

  // 3. Delivery Proof Documents (Transit DCs, Received Copies & Weighment Slips) -> Delivery Notes
  if (config.autoIncludeDeliveryNotes) {
    for (const doc of deliveryDocs) {
      const weightNote =
        doc.netWeightKg != null
          ? `Net Wt: ${doc.netWeightKg} kg${doc.grossWeightKg != null ? ` (Gross ${doc.grossWeightKg} / Tare ${doc.tareWeightKg ?? 0})` : ''}`
          : 'Weight Slip Pending';
      const label =
        doc.docType === 'transit_dc'
          ? 'Transit DC'
          : doc.docType === 'received_copy'
            ? 'Received Copy (POD)'
            : 'Weighment Slip';
      rows.push({
        voucherKey: `doc-${doc.id}`,
        voucherType: 'Delivery Note',
        voucherNumber: doc.docNumber || `${prefix}DC-${String(doc.id).padStart(4, '0')}`,
        dateIso: (doc.deliveryDate || doc.createdAt).slice(0, 10),
        partyLedger: doc.partyName || config.deliveryPartyLedgerName,
        contraLedger: doc.godownName || config.defaultGodown || 'Main Location',
        amountInr: 0,
        reference: doc.billingRef || doc.lrNumber || doc.docNumber,
        weightKg: doc.netWeightKg,
        vehicleNumber: doc.vehicleNumber,
        narration: `${label} #${doc.docNumber} · Godown: ${doc.godownName || config.defaultGodown || 'Main Location'}${doc.billingRef ? ` · Bill: ${doc.billingRef}` : ''} · ${doc.productDescription || 'Delivered Goods'} · ${weightNote}${
          doc.vehicleNumber ? ` · Vehicle: ${doc.vehicleNumber}` : ''
        }${doc.receiverName ? ` · Recd by: ${doc.receiverName}` : ''}`,
      });
    }
  }

  return rows.sort((a, b) => b.dateIso.localeCompare(a.dateIso));
}

export function buildTallyMastersXml(
  config: TallyBridgeConfig,
  platformSettings?: PlatformBankGstConfig
): string {
  const company = escapeXml(config.companyName || platformSettings?.companyLegalName || 'Daily Jobs');
  const ledgers: Array<{ name: string; parent: string; gstin?: string }> = [
    { name: config.wagesLedgerName, parent: 'Direct Expenses' },
    { name: config.escrowLedgerName, parent: 'Current Assets' },
    { name: config.petrolAdvanceLedgerName, parent: 'Loans & Advances (Asset)' },
    { name: config.platformFeeLedgerName, parent: 'Direct Incomes' },
    { name: config.cgstLedgerName, parent: 'Duties & Taxes' },
    { name: config.sgstLedgerName, parent: 'Duties & Taxes' },
    { name: config.bankLedgerName, parent: 'Bank Accounts' },
    {
      name: config.deliveryPartyLedgerName,
      parent: 'Sundry Debtors',
      gstin: platformSettings?.gstin,
    },
  ];

  const ledgerNodes = ledgers
    .map(
      (l) => `        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <LEDGER NAME="${escapeXml(l.name)}" ACTION="Create">
            <NAME>${escapeXml(l.name)}</NAME>
            <PARENT>${escapeXml(l.parent)}</PARENT>${
              l.gstin && l.gstin !== 'UNREGISTERED'
                ? `\n            <PARTYGSTIN>${escapeXml(l.gstin)}</PARTYGSTIN>`
                : ''
            }
          </LEDGER>
        </TALLYMESSAGE>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>All Masters</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${company}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
${ledgerNodes}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

export function buildTallyVouchersXml(
  vouchers: TallyVoucherPreviewRow[],
  config: TallyBridgeConfig
): string {
  const company = escapeXml(config.companyName || 'Daily Jobs');

  const nodes = vouchers
    .map((v) => {
      const tallyDate = toTallyDate(v.dateIso);
      const amount = Number(v.amountInr || 0).toFixed(2);
      const vchType = escapeXml(v.voucherType);
      const vchNo = escapeXml(v.voucherNumber);
      const party = escapeXml(v.partyLedger);
      const contra = escapeXml(v.contraLedger);
      const narration = escapeXml(v.narration);
      const ref = escapeXml(v.reference || v.voucherNumber);

      if (v.voucherType === 'Delivery Note') {
        const qtyVal = v.weightKg != null && v.weightKg > 0 ? `${v.weightKg} kg` : '1 Nos';
        return `        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="${vchType}" ACTION="Create" OBJVIEW="Invoice Voucher View">
            <DATE>${tallyDate}</DATE>
            <VOUCHERTYPENAME>${vchType}</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${vchNo}</VOUCHERNUMBER>
            <REFERENCE>${ref}</REFERENCE>
            <PARTYLEDGERNAME>${party}</PARTYLEDGERNAME>
            <NARRATION>${narration}</NARRATION>
            <BASICSHIPVESSELNO>${escapeXml(v.vehicleNumber || '')}</BASICSHIPVESSELNO>
            <BASICBUYERNAME>${party}</BASICBUYERNAME>
            <BASICORDERREF>${ref}</BASICORDERREF>
            <ALLINVENTORYENTRIES.LIST>
              <STOCKITEMNAME>Dispatched Goods</STOCKITEMNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <ACTUALQTY>${qtyVal}</ACTUALQTY>
              <BILLEDQTY>${qtyVal}</BILLEDQTY>
              <BATCHALLOCATIONS.LIST>
                <GODOWNNAME>${contra}</GODOWNNAME>
                <BATCHNAME>Primary Batch</BATCHNAME>
                <ACTUALQTY>${qtyVal}</ACTUALQTY>
                <BILLEDQTY>${qtyVal}</BILLEDQTY>
              </BATCHALLOCATIONS.LIST>
            </ALLINVENTORYENTRIES.LIST>
          </VOUCHER>
        </TALLYMESSAGE>`;
      }

      const halfGst = v.gstAmountInr && v.gstAmountInr > 0 ? v.gstAmountInr / 2 : 0;
      const netBase = v.amountInr - halfGst * 2;
      const gstEntries =
        halfGst > 0
          ? `
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${escapeXml(config.cgstLedgerName)}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
              <AMOUNT>-${halfGst.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${escapeXml(config.sgstLedgerName)}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
              <AMOUNT>-${halfGst.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>`
          : '';

      return `        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="${vchType}" ACTION="Create" OBJVIEW="Accounting Voucher View">
            <DATE>${tallyDate}</DATE>
            <VOUCHERTYPENAME>${vchType}</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${vchNo}</VOUCHERNUMBER>
            <REFERENCE>${ref}</REFERENCE>
            <NARRATION>${narration}</NARRATION>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${party}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
              <AMOUNT>-${(halfGst > 0 ? netBase : Number(amount)).toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>${gstEntries}
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${contra}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
              <AMOUNT>${amount}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
          </VOUCHER>
        </TALLYMESSAGE>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${company}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
${nodes}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

export function buildTallyDayBookCsv(vouchers: TallyVoucherPreviewRow[]): string {
  const header = [
    'Voucher No',
    'Date',
    'Voucher Type',
    'Debit / Party Ledger',
    'Credit Ledger / Godown',
    'Amount (INR)',
    'GST (INR)',
    'Reference / Bill / LR No',
    'Vehicle No',
    'Net Weight (kg)',
    'Narration',
  ];
  const lines = [
    header.map(csvCell).join(','),
    ...vouchers.map((v) =>
      [
        v.voucherNumber,
        v.dateIso,
        v.voucherType,
        v.partyLedger,
        v.contraLedger,
        v.amountInr.toFixed(2),
        (v.gstAmountInr ?? 0).toFixed(2),
        v.reference,
        v.vehicleNumber ?? '',
        v.weightKg ?? '',
        v.narration,
      ]
        .map(csvCell)
        .join(',')
    ),
  ];
  return lines.join('\r\n');
}
