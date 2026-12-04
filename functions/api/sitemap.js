
import {
  getSupabaseConfig,
  supabaseHeaders,
  escapeXml,
  textResponse
} from '../_shared/supabase.js';

function slugifyListing(listing) {
  return [listing.title, listing.city]
    .filter(Boolean)
    .join('-')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '') || 'annonce';
}

export async function onRequestGet({ request, env }) {
  try {
    const config = getSupabaseConfig(env);

    if (!config) {
      return textResponse('Configuration serveur manquante', 500);
    }

    const siteUrl = new URL(request.url).origin;
    const listings = [];
    const pageSize = 1000;

    for (let offset = 0; ; offset += pageSize) {
      const params = new URLSearchParams({
        select: 'id,title,city,created_at',
        status: 'eq.published',
        availability_status: 'eq.available',
        order: 'created_at.desc',
        limit: String(pageSize),
        offset: String(offset)
      });

      const response = await fetch(
        `${config.url}/rest/v1/listings?${params}`,
        {
          headers: supabaseHeaders(config.key)
        }
      );

      if (!response.ok) {
        throw new Error('Erreur lors de la récupération des annonces');
      }

      const rows = await response.json();
      listings.push(...rows);

      if (rows.length < pageSize) {
        break;
      }
    }

    const urls = [
      `<url><loc>${escapeXml(siteUrl + '/')}</loc></url>`,
      ...listings.map(listing => {
        const slug = slugifyListing(listing);
        const loc = `${siteUrl}/annonce/${slug}-${listing.id}`;
        const lastmod = listing.created_at
          ? `<lastmod>${escapeXml(new Date(listing.created_at).toISOString())}</lastmod>`
          : '';

        return `<url><loc>${escapeXml(loc)}</loc>${lastmod}</url>`;
      })
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`;

    return new Response(xml, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=3600',
        'X-Content-Type-Options': 'nosniff'
      }
    });

  } catch (error) {
    console.error(error);
    return textResponse('Impossible de générer le sitemap', 500);
  }
}
