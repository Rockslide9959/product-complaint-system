// @vitest-environment node
//
// Automated tests for firestore.rules, run against the real Firestore
// emulator (not mocked) via @firebase/rules-unit-testing. This is the only
// reliable way to test security rules — the syntax can be valid while the
// logic is wrong, and the only way to know for sure is to actually attempt
// the read/write and check whether it was allowed or denied.
//
// Requires the Firestore + Auth emulators. Run via `npm run test:rules`,
// which starts and tears down its own emulator instance automatically —
// no manually-running emulator required.
import { afterAll, afterEach, beforeAll, describe, it } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore'

const PROJECT_ID = 'demo-complaint-form-rules-test'

let testEnv: RulesTestEnvironment

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  })
})

afterEach(async () => {
  await testEnv.clearFirestore()
})

afterAll(async () => {
  await testEnv.cleanup()
})

function anonymousCustomer(uid: string) {
  return testEnv.authenticatedContext(uid, {
    firebase: { sign_in_provider: 'anonymous', identities: {} },
  })
}

function staffSession(uid: string) {
  return testEnv.authenticatedContext(uid, {
    firebase: {
      sign_in_provider: 'password',
      identities: { email: [`${uid}@example.com`] },
    },
  })
}

function signedOut() {
  return testEnv.unauthenticatedContext()
}

function validComplaintPayload(
  customerUid: string,
  overrides: Record<string, unknown> = {},
) {
  return {
    referenceNumber: 'PCR-2026-ABCDEFGHIJKLMN',
    customerUid,
    customer: {
      name: 'Jane Customer',
      email: 'jane@example.com',
      phone: '555-0100',
      preferredContactMethod: 'email',
    },
    product: {
      productName: 'Widget',
      skuOrModelNumber: 'W-1',
      dateOfPurchase: '2026-01-01',
    },
    complaint: {
      summary: 'A sufficiently long complaint summary for rules testing purposes.',
      category: 'product_defect',
      dateIssueDiscovered: '2026-01-02',
      productStillUsable: true,
      injuryOccurred: false,
      evidenceLinks: [],
    },
    status: 'new',
    priority: 'normal',
    internalAssessment: {},
    factoryResponse: {},
    resolution: {},
    attachments: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    submittedAt: serverTimestamp(),
    ...overrides,
  }
}

async function seedComplaint(id: string, overrides: Record<string, unknown> = {}) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(
      doc(context.firestore(), 'complaints', id),
      validComplaintPayload('seed-customer-uid', overrides),
    )
  })
}

function validAttachment(
  complaintId: string,
  customerUid: string,
  overrides: Record<string, unknown> = {},
) {
  return {
    originalFileName: 'photo.jpg',
    storageObjectKey: `complaints/${complaintId}/11111111-1111-1111-1111-111111111111.jpg`,
    contentType: 'image/jpeg',
    fileSizeBytes: 1000,
    // A concrete Timestamp, not serverTimestamp() — Firestore does not
    // support the serverTimestamp() sentinel nested inside an array
    // element, which is exactly how real attachment metadata is built
    // (see uploadAttachments.ts).
    uploadedAtUtc: Timestamp.now(),
    uploadedByUserId: customerUid,
    ...overrides,
  }
}

async function seedStaffUser(uid: string, overrides: Record<string, unknown> = {}) {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'staffUsers', uid), {
      email: `${uid}@example.com`,
      displayName: 'Staff Person',
      role: 'staff',
      active: true,
      createdAt: serverTimestamp(),
      ...overrides,
    })
  })
}

describe('complaint creation — anonymous customers', () => {
  it('allows an anonymous customer to create a valid complaint for themselves', async () => {
    const ctx = anonymousCustomer('customer-1')
    await assertSucceeds(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('customer-1'),
      ),
    )
  })

  it('rejects create when customerUid does not match the authenticated uid', async () => {
    const ctx = anonymousCustomer('customer-1')
    await assertFails(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('someone-else'),
      ),
    )
  })

  it('allows a valid province in customer.region', async () => {
    const ctx = anonymousCustomer('customer-1')
    await assertSucceeds(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('customer-1', {
          customer: {
            name: 'Jane Customer',
            email: 'jane@example.com',
            phone: '555-0100',
            preferredContactMethod: 'email',
            region: 'western_cape',
          },
        }),
      ),
    )
  })

  it('rejects create with an unrecognised customer.region', async () => {
    const ctx = anonymousCustomer('customer-1')
    await assertFails(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('customer-1', {
          customer: {
            name: 'Jane Customer',
            email: 'jane@example.com',
            phone: '555-0100',
            preferredContactMethod: 'email',
            region: 'atlantis',
          },
        }),
      ),
    )
  })

  it('rejects create with a forged status', async () => {
    const ctx = anonymousCustomer('customer-1')
    await assertFails(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('customer-1', { status: 'resolved' }),
      ),
    )
  })

  it('rejects create with a forged priority', async () => {
    const ctx = anonymousCustomer('customer-1')
    await assertFails(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('customer-1', { priority: 'urgent' }),
      ),
    )
  })

  it('rejects create with a non-empty internalAssessment', async () => {
    const ctx = anonymousCustomer('customer-1')
    await assertFails(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('customer-1', {
          internalAssessment: { internalNotes: 'sneaking this in' },
        }),
      ),
    )
  })

  it('rejects create with a non-empty factoryResponse', async () => {
    const ctx = anonymousCustomer('customer-1')
    await assertFails(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('customer-1', {
          factoryResponse: { factoryName: 'Fake Factory' },
        }),
      ),
    )
  })

  it('rejects create with a malformed reference number', async () => {
    const ctx = anonymousCustomer('customer-1')
    await assertFails(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('customer-1', { referenceNumber: 'NOT-A-REFERENCE' }),
      ),
    )
  })

  it('rejects create with an extra, unexpected top-level field', async () => {
    const ctx = anonymousCustomer('customer-1')
    await assertFails(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('customer-1', { assignedToMe: true }),
      ),
    )
  })

  it('rejects create from a non-anonymous session (staff should never create complaints)', async () => {
    const ctx = staffSession('staff-1')
    await assertFails(
      setDoc(doc(ctx.firestore(), 'complaints', 'c1'), validComplaintPayload('staff-1')),
    )
  })

  it('rejects create from a fully unauthenticated request', async () => {
    const ctx = signedOut()
    await assertFails(
      setDoc(doc(ctx.firestore(), 'complaints', 'c1'), validComplaintPayload('anyone')),
    )
  })
})

describe('complaint creation — attachments', () => {
  it('accepts a create with a valid single attachment', async () => {
    const ctx = anonymousCustomer('customer-1')
    await assertSucceeds(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('customer-1', {
          attachments: [validAttachment('c1', 'customer-1')],
        }),
      ),
    )
  })

  it('accepts a create with an empty attachments array (no files selected)', async () => {
    const ctx = anonymousCustomer('customer-1')
    await assertSucceeds(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('customer-1', { attachments: [] }),
      ),
    )
  })

  it('accepts the maximum of 5 attachments at exactly 10 MB each (50 MB combined, at the boundary)', async () => {
    const ctx = anonymousCustomer('customer-1')
    const fiveTenMbFiles = Array.from({ length: 5 }, () =>
      validAttachment('c1', 'customer-1', { fileSizeBytes: 10 * 1024 * 1024 }),
    )
    await assertSucceeds(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('customer-1', { attachments: fiveTenMbFiles }),
      ),
    )
  })

  it('rejects a single attachment over the 10 MB per-file limit', async () => {
    const ctx = anonymousCustomer('customer-1')
    await assertFails(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('customer-1', {
          attachments: [
            validAttachment('c1', 'customer-1', { fileSizeBytes: 10 * 1024 * 1024 + 1 }),
          ],
        }),
      ),
    )
  })

  // There is deliberately no "combined size > 50MB with several
  // individually-under-10MB files" rules test: with the count capped at 5
  // and each file capped at 10MB, that combination is mathematically
  // impossible to construct (5 * 10MB == 50MB exactly) — see the comment
  // above validAttachment() in firestore.rules for why the rules prove the
  // combined limit this way instead of summing. The "combined too large"
  // *user-facing* scenario is covered client-side instead, in
  // src/lib/attachments/validation.test.ts.

  it('rejects more than 5 attachments, even though each individually fits the per-file limit', async () => {
    const ctx = anonymousCustomer('customer-1')
    const sixFiles = Array.from({ length: 6 }, () =>
      validAttachment('c1', 'customer-1', { fileSizeBytes: 1000 }),
    )
    await assertFails(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('customer-1', { attachments: sixFiles }),
      ),
    )
  })

  it('rejects a storage key pointing at a different complaint (cross-complaint / path traversal attempt)', async () => {
    const ctx = anonymousCustomer('customer-1')
    await assertFails(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('customer-1', {
          attachments: [validAttachment('some-other-complaint-id', 'customer-1')],
        }),
      ),
    )
  })

  // There is deliberately no rules-level "rejects an unsupported content
  // type" test: content-type enforcement was cut from validAttachment() to
  // stay under Firestore's real per-request expression budget (see the
  // comment above validAttachment() in firestore.rules) and lives entirely
  // in the Neon Function's upload path instead — covered by
  // neon-backend/functions/attachments.test.ts ("rejects an unsupported
  // content type") and src/lib/attachments/validation.test.ts.

  it('rejects an attachment claiming a different uploader than the authenticated customer', async () => {
    const ctx = anonymousCustomer('customer-1')
    await assertFails(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('customer-1', {
          attachments: [validAttachment('c1', 'someone-else')],
        }),
      ),
    )
  })

  it('rejects an attachment missing a required field', async () => {
    const ctx = anonymousCustomer('customer-1')
    const incomplete = validAttachment('c1', 'customer-1') as Record<string, unknown>
    delete incomplete['contentType']
    await assertFails(
      setDoc(
        doc(ctx.firestore(), 'complaints', 'c1'),
        validComplaintPayload('customer-1', { attachments: [incomplete] }),
      ),
    )
  })
})

describe('complaint updates — staff cannot touch attachments', () => {
  it('rejects a staff update that tries to add attachments after creation', async () => {
    await seedComplaint('c1')
    await seedStaffUser('staff-1')
    const ctx = staffSession('staff-1')
    await assertFails(
      updateDoc(doc(ctx.firestore(), 'complaints', 'c1'), {
        attachments: [validAttachment('c1', 'seed-customer-uid')],
        updatedAt: serverTimestamp(),
      }),
    )
  })
})

describe('complaint reads and writes — anonymous customers', () => {
  it('rejects list', async () => {
    await seedComplaint('c1')
    const ctx = anonymousCustomer('customer-1')
    await assertFails(getDocs(collection(ctx.firestore(), 'complaints')))
  })

  it('rejects get, even for their own complaint', async () => {
    await seedComplaint('c1', { customerUid: 'customer-1' })
    const ctx = anonymousCustomer('customer-1')
    await assertFails(getDoc(doc(ctx.firestore(), 'complaints', 'c1')))
  })

  it('rejects update', async () => {
    await seedComplaint('c1', { customerUid: 'customer-1' })
    const ctx = anonymousCustomer('customer-1')
    await assertFails(
      updateDoc(doc(ctx.firestore(), 'complaints', 'c1'), { status: 'closed' }),
    )
  })

  it('rejects delete', async () => {
    await seedComplaint('c1', { customerUid: 'customer-1' })
    const ctx = anonymousCustomer('customer-1')
    await assertFails(deleteDoc(doc(ctx.firestore(), 'complaints', 'c1')))
  })
})

describe('complaint reads — staff', () => {
  it('rejects an authenticated non-staff user (no staffUsers doc)', async () => {
    await seedComplaint('c1')
    const ctx = staffSession('random-person')
    await assertFails(getDoc(doc(ctx.firestore(), 'complaints', 'c1')))
  })

  it('rejects an inactive staff user', async () => {
    await seedComplaint('c1')
    await seedStaffUser('staff-1', { active: false })
    const ctx = staffSession('staff-1')
    await assertFails(getDoc(doc(ctx.firestore(), 'complaints', 'c1')))
  })

  it('allows an active staff member to get a complaint', async () => {
    await seedComplaint('c1')
    await seedStaffUser('staff-1')
    const ctx = staffSession('staff-1')
    await assertSucceeds(getDoc(doc(ctx.firestore(), 'complaints', 'c1')))
  })

  it('allows an active staff member to list complaints', async () => {
    await seedComplaint('c1')
    await seedStaffUser('staff-1')
    const ctx = staffSession('staff-1')
    await assertSucceeds(getDocs(collection(ctx.firestore(), 'complaints')))
  })
})

describe('complaint updates — staff', () => {
  it('allows an active staff member to update status, priority and internalAssessment together', async () => {
    await seedComplaint('c1')
    await seedStaffUser('staff-1')
    const ctx = staffSession('staff-1')
    await assertSucceeds(
      updateDoc(doc(ctx.firestore(), 'complaints', 'c1'), {
        status: 'in_progress',
        priority: 'high',
        internalAssessment: { internalNotes: 'Investigating' },
        updatedAt: serverTimestamp(),
      }),
    )
  })

  it('allows updating only factoryResponse on its own', async () => {
    await seedComplaint('c1')
    await seedStaffUser('staff-1')
    const ctx = staffSession('staff-1')
    await assertSucceeds(
      updateDoc(doc(ctx.firestore(), 'complaints', 'c1'), {
        factoryResponse: { factoryName: 'Acme Mfg' },
        updatedAt: serverTimestamp(),
      }),
    )
  })

  it('rejects a staff update that touches the customer-submitted fields', async () => {
    await seedComplaint('c1')
    await seedStaffUser('staff-1')
    const ctx = staffSession('staff-1')
    await assertFails(
      updateDoc(doc(ctx.firestore(), 'complaints', 'c1'), {
        customer: {
          name: 'Hacked Name',
          email: 'hacked@example.com',
          phone: '000',
          preferredContactMethod: 'email',
        },
      }),
    )
  })

  it('rejects a staff update with an invalid status value', async () => {
    await seedComplaint('c1')
    await seedStaffUser('staff-1')
    const ctx = staffSession('staff-1')
    await assertFails(
      updateDoc(doc(ctx.firestore(), 'complaints', 'c1'), { status: 'made_up_status' }),
    )
  })

  it('rejects delete, even for an active staff member', async () => {
    await seedComplaint('c1')
    await seedStaffUser('staff-1')
    const ctx = staffSession('staff-1')
    await assertFails(deleteDoc(doc(ctx.firestore(), 'complaints', 'c1')))
  })
})

describe('complaint updates — completion flag', () => {
  it('allows an active staff member to mark a complaint complete', async () => {
    await seedComplaint('c1')
    await seedStaffUser('staff-1')
    const ctx = staffSession('staff-1')
    await assertSucceeds(
      updateDoc(doc(ctx.firestore(), 'complaints', 'c1'), {
        completed: true,
        completedAt: serverTimestamp(),
        completedByName: 'Staff Person',
        updatedAt: serverTimestamp(),
      }),
    )
  })

  it('allows an active staff member to reopen a completed complaint', async () => {
    await seedComplaint('c1', {
      completed: true,
      completedAt: Timestamp.now(),
      completedByName: 'Staff Person',
    })
    await seedStaffUser('staff-1')
    const ctx = staffSession('staff-1')
    await assertSucceeds(
      updateDoc(doc(ctx.firestore(), 'complaints', 'c1'), {
        completed: false,
        completedAt: deleteField(),
        completedByName: deleteField(),
        updatedAt: serverTimestamp(),
      }),
    )
  })

  it('rejects a completedAt that is not the server timestamp', async () => {
    await seedComplaint('c1')
    await seedStaffUser('staff-1')
    const ctx = staffSession('staff-1')
    await assertFails(
      updateDoc(doc(ctx.firestore(), 'complaints', 'c1'), {
        completed: true,
        completedAt: Timestamp.fromDate(new Date('2020-01-01')),
        updatedAt: serverTimestamp(),
      }),
    )
  })

  it('rejects a non-boolean completed value', async () => {
    await seedComplaint('c1')
    await seedStaffUser('staff-1')
    const ctx = staffSession('staff-1')
    await assertFails(
      updateDoc(doc(ctx.firestore(), 'complaints', 'c1'), {
        completed: 'yes',
        updatedAt: serverTimestamp(),
      }),
    )
  })

  it('still allows an unrelated internal-management edit on an already-completed complaint', async () => {
    await seedComplaint('c1', {
      completed: true,
      completedAt: Timestamp.now(),
      completedByName: 'Staff Person',
    })
    await seedStaffUser('staff-1')
    const ctx = staffSession('staff-1')
    await assertSucceeds(
      updateDoc(doc(ctx.firestore(), 'complaints', 'c1'), {
        internalAssessment: { internalNotes: 'Follow-up note after completion' },
        updatedAt: serverTimestamp(),
      }),
    )
  })
})

describe('history subcollection', () => {
  it('allows an active staff member to log a history event', async () => {
    await seedComplaint('c1')
    await seedStaffUser('staff-1')
    const ctx = staffSession('staff-1')
    await assertSucceeds(
      setDoc(doc(collection(ctx.firestore(), 'complaints', 'c1', 'history')), {
        type: 'status_changed',
        description: 'Status changed from New to In Progress',
        timestamp: serverTimestamp(),
        staffUid: 'staff-1',
        staffDisplayName: 'Staff Person',
      }),
    )
  })

  it('rejects an anonymous customer writing a history event', async () => {
    await seedComplaint('c1', { customerUid: 'customer-1' })
    const ctx = anonymousCustomer('customer-1')
    await assertFails(
      setDoc(doc(collection(ctx.firestore(), 'complaints', 'c1', 'history')), {
        type: 'resolution_added',
        description: 'Fake event',
        timestamp: serverTimestamp(),
      }),
    )
  })

  it('rejects a history event where staffUid does not match the author', async () => {
    await seedComplaint('c1')
    await seedStaffUser('staff-1')
    const ctx = staffSession('staff-1')
    await assertFails(
      setDoc(doc(collection(ctx.firestore(), 'complaints', 'c1', 'history')), {
        type: 'status_changed',
        description: 'Impersonating someone else',
        timestamp: serverTimestamp(),
        staffUid: 'a-different-staff-member',
      }),
    )
  })

  it('rejects staff reading history without being active', async () => {
    await seedComplaint('c1')
    await seedStaffUser('staff-1', { active: false })
    const ctx = staffSession('staff-1')
    await assertFails(getDocs(collection(ctx.firestore(), 'complaints', 'c1', 'history')))
  })
})

describe('staffUsers collection', () => {
  it('allows a signed-in staff member to read their own record', async () => {
    await seedStaffUser('staff-1')
    const ctx = staffSession('staff-1')
    await assertSucceeds(getDoc(doc(ctx.firestore(), 'staffUsers', 'staff-1')))
  })

  it('rejects a non-admin staff member reading someone else’s record', async () => {
    await seedStaffUser('staff-1', { role: 'staff' })
    await seedStaffUser('staff-2', { role: 'staff' })
    const ctx = staffSession('staff-1')
    await assertFails(getDoc(doc(ctx.firestore(), 'staffUsers', 'staff-2')))
  })

  it('allows an admin to read any staffUsers record', async () => {
    await seedStaffUser('admin-1', { role: 'admin' })
    await seedStaffUser('staff-2', { role: 'staff' })
    const ctx = staffSession('admin-1')
    await assertSucceeds(getDoc(doc(ctx.firestore(), 'staffUsers', 'staff-2')))
  })

  it('allows an admin to list all staffUsers records', async () => {
    await seedStaffUser('admin-1', { role: 'admin' })
    const ctx = staffSession('admin-1')
    await assertSucceeds(getDocs(collection(ctx.firestore(), 'staffUsers')))
  })

  it('rejects a non-admin staff member creating a staffUsers record', async () => {
    await seedStaffUser('staff-1', { role: 'staff' })
    const ctx = staffSession('staff-1')
    await assertFails(
      setDoc(doc(ctx.firestore(), 'staffUsers', 'new-person'), {
        email: 'new@example.com',
        displayName: 'New Person',
        role: 'staff',
        active: true,
        createdAt: serverTimestamp(),
      }),
    )
  })

  it('rejects an anonymous customer creating a staffUsers record', async () => {
    const ctx = anonymousCustomer('customer-1')
    await assertFails(
      setDoc(doc(ctx.firestore(), 'staffUsers', 'customer-1'), {
        email: 'customer@example.com',
        displayName: 'Sneaky Customer',
        role: 'admin',
        active: true,
        createdAt: serverTimestamp(),
      }),
    )
  })

  it('allows an admin to create a new staffUsers record', async () => {
    await seedStaffUser('admin-1', { role: 'admin' })
    const ctx = staffSession('admin-1')
    await assertSucceeds(
      setDoc(doc(ctx.firestore(), 'staffUsers', 'new-person'), {
        email: 'new@example.com',
        displayName: 'New Person',
        role: 'staff',
        active: true,
        createdAt: serverTimestamp(),
      }),
    )
  })

  it('allows an admin to deactivate a staff member', async () => {
    await seedStaffUser('admin-1', { role: 'admin' })
    await seedStaffUser('staff-2', { role: 'staff', active: true })
    const ctx = staffSession('admin-1')
    await assertSucceeds(
      updateDoc(doc(ctx.firestore(), 'staffUsers', 'staff-2'), { active: false }),
    )
  })

  it('rejects deleting a staffUsers record, even as admin', async () => {
    await seedStaffUser('admin-1', { role: 'admin' })
    await seedStaffUser('staff-2')
    const ctx = staffSession('admin-1')
    await assertFails(deleteDoc(doc(ctx.firestore(), 'staffUsers', 'staff-2')))
  })
})
