// Comprehensive payment trace for 이한욱 and 김봉철

const LEE_TRANSACTIONS = [
  { date: '26.02.03', amount: 30000 },
  { date: '26.01.05', amount: 30000 },
  { date: '25.12.03', amount: 30000 },
  { date: '25.10.10', amount: 30000 },
  { date: '25.08.05', amount: 90000 },
  { date: '25.04.26', amount: 240000 },
  { date: '24.09.29', amount: 90000 },
  { date: '24.06.30', amount: 90000 },
  { date: '24.03.23', amount: 150000 },
  { date: '23.11.27', amount: 90000 },
  { date: '23.09.06', amount: 60000 },
  { date: '23.05.08', amount: 60000 },
  { date: '23.04.27', amount: 60000 },
  { date: '23.03.17', amount: 30000 },
  { date: '23.02.01', amount: 40000 },
  { date: '23.01.25', amount: 20000 },
];

const KIM_TRANSACTIONS = [
  { date: '26.01.28', amount: 30000 },
  { date: '25.12.29', amount: 30000 },
  { date: '25.11.25', amount: 40000 },
  { date: '25.10.27', amount: 30000 },
  { date: '25.09.24', amount: 30000 },
  { date: '25.09.01', amount: 30000 },
  { date: '25.07.28', amount: 30000 },
  { date: '25.06.25', amount: 30000 },
  { date: '25.05.27', amount: 30000 },
  { date: '25.04.28', amount: 100000 },
  { date: '24.09.30', amount: 300000 },
  { date: '23.12.03', amount: 30000 },
  { date: '23.11.03', amount: 30000 },
  { date: '23.10.03', amount: 30000 },
  { date: '23.09.03', amount: 30000 },
  { date: '23.08.03', amount: 30000 },
  { date: '23.07.03', amount: 30000 },
  { date: '23.06.03', amount: 30000 },
  { date: '23.05.03', amount: 60000 },
  { date: '23.03.07', amount: 30000 },
];

const parseYM = (dateStr) => {
  const parts = dateStr.split('.');
  const yy = parseInt(parts[0], 10);
  const mm = parseInt(parts[1], 10);
  return { year: 2000 + yy, month: mm };
};

const calculateUnpaid = (transactions, startYear, startMonth, monthlyFee, memberName) => {
  console.log(`=== ${memberName} Calculation ===`);
  console.log(`Start Date: ${startYear}.${startMonth}`);
  console.log(`Fee: ₩${monthlyFee.toLocaleString()}/month`);
  console.log('');

  // Current date (based on latest transaction in data)
  const currentYear = 2026;
  const currentMonth = 2;

  // Expected months (excluding current month)
  let expectedMonths = 0;
  if (currentYear > startYear || (currentYear === startYear && currentMonth > startMonth)) {
    expectedMonths = (currentYear - startYear) * 12 + (currentMonth - startMonth);
  }
  const expectedAmount = expectedMonths * monthlyFee;

  // Filter and sum payments
  const filtered = transactions.filter(t => {
    const { year, month } = parseYM(t.date);
    return year > startYear || (year === startYear && month >= startMonth);
  });

  const paidAmount = filtered.reduce((sum, t) => sum + t.amount, 0);
  const shortage = Math.max(0, expectedAmount - paidAmount);

  console.log(`Expected (${expectedMonths} months): ₩${expectedAmount.toLocaleString()}`);
  console.log(`Paid: ₩${paidAmount.toLocaleString()}`);
  console.log(`Shortage: ₩${shortage.toLocaleString()}`);

  if (shortage > 0) {
    const unpaidMonthCount = Math.ceil(shortage / monthlyFee);
    const label = unpaidMonthCount === 1 ? '당월분' : `${unpaidMonthCount}개월분 미납`;
    console.log(`Status: ${label}`);
  } else {
    console.log(`Status: No unpaid`);
  }
  console.log('');

  return { expectedAmount, paidAmount, shortage };
};

// Calculate for each member
const leeResult = calculateUnpaid(LEE_TRANSACTIONS, 2023, 1, 30000, '이한욱');
const kimResult = calculateUnpaid(KIM_TRANSACTIONS, 2023, 1, 30000, '김봉철');

console.log('=== Summary ===');
console.log('');
console.log('곽상태: ₩0 unpaid (already verified)');
console.log(`이한욱: ₩${leeResult.shortage.toLocaleString()} unpaid (expected: ₩30,000)`);
console.log(`김봉철: ₩${kimResult.shortage.toLocaleString()} unpaid (expected: ₩100,000)`);
console.log('');
console.log('Matches:');
console.log(`  곽상태: ${leeResult.shortage === 0 ? 'YES ✓' : 'NO ✗'}`);
console.log(`  이한욱: ${leeResult.shortage === 30000 ? 'YES ✓' : 'NO ✗'}`);
console.log(`  김봉철: ${kimResult.shortage === 100000 ? 'YES ✓' : 'NO ✗'}`);
