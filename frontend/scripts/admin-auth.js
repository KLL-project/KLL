const apiBase = location.origin;
const apiUrl = (path) => new URL(path, apiBase).toString();
const tokenKey = 'kll-admin-access';
const refreshKey = 'kll-admin-refresh';
const setTokens = (tokens) => { sessionStorage.setItem(tokenKey, tokens.accessToken); if (tokens.refreshToken) sessionStorage.setItem(refreshKey, tokens.refreshToken); };
const clearTokens = () => { sessionStorage.removeItem(tokenKey); sessionStorage.removeItem(refreshKey); };
const serviceUnavailable = 'The admin service is unavailable. Start the local Spring Boot services and make sure the gateway is healthy on port 5100.';

async function readApiJson(response) {
  const body = await response.text();
  if (!body.trim()) {
    if (!response.ok) throw new Error(serviceUnavailable);
    return {};
  }
  try {
    return JSON.parse(body);
  } catch {
    if (!response.ok) throw new Error(serviceUnavailable);
    throw new Error('The admin service returned an invalid response.');
  }
}

async function refreshSession() {
  const refreshToken = sessionStorage.getItem(refreshKey);
  if (!refreshToken) return false;
  const response = await fetch(apiUrl('/api/v1/auth/refresh'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken }) });
  if (!response.ok) { clearTokens(); return false; }
  setTokens(await readApiJson(response));
  return true;
}

window.kllAdminRequest = async (path, options = {}) => {
  const send = () => fetch(apiUrl(path), { ...options, headers: { ...(options.headers || {}), Authorization: `Bearer ${sessionStorage.getItem(tokenKey) || ''}` } });
  let response = await send();
  if (response.status === 401 && await refreshSession()) response = await send();
  return response;
};

if (document.body.classList.contains('auth-required')) {
  let authenticated = Boolean(sessionStorage.getItem(tokenKey)) || await refreshSession();
  if (authenticated) {
    const response = await window.kllAdminRequest('/api/v1/auth/me');
    if (!response.ok) { clearTokens(); authenticated = false; }
    else {
      const identity = await response.json();
      window.kllAdminRoles = identity.roles || [];
      window.dispatchEvent(new Event('kll-admin-ready'));
      document.body.classList.remove('auth-required');
      document.querySelector('#logout-button')?.addEventListener('click', async () => {
        await fetch(apiUrl('/api/v1/auth/logout'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken: sessionStorage.getItem(refreshKey) }) });
        clearTokens(); location.replace('admin-login.html');
      });
    }
  }
  if (!authenticated) location.replace('admin-login.html');
}

document.querySelector('#login-form')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const email = document.querySelector('#login-email').value.trim().toLowerCase();
  const password = document.querySelector('#login-password').value;
  const error = document.querySelector('#login-error');
  const button = document.querySelector('#login-form button[type="submit"]');
  error.textContent = ''; button.disabled = true;
  try {
    const response = await fetch(apiUrl('/api/v1/auth/login'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    const result = await readApiJson(response);
    if (!response.ok) throw new Error(result.error || 'Sign-in failed.');
    setTokens(result); location.replace('admin.html');
  } catch (problem) { error.textContent = problem instanceof TypeError ? serviceUnavailable : (problem.message || serviceUnavailable); }
  finally { button.disabled = false; }
});
