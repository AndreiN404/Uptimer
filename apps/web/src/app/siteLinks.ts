function normalizeLink(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    return ['https:', 'http:', 'mailto:'].includes(url.protocol) ? trimmed : null;
  } catch {
    return null;
  }
}

// Build-time configurable links around the status page. An unset link is not shown.
export const SITE_LINKS = {
  help: normalizeLink(import.meta.env.VITE_LINK_HELP),
  app: normalizeLink(import.meta.env.VITE_LINK_APP),
  website: normalizeLink(import.meta.env.VITE_LINK_WEBSITE),
  privacy: normalizeLink(import.meta.env.VITE_LINK_PRIVACY),
  contact: normalizeLink(import.meta.env.VITE_LINK_CONTACT),
};
