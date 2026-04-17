/**
 * peptideCatalog.js
 *
 * Static catalog of peptide products currently carried at https://vrilpeptides.shop.
 * Claude's peptide recommendations are matched against this list so we can flag
 * availability and build a pre-filled cart URL for one-click checkout.
 *
 * Keep slugs URL-safe and stable — the shop consumes them in ?cart=<csv>&checkout=1.
 */

const SHOP_ORIGIN = 'https://vrilpeptides.shop';

const CATALOG = [
  // ── Longevity ──────────────────────────────────────────────────────────────
  { slug: 'ghk-cu',           canonical: 'GHK-Cu',            category: 'Longevity',
    aliases: ['ghk cu', 'ghkcu', 'copper peptide', 'copper tripeptide-1'] },
  { slug: 'nad',              canonical: 'NAD+',              category: 'Longevity',
    aliases: ['nad', 'nad plus', 'nicotinamide adenine dinucleotide'] },
  { slug: 'epithalon',        canonical: 'Epithalon',         category: 'Longevity',
    aliases: ['epitalon'] },
  { slug: 'mots-c',           canonical: 'MOTS-c',            category: 'Longevity',
    aliases: ['motsc', 'mots c'] },
  { slug: 'thymosin-alpha-1', canonical: 'Thymosin Alpha-1',  category: 'Longevity',
    aliases: ['tα1', 'ta-1', 'ta1', 'thymosin a1', 'thymosin alpha 1'] },
  { slug: 'kpv',              canonical: 'KPV',               category: 'Longevity',
    aliases: ['lysine-proline-valine'] },

  // ── Nootropic ──────────────────────────────────────────────────────────────
  { slug: 'selank',           canonical: 'Selank',            category: 'Nootropic',
    aliases: [] },
  { slug: 'semax',            canonical: 'Semax',             category: 'Nootropic',
    aliases: [] },
  { slug: 'dihexa',           canonical: 'Dihexa',            category: 'Nootropic',
    aliases: ['n-hexanoic-tyr-ile-(6) aminohexanoic amide'] },
  { slug: 'dsip',             canonical: 'DSIP',              category: 'Nootropic',
    aliases: ['delta sleep inducing peptide'] },

  // ── Peptide (general) ──────────────────────────────────────────────────────
  { slug: 'retatrutide',      canonical: 'Retatrutide',       category: 'Peptide',
    aliases: ['reta'] },
  { slug: 'melanotan-ii',     canonical: 'Melanotan II',      category: 'Peptide',
    aliases: ['melanotan 2', 'mt-2', 'mt2', 'melanotan'] },
  { slug: 'tirzepatide',      canonical: 'Tirzepatide',       category: 'Peptide',
    aliases: ['mounjaro', 'zepbound'] },
  { slug: 'tesamorelin',      canonical: 'Tesamorelin',       category: 'Peptide',
    aliases: ['egrifta'] },
  { slug: 'pt-141',           canonical: 'PT-141',            category: 'Peptide',
    aliases: ['bremelanotide', 'pt141', 'pt 141'] },
  { slug: 'oxytocin',         canonical: 'Oxytocin',          category: 'Peptide',
    aliases: [] },
  { slug: 'kisspeptin-10',    canonical: 'Kisspeptin-10',     category: 'Peptide',
    aliases: ['kisspeptin', 'kp-10', 'kp10'] },
  { slug: 'cjc-1295-no-dac',  canonical: 'CJC-1295 No DAC',   category: 'Peptide',
    aliases: ['cjc-1295', 'cjc 1295', 'cjc1295', 'modified grf 1-29', 'mod grf 1-29'] },
  { slug: 'gonadorelin',      canonical: 'Gonadorelin',       category: 'Peptide',
    aliases: ['gnrh'] },

  // ── Blend ──────────────────────────────────────────────────────────────────
  { slug: 'bpc-157-tb-500',   canonical: 'BPC-157 + TB-500',  category: 'Blend',
    aliases: [
      'bpc157 tb500', 'bpc 157 tb 500', 'bpc-157/tb-500',
      'bpc-157', 'bpc157', 'bpc 157', 'body protecting compound',
      'tb-500', 'tb500', 'tb 500', 'thymosin beta-4', 'thymosin beta 4', 'tβ4',
    ] },
  { slug: 'glow-stack',       canonical: 'GLOW Stack',        category: 'Blend',
    aliases: ['glow', 'ghk-cu + bpc-157 + tb-500', 'skin stack'] },
  { slug: 'cjc-1295-ipamorelin', canonical: 'CJC-1295 + Ipamorelin', category: 'Blend',
    aliases: [
      'cjc-1295 ipamorelin', 'cjc ipa', 'cjc/ipa', 'ipamorelin cjc-1295',
      'ipamorelin', 'ipa',
    ] },

  // ── Supply ─────────────────────────────────────────────────────────────────
  { slug: 'bacteriostatic-water', canonical: 'Bacteriostatic Water', category: 'Supply',
    aliases: ['bac water', 'bac-water', 'bacwater', 'bacteriostatic'] },
];

// Attach product_url lazily so it stays in sync with SHOP_ORIGIN.
for (const item of CATALOG) {
  item.url = `${SHOP_ORIGIN}/#${item.slug}`;
}

function normalize(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9+]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Find a catalog entry by name. Matches against canonical + aliases after
 * lowercasing and stripping punctuation/whitespace.
 * Returns the catalog entry, or null if no match.
 */
function findInCatalog(name) {
  const needle = normalize(name);
  if (!needle) return null;

  for (const item of CATALOG) {
    if (normalize(item.canonical) === needle) return item;
    if (normalize(item.slug) === needle) return item;
    for (const alias of item.aliases) {
      if (normalize(alias) === needle) return item;
    }
  }

  // Looser fallback: needle contains a canonical name (e.g. "BPC-157 daily" → BPC-157)
  for (const item of CATALOG) {
    if (needle.includes(normalize(item.canonical))) return item;
  }
  return null;
}

/**
 * Build a one-click checkout URL: ?cart=<csv>&checkout=1
 * Returns null when given no slugs.
 */
function buildCartUrl(slugs) {
  const clean = (slugs || []).filter(Boolean);
  if (clean.length === 0) return null;
  return `${SHOP_ORIGIN}/?cart=${clean.join(',')}&checkout=1`;
}

/**
 * Compact catalog listing suitable for embedding in an LLM prompt.
 * Groups by category to make goal-aligned matching easier for Claude.
 */
function catalogForPrompt() {
  const byCategory = CATALOG.reduce((acc, item) => {
    (acc[item.category] ||= []).push(item.canonical);
    return acc;
  }, {});
  return Object.entries(byCategory)
    .map(([cat, names]) => `- ${cat}: ${names.join(', ')}`)
    .join('\n');
}

module.exports = {
  SHOP_ORIGIN,
  CATALOG,
  findInCatalog,
  buildCartUrl,
  catalogForPrompt,
};
