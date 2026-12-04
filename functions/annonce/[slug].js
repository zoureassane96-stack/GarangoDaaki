
import {
  getSupabaseConfig,
  getListing,
  getListingPhotos,
  escapeHtml,
  htmlResponse,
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
    const url = new URL(request.url);
    const routeSlug = url.pathname.split('/').filter(Boolean).pop() || '';

    const match = routeSlug.match(
      /-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
    );

    if (!match) {
      return textResponse('Annonce introuvable', 404);
    }

    const id = match[1];
    const config = getSupabaseConfig(env);

    if (!config) {
      return textResponse('Configuration serveur manquante', 500);
    }

    const listing = await getListing(
      config,
      id,
      'id,title,description,price,city,category,listing_type,created_at'
    );

    if (!listing) {
      return textResponse('Annonce introuvable ou indisponible', 404);
    }

    const photos = await getListingPhotos(config, id, 1);
    const canonicalUrl =
      `${url.origin}/annonce/${slugifyListing(listing)}-${id}`;

    if (url.pathname !== new URL(canonicalUrl).pathname) {
      return Response.redirect(canonicalUrl, 301);
    }

    const appUrl = `${url.origin}/?annonce=${encodeURIComponent(id)}`;
    const image = photos[0]?.image_url || `${url.origin}/og-image.jpg`;

    const title = `${listing.title || 'Annonce'} — GarangoDaaki`;

    const price = listing.price != null
      ? Number(listing.price).toLocaleString('fr-FR') + ' FCFA'
      : 'Prix à discuter';

    const description = [
      price,
      listing.city || 'Centre-Est du Burkina Faso',
      listing.description || 'Découvrez cette annonce sur GarangoDaaki.'
    ].join(' · ').slice(0, 300);

    const schema = {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: title,
      description,
      url: canonicalUrl,
      inLanguage: 'fr',
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: image
      }
    };

    const jsonLd = JSON.stringify(schema).replace(/</g, '\\u003c');

    return htmlResponse(`<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${escapeHtml(canonicalUrl)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:image" content="${escapeHtml(image)}">
<meta property="og:url" content="${escapeHtml(canonicalUrl)}">
<meta property="og:site_name" content="GarangoDaaki">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${jsonLd}</script>
</head>
<body>
<main>
<h1>${escapeHtml(listing.title || 'Annonce')}</h1>
<p>${escapeHtml(price)}</p>
<p>📍 ${escapeHtml(listing.city || 'Localité non renseignée')}</p>
${photos[0]?.image_url
  ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(listing.title)}" style="max-width:100%">`
  : '<p>Photo non disponible</p>'}
<p>${escapeHtml(listing.description || 'Aucune description fournie.')}</p>
<a href="${escapeHtml(appUrl)}">Voir cette annonce sur GarangoDaaki</a>
</main>
</body>
</html>`, 200, {
      'X-Robots-Tag': 'index, follow',
      'Cache-Control': 'public, max-age=300'
    });

  } catch (error) {
    console.error(error);
    return textResponse('Une erreur est survenue', 500);
  }
}
