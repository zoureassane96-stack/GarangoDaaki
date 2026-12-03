export function getSupabaseConfig(env) {
  const url = String(env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = String(env.SUPABASE_ANON_KEY || '');

  if (!url || !key) return null;

  return { url, key };
}

export function supabaseHeaders(key, extra = {}) {
  return {
    apikey: key,
    ...extra
  };
}

export async function getListing(config, id, select) {
  const params = new URLSearchParams({
    select,
    id: `eq.${id}`,
    status: 'eq.published',
    availability_status: 'eq.available',
    limit: '1'
  });

  const response = await fetch(
    `${config.url}/rest/v1/listings?${params}`,
    { headers: supabaseHeaders(config.key) }
  );

  if (!response.ok) {
    throw new Error('Erreur de récupération de l’annonce');
  }

  const rows = await response.json();
  return rows[0] || null;
}

export async function getListingPhotos(config, id, limit = null) {
  const params = new URLSearchParams({
    select: 'image_url',
    listing_id: `eq.${id}`,
    order: 'position.asc'
  });

  if (limit) params.set('limit', String(limit));

  const response = await fetch(
    `${config.url}/rest/v1/listing_images?${params}`,
    { headers: supabaseHeaders(config.key) }
  );

  if (!response.ok) return [];

  return response.json();
}

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

export function escapeXml(value) {
  return String(value ?? '').replace(/[<>&"']/g, char => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    '"': '&quot;',
    "'": '&apos;'
  })[char]);
}

export function htmlResponse(html, status = 200, headers = {}) {
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      ...headers
    }
  });
}

export function textResponse(message, status = 500) {
  return new Response(message, {
    status,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    }
  });
}
