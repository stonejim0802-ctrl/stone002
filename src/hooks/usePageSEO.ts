import { useEffect } from 'react';

interface PageSEOOptions {
  title: string;
  description?: string;
}

const DEFAULT_DESCRIPTION =
  '立即進入 Lumina Tales，與浪漫戀愛、奇幻冒險、懸疑推理、科幻未來等原創 AI 角色即時串流對話，並親手打造專屬角色與故事庫。';

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function usePageSEO({ title, description }: PageSEOOptions) {
  useEffect(() => {
    const cleanUrl = window.location.origin + window.location.pathname;
    const desc = description || DEFAULT_DESCRIPTION;

    document.title = title;
    upsertCanonical(cleanUrl);
    upsertMeta('property', 'og:url', cleanUrl);
    upsertMeta('property', 'og:title', title);
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'description', desc);
    upsertMeta('property', 'og:description', desc);
    upsertMeta('name', 'twitter:description', desc);
  }, [title, description]);
}
