function asyncHandler(fn) {
  return function wrapped(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function makeOrderNumber() {
  const date = new Date();
  const stamp = date.toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
  const random = Math.floor(1000 + Math.random() * 9000);
  return `BAPS-${stamp}-${random}`;
}

// Builds a readable, unique SKU such as BAPS-0012-40-BLK. Called only by the backend.
async function generateSku(connection, productId, size, color) {
  const clean = (v, n) => String(v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, n) || 'X';
  const base = `BAPS-${String(productId).padStart(4, '0')}-${clean(size, 6)}-${clean(color, 3)}`;
  let sku = base; let n = 1;
  // Add -2, -3 ... only if the same SKU text is already used by another variant.
  while ((await connection.query('SELECT 1 FROM product_variants WHERE sku = ? LIMIT 1', [sku]))[0].length) { n += 1; sku = `${base}-${n}`; }
  return sku;
}

module.exports = { asyncHandler, makeOrderNumber, generateSku };
