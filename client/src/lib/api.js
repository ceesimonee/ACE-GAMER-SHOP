const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export async function api(path, options = {}) {
  const url = path.startsWith('/') ? `${apiBaseUrl}${path}` : path;
  const response = await fetch(url, {
    ...options,
    headers: { 'content-type': 'application/json', ...(options.headers || {}) },
  });
  let data = {};
  try { data = await response.json(); } catch { /* Some successful requests have no body. */ }
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}

export async function importRowsFromFile(file) {
  if (file.size > 2_000_000) throw new Error('Choose a file smaller than 2 MB.');
  const text = await file.text();
  if (file.name.toLowerCase().endsWith('.json')) {
    const rows = JSON.parse(text);
    if (!Array.isArray(rows)) throw new Error('The JSON file must contain a list of game records.');
    return rows;
  }
  throw new Error('CSV import is not supported yet. Save the file as JSON with the project catalog format.');
}
