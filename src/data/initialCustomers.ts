import { CustomerRecord } from '../types/order';

// SECURITY (Stage 02 F-02): Customer PII must NEVER be bundled into frontend JavaScript.
// MongoDB Atlas (/api/customers) is the single authoritative source of customer records.
// For server-side reconciliation/import, use scripts/importInitialCustomersToMongo.ts.
export const INITIAL_CUSTOMERS: CustomerRecord[] = [];
