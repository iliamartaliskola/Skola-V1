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
  'IFRAME',
  'IMG',
]);

const ALLOWED_ALIGN = new Set(['left', 'center', 'right', 'justify']);

export interface ParsedEmbedConfig {
  src: string;
  width: string;
  height: string;
  title: string;
  allow: string;
  scrolling: 'no' | 'yes' | 'auto';
}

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

export function isSafeImageUrl(rawSrc: string): boolean {
  const trimmed = rawSrc.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isPublicHttpsHost(host: string): boolean {
  const h = host.toLowerCase();
  if (!h || !h.includes('.')) return false;
  if (
    h === 'localhost' ||
    h.endsWith('.local') ||
    h === '127.0.0.1' ||
    h === '0.0.0.0' ||
    h.startsWith('10.') ||
    h.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(h)
  ) {
    return false;
  }
  return true;
}

export function isSafeEmbedUrl(rawSrc: string): boolean {
  const trimmed = rawSrc.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    return isPublicHttpsHost(parsed.hostname);
  } catch {
    return false;
  }
}

function convertDirectUrlToEmbed(rawUrl: string): ParsedEmbedConfig | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    parsed = new URL(withProtocol);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
  parsed.protocol = 'https:';
  if (!isPublicHttpsHost(parsed.hostname)) return null;

  const normalizedUrl = parsed.toString();
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname;
  const pathLower = path.toLowerCase();

  // Facebook: convert direct post/video/reel links or keep plugins/* as-is
  if (host === 'fb.watch' || host === 'facebook.com' || host.endsWith('.facebook.com')) {
    if (pathLower.startsWith('/plugins/') || pathLower.startsWith('/video/embed')) {
      return {
        src: normalizedUrl,
        width: '500',
        height: '520',
        title: 'Facebook embed',
        allow: 'autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen',
        scrolling: 'no',
      };
    }
    const isVideo =
      host === 'fb.watch' ||
      pathLower.includes('/videos/') ||
      pathLower.includes('/watch') ||
      pathLower.includes('/reel/');
    const pluginEndpoint = isVideo
      ? 'https://www.facebook.com/plugins/video.php'
      : 'https://www.facebook.com/plugins/post.php';
    return {
      src: `${pluginEndpoint}?href=${encodeURIComponent(normalizedUrl)}&show_text=true&width=500`,
      width: '500',
      height: isVideo ? '480' : '580',
      title: 'Facebook post',
      allow: 'autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen',
      scrolling: 'no',
    };
  }

  // YouTube
  if (host === 'youtu.be') {
    const id = path.replace(/^\/+/, '').split('/')[0];
    if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
      return {
        src: `https://www.youtube-nocookie.com/embed/${id}`,
        width: '560',
        height: '315',
        title: 'YouTube video',
        allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen',
        scrolling: 'no',
      };
    }
  }

  if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
    if (pathLower.startsWith('/embed/')) {
      return {
        src: normalizedUrl,
        width: '560',
        height: '315',
        title: 'YouTube video',
        allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen',
        scrolling: 'no',
      };
    }
    let id = parsed.searchParams.get('v') || '';
    if (!id && (pathLower.startsWith('/shorts/') || pathLower.startsWith('/live/'))) {
      id = path.replace(/^\/(shorts|live)\//i, '').split('/')[0] || '';
    }
    if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
      return {
        src: `https://www.youtube-nocookie.com/embed/${id}`,
        width: '560',
        height: '315',
        title: 'YouTube video',
        allow: 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen',
        scrolling: 'no',
      };
    }
  }

  // Vimeo
  if (host === 'vimeo.com' || host === 'www.vimeo.com') {
    const id = path.replace(/^\/+/, '').split('/')[0];
    if (id && /^\d{4,15}$/.test(id)) {
      return {
        src: `https://player.vimeo.com/video/${id}`,
        width: '560',
        height: '315',
        title: 'Vimeo video',
        allow: 'autoplay; fullscreen; picture-in-picture',
        scrolling: 'no',
      };
    }
  }

  // Instagram posts & reels
  if (host === 'instagram.com' || host === 'www.instagram.com') {
    const match = path.match(/^\/(p|reel|tv)\/([a-zA-Z0-9_-]+)/i);
    if (match) {
      return {
        src: `https://www.instagram.com/${match[1].toLowerCase()}/${match[2]}/embed`,
        width: '500',
        height: '580',
        title: 'Instagram post',
        allow: 'autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share',
        scrolling: 'no',
      };
    }
  }

  // Google Drive files -> preview embed
  if (host === 'drive.google.com') {
    const match = path.match(/^\/file\/d\/([a-zA-Z0-9_-]+)/i);
    if (match) {
      return {
        src: `https://drive.google.com/file/d/${match[1]}/preview`,
        width: '100%',
        height: '480',
        title: 'Google Drive document',
        allow: 'autoplay; fullscreen',
        scrolling: 'auto',
      };
    }
  }

  // Canva designs -> embed
  if (host === 'canva.com' || host === 'www.canva.com') {
    if (pathLower.includes('/design/') && !parsed.searchParams.has('embed')) {
      const canvaUrl = new URL(normalizedUrl);
      canvaUrl.searchParams.set('embed', '');
      return {
        src: canvaUrl.toString(),
        width: '100%',
        height: '480',
        title: 'Canva design',
        allow: 'fullscreen',
        scrolling: 'no',
      };
    }
  }

  // Fallback: embed any valid public HTTPS URL directly
  return {
    src: normalizedUrl,
    width: '100%',
    height: '500',
    title: 'Embedded content',
    allow: 'autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen',
    scrolling: 'auto',
  };
}

function sanitizeEmbedDimension(raw: string | null, fallback: string, allowPercent: boolean): string {
  const value = (raw || '').trim();
  if (!value) return fallback;
  if (allowPercent && /^\d{2,3}%$/.test(value)) {
    const num = Number.parseInt(value, 10);
    if (num >= 20 && num <= 100) return `${num}%`;
  }
  if (/^\d{2,4}(px)?$/i.test(value)) {
    const num = Number.parseInt(value, 10);
    const clamped = Math.min(Math.max(num, 120), 1400);
    return String(clamped);
  }
  return fallback;
}

function buildIframeFromAttributes(sourceEl: Element): HTMLIFrameElement | null {
  const rawSrc = sourceEl.getAttribute('src') || '';
  if (!isSafeEmbedUrl(rawSrc)) return null;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('src', rawSrc.trim());
  iframe.setAttribute(
    'width',
    sanitizeEmbedDimension(sourceEl.getAttribute('width'), '500', true),
  );
  iframe.setAttribute(
    'height',
    sanitizeEmbedDimension(sourceEl.getAttribute('height'), '480', false),
  );
  iframe.setAttribute(
    'title',
    (sourceEl.getAttribute('title') || 'Embedded post').trim().slice(0, 120),
  );
  iframe.setAttribute('style', 'border:none;overflow:hidden;max-width:100%');
  iframe.setAttribute('frameborder', '0');
  iframe.setAttribute('loading', 'lazy');
  iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  iframe.setAttribute('allowfullscreen', 'true');

  const scrollingAttr = (sourceEl.getAttribute('scrolling') || 'no').toLowerCase();
  if (scrollingAttr === 'yes' || scrollingAttr === 'auto' || scrollingAttr === 'no') {
    iframe.setAttribute('scrolling', scrollingAttr);
  } else {
    iframe.setAttribute('scrolling', 'no');
  }

  const allowAttr = (sourceEl.getAttribute('allow') || '').trim();
  if (allowAttr && /^[a-z0-9;\-\s*]+$/i.test(allowAttr)) {
    iframe.setAttribute('allow', allowAttr.slice(0, 240));
  } else {
    iframe.setAttribute(
      'allow',
      'autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen',
    );
  }

  return iframe;
}

export function parseEmbedInput(rawInput: string): ParsedEmbedConfig | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  if (/<iframe\b/i.test(trimmed) && typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(`<div>${trimmed}</div>`, 'text/html');
    const iframeEl = doc.querySelector('iframe');
    if (!iframeEl) return null;

    const rawSrc = (iframeEl.getAttribute('src') || '').trim();
    if (!isSafeEmbedUrl(rawSrc)) {
      return convertDirectUrlToEmbed(rawSrc);
    }

    const scrollingAttr = (iframeEl.getAttribute('scrolling') || 'no').toLowerCase();
    const scrolling: 'no' | 'yes' | 'auto' =
      scrollingAttr === 'yes' || scrollingAttr === 'auto' ? scrollingAttr : 'no';
    const allowAttr = (iframeEl.getAttribute('allow') || '').trim();

    return {
      src: rawSrc,
      width: sanitizeEmbedDimension(iframeEl.getAttribute('width'), '500', true),
      height: sanitizeEmbedDimension(iframeEl.getAttribute('height'), '480', false),
      title: (iframeEl.getAttribute('title') || 'Embedded post').trim().slice(0, 120),
      allow:
        allowAttr && /^[a-z0-9;\-\s*]+$/i.test(allowAttr)
          ? allowAttr.slice(0, 240)
          : 'autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share; fullscreen',
      scrolling,
    };
  }

  return convertDirectUrlToEmbed(trimmed);
}

export function buildEmbedHtml(config: ParsedEmbedConfig): string {
  const safeAttr = (val: string) =>
    val.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<div class="rich-embed"><iframe src="${safeAttr(config.src)}" width="${safeAttr(config.width)}" height="${safeAttr(config.height)}" title="${safeAttr(config.title)}" style="border:none;overflow:hidden;max-width:100%" scrolling="${config.scrolling}" frameborder="0" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen="true" allow="${safeAttr(config.allow)}"></iframe></div>`;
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

  const cleanNode = (node: Node, insideEmbedContainer = false): Node | null => {
    if (node.nodeType === Node.TEXT_NODE) {
      return document.createTextNode(node.textContent || '');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return null;
    }

    const el = node as HTMLElement;
    const tag = el.tagName.toUpperCase();

    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'OBJECT' || tag === 'EMBED') {
      return null;
    }

    if (tag === 'IFRAME') {
      const safeIframe = buildIframeFromAttributes(el);
      if (!safeIframe) return null;
      if (insideEmbedContainer) {
        return safeIframe;
      }
      const wrapper = document.createElement('div');
      wrapper.className = 'rich-embed';
      wrapper.appendChild(safeIframe);
      return wrapper;
    }

    if (tag === 'IMG') {
      const rawSrc = (el.getAttribute('src') || '').trim();
      if (!isSafeImageUrl(rawSrc)) return null;
      const img = document.createElement('img');
      img.setAttribute('src', rawSrc);
      const alt = (el.getAttribute('alt') || '').trim().slice(0, 160);
      if (alt) img.setAttribute('alt', alt);
      img.setAttribute('loading', 'lazy');
      img.setAttribute('referrerpolicy', 'no-referrer');
      return img;
    }

    // If tag is disallowed (e.g. font/h1/table), unwrap its children cleanly
    if (!ALLOWED_TAGS.has(tag)) {
      const frag = document.createDocumentFragment();
      el.childNodes.forEach((child) => {
        const cleaned = cleanNode(child, insideEmbedContainer);
        if (cleaned) frag.appendChild(cleaned);
      });
      return frag;
    }

    const isEmbedContainer = tag === 'DIV' && el.classList.contains('rich-embed');
    const cleanEl = document.createElement(tag.toLowerCase());

    if (isEmbedContainer) {
      cleanEl.className = 'rich-embed';
    }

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
      const cleaned = cleanNode(child, insideEmbedContainer || isEmbedContainer);
      if (cleaned) cleanEl.appendChild(cleaned);
    });

    if (isEmbedContainer && !cleanEl.querySelector('iframe')) {
      return null;
    }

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
