/**
 * Mossline — demo e-commerce store used as the system under test for CommerceQA.
 *
 * Zero dependencies. All data lives in memory and is reset every time the
 * server starts, so tests can never touch production data. No payment
 * provider is integrated: orders are simulated and nothing is charged.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT || 4173);
const PUBLIC_DIR = path.join(__dirname, 'public');
const SEED_USER = {
  name: process.env.DEMO_USER_NAME || 'Demo Shopper',
  email: (process.env.DEMO_USER_EMAIL || 'demo@commerceqa.test').toLowerCase(),
  password: process.env.DEMO_USER_PASSWORD || 'Demo@12345',
};

const SHIPPING_FLAT_RATE = 9.95;
const FREE_SHIPPING_THRESHOLD = 150; // Policy: orders of $150.00 or more ship free.

const PRODUCTS = [
  { id: 'p-001', image: '/images/products/p-001.svg', name: 'Stoneware Coffee Mug', category: 'Kitchen', price: 24, description: 'Hand-glazed 350 ml mug with a speckled finish.' },
  { id: 'p-002', image: '/images/products/p-002.svg', name: 'Enamel Camp Mug', category: 'Outdoor', price: 18, description: 'Lightweight steel mug for trail coffee.' },
  { id: 'p-003', image: '/images/products/p-003.svg', name: 'Pour-Over Coffee Set', category: 'Kitchen', price: 58, description: 'Ceramic dripper, glass carafe and 100 filters.' },
  { id: 'p-004', image: '/images/products/p-004.svg', name: 'Linen Apron', category: 'Kitchen', price: 42, description: 'Washed linen apron with two deep pockets.' },
  { id: 'p-005', image: '/images/products/p-005.svg', name: 'Walnut Desk Organizer', category: 'Workspace', price: 65, description: 'Solid walnut tray for pens, cards and cables.' },
  { id: 'p-006', image: '/images/products/p-006.svg', name: 'Wool Felt Desk Mat', category: 'Workspace', price: 48, description: 'Dense 4 mm merino felt in charcoal.' },
  { id: 'p-007', image: '/images/products/p-007.svg', name: 'Brass Task Lamp', category: 'Workspace', price: 129, description: 'Adjustable lamp with a warm 2700K LED.' },
  { id: 'p-008', image: '/images/products/p-008.svg', name: 'Field Notebook (3-pack)', category: 'Workspace', price: 16, description: 'Dot-grid pocket notebooks, 48 pages each.' },
  { id: 'p-009', image: '/images/products/p-009.svg', name: 'Waxed Canvas Backpack', category: 'Outdoor', price: 145, description: '22 L roll-top pack with leather straps.' },
  { id: 'p-010', image: '/images/products/p-010.svg', name: 'Insulated Trail Bottle', category: 'Outdoor', price: 34, description: 'Keeps drinks cold for 24 hours.' },
  { id: 'p-011', image: '/images/products/p-011.svg', name: 'Packable Rain Shell', category: 'Apparel', price: 75, description: 'Seam-sealed shell that packs into its pocket.' },
  { id: 'p-012', image: '/images/products/p-012.svg', name: 'Merino Crew Socks', category: 'Apparel', price: 22, description: 'Cushioned merino blend, two pairs.' },
];

// ---------------------------------------------------------------------------
// In-memory state
// ---------------------------------------------------------------------------
const users = new Map(); // email -> { name, email, salt, hash }
const sessions = new Map(); // token -> email
const orders = new Map(); // id -> order

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, user) {
  const { hash } = hashPassword(password, user.salt);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(user.hash, 'hex'));
}

function createUser({ name, email, password }) {
  const user = { name, email: email.toLowerCase(), ...hashPassword(password) };
  users.set(user.email, user);
  return user;
}

createUser(SEED_USER);

// ---------------------------------------------------------------------------
// Business rules
// ---------------------------------------------------------------------------
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const POSTAL_RE = /^\d{5}$/;

function roundMoney(n) {
  return Math.round(n * 100) / 100;
}

function calculateTotals(items) {
  const subtotal = roundMoney(items.reduce((sum, i) => sum + i.price * i.qty, 0));
  // KNOWN DEFECT (intentional, for the CommerceQA defect demo suite):
  // policy says ">= $150 ships free" but this uses a strict comparison, so a
  // cart of exactly $150.00 is still charged shipping.
  const shipping = subtotal === 0 || subtotal > FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FLAT_RATE;
  return { subtotal, shipping, total: roundMoney(subtotal + shipping) };
}

function validateRegistration({ name, email, password }) {
  const errors = {};
  if (!name || !String(name).trim()) errors.name = 'Name is required.';
  if (!email || !EMAIL_RE.test(email)) errors.email = 'Enter a valid email address.';
  if (!password || password.length < 8 || !/\d/.test(password)) {
    errors.password = 'Password must be at least 8 characters and include a number.';
  }
  return errors;
}

function validateShipping(s = {}) {
  const errors = {};
  if (!s.fullName || !String(s.fullName).trim()) errors.fullName = 'Full name is required.';
  if (!s.email || !String(s.email).trim()) errors.email = 'Email is required.';
  else if (!EMAIL_RE.test(s.email)) errors.email = 'Enter a valid email address.';
  if (!s.address || !String(s.address).trim()) errors.address = 'Street address is required.';
  if (!s.city || !String(s.city).trim()) errors.city = 'City is required.';
  if (!s.postalCode || !String(s.postalCode).trim()) errors.postalCode = 'Postal code is required.';
  else if (!POSTAL_RE.test(s.postalCode)) errors.postalCode = 'Postal code must be 5 digits.';
  return errors;
}

// ---------------------------------------------------------------------------
// HTTP helpers
// ---------------------------------------------------------------------------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const PAGE_ROUTES = {
  '/': 'index.html',
  '/login': 'login.html',
  '/register': 'register.html',
  '/cart': 'cart.html',
  '/checkout': 'checkout.html',
  '/order': 'order.html',
};

function sendJson(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
}

function parseCookies(req) {
  return Object.fromEntries(
    (req.headers.cookie || '')
      .split(';')
      .map((c) => c.trim().split('='))
      .filter(([k]) => k)
      .map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]),
  );
}

function currentUser(req) {
  const token = parseCookies(req).cq_session;
  const email = token && sessions.get(token);
  return email ? users.get(email) : null;
}

function startSession(res, user) {
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, user.email);
  return { 'Set-Cookie': `cq_session=${token}; HttpOnly; Path=/; SameSite=Lax` };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
  });
}

const publicUser = (u) => ({ name: u.name, email: u.email });

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------
async function handleApi(req, res, url) {
  const route = `${req.method} ${url.pathname}`;

  if (route === 'GET /api/health') return sendJson(res, 200, { status: 'ok' });

  if (route === 'GET /api/products') {
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const category = url.searchParams.get('category') || '';
    const sort = url.searchParams.get('sort') || 'featured';
    let list = PRODUCTS.filter(
      (p) =>
        (!q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)) &&
        (!category || p.category === category),
    );
    if (sort === 'price-asc') list = [...list].sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') list = [...list].sort((a, b) => b.price - a.price);
    return sendJson(res, 200, { products: list, categories: [...new Set(PRODUCTS.map((p) => p.category))].sort() });
  }

  if (route === 'POST /api/cart/quote') {
    const body = await readBody(req);
    const items = (body.items || [])
      .map(({ id, qty }) => ({ product: PRODUCTS.find((p) => p.id === id), qty: Number(qty) }))
      .filter((i) => i.product && Number.isInteger(i.qty) && i.qty > 0)
      .map((i) => ({ ...i.product, qty: i.qty }));
    return sendJson(res, 200, { items, ...calculateTotals(items) });
  }

  if (route === 'GET /api/auth/me') {
    const user = currentUser(req);
    return sendJson(res, 200, { user: user ? publicUser(user) : null });
  }

  if (route === 'POST /api/auth/login') {
    const { email = '', password = '' } = await readBody(req);
    const user = users.get(String(email).toLowerCase());
    if (!user || !verifyPassword(String(password), user)) {
      return sendJson(res, 401, { error: 'Invalid email or password.' });
    }
    return sendJson(res, 200, { user: publicUser(user) }, startSession(res, user));
  }

  if (route === 'POST /api/auth/register') {
    const body = await readBody(req);
    const errors = validateRegistration(body);
    if (Object.keys(errors).length) return sendJson(res, 400, { error: 'Please fix the highlighted fields.', fields: errors });
    if (users.has(body.email.toLowerCase())) {
      return sendJson(res, 409, { error: 'An account with this email already exists.', fields: { email: 'An account with this email already exists.' } });
    }
    const user = createUser({ name: body.name.trim(), email: body.email, password: body.password });
    return sendJson(res, 201, { user: publicUser(user) }, startSession(res, user));
  }

  if (route === 'POST /api/auth/logout') {
    const token = parseCookies(req).cq_session;
    if (token) sessions.delete(token);
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': 'cq_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax' });
  }

  if (route === 'POST /api/orders') {
    const user = currentUser(req);
    if (!user) return sendJson(res, 401, { error: 'Please sign in to place an order.' });
    const body = await readBody(req);
    const fields = validateShipping(body.shipping);
    if (Object.keys(fields).length) return sendJson(res, 400, { error: 'Please fix the highlighted fields.', fields });
    const items = (body.items || [])
      .map(({ id, qty }) => ({ product: PRODUCTS.find((p) => p.id === id), qty: Number(qty) }))
      .filter((i) => i.product && Number.isInteger(i.qty) && i.qty > 0)
      .map((i) => ({ id: i.product.id, name: i.product.name, price: i.product.price, qty: i.qty }));
    if (!items.length) return sendJson(res, 400, { error: 'Your cart is empty.' });
    const id = `ML-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const order = { id, email: user.email, items, shipping: body.shipping, ...calculateTotals(items), simulated: true };
    orders.set(id, order);
    return sendJson(res, 201, { order });
  }

  const orderMatch = req.method === 'GET' && url.pathname.match(/^\/api\/orders\/([\w-]+)$/);
  if (orderMatch) {
    const user = currentUser(req);
    const order = orders.get(orderMatch[1]);
    if (!user || !order || order.email !== user.email) return sendJson(res, 404, { error: 'Order not found.' });
    return sendJson(res, 200, { order });
  }

  return sendJson(res, 404, { error: 'Not found' });
}

// ---------------------------------------------------------------------------
// Static files
// ---------------------------------------------------------------------------
function serveStatic(req, res, url) {
  const file = PAGE_ROUTES[url.pathname] || url.pathname.replace(/^\/+/, '');
  const filePath = path.normalize(path.join(PUBLIC_DIR, file));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    return serveStatic(req, res, url);
  } catch (err) {
    return sendJson(res, 400, { error: err.message || 'Bad request' });
  }
});

server.listen(PORT, () => {
  console.log(`Mossline demo store running at http://localhost:${PORT}`);
});
