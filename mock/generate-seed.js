// Generates mock/db.json with N documents for json-server.
// Usage: node mock/generate-seed.js [count]
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const COUNT = Number(process.argv[2] ?? 500);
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
  'Compliance checklist',
  'Budget forecast',
];

const pick = (arr, i) => arr[i % arr.length];
const pad = (n, w) => String(n).padStart(w, '0');

const documents = Array.from({ length: COUNT }, (_, i) => {
  const created = new Date(2025, 0, 1 + (i % 550));
  return {
    id: `doc-${pad(i + 1, 6)}`,
    code: `EVD-${pad(i + 1, 5)}`,
    title: `${pick(TOPICS, i)} #${i + 1}`,
    category: pick(CATEGORIES, i),
    status: pick(STATUSES, i * 7),
    createdBy: pick(USERS, i * 3),
    createdAt: created.toISOString(),
  };
});

const outPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'db.json',
);
writeFileSync(outPath, JSON.stringify({ documents }, null, 2));
console.log(`Seeded ${COUNT} documents -> ${outPath}`);
