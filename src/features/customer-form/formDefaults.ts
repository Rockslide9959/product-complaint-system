import type { DefaultValues } from 'react-hook-form'
import type { ComplaintSubmission } from '@/schemas/complaint.schema'

// Fields the customer must actively choose (contact method, category, the
// still-usable/injury questions) are left unset rather than pre-selected,
// so nothing is answered on the customer's behalf and validation correctly
// requires an explicit choice.
export const complaintFormDefaults: DefaultValues<ComplaintSubmission> = {
  customer: {
    name: '',
    email: '',
    phone: '',
    companyName: '',
    location: '',
    region: '',
  },
  product: {
    productName: '',
    skuOrModelNumber: '',
    batchLotSerialNumber: '',
    dateOfPurchase: '',
    invoiceNumber: '',
    storeOrLocation: '',
  },
  complaint: {
    summary: '',
    dateIssueDiscovered: '',
    quantityAffected: '',
    injuryExplanation: '',
    evidenceLinks: [],
  },
  consentConfirmed: false,
}
