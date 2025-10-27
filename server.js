const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

const crypto = require('crypto');
// Token secret: set TOKEN_SECRET in env for stability, otherwise generated each start (not persisted)
const TOKEN_SECRET = process.env.TOKEN_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL = Number(process.env.TOKEN_TTL_SECONDS) || 120; // tokens valid for 2 minutes by default

function makeToken(id, ttlSeconds = TOKEN_TTL){
  const payload = { id, exp: Date.now() + ttlSeconds * 1000 };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payloadB64).digest('base64');
  return `${payloadB64}.${sig}`;
}

function verifyToken(token){
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payloadB64).digest('base64');
  // timing safe compare
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return null;
  if (!crypto.timingSafeEqual(a,b)) return null;
  try{
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  }catch(err){
    return null;
  }
}

app.use(express.static(path.join(__dirname, 'public')));
// Serve a local copy of pdfjs-dist for fallback if CDN is blocked
try{
  const pdfjsPath = path.join(__dirname, 'node_modules', 'pdfjs-dist', 'build');
  if (fs.existsSync(pdfjsPath)) {
    app.use('/pdfjs', express.static(pdfjsPath));
  }
}catch(err){
  console.warn('Could not set up local pdfjs static path', err);
}

// Serve cmaps subdirectory if present under pdfjs-dist
try{
  const cmapsPath = path.join(__dirname, 'node_modules', 'pdfjs-dist', 'cmaps');
  if (fs.existsSync(cmapsPath)) {
    app.use('/pdfjs/cmaps', express.static(cmapsPath));
  }
}catch(err){
  console.warn('Could not set up local pdfjs cmaps static path', err);
}

// Stream PDF by id from ./pdfs/<id>.pdf
app.get('/api/pdf/:id', (req, res) => {
  const id = req.params.id;
  // Verify token
  const token = req.query.token || (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const payload = verifyToken(token);
  if (!payload || payload.id !== id) return res.status(403).send('Forbidden');

  const filePath = path.join(__dirname, 'pdfs', `${id}.pdf`);
  if (!fs.existsSync(filePath)) return res.status(404).send('Not found');
  res.setHeader('Content-Type', 'application/pdf');
  // Prevent caching to reduce accidental saving from cache
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  const stream = fs.createReadStream(filePath);
  stream.pipe(res);
});

// List available PDFs (filenames without .pdf)
app.get('/api/list', (req, res) => {
  const dir = path.join(__dirname, 'pdfs');
  if (!fs.existsSync(dir)) return res.json([]);
  const files = fs.readdirSync(dir).filter(f => f.toLowerCase().endsWith('.pdf'));
  const ids = files.map(f => f.slice(0, -4).trim());
  res.json(ids);
});

// Issue short-lived token for a specific pdf id. Caller must request this before fetching /api/pdf/:id
app.get('/api/token', (req, res) => {
  const id = req.query.id;
  if (!id) return res.status(400).json({error:'id required'});
  // Optional: check a simple admin key or allowlist here (not implemented)
  const dir = path.join(__dirname, 'pdfs');
  const filePath = path.join(dir, `${id}.pdf`);
  if (!fs.existsSync(filePath)) return res.status(404).json({error:'not found'});
  const token = makeToken(id);
  res.json({ token, expiresIn: TOKEN_TTL });
});

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

const HOST = process.env.HOST || '0.0.0.0';
app.listen(PORT, HOST, () => {
  console.log(`IT infra PDF viewer running at http://${HOST}:${PORT}`);
  console.log(`Access from network: http://YOUR_SERVER_IP:${PORT}`);
});
