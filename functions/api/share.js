
import {
  getSupabaseConfig,
  getListing,
  getListingPhotos,
  escapeHtml,
  htmlResponse,
  textResponse
} from '../_shared/supabase.js';

export async function onRequestGet({ request, env }) {
  try {
    const id = new URL(request.url).searchParams.get('id');

    if (!id) {
      return textResponse('Identifiant manquant', 400);
    }

    const config = getSupabaseConfig(env);

    if (!config) {
      return textResponse('Configuration serveur manquante', 500);
    }

    const listing = await getListing(
      config,
      id,
      'id,title,description,price,city,status,availability_status'
    );

    if (!listing) {
      return textResponse('Annonce introuvable ou indisponible', 404);
    }

    const photos = await getListingPhotos(config, id, 1);
    const siteUrl = new URL(request.url).origin;

    const appUrl = `${siteUrl}/?annonce=${encodeURIComponent(id)}`;
    const image = photos[0]?.image_url || `${siteUrl}/og-image.jpg`;

    const title = `${listing.title || 'Annonce'} — GarangoDaaki`;

    const price = listing.price != null
      ? Number(listing.price).toLocaleString('fr-FR') + ' FCFA'
      : 'Prix à discuter';

    const description = [
      price,
      listing.city || 'Centre-Est du Burkina Faso',
      listing.description || 'Découvrez cette annonce sur GarangoDaaki.'
    ].join(' · ').slice(0, 300);

    return htmlResponse(`<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="robots" content="noindex, follow">
<meta property="og:type" content="website">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:image" content="${escapeHtml(image)}">
<meta property="og:url" content="${escapeHtml(appUrl)}">
<meta property="og:site_name" content="GarangoDaaki">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(description)}">
<meta name="twitter:image" content="${escapeHtml(image)}">
<meta http-equiv="refresh" content="0;url=${escapeHtml(appUrl)}">
</head>
<body>
<p>Redirection vers GarangoDaaki...</p>
<p><a href="${escapeHtml(appUrl)}">Ouvrir l'annonce</a></p>
</body>
</html>`, 200, {
      'Cache-Control': 'public, max-age=60'
    });

  } catch (error) {
    console.error(error);
    return textResponse('Une erreur est survenue', 500);
  }
}
