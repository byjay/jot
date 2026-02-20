// Manual calculation trace

// Transaction data for key members (from constants.ts)
const KWAK_PAYMENTS = [
  { date: '26.01.20', amount: 20000 },
  { date: '25.12.21', amount: 20000 },
  { date: '25.10.21', amount: 20000 },
  { date: '25.10.20', amount: 20000 },
  { date: '25.09.19', amount: 20000 },
  { date: '25.08.20', amount: 20000 },
  { date: '25.07.18', amount: 20000 },
  { date: '25.06.21', amount: 20000 },
  { date: '25.05.20', amount: 20000 },
  { date: '25.04.18', amount: 20000 },
  { date: '25.03.22', amount: 20000 },
  { date: '25.02.21', amount: 20000 },
  { date: '25.01.20', amount: 20000 },
];

const LEE_PAYMENTS = [
  { date: '26.02.03', amount: 30000 },
  { date: '26.01.05', amount: 30000 },
  { date: '25.12.03', amount: 30000 },
  { date: '25.08.05', amount: 90000 },
  { date: '25.04.26', amount: 240000 },
];

// Parse YY.MM to year/month
const parseYM = (dateStr) => {
  const parts = dateStr.split('.');
  const yy = parseInt(parts[0], 10);
  const mm = parseInt(parts[1], 10);
  return { year: 2000 + yy, month: mm };
};

console.log('=== 곽상태 Payment Trace ===');
console.log('Start Date: 2025.01');
console.log('Fee: ₩20,000/month');
console.log('');

let kwakTotal = 0;
KWAK_PAYMENTS.forEach(p => {
  const { year, month } = parseYM(p.date);
  const isAfterStart = year > 2025 || (year === 2025 && month >= 1);
  if (isAfterStart) {
    kwakTotal += p.amount;
    console.log(`${p.date}: ₩${p.amount.toLocaleString()} (counted)`);
  } else {
    console.log(`${p.date}: ₩${p.amount.toLocaleString()} (before start)`);
  }
});
console.log('');
console.log(`Total Paid: ₩${kwakTotal.toLocaleString()}`);
console.log('');

// Expected: 13 months × 20,000 = 260,000 (Jan 2025 to Jan 2026, excluding Feb 2026)
const kwakExpected = 13 * 20000;
console.log(`Expected (13 months): ₩${kwakExpected.toLocaleString()}`);
console.log(`Shortage: ₩${Math.max(0, kwakExpected - kwakTotal).toLocaleString()}`);
console.log('');

console.log('=== 이한욱 Payment Trace ===');
console.log('Start Date: 2023.01');
console.log('Fee: ₩30,000/month');
console.log('');

let leeTotal = 0;
LEE_PAYMENTS.forEach(p => {
  const { year, month } = parseYM(p.date);
  const isAfterStart = year > 2023 || (year === 2023 && month >= 1);
  if (isAfterStart) {
    leeTotal += p.amount;
    console.log(`${p.date}: ₩${p.amount.toLocaleString()} (counted)`);
  }
});
console.log('');
console.log(`Total Paid: ₩${leeTotal.toLocaleString()}`);
console.log('');

// Expected: 37 months × 30,000 = 1,110,000 (Jan 2023 to Jan 2026, excluding Feb 2026)
const leeExpected = 37 * 30000;
console.log(`Expected (37 months): ₩${leeExpected.toLocaleString()}`);
console.log(`Shortage: ₩${Math.max(0, leeExpected - leeTotal).toLocaleString()}`);
console.log('');

console.log('=== Comparison with User Requirements ===');
console.log('');
console.log('곽상태:');
console.log(`  Calculated shortage: ₩${Math.max(0, kwakExpected - kwakTotal).toLocaleString()}`);
console.log(`  Required: No unpaid`);
console.log(`  Match: ${Math.max(0, kwakExpected - kwakTotal) === 0 ? 'YES ✓' : 'NO ✗'}`);
console.log('');
console.log('이한욱:');
console.log(`  Calculated shortage: ₩${Math.max(0, leeExpected - leeTotal).toLocaleString()}`);
console.log(`  Required: ₩30,000`);
console.log(`  Match: ${Math.max(0, leeExpected - leeTotal) === 30000 ? 'YES ✓' : 'NO ✗'}`);
