import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase.ts';
import type { UserRole } from '../types/kaamnear.ts';

export type WorkspaceRecordType =
  | 'calendar_shift'
  | 'google_form'
  | 'labor_compliance'
  | 'workspace_note';

export type WorkspaceRecordStatus = 'active' | 'completed' | 'archived';

export interface FirestoreWorkspaceRecord {
  id: string;
  ownerId: string;
  recordType: WorkspaceRecordType;
  title: string;
  summary: string;
  externalUrl?: string;
  shiftHours?: number;
  laborLawChecked: boolean;
  status: WorkspaceRecordStatus;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface FirestoreLaborConsent {
  ownerId: string;
  version: string;
  acceptedAppTerms: boolean;
  acceptedIndianLaborLaws: boolean;
  acceptedPrivacyAndMaps: boolean;
  confirmedAge18Plus: boolean;
  operatingRole: UserRole;
  updatedAtIso: string;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const HTTPS_URL_REGEX = /^https:\/\/.*$/;

function sanitizeString(input: string, maxLength: number): string {
  return input.trim().slice(0, maxLength);
}

function generateRecordId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `rec_${Date.now()}_${rand}`;
}

function timestampToIso(ts: unknown): string {
  if (ts && typeof (ts as Timestamp).toDate === 'function') {
    return (ts as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

export async function listMyWorkspaceRecords(): Promise<FirestoreWorkspaceRecord[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = 'workspaceRecords';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    const items: FirestoreWorkspaceRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        recordType: (data.recordType as WorkspaceRecordType) || 'workspace_note',
        title: String(data.title || ''),
        summary: String(data.summary || ''),
        externalUrl: typeof data.externalUrl === 'string' && data.externalUrl ? data.externalUrl : undefined,
        shiftHours: typeof data.shiftHours === 'number' ? data.shiftHours : undefined,
        laborLawChecked: Boolean(data.laborLawChecked),
        status: (data.status as WorkspaceRecordStatus) || 'active',
        createdAtIso: timestampToIso(data.createdAt),
        updatedAtIso: timestampToIso(data.updatedAt),
      };
    });
    items.sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createWorkspaceRecord(input: {
  recordType: WorkspaceRecordType;
  title: string;
  summary: string;
  externalUrl?: string;
  shiftHours?: number;
  laborLawChecked: boolean;
}): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Sign in with Google to save cloud records to Firebase Firestore.');
  }

  const recordId = generateRecordId();
  const path = `workspaceRecords/${recordId}`;

  const cleanTitle = sanitizeString(input.title, 160);
  const cleanSummary = sanitizeString(input.summary, 600);
  if (!cleanTitle || !cleanSummary) {
    throw new Error('Title and summary are required.');
  }

  const payload: Record<string, unknown> = {
    ownerId: uid,
    recordType: input.recordType,
    title: cleanTitle,
    summary: cleanSummary,
    laborLawChecked: Boolean(input.laborLawChecked),
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.externalUrl && HTTPS_URL_REGEX.test(input.externalUrl.trim())) {
    payload.externalUrl = sanitizeString(input.externalUrl, 500);
  }
  if (typeof input.shiftHours === 'number' && Number.isFinite(input.shiftHours)) {
    payload.shiftHours = Math.max(0, Math.min(24, Number(input.shiftHours.toFixed(1))));
  }

  try {
    await setDoc(doc(db, 'workspaceRecords', recordId), payload);
    return recordId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWorkspaceRecordStatus(
  recordId: string,
  nextStatus: WorkspaceRecordStatus
): Promise<void> {
  if (!VALID_ID_REGEX.test(recordId)) {
    throw new Error('Invalid Firestore record ID.');
  }
  const path = `workspaceRecords/${recordId}`;
  try {
    await updateDoc(doc(db, 'workspaceRecords', recordId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWorkspaceRecord(recordId: string): Promise<void> {
  if (!VALID_ID_REGEX.test(recordId)) {
    throw new Error('Invalid Firestore record ID.');
  }
  const path = `workspaceRecords/${recordId}`;
  try {
    await deleteDoc(doc(db, 'workspaceRecords', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllMyWorkspaceRecords(): Promise<number> {
  const uid = auth.currentUser?.uid;
  if (!uid) return 0;
  const path = 'workspaceRecords';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    await Promise.all(snap.docs.map((d) => deleteDoc(doc(db, 'workspaceRecords', d.id))));
    return snap.docs.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getMyLaborComplianceConsent(): Promise<FirestoreLaborConsent | null> {
  const uid = auth.currentUser?.uid;
  if (!uid || !VALID_ID_REGEX.test(uid)) return null;
  const path = `laborComplianceConsents/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'laborComplianceConsents', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      ownerId: String(data.ownerId || uid),
      version: String(data.version || ''),
      acceptedAppTerms: Boolean(data.acceptedAppTerms),
      acceptedIndianLaborLaws: Boolean(data.acceptedIndianLaborLaws),
      acceptedPrivacyAndMaps: Boolean(data.acceptedPrivacyAndMaps),
      confirmedAge18Plus: Boolean(data.confirmedAge18Plus),
      operatingRole: data.operatingRole === 'employer' ? 'employer' : 'worker',
      updatedAtIso: timestampToIso(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveMyLaborComplianceConsent(
  version: string,
  operatingRole: UserRole
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !VALID_ID_REGEX.test(uid)) return;
  const path = `laborComplianceConsents/${uid}`;
  const cleanVersion = sanitizeString(version, 64) || '2026-india-labor-laws-v2';

  try {
    const docRef = doc(db, 'laborComplianceConsents', uid);
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      await updateDoc(docRef, {
        version: cleanVersion,
        acceptedAppTerms: true,
        acceptedIndianLaborLaws: true,
        acceptedPrivacyAndMaps: true,
        confirmedAge18Plus: true,
        operatingRole,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ownerId: uid,
        version: cleanVersion,
        acceptedAppTerms: true,
        acceptedIndianLaborLaws: true,
        acceptedPrivacyAndMaps: true,
        confirmedAge18Plus: true,
        operatingRole,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
