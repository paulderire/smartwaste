const API = '/api/v1';
const tokenKey = 'swcms.session.token';
const session = { token: sessionStorage.getItem(tokenKey), user: null, section: 'overview', rows: [] };
const $ = (selector) => document.querySelector(selector);

const authScreen = $('#auth-screen');
const appScreen = $('#app-screen');
const authForm = $('#auth-form');
const authMessage = $('#auth-message');
let authMode = 'login';

const sections = {
  overview: { title: 'Collection overview', description: 'A clear view of what’s requested, scheduled, and completed.', table: 'Recent collection requests', endpoint: '/collection-requests?per_page=50' },
  requests: { title: 'Collection requests', description: 'Follow resident requests from submission through pickup.', table: 'Collection requests', endpoint: '/collection-requests?per_page=50' },
  collections: { title: 'Collections', description: 'Review pickup records and collection outcomes.', table: 'Collection records', endpoint: '/collections?per_page=50' },
  complaints: { title: 'Complaints', description: 'Keep resident feedback visible as it moves toward resolution.', table: 'Resident complaints', endpoint: '/complaints?per_page=50' },
};

function setAuthMode(mode) {
  authMode = mode;
  const isRegister = mode === 'register';
  $('#login-tab').classList.toggle('is-active', !isRegister);
  $('#register-tab').classList.toggle('is-active', isRegister);
  $('#login-tab').setAttribute('aria-selected', String(!isRegister));
  $('#register-tab').setAttribute('aria-selected', String(isRegister));
  $('#name-field').hidden = !isRegister;
  $('#phone-field').hidden = !isRegister;
  $('#confirm-field').hidden = !isRegister;
  $('#auth-eyebrow').textContent = isRegister ? 'JOIN THE SERVICE NETWORK' : 'WELCOME BACK';
  $('#auth-title').textContent = isRegister ? 'Create a resident account' : 'Sign in to your workspace';
  $('#auth-subtitle').textContent = isRegister ? 'Register to manage your household and collection requests.' : 'Use your SWCMS account to view collection activity.';
  $('#auth-submit').innerHTML = isRegister ? 'Create account <span aria-hidden="true">→</span>' : 'Sign in <span aria-hidden="true">→</span>';
  authForm.elements.password.autocomplete = isRegister ? 'new-password' : 'current-password';
  authMessage.textContent = '';
  authMessage.classList.remove('is-success');
}

function showAuth(message = '') {
  appScreen.hidden = true;
  authScreen.hidden = false;
  authMessage.textContent = message;
}

function showApp(user) {
  session.user = user;
  authScreen.hidden = true;
  appScreen.hidden = false;
  const name = user?.name || 'SWCMS member';
  const role = user?.role?.name || user?.role || 'Member';
  $('#user-name').textContent = name;
  $('#user-role').textContent = String(role).replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
  $('#user-avatar').textContent = name.split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase();
  loadDashboard();
}

async function apiRequest(path, options = {}) {
  const headers = { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(session.token ? { Authorization: `Bearer ${session.token}` } : {}), ...options.headers };
  const response = await fetch(`${API}${path}`, { ...options, headers });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.message || `Request failed (${response.status})`);
    error.status = response.status;
    error.details = payload.errors;
    throw error;
  }
  return payload;
}

authForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = new FormData(authForm);
  const email = String(form.get('email') || '').trim();
  const password = String(form.get('password') || '');
  const button = $('#auth-submit');
  authMessage.classList.remove('is-success');
  authMessage.textContent = '';

  if (authMode === 'register') {
    const name = String(form.get('name') || '').trim();
    const confirmation = String(form.get('password_confirmation') || '');
    if (!name) { authMessage.textContent = 'Enter your name to continue.'; authForm.elements.name.focus(); return; }
    if (password.length < 12) { authMessage.textContent = 'Use a password with at least 12 characters.'; authForm.elements.password.focus(); return; }
    if (password !== confirmation) { authMessage.textContent = 'The passwords do not match.'; authForm.elements.password_confirmation.focus(); return; }
  }

  button.disabled = true;
  button.textContent = authMode === 'register' ? 'Creating account…' : 'Signing in…';
  try {
    const body = authMode === 'register'
      ? { name: String(form.get('name')).trim(), email, phone: String(form.get('phone') || '').trim() || null, password }
      : { email, password };
    const payload = await apiRequest(authMode === 'register' ? '/auth/register' : '/auth/login', { method: 'POST', body: JSON.stringify(body), headers: {} });
    session.token = payload.data.token;
    sessionStorage.setItem(tokenKey, session.token);
    authForm.reset();
    setAuthMode('login');
    showApp(payload.data.user);
  } catch (error) {
    authMessage.textContent = error.details ? Object.values(error.details).flat().join(' ') : error.message;
  } finally {
    button.disabled = false;
    button.innerHTML = authMode === 'register' ? 'Create account <span aria-hidden="true">→</span>' : 'Sign in <span aria-hidden="true">→</span>';
  }
});

$('#login-tab').addEventListener('click', () => setAuthMode('login'));
$('#register-tab').addEventListener('click', () => setAuthMode('register'));

function setMetric(id, value) {
  $(`#${id}`).textContent = Number.isFinite(Number(value)) ? Number(value).toLocaleString() : '0';
}

async function loadDashboard() {
  $('#table-body').innerHTML = '<tr><td colspan="5"><div class="loading-state"><span class="spinner"></span>Loading service activity…</div></td></tr>';
  $('#result-count').textContent = 'Loading records';
  try {
    const [dashboard, listing] = await Promise.all([
      apiRequest('/reports/dashboard'),
      apiRequest(sections[session.section].endpoint),
    ]);
    const stats = dashboard.data || {};
    setMetric('metric-requests', stats.collection_requests);
    setMetric('metric-collections', stats.collections);
    setMetric('metric-households', stats.households);
    setMetric('metric-complaints', stats.complaints);
    session.rows = Array.isArray(listing.data) ? listing.data : [];
    renderTable();
  } catch (error) {
    if (error.status === 401) {
      sessionStorage.removeItem(tokenKey);
      session.token = null;
      showAuth('Your session ended. Sign in again to continue.');
      return;
    }
    $('#table-body').innerHTML = `<tr><td colspan="5"><div class="empty-state">${escapeHtml(error.message)}. Try refreshing the dashboard.</div></td></tr>`;
    $('#result-count').textContent = 'Could not load records';
  }
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

function cell(primary, secondary = '') {
  return `<span class="cell-main">${escapeHtml(primary || '—')}</span>${secondary ? `<span class="cell-sub">${escapeHtml(secondary)}</span>` : ''}`;
}

function statusCell(status) {
  const value = status || 'UNKNOWN';
  return `<span class="status-pill ${escapeHtml(String(value).toLowerCase())}">${escapeHtml(String(value).replaceAll('_', ' ').toLowerCase())}</span>`;
}

function tableConfig(section) {
  if (section === 'collections') return {
    headers: ['COLLECTION', 'HOUSEHOLD', 'WORKER', 'COLLECTION DATE', 'STATUS'],
    row: (item) => [cell(`#${item.id}`, item.request ? `Request #${item.request.id}` : ''), cell(item.household?.name, item.household?.reference), cell(item.worker?.name), cell(formatDate(item.collection_date)), statusCell(item.status)],
  };
  if (section === 'complaints') return {
    headers: ['COMPLAINT', 'HOUSEHOLD', 'RESIDENT', 'FILED', 'STATUS'],
    row: (item) => [cell(item.category, item.description), cell(item.household?.name, item.household?.reference), cell(item.resident?.name), cell(formatDate(item.created_at)), statusCell(item.status)],
  };
  return {
    headers: ['REQUEST', 'HOUSEHOLD', 'WASTE TYPE', 'COLLECTION DATE', 'STATUS'],
    row: (item) => [cell(`#${item.id}`, item.description), cell(item.household?.name, item.household?.reference), cell(item.waste_category), cell(formatDate(item.preferred_collection_date)), statusCell(item.status)],
  };
}

function renderTable() {
  const config = tableConfig(session.section);
  $('#table-head').replaceChildren(Object.assign(document.createElement('tr'), { innerHTML: config.headers.map((title) => `<th>${escapeHtml(title)}</th>`).join('') }));
  $('#table-title').textContent = sections[session.section].table;
  const query = $('#search-input').value.trim().toLowerCase();
  const status = $('#status-filter').value;
  const rows = session.rows.filter((item) => {
    if (status !== 'all' && String(item.status || '').toUpperCase() !== status) return false;
    return !query || JSON.stringify(item).toLowerCase().includes(query);
  });
  const tbody = $('#table-body');
  tbody.replaceChildren();
  if (!rows.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = config.headers.length;
    td.innerHTML = `<div class="empty-state">${session.rows.length ? 'No records match these filters.' : 'No activity to show yet. New service activity will appear here.'}</div>`;
    tr.append(td); tbody.append(tr);
  } else {
    for (const item of rows) {
      const tr = document.createElement('tr');
      for (const value of config.row(item)) { const td = document.createElement('td'); td.innerHTML = value; tr.append(td); }
      tbody.append(tr);
    }
  }
  $('#result-count').textContent = `${rows.length} ${rows.length === 1 ? 'record' : 'records'}${rows.length !== session.rows.length ? ` · ${session.rows.length} total` : ''}`;
}

function setSection(name) {
  if (!sections[name]) return;
  session.section = name;
  document.querySelectorAll('.nav-link').forEach((button) => button.classList.toggle('is-active', button.dataset.section === name));
  $('#crumb-title').textContent = name === 'overview' ? 'Overview' : sections[name].title;
  $('#page-title').textContent = sections[name].title;
  $('#page-description').textContent = sections[name].description;
  $('#search-input').value = '';
  $('#status-filter').value = 'all';
  closeMobileNav();
  loadDashboard();
}

document.querySelectorAll('.nav-link').forEach((button) => button.addEventListener('click', () => setSection(button.dataset.section)));
$('#search-input').addEventListener('input', renderTable);
$('#status-filter').addEventListener('change', renderTable);
$('#refresh-button').addEventListener('click', loadDashboard);
$('#today-label').textContent = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date());

async function logout() {
  try { if (session.token) await apiRequest('/auth/logout', { method: 'POST' }); } catch { /* Drop the local session even if the network is unavailable. */ }
  sessionStorage.removeItem(tokenKey);
  session.token = null;
  session.user = null;
  setAuthMode('login');
  showAuth();
}
$('#logout-button').addEventListener('click', logout);

function closeMobileNav() {
  $('#sidebar').classList.remove('is-open');
  $('#mobile-scrim').classList.remove('is-visible');
}
$('#menu-button').addEventListener('click', () => {
  $('#sidebar').classList.toggle('is-open');
  $('#mobile-scrim').classList.toggle('is-visible');
});
$('#mobile-scrim').addEventListener('click', closeMobileNav);

async function restoreSession() {
  if (!session.token) return;
  try {
    const profile = await apiRequest('/auth/me');
    showApp(profile.data);
  } catch {
    sessionStorage.removeItem(tokenKey);
    session.token = null;
    showAuth();
  }
}
restoreSession();
