/**
 * Security Rules Verification Suite — Dirty Dozen Adversarial Payloads
 * Designed for execution against the Firebase Emulator Suite (`@firebase/rules-unit-testing`).
 * Each case documents a specific invariant enforced by `firestore.rules`.
 */

export interface AdversarialTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'Unverified Email Write',
    operation: 'create',
    path: 'characters/char_1',
    auth: { uid: 'userA', email_verified: false },
    payload: { ownerId: 'userA', name: '星瀾' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Identity Spoofing on Character Create',
    operation: 'create',
    path: 'characters/char_2',
    auth: { uid: 'attacker', email_verified: true },
    payload: { ownerId: 'victim', name: '偽造角色' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Shadow Field Injection on Character Create',
    operation: 'create',
    path: 'characters/char_3',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', name: '星瀾', isFeatured: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Oversized String Resource Poisoning',
    operation: 'create',
    path: 'characters/char_4',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', name: '長'.repeat(200) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: 'characters/char_5',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', createdAt: new Date('2020-01-01T00:00:00Z') },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Cross-User PII Profile Read',
    operation: 'get',
    path: 'users/userA',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Unscoped Collection List Scraping',
    operation: 'list',
    path: 'characters',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Immutable Field Tampering on Update',
    operation: 'update',
    path: 'characters/char_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Value Poisoning on Conversation Update',
    operation: 'update',
    path: 'conversations/conv_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { sceneMood: 'invalid_mode', messageCount: 'nan' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Cross-Owner Message Injection',
    operation: 'create',
    path: 'conversations/conv_owned_by_A/messages/msg_1',
    auth: { uid: 'userB', email_verified: true },
    payload: { ownerId: 'userB', role: 'user', content: 'spoof' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Immutable Message Tampering',
    operation: 'update',
    path: 'conversations/conv_1/messages/msg_1',
    auth: { uid: 'userA', email_verified: true },
    payload: { content: 'edited history' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Document ID Poisoning',
    operation: 'create',
    path: 'characters/invalid$id!bad',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userA', name: '惡意ID' },
    expected: 'PERMISSION_DENIED',
  },
];
