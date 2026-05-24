const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value = '') {
  return String(value || '').trim().toLowerCase();
}

export function parseAccountCard(text = '') {
  const firstLine = String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean) || '';

  if (!firstLine) {
    return null;
  }

  if (firstLine.includes('----')) {
    const parts = firstLine.split('----').map((part) => part.trim());
    if (parts.length < 4) {
      return null;
    }
    const [email, password, clientId, ...tokenParts] = parts;
    const refreshToken = tokenParts.join('----').trim();
    if (!email || !clientId || !refreshToken) {
      return null;
    }
    return {
      email: normalizeEmail(email),
      password,
      clientId,
      refreshToken,
    };
  }

  if (firstLine.includes('|')) {
    const parts = firstLine.split('|').map((part) => part.trim());
    if (parts.length < 4) {
      return null;
    }
    const email = parts[0];
    const password = parts[1];
    const clientId = parts[parts.length - 1];
    const refreshToken = parts.slice(2, -1).join('|').trim();
    if (!email || !clientId || !refreshToken) {
      return null;
    }
    return {
      email: normalizeEmail(email),
      password,
      refreshToken,
      clientId,
    };
  }

  return null;
}

export function normalizeMailbox(value = '') {
  const normalized = String(value || '').trim().toLowerCase();
  if (/^junk(?:\s*e-?mail|\s*email)?$/.test(normalized) || normalized === 'junkemail') {
    return 'Junk';
  }
  if (normalized === 'inbox' || normalized === 'in') {
    return 'INBOX';
  }
  return '';
}

export function normalizeMailboxes(values) {
  const source = Array.isArray(values) && values.length ? values : ['INBOX', 'Junk'];
  const seen = new Set();
  const result = [];

  for (const item of source) {
    const mailbox = normalizeMailbox(item);
    if (!mailbox || seen.has(mailbox)) {
      continue;
    }
    seen.add(mailbox);
    result.push(mailbox);
  }

  return result.length ? result : ['INBOX'];
}

export function normalizeCount(value, fallback = 20) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return fallback;
  }
  return Math.max(1, Math.min(50, Math.floor(numeric)));
}

export function validateMessagesRequest(payload = {}) {
  const email = normalizeEmail(payload.email);
  const password = String(payload.password || '');
  const clientId = String(payload.clientId || '').trim();
  const refreshToken = String(payload.refreshToken || '').trim();

  if (!email || !EMAIL_PATTERN.test(email) || !clientId || !refreshToken) {
    return {
      ok: false,
      status: 400,
      errorCode: 'missing_fields',
      error: 'Missing email, clientId, or refreshToken.',
    };
  }

  return {
    ok: true,
    value: {
      email,
      password,
      clientId,
      refreshToken,
      count: normalizeCount(payload.count),
      mailboxes: normalizeMailboxes(payload.mailboxes),
    },
  };
}
