// Build-time render of a canvas page, using the same runtime the browser uses (public/dc-lite.js),
// inside jsdom. Only the first frame is rendered (no componentDidMount, timers or observers).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import type { DcPage } from './dc';

const runtime = readFileSync(join(process.cwd(), 'public/dc-lite.js'), 'utf8');

export function prerender(page: DcPage, stateOverrides: Record<string, unknown> = {}): string {
  const dom = new JSDOM('<!doctype html><html><body><template id="t"></template><div id="r"></div></body></html>', {
    url: 'https://localhost/',
    runScripts: 'outside-only',
  });
  const { window } = dom;
  try {
    const tpl = window.document.getElementById('t') as HTMLTemplateElement;
    tpl.innerHTML = page.body;
    window.eval(runtime);
    window.eval(`${page.script}\n;window.__DcComponent = Component;`);
    const root = window.document.getElementById('r')!;
    (window as any).dcLite.renderStatic((window as any).__DcComponent, tpl, root, {}, stateOverrides);
    return root.innerHTML;
  } catch (err) {
    console.warn('[prerender] falling back to client-only render:', (err as Error).message);
    return '';
  } finally {
    window.close();
  }
}

// Plain-text helpers for <meta> tags.
export function textOf(html: string): string {
  return html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
}
