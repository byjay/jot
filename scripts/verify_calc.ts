import { calculateUnpaidStatus } from '../services/analysisService';
import { Transaction } from '../types';

const mockTransactions: Transaction[] = [
    // Suppose Member "김봉철" paid nothing in the ledger.
    // Migration baseline is Feb 2026.
    // Today is March 2026.
];

console.log("--- Verifying Unpaid Status (Mock Date: March 2026) ---");
const results = calculateUnpaidStatus(mockTransactions);

results.forEach(res => {
    console.log(`Member: ${res.name}, Shortage: ${res.shortage}, Label: ${res.labels}`);
});

if (results.some(r => r.shortage > 30000)) {
    console.error("FAIL: Some members have more than 1 month unpaid. Check migrationYear/Month.");
} else {
    console.log("PASS: Unpaid status looks correct (only 1 month or less).");
}
