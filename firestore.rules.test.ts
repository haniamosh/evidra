/**
 * Phase 0 Payload-First Security TDD — Dirty Dozen Verification Suite
 * Intended for execution with @firebase/rules-unit-testing against Firestore Emulator.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  actor: 'non_member' | 'unverified_spoof' | 'researcher_a' | 'researcher_b';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Self-Assigned PI Escalation',
    actor: 'non_member',
    operation: 'create',
    path: 'researchers/uid_attacker',
    payload: {
      uid: 'uid_attacker',
      displayName: 'Attacker',
      contactEmail: 'attacker@example.com',
      role: 'pi',
      status: 'approved',
      inviteId: '',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Admin Spoof',
    actor: 'unverified_spoof',
    operation: 'update',
    path: 'study_config/default',
    payload: { cgiCutoff: 3 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unapproved User Clinical Scrape',
    actor: 'non_member',
    operation: 'list',
    path: 'participants',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on Participant',
    actor: 'researcher_a',
    operation: 'create',
    path: 'participants/rec_shadow_01',
    payload: {
      id: 'rec_shadow_01',
      study_id: 'bd-control-jordan',
      pt_id: 'JUH-999',
      isVerified: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'PII Street Address Injected Into Clinical Record',
    actor: 'researcher_a',
    operation: 'create',
    path: 'participants/rec_pii_leak',
    payload: {
      id: 'rec_pii_leak',
      study_id: 'bd-control-jordan',
      pt_id: 'JUH-998',
      pii_address: '123 Amman St',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Cross-Researcher PII Read',
    actor: 'researcher_b',
    operation: 'get',
    path: 'participants/rec_owned_by_a/private_pii/address',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Terminal State Tampering (Completed Record)',
    actor: 'researcher_a',
    operation: 'update',
    path: 'participants/rec_completed_01',
    payload: { status: 'draft' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Creator Identity Spoofing',
    actor: 'researcher_a',
    operation: 'create',
    path: 'participants/rec_spoof_01',
    payload: {
      id: 'rec_spoof_01',
      createdBy: 'uid_researcher_b',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client Timestamp Backdating on STROBE Log',
    actor: 'researcher_a',
    operation: 'create',
    path: 'strobe_logs/st_backdate_01',
    payload: {
      id: 'st_backdate_01',
      study_id: 'bd-control-jordan',
      site_code: 'JUH',
      interviewer: 'Dr. Test',
      outcome: 'consented',
      loggedBy: 'uid_researcher_a',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Resource Poisoning (Oversized ID)',
    actor: 'researcher_a',
    operation: 'create',
    path: `participants/${'A'.repeat(200)}`,
    payload: { id: 'A'.repeat(200) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Array Type Poisoning in Clinical Meds List',
    actor: 'researcher_a',
    operation: 'update',
    path: 'participants/rec_draft_01',
    payload: { clinical: { meds_list: [12345] } },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'STROBE Audit Log Tampering',
    actor: 'researcher_a',
    operation: 'delete',
    path: 'strobe_logs/st_valid_01',
    expected: 'PERMISSION_DENIED',
  },
];
