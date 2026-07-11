// Generates a large CSV for testing bulk import (with ~2% invalid rows).
// Usage: node mock/generate-import-csv.js [count] > import-test.csv
const COUNT = Number(process.argv[2] ?? 100_000);
const CATEGORIES = ['CONTRACT', 'INVOICE', 'REPORT', 'OTHER'];
const STATUSES = ['DRAFT', 'ACTIVE', 'ARCHIVED'];
const USERS = ['alice', 'bob', 'carol', 'david'];

process.stdout.write('code,title,category,status,createdBy\n');
for (let i = 0; i < COUNT; i++) {
  const invalid = i % 50 === 49; // every 50th row is invalid
  const code = invalid ? `bad code ${i}` : `IMP-${String(i).padStart(7, '0')}`;
  const title = `Imported document #${i}`;
  const category = invalid ? 'WRONG' : CATEGORIES[i % 4];
  const status = STATUSES[i % 3];
  const createdBy = USERS[i % 4];
  process.stdout.write(`${code},${title},${category},${status},${createdBy}\n`);
}
