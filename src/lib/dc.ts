// Splits a canvas page (src/dc/*.dc.html) into the parts an Astro page needs:
// the <helmet> head content (fonts + styles), the template markup, and the Component script.
export interface DcPage {
  title: string;
  head: string;
  body: string;
  script: string;
}

export function parseDc(source: string): DcPage {
  const title = (source.match(/<title>([\s\S]*?)<\/title>/) || [, ''])[1].trim();
  const xdc = source.slice(source.indexOf('<x-dc>') + 6, source.indexOf('</x-dc>'));
  const hs = xdc.indexOf('<helmet>');
  const he = xdc.indexOf('</helmet>');
  const head = hs >= 0 ? xdc.slice(hs + 8, he) : '';
  const body = hs >= 0 ? xdc.slice(he + 9) : xdc;
  const sm = source.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/);
  const script = sm ? sm[1] : 'class Component extends DCLogic {}';
  return { title, head, body: body.trim(), script };
}
