import { widgetDocument } from '../lib/affiliates';
import { h, partnerLink, svgIcon } from '../lib/dom';

/* Each partner widget lives in an iframe that reports its own height. */
const frames = new Map<string, { frame: HTMLIFrameElement; shell: HTMLElement }>();
let seq = 0;

window.addEventListener('message', (e) => {
  const d = e.data as { type?: string; id?: string; height?: number } | null;
  if (!d || d.type !== 'wr-widget-height' || !d.id) return;
  const entry = frames.get(d.id);
  if (!entry || e.source !== entry.frame.contentWindow) return;
  const height = Math.max(0, Math.min(8000, Number(d.height) || 0));
  entry.frame.style.height = `${height}px`;
  if (height > 80) entry.shell.classList.add('is-loaded');
});

/**
 * A partner widget (GetYourGuide or Viator) with a loading skeleton and a
 * plain link as fallback when it cannot load (often an ad blocker).
 */
export function partnerWidget(opts: {
  markup: string;
  title: string;
  fallbackHref: string;
  fallbackLabel: string;
  skeletonCards?: number;
}): HTMLElement {
  for (const [id, entry] of frames) if (!entry.shell.isConnected) frames.delete(id);

  const id = `w${++seq}-${Date.now().toString(36)}`;
  const frame = h('iframe', { class: 'gyg-frame', title: opts.title, srcdoc: widgetDocument(opts.markup, id) });
  const skeleton = h(
    'div',
    { class: 'skeleton-list', 'aria-hidden': 'true' },
    Array.from({ length: opts.skeletonCards ?? 3 }, () =>
      h('div', { class: 'skeleton-card' }, h('div', { class: 'sk-img' }), h('div', { class: 'sk-lines' }, h('i'), h('i'), h('i'))),
    ),
  );
  const fallback = h(
    'div',
    { class: 'widget-fallback' },
    h('p', null, 'Live activities could not load here (an ad blocker may be hiding them).'),
    partnerLink(opts.fallbackHref, { class: 'text-link' }, opts.fallbackLabel, svgIcon('external', 14)),
  );
  const shell = h('div', { class: 'widget-shell' }, skeleton, frame, fallback);
  frames.set(id, { frame, shell });

  // If nothing has drawn after a while, offer the plain link instead.
  setTimeout(() => {
    if (!shell.classList.contains('is-loaded') && shell.isConnected) shell.classList.add('is-failed');
  }, 10000);
  return shell;
}
