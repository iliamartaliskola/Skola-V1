const ALLOWED_TAGS = new Set([
  'P',
  'BR',
  'STRONG',
  'B',
  'EM',
  'I',
  'U',
  'S',
  'STRIKE',
  'H2',
  'H3',
  'H4',
  'UL',
  'OL',
  'LI',
  'BLOCKQUOTE',
  'A',
  'DIV',
  'SPAN',
]);

const ALLOWED_ALIGN = new Set(['left', 'center', 'right', 'justify']);

export function isSafeHref(rawHref: string): boolean {
  const trimmed = rawHref.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return true;
  try {
    const parsed = new URL(trimmed, 'https://example.org');
    return (
      parsed.protocol === 'http:' ||
      parsed.protocol === 'https:' ||
      parsed.protocol === 'mailto:' ||
      parsed.protocol === 'tel:'
    );
  } catch {
    return false;
  }
}

export function normalizeLinkUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('tel:') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('#')
  ) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function sanitizeRichHtml(input: string): string {
  if (!input) return '';
  if (typeof DOMParser === 'undefined') {
    return input.replace(/<[^>]*>/g, '');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${input}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return '';

  const cleanNode = (node: Node): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'EMBED') {
      return null;
    }

    // If tag is disallowed (e.g. font/h1/table), unwrap its children cleanly
    if (!ALLOWED_TAGS.has(tag)) {
      const frag = document.createDocumentFragment();
      el.childNodes.forEach((child) => {
        const cleaned = cleanNode(child);
        if (cleaned) frag.appendChild(cleaned);
      });
      return frag;
    }

    const cleanEl = document.createElement(tag.toLowerCase());

    if (tag === 'A') {
      const href = el.getAttribute('href') || '';
      if (isSafeHref(href)) {
        cleanEl.setAttribute('href', href.trim());
        if (!href.trim().startsWith('#') && !href.trim().startsWith('/')) {
          cleanEl.setAttribute('target', '_blank');
          cleanEl.setAttribute('rel', 'noopener noreferrer');
        }
      }
    }

    const align = el.style?.textAlign?.toLowerCase();
    if (align && ALLOWED_ALIGN.has(align)) {
      cleanEl.style.textAlign = align;
    }

    el.childNodes.forEach((child) => {
      const cleaned = cleanNode(child);
      if (cleaned) cleanEl.appendChild(cleaned);
    });

    return cleanEl;
  };

  const outContainer = document.createElement('div');
  root.childNodes.forEach((child) => {
    const cleaned = cleanNode(child);
    if (cleaned) outContainer.appendChild(cleaned);
  });

  return outContainer.innerHTML;
}

export function stripHtml(input: string): string {
  if (!input) return '';
  if (!input.includes('<')) return input;
  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(input, 'text/html');
    return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
  }
  return input.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function hasHtmlMarkup(input: string): boolean {
  return /<[a-z][\s\S]*>/i.test(input);
}
