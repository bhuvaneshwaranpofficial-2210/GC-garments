import { CustomerRecord } from '../types/order';
import rawCustomers from './initialCustomers.json';

// Rebuilt Master Customer Register from data.zip (Blouse = B, Chudi = C, duplicates preserved in exact order)
// Total: 4467
export const INITIAL_CUSTOMERS: CustomerRecord[] = rawCustomers as CustomerRecord[];
