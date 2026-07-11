// Generates an Excel file for testing bulk import (~2% invalid rows).
// Usage: node mock/generate-import-xlsx.js [count] [outPath]
import XLSX from 'xlsx';

const COUNT = Number(process.argv[2] ?? 5000);
const OUT = process.argv[3] ?? 'import-test.xlsx';
const CATEGORIES = ['CONTRACT', 'INVOICE', 'REPORT', 'OTHER'];
const STATUSES = ['DRAFT', 'ACTIVE', 'ARCHIVED'];
const USERS = ['alice', 'bob', 'carol', 'david'];
const TOPICS = [
  'Service agreement',
  'Purchase order',
  'Quarterly report',
  'NDA',
  'Invoice batch',
  'Audit summary',
  'Vendor contract',
  'Meeting minutes',
];

const rows = [['code', 'title', 'category', 'status', 'createdBy']];
for (let i = 0; i < COUNT; i++) {
  const invalid = i % 50 === 49; // every 50th row is invalid
  rows.push([
    invalid ? `bad code ${i}` : `XLS-${String(i).padStart(6, '0')}`,
    `${TOPICS[i % TOPICS.length]} (excel) #${i}`,
    invalid ? 'WRONG' : CATEGORIES[i % 4],
    STATUSES[i % 3],
    i % 10 === 0 ? '' : USERS[i % 4], // some rows fall back to importer
  ]);
}

const ws = XLSX.utils.aoa_to_sheet(rows);
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, 'Documents');
XLSX.writeFile(wb, OUT);
console.log(`Wrote ${COUNT} rows -> ${OUT}`);
