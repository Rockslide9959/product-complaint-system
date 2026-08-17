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
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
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
