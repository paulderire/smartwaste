class HttpError extends Error { constructor(status, message, errors) { super(message); this.status = status; this.errors = errors; } }
const fail = (status, message, errors) => { throw new HttpError(status, message, errors); };
const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
const success = (res, data, message = 'Request completed', status = 200) => res.status(status).json({ success: true, message, data: serialize(data) });
const snake = (key) => key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
function serialize(value) {
  if (Array.isArray(value)) return value.map(serialize);
  if (!value || typeof value !== 'object') return value;
  const raw = typeof value.toJSON === 'function' ? value.toJSON() : value;
  return Object.fromEntries(Object.entries(raw).filter(([key]) => key !== 'password').map(([key, item]) => [snake(key), serialize(item)]));
}
function body(req) {
  const convert = (key) => key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
  return Object.fromEntries(Object.entries(req.body || {}).map(([key, value]) => [convert(key), value]));
}
function required(object, fields) {
  const errors = {};
  for (const field of fields) if (object[field] === undefined || object[field] === null || object[field] === '') errors[field] = [`The ${snake(field)} field is required.`];
  if (Object.keys(errors).length) fail(422, 'Validation failed', errors);
}
function page(req, rows) {
  const perPage = Math.min(100, Math.max(1, Number(req.query.per_page || 15)));
  const pageNum = Math.max(1, Number(req.query.page || 1));
  const filtered = rows.filter((row) => {
    if (req.query.search && !JSON.stringify(row).toLowerCase().includes(String(req.query.search).toLowerCase())) return false;
    for (const [key, value] of Object.entries(req.query)) if (!['search', 'page', 'per_page', 'sort', 'direction'].includes(key) && row[ key.replace(/_([a-z])/g, (_, c) => c.toUpperCase()) ] != null && String(row[key.replace(/_([a-z])/g, (_, c) => c.toUpperCase())]) !== String(value)) return false;
    return true;
  });
  const sort = req.query.sort || 'created_at';
  const toValue = (row) => row[sort.replace(/_([a-z])/g, (_, c) => c.toUpperCase())];
  if (filtered.length && Object.hasOwn(filtered[0], sort.replace(/_([a-z])/g, (_, c) => c.toUpperCase()))) filtered.sort((a, b) => String(toValue(a)).localeCompare(String(toValue(b))) * (req.query.direction === 'asc' ? 1 : -1));
  return { success: true, data: serialize(filtered.slice((pageNum - 1) * perPage, pageNum * perPage)), meta: { current_page: pageNum, per_page: perPage, total: filtered.length, last_page: Math.max(1, Math.ceil(filtered.length / perPage)) } };
}
module.exports = { HttpError, fail, asyncRoute, success, serialize, body, required, page };
