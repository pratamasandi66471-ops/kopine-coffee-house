const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);

export const sanitizeImageUrl = (url) => {
  if (!url) {
    return null;
  }

  const normalized = String(url).trim();
  if (!normalized) {
    return null;
  }

  try {
    const parsed = new URL(normalized);

    if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
      return null;
    }

    if (!parsed.hostname || parsed.hostname.length > 253) {
      return null;
    }

    return parsed.toString();
  } catch {
    return null;
  }
};
