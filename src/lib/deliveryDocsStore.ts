import fs from 'node:fs';
import path from 'node:path';
import type {
  DeliveryDocumentRecord,
  DeliveryDocumentStatus,
  DeliveryDocumentType,
} from '../types/kaamnear.ts';

const DELIVERY_DOCS_FILE = path.join('/tmp', 'dailyjobs-delivery-documents.json');

interface DeliveryDocsState {
  nextId: number;
  docs: DeliveryDocumentRecord[];
}

declare global {
  var _dailyJobsDeliveryDocs: DeliveryDocsState | undefined;
}

function loadState(): DeliveryDocsState {
  if (globalThis._dailyJobsDeliveryDocs) {
    return globalThis._dailyJobsDeliveryDocs;
  }
  try {
    if (fs.existsSync(DELIVERY_DOCS_FILE)) {
      const raw = fs.readFileSync(DELIVERY_DOCS_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DeliveryDocsState>;
      const docs = Array.isArray(parsed.docs) ? parsed.docs : [];
      const maxId = docs.reduce((acc, d) => Math.max(acc, Number(d.id) || 0), 0);
      globalThis._dailyJobsDeliveryDocs = {
        nextId: Math.max(Number(parsed.nextId) || 1, maxId + 1),
        docs,
      };
      return globalThis._dailyJobsDeliveryDocs;
    }
  } catch {
    // Fall back to empty state
  }
  globalThis._dailyJobsDeliveryDocs = { nextId: 1, docs: [] };
  return globalThis._dailyJobsDeliveryDocs;
}

function persistState(state: DeliveryDocsState): void {
  try {
    const tmpPath = `${DELIVERY_DOCS_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state), 'utf8');
    fs.renameSync(tmpPath, DELIVERY_DOCS_FILE);
  } catch (err) {
    console.warn('Could not persist delivery documents store:', err);
  }
}

export function listDeliveryDocuments(filter?: {
  viewerUid?: string;
  isAdmin?: boolean;
  shiftId?: number;
  assignmentId?: number;
  docType?: DeliveryDocumentType;
}): DeliveryDocumentRecord[] {
  const state = loadState();
  return state.docs
    .filter((doc) => {
      if (filter?.shiftId && doc.shiftId !== filter.shiftId) return false;
      if (filter?.assignmentId && doc.assignmentId !== filter.assignmentId) return false;
      if (filter?.docType && doc.docType !== filter.docType) return false;
      if (filter?.isAdmin) return true;
      if (!filter?.viewerUid) return true;
      return (
        doc.uploadedByUid === filter.viewerUid ||
        doc.employerUid === filter.viewerUid ||
        doc.employerUid === null
      );
    })
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export interface CreateDeliveryDocumentInput {
  shiftId?: number | null;
  assignmentId?: number | null;
  microSlotId?: number | null;
  uploadedByUid: string;
  uploadedByName: string;
  uploadedByRole: 'worker' | 'employer';
  employerUid?: string | null;
  docType: DeliveryDocumentType;
  docNumber: string;
  partyName: string;
  vehicleNumber?: string;
  lrNumber?: string;
  productDescription?: string;
  godownName?: string;
  billingRef?: string;
  deliveryLocation?: string;
  deliveryDate?: string;
  grossWeightKg?: number | null;
  tareWeightKg?: number | null;
  netWeightKg?: number | null;
  weighbridgeName?: string;
  receiverName?: string;
  receiverPhone?: string;
  remarks?: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  dataUrl: string;
}

const ALLOWED_DOC_TYPES: readonly DeliveryDocumentType[] = [
  'transit_dc',
  'received_copy',
  'weighment_slip',
];

const ALLOWED_MIME_PREFIXES = ['image/', 'application/pdf'];

export function createDeliveryDocument(
  input: CreateDeliveryDocumentInput
): { ok: true; document: DeliveryDocumentRecord } | { ok: false; error: string } {
  if (!ALLOWED_DOC_TYPES.includes(input.docType)) {
    return {
      ok: false,
      error: 'Invalid document type. Choose Transit DC, Received Copy, or Weighment Slip.',
    };
  }
  const normalizedMime = (input.mimeType || '').split(';')[0].trim().toLowerCase();
  if (!ALLOWED_MIME_PREFIXES.some((prefix) => normalizedMime.startsWith(prefix))) {
    return {
      ok: false,
      error: 'Only clear photos (JPG, PNG, WebP) or PDF files are supported for delivery documents.',
    };
  }
  if (!input.dataUrl.startsWith('data:') || input.dataUrl.length > 12_000_000) {
    return {
      ok: false,
      error: 'File payload is invalid or exceeds the 8 MB upload limit.',
    };
  }
  const cleanDocNo = input.docNumber.trim().slice(0, 80);
  if (!cleanDocNo) {
    return { ok: false, error: 'Please enter the document / slip number.' };
  }

  const gross =
    typeof input.grossWeightKg === 'number' && Number.isFinite(input.grossWeightKg) && input.grossWeightKg >= 0
      ? Math.round(input.grossWeightKg * 100) / 100
      : null;
  const tare =
    typeof input.tareWeightKg === 'number' && Number.isFinite(input.tareWeightKg) && input.tareWeightKg >= 0
      ? Math.round(input.tareWeightKg * 100) / 100
      : null;
  const computedNet =
    gross !== null && tare !== null && gross >= tare
      ? Math.round((gross - tare) * 100) / 100
      : null;
  const net =
    typeof input.netWeightKg === 'number' && Number.isFinite(input.netWeightKg) && input.netWeightKg >= 0
      ? Math.round(input.netWeightKg * 100) / 100
      : computedNet;

  const state = loadState();
  const record: DeliveryDocumentRecord = {
    id: state.nextId++,
    shiftId: input.shiftId ?? null,
    assignmentId: input.assignmentId ?? null,
    microSlotId: input.microSlotId ?? null,
    uploadedByUid: input.uploadedByUid,
    uploadedByName: input.uploadedByName.trim().slice(0, 100) || 'Daily Jobs Member',
    uploadedByRole: input.uploadedByRole,
    employerUid: input.employerUid ?? null,
    docType: input.docType,
    docNumber: cleanDocNo,
    partyName: (input.partyName || '').trim().slice(0, 140),
    vehicleNumber: (input.vehicleNumber || '').trim().toUpperCase().slice(0, 32),
    lrNumber: (input.lrNumber || '').trim().slice(0, 64),
    productDescription: (input.productDescription || '').trim().slice(0, 200),
    godownName: (input.godownName || 'Main Location').trim().slice(0, 100) || 'Main Location',
    billingRef: (input.billingRef || '').trim().slice(0, 64),
    deliveryLocation: (input.deliveryLocation || '').trim().slice(0, 180),
    deliveryDate:
      (input.deliveryDate || '').trim().slice(0, 20) || new Date().toISOString().slice(0, 10),
    grossWeightKg: gross,
    tareWeightKg: tare,
    netWeightKg: net,
    weighbridgeName: (input.weighbridgeName || '').trim().slice(0, 120),
    receiverName: (input.receiverName || '').trim().slice(0, 100),
    receiverPhone: (input.receiverPhone || '').trim().slice(0, 24),
    remarks: (input.remarks || '').trim().slice(0, 400),
    fileName: (input.fileName || 'delivery-document').trim().slice(0, 140),
    mimeType: normalizedMime,
    fileSizeBytes: Number(input.fileSizeBytes) || Math.round((input.dataUrl.length * 3) / 4),
    dataUrl: input.dataUrl,
    status: 'uploaded',
    verifiedBy: null,
    verifiedAt: null,
    createdAt: new Date().toISOString(),
  };

  state.docs.unshift(record);
  // Cap retained in-memory records to protect container memory
  if (state.docs.length > 250) {
    state.docs = state.docs.slice(0, 250);
  }
  persistState(state);
  return { ok: true, document: record };
}

export function updateDeliveryDocumentStatus(
  id: number,
  status: DeliveryDocumentStatus,
  reviewerName: string,
  remarks?: string
): { ok: true; document: DeliveryDocumentRecord } | { ok: false; error: string } {
  if (!['uploaded', 'verified', 'flagged'].includes(status)) {
    return { ok: false, error: 'Invalid status.' };
  }
  const state = loadState();
  const doc = state.docs.find((d) => d.id === id);
  if (!doc) return { ok: false, error: 'Delivery document not found.' };
  doc.status = status;
  if (status === 'verified') {
    doc.verifiedBy = reviewerName.trim().slice(0, 100) || 'Reviewer';
    doc.verifiedAt = new Date().toISOString();
  } else {
    doc.verifiedBy = null;
    doc.verifiedAt = null;
  }
  if (typeof remarks === 'string' && remarks.trim()) {
    doc.remarks = remarks.trim().slice(0, 400);
  }
  persistState(state);
  return { ok: true, document: doc };
}

export function deleteDeliveryDocument(
  id: number,
  requesterUid: string,
  isAdmin = false
): boolean {
  const state = loadState();
  const idx = state.docs.findIndex((d) => d.id === id);
  if (idx === -1) return false;
  const target = state.docs[idx];
  if (!isAdmin && target.uploadedByUid !== requesterUid && target.employerUid !== requesterUid) {
    return false;
  }
  state.docs.splice(idx, 1);
  persistState(state);
  return true;
}
