import { initializeApp } from '@firebase/app';
import { getAuth } from '@firebase/auth';

export async function loadAuth() {
  const response = await fetch('/api/firebase-config');
  const config = await response.json();
  if (!response.ok) throw new Error(config.error);
  return getAuth(initializeApp(config));
}

export async function api(user, path, method = 'GET', body) {
  const headers = { Authorization: 'Bearer ' + await user.getIdToken() };
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch('/api/' + path, { method, headers, body: JSON.stringify(body) });
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Request failed. Please try again.');
  return data;
}
