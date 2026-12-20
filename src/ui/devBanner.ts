import { config } from '../config';
import { missingAffiliateIds } from '../lib/affiliates';
import { h, svgIcon } from '../lib/dom';

/** Reminds the site owner (only in `npm run dev`) which affiliate IDs are still empty. */
export function warnMissingIds() {
  const missing = missingAffiliateIds();
  if (!missing.length) return;
  const msg = `Affiliate IDs missing in src/config.ts: ${missing.join(', ')}. Links work but will not earn commission.`;
  if (!import.meta.env.DEV) {
    console.warn(`[${config.siteName}] ${msg}`);
    return;
  }
  const banner = h(
    'div',
    { class: 'dev-banner', role: 'note' },
    h('span', null, msg),
    h('button', { type: 'button', 'aria-label': 'Dismiss', onclick: () => banner.remove() }, svgIcon('close', 14)),
  );
  document.body.append(banner);
}
