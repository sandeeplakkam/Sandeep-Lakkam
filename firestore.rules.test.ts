// Phase 0 Security TDD Specification for Daily Jobs Firestore Rules.
// Verifies that all 12 Dirty Dozen adversarial payloads violate the ruleset invariants.

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated read on workspaceRecords',
    operation: 'get',
    path: 'workspaceRecords/rec_001',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email write attempt',
    operation: 'create',
    path: 'workspaceRecords/rec_002',
    auth: { uid: 'user_a', emailVerified: false },
    payload: {
      ownerId: 'user_a',
      recordType: 'labor_compliance',
      title: 'Test',
      summary: 'Test summary',
      laborLawChecked: true,
      status: 'active',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Identity spoofing ownerId on create',
    operation: 'create',
    path: 'workspaceRecords/rec_003',
    auth: { uid: 'attacker', emailVerified: true },
    payload: {
      ownerId: 'victim',
      recordType: 'calendar_shift',
      title: 'Spoofed shift',
      summary: 'Attempting to write under another UID',
      laborLawChecked: true,
      status: 'active',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow/ghost field injection (isAdmin)',
    operation: 'create',
    path: 'workspaceRecords/rec_004',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      ownerId: 'user_a',
      recordType: 'workspace_note',
      title: 'Note',
      summary: 'Valid summary',
      laborLawChecked: true,
      status: 'active',
      isAdmin: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Oversized title string (>160 chars)',
    operation: 'create',
    path: 'workspaceRecords/rec_005',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      ownerId: 'user_a',
      recordType: 'workspace_note',
      title: 'A'.repeat(250),
      summary: 'Valid summary',
      laborLawChecked: true,
      status: 'active',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Non-HTTPS externalUrl injection',
    operation: 'create',
    path: 'workspaceRecords/rec_006',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      ownerId: 'user_a',
      recordType: 'google_form',
      title: 'Form link',
      summary: 'Summary',
      externalUrl: 'javascript:alert(1)',
      laborLawChecked: true,
      status: 'active',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client-forged createdAt timestamp',
    operation: 'create',
    path: 'workspaceRecords/rec_007',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      ownerId: 'user_a',
      recordType: 'workspace_note',
      title: 'Forged time',
      summary: 'Summary',
      laborLawChecked: true,
      status: 'active',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Malformed path ID poisoning',
    operation: 'create',
    path: 'workspaceRecords/bad$id!!poison',
    auth: { uid: 'user_a', emailVerified: true },
    payload: {
      ownerId: 'user_a',
      recordType: 'workspace_note',
      title: 'Bad ID',
      summary: 'Summary',
      laborLawChecked: true,
      status: 'active',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable ownerId mutation on update',
    operation: 'update',
    path: 'workspaceRecords/rec_001',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { ownerId: 'user_b' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Updating terminal archived record',
    operation: 'update',
    path: 'workspaceRecords/rec_archived',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { status: 'active' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Cross-user read on laborComplianceConsents',
    operation: 'get',
    path: 'laborComplianceConsents/victim_uid',
    auth: { uid: 'attacker_uid', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'List scraping on laborComplianceConsents',
    operation: 'list',
    path: 'laborComplianceConsents',
    auth: { uid: 'attacker_uid', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
];
