
import {
  getSupabaseConfig,
  supabaseHeaders,
  escapeHtml,
  htmlResponse,
  textResponse
} from '../_shared/supabase.js';

function slugify(title, city) {
  return [title, city]
    .filter(Boolean)
    .join('-')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'annonce';
}

export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const sellerId = url.pathname.split('/').filter(Boolean).pop();

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sellerId || '')) {
      return textResponse('Boutique introuvable', 404);
    }

    const config = getSupabaseConfig(env);

    if (!config) {
      return textResponse('Configuration serveur manquante', 500);
    }

    const headers = {
      ...supabaseHeaders(config.key),
      'Content-Type': 'application/json'
    };

    // Récupération du profil public du vendeur
    const sellerResponse = await fetch(
      `${config.url}/rest/v1/rpc/get_garangodaaki_seller`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ p_user_id: sellerId })
      }
    );

    if (!sellerResponse.ok) {
      throw new Error('Impossible de récupérer le profil vendeur');
    }

    const sellerData = await sellerResponse.json();
    const seller = Array.isArray(sellerData)
      ? sellerData[0]
      : sellerData;

    if (!seller) {
      return textResponse('Boutique introuvable', 404);
    }

    // Récupération des annonces publiées
    const listingParams = new URLSearchParams({
      select: 'id,title,description,price,city,category,created_at',
      user_id: `eq.${sellerId}`,
      status: 'eq.published',
      order: 'created_at.desc',
      limit: '50'
    });

    const listingsResponse = await fetch(
      `${config.url}/rest/v1/listings?${listingParams}`,
      { headers: supabaseHeaders(config.key) }
    );

    if (!listingsResponse.ok) {
      throw new Error('Impossible de récupérer les annonces');
    }

    const listings = await listingsResponse.json();
    const ids = listings.map(item => item.id);
    let images = [];

    if (ids.length) {
      const imageParams = new URLSearchParams({
        select: 'listing_id,image_url,position',
        listing_id: `in.(${ids.join(',')})`,
        order: 'position.asc'
      });

      const imagesResponse = await fetch(
        `${config.url}/rest/v1/listing_images?${imageParams}`,
        { headers: supabaseHeaders(config.key) }
      );

      if (imagesResponse.ok) {
        images = await imagesResponse.json();
      }
    }

    const imagesById = {};

    images.forEach(photo => {
      if (!imagesById[photo.listing_id]) {
        imagesById[photo.listing_id] = photo.image_url;
      }
    });

    const sellerName = seller.full_name || 'Vendeur GarangoDaaki';
    const sellerCity =
      seller.city ||
      listings.find(item => item.city)?.city ||
      'Centre-Est du Burkina Faso';

    const pageUrl = `${url.origin}/boutique/${sellerId}`;
    const firstImage =
      listings.map(item => imagesById[item.id]).find(Boolean) ||
      `${url.origin}/og-image.jpg`;

    const title = `${sellerName} — Boutique sur GarangoDaaki`;

    const description =
      `Découvrez la boutique de ${sellerName} à ${sellerCity} : ` +
      `${listings.length} annonce(s) publiée(s) sur GarangoDaaki.`;

    const cards = listings.map(item => {
      const image = imagesById[item.id];
      const listingUrl =
        `${url.origin}/?annonce=${encodeURIComponent(item.id)}`;

      const price = item.price != null
        ? Number(item.price).toLocaleString('fr-FR') + ' FCFA'
        : 'Prix à discuter';

      return `
        <article class="listing">
          ${image
            ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(item.title)}" loading="lazy">`
            : ''}
          <h2>${escapeHtml(item.title || 'Annonce')}</h2>
          <p class="price">${escapeHtml(price)}</p>
          <p>📍 ${escapeHtml(item.city || sellerCity)}</p>
          <p>${escapeHtml(item.category || '')}</p>
          <a class="button" href="${escapeHtml(listingUrl)}">
            Voir cette annonce
          </a>
        </article>
      `;
    }).join('');

    const verified = seller.is_verified === true
      ? '<span class="verified">✓ Vendeur vérifié</span>'
      : '';

    const emptyMessage = listings.length
      ? ''
      : '<p>Ce vendeur n’a pas encore d’annonce publiée.</p>';

    const schema = {
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      name: title,
      description,
      url: pageUrl,
      inLanguage: 'fr',
      mainEntity: {
        '@type': 'Person',
        name: sellerName
      },
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: firstImage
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
<link rel="canonical" href="${escapeHtml(pageUrl)}">
<meta property="og:type" content="profile">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:image" content="${escapeHtml(firstImage)}">
<meta property="og:url" content="${escapeHtml(pageUrl)}">
<meta property="og:site_name" content="GarangoDaaki">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${jsonLd}</script>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f3f7f4;color:#18352a;font-family:Arial,sans-serif}
header{background:#064b35;color:white;padding:22px 16px;text-align:center}
header a{color:white;text-decoration:none;font-weight:bold}
main{max-width:850px;margin:22px auto;padding:0 14px}
.profile,.listing{background:white;border:1px solid #dcebe1;border-radius:15px;padding:18px;margin-bottom:16px}
.profile{text-align:center}
.profile h1{color:#064b35;font-size:25px;margin:8px 0}
.verified{display:inline-block;background:#e4f5e9;color:#08734d;padding:6px 10px;border-radius:20px;font-size:13px;font-weight:bold}
.count{color:#08734d;font-weight:bold}
.listings{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px}
.listing{margin:0}
.listing img{width:100%;height:190px;object-fit:cover;border-radius:10px}
.listing h2{font-size:18px;color:#064b35}
.price{font-weight:bold;color:#08734d;font-size:19px}
.button{display:inline-block;background:#08734d;color:white;text-decoration:none;padding:11px 15px;border-radius:9px;font-weight:bold;margin-top:8px}
footer{text-align:center;padding:24px;color:#64756b;font-size:13px}
</style>
</head>
<body>
<header>
  <a href="/">GarangoDaaki — Toutes les opportunités du Centre-Est</a>
</header>
<main>
  <section class="profile">
    <h1>${escapeHtml(sellerName)}</h1>
    ${verified}
    <p>📍 ${escapeHtml(sellerCity)}</p>
    <p class="count">${listings.length} annonce(s) publiée(s)</p>
    
<a class="button" href="/?vendeur=${encodeURIComponent(sellerId)}">
  Voir le profil sur GarangoDaaki
</a>

<a class="button"
   href="https://wa.me/?text=${encodeURIComponent('Découvrez ma boutique sur GarangoDaaki : ' + pageUrl)}"
   target="_blank"
   rel="noopener noreferrer"
   style="background:#168b4c;margin-left:6px">
  📲 Partager cette boutique sur WhatsApp
</a>

  </section>
  <h2>Les annonces de cette boutique</h2>
  <section class="listings">
    ${cards}
  </section>
  ${emptyMessage}
</main>
<footer>
  GarangoDaaki — Achetez et vendez avec prudence.
</footer>
</body>
</html>`, 200, {
      'X-Robots-Tag': 'index, follow',
      'Cache-Control': 'public, max-age=300'
    });

  } catch (error) {
    console.error('Erreur boutique publique :', error);
    return textResponse('Impossible de charger cette boutique', 500);
  }
}
