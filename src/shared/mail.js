export function stripHtmlTags(value = '') {
  return String(value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractVerificationCode(value = '') {
  const text = String(value || '');
  const patterns = [
    /(?:verification\s*code|security\s*code|login\s*code|enter\s+this\s+code|code(?:\s+is)?)[^0-9]{0,32}(\d{6})(?!\d)/i,
    /\b(\d{6})\b/,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) {
      return match[1];
    }
  }

  return '';
}

function pickString(values = []) {
  for (const value of values) {
    const normalized = String(value || '').trim();
    if (normalized) {
      return normalized;
    }
  }
  return '';
}

function normalizeSender(message = {}) {
  const sender = message.from || message.From || message.sender || {};
  const emailAddress = sender.emailAddress || sender.EmailAddress || sender;
  return {
    from: pickString([
      emailAddress.address,
      emailAddress.Address,
      message.from_email,
      message.sender_email,
    ]),
    fromName: pickString([
      emailAddress.name,
      emailAddress.Name,
    ]),
  };
}

function normalizeBody(message = {}) {
  const bodyObject = message.body || message.Body || {};
  if (typeof bodyObject === 'string') {
    return bodyObject;
  }
  return pickString([
    bodyObject.content,
    bodyObject.Content,
    message.text,
    message.html,
    message.content,
  ]);
}

export function normalizeApiMessage(message = {}, mailbox = 'INBOX') {
  const { from, fromName } = normalizeSender(message);
  const bodyObject = message.body || message.Body || {};
  const body = normalizeBody(message);
  const bodyTypeRaw = pickString([
    bodyObject.contentType,
    bodyObject.ContentType,
    message.bodyType,
  ]);
  const bodyType = /html/i.test(bodyTypeRaw) || /<[^>]+>/.test(body) ? 'html' : 'text';
  const preview = pickString([
    message.bodyPreview,
    message.BodyPreview,
    message.preview,
    bodyType === 'html' ? stripHtmlTags(body).slice(0, 500) : String(body).slice(0, 500),
  ]);
  const subject = pickString([message.subject, message.Subject, message.title]);
  const time = pickString([
    message.receivedDateTime,
    message.ReceivedDateTime,
    message.date,
    message.time,
  ]);
  const searchable = [
    subject,
    preview,
    bodyType === 'html' ? stripHtmlTags(body) : body,
    from,
  ].join('\n');

  return {
    id: pickString([message.id, message.Id, message.internetMessageId, message.message_id]),
    mailbox,
    from,
    fromName,
    subject,
    preview,
    body,
    bodyType,
    time,
    isRead: message.isRead === undefined ? true : Boolean(message.isRead),
    code: extractVerificationCode(searchable),
  };
}

export function sortMessagesByTimeDesc(messages = []) {
  return messages.slice().sort((left, right) => {
    const leftTime = Date.parse(left.time || '') || 0;
    const rightTime = Date.parse(right.time || '') || 0;
    return rightTime - leftTime;
  });
}
