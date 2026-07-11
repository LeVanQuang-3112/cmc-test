// Custom json-server wrapper.
// Adds `?search=` on GET /documents that matches ONLY title/code
// (requirement #2 — json-server's native `q` searches every field).
// All other routes/verbs fall through to the standard json-server router.
import jsonServer from 'json-server';

const PORT = 3001;
const server = jsonServer.create();
const router = jsonServer.router('mock/db.json');

server.use(jsonServer.defaults());
server.use(jsonServer.bodyParser);

// Bulk upsert for import: one request per batch instead of one per row.
// Rows are matched by client-generated id → idempotent on retry.
server.post('/documents/bulk', (req, res) => {
  const rows = req.body;
  if (!Array.isArray(rows)) {
    return res.status(400).json({ error: 'Expected an array of documents' });
  }
  const docs = router.db.get('documents').value();
  const byId = new Map(docs.map((d) => [d.id, d]));
  let inserted = 0;
  let updated = 0;
  for (const row of rows) {
    if (!row || typeof row.id !== 'string') {
      return res.status(400).json({ error: 'Every row needs a string id' });
    }
    const existing = byId.get(row.id);
    if (existing) {
      Object.assign(existing, row);
      updated += 1;
    } else {
      docs.push(row);
      byId.set(row.id, row);
      inserted += 1;
    }
  }
  router.db.write();
  res.json({ inserted, updated });
});

server.get('/documents', (req, res, next) => {
  const { search, status, category, createdBy } = req.query;
  if (!search) return next(); // no search → native paging/filtering

  const page = Number(req.query._page ?? 1);
  const limit = Number(req.query._limit ?? 10);
  const s = String(search).toLowerCase();

  const docs = router.db
    .get('documents')
    .value()
    .filter(
      (d) =>
        (d.title?.toLowerCase().includes(s) ||
          d.code?.toLowerCase().includes(s)) &&
        (!status || d.status === status) &&
        (!category || d.category === category) &&
        (!createdBy || d.createdBy === createdBy),
    )
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  res.setHeader('X-Total-Count', String(docs.length));
  res.setHeader('Access-Control-Expose-Headers', 'X-Total-Count');
  res.json(docs.slice((page - 1) * limit, page * limit));
});

server.use(router);
server.listen(PORT, () => {
  console.log(`Mock API running on http://localhost:${PORT}`);
});
