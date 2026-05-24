import { normalizeApiMessage, sortMessagesByTimeDesc } from '../shared/mail.js';

const GRAPH_SCOPES = 'offline_access https://graph.microsoft.com/Mail.Read https://graph.microsoft.com/User.Read';
const GRAPH_DEFAULT_SCOPE = 'https://graph.microsoft.com/.default';
const GRAPH_API_BASE = 'https://graph.microsoft.com/v1.0/me/mailFolders';
const OUTLOOK_API_BASE = 'https://outlook.office.com/api/v2.0/me/mailfolders';

const TOKEN_STRATEGIES = [
  {
    name: 'entra-common-delegated',
    url: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    extraData: { scope: GRAPH_SCOPES },
  },
  {
    name: 'entra-consumers-delegated',
    url: 'https://login.microsoftonline.com/consumers/oauth2/v2.0/token',
    extraData: { scope: GRAPH_SCOPES },
  },
  {
    name: 'entra-common-default',
    url: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    extraData: { scope: GRAPH_DEFAULT_SCOPE },
  },
  {
    name: 'entra-common-outlook',
    url: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    extraData: {},
  },
];

const TRANSPORT_PLANS = [
  {
    transport: 'graph',
    strategyNames: ['entra-common-delegated', 'entra-consumers-delegated', 'entra-common-default'],
  },
  {
    transport: 'outlook',
    strategyNames: ['entra-common-outlook', 'entra-common-delegated', 'entra-consumers-delegated'],
  },
];

function getFetch(fetchImpl) {
  const resolved = fetchImpl || globalThis.fetch;
  if (typeof resolved !== 'function') {
    throw new Error('A fetch implementation is required.');
  }
  return resolved;
}

function resolveStrategy(name) {
  return TOKEN_STRATEGIES.find((item) => item.name === name) || TOKEN_STRATEGIES[0];
}

function mailboxId(mailbox = 'INBOX') {
  return String(mailbox || '').trim().toLowerCase() === 'junk' ? 'junkemail' : 'inbox';
}

async function readJsonOrText(response) {
  const text = await response.text();
  if (!text) {
    return {};
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function errorTextFromPayload(payload, fallback = '') {
  if (!payload || typeof payload === 'string') {
    return String(payload || fallback || '').trim();
  }
  return String(
    payload.error_description
    || payload.error?.message
    || payload.error
    || payload.message
    || fallback
    || ''
  ).trim();
}

export function classifyMicrosoftError(message = '') {
  const text = String(message || '').toLowerCase();
  if (text.includes('invalid_grant') || text.includes('aadsts70000')) return 'invalid_grant';
  if (text.includes('invalid_client')) return 'invalid_client';
  if (text.includes('unauthorized') || text.includes('401')) return 'unauthorized';
  if (text.includes('429') || text.includes('too many requests') || text.includes('rate')) return 'rate_limited';
  if (text.includes('network') || text.includes('fetch failed') || text.includes('timeout')) return 'network_error';
  return 'request_failed';
}

async function exchangeRefreshToken({ clientId, refreshToken, strategyName, fetchImpl, signal }) {
  const fetcher = getFetch(fetchImpl);
  const strategy = resolveStrategy(strategyName);
  const body = new URLSearchParams({
    client_id: clientId,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
    ...(strategy.extraData || {}),
  });
  const response = await fetcher(strategy.url, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
    },
    body: body.toString(),
    signal,
  });
  const payload = await readJsonOrText(response);
  if (!response.ok) {
    throw new Error(errorTextFromPayload(payload, `HTTP ${response.status}`));
  }
  const accessToken = String(payload?.access_token || '').trim();
  if (!accessToken) {
    throw new Error(errorTextFromPayload(payload, 'token response missing access_token'));
  }
  return {
    accessToken,
    nextRefreshToken: String(payload?.refresh_token || '').trim(),
    tokenStrategy: strategy.name,
  };
}

async function fetchGraphMailbox({ accessToken, mailbox, count, fetchImpl, signal }) {
  const fetcher = getFetch(fetchImpl);
  const query = new URLSearchParams({
    $top: String(Math.max(1, Math.min(50, Number(count) || 20))),
    $select: 'id,internetMessageId,subject,from,bodyPreview,body,receivedDateTime,toRecipients,ccRecipients,bccRecipients,isRead',
    $orderby: 'receivedDateTime desc',
  });
  const response = await fetcher(`${GRAPH_API_BASE}/${mailboxId(mailbox)}/messages?${query}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    signal,
  });
  const payload = await readJsonOrText(response);
  if (!response.ok) {
    throw new Error(errorTextFromPayload(payload, `HTTP ${response.status}`));
  }
  return Array.isArray(payload?.value) ? payload.value : [];
}

async function fetchOutlookMailbox({ accessToken, mailbox, count, fetchImpl, signal }) {
  const fetcher = getFetch(fetchImpl);
  const query = new URLSearchParams({
    $top: String(Math.max(1, Math.min(50, Number(count) || 20))),
    $select: 'Id,Subject,From,BodyPreview,Body,ReceivedDateTime,ToRecipients,CcRecipients,BccRecipients,IsRead',
    $orderby: 'ReceivedDateTime desc',
  });
  const response = await fetcher(`${OUTLOOK_API_BASE}/${mailboxId(mailbox)}/messages?${query}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    signal,
  });
  const payload = await readJsonOrText(response);
  if (!response.ok) {
    throw new Error(errorTextFromPayload(payload, `HTTP ${response.status}`));
  }
  return Array.isArray(payload?.value) ? payload.value : [];
}

export async function fetchMailboxMessages(options = {}) {
  const {
    clientId,
    refreshToken,
    mailboxes = ['INBOX', 'Junk'],
    count = 20,
    fetchImpl,
    signal,
    log = null,
  } = options;
  const logs = [];
  const addLog = (line) => {
    logs.push(line);
    if (typeof log === 'function') {
      log(line);
    }
  };

  const errors = [];
  for (const plan of TRANSPORT_PLANS) {
    for (const strategyName of plan.strategyNames) {
      try {
        const token = await exchangeRefreshToken({
          clientId,
          refreshToken,
          strategyName,
          fetchImpl,
          signal,
        });
        const messages = [];
        for (const mailbox of mailboxes) {
          const rawMessages = plan.transport === 'graph'
            ? await fetchGraphMailbox({ accessToken: token.accessToken, mailbox, count, fetchImpl, signal })
            : await fetchOutlookMailbox({ accessToken: token.accessToken, mailbox, count, fetchImpl, signal });
          messages.push(...rawMessages.map((message) => normalizeApiMessage(message, mailbox)));
        }
        addLog(`${plan.transport}/${strategyName} succeeded`);
        return {
          messages: sortMessagesByTimeDesc(messages),
          transport: plan.transport,
          tokenStrategy: strategyName,
          nextRefreshToken: token.nextRefreshToken,
          logs,
        };
      } catch (error) {
        const message = error?.message || String(error);
        const line = `${plan.transport}/${strategyName} failed: ${message}`;
        errors.push(line);
        addLog(line);
      }
    }
  }

  const error = new Error(`Microsoft mailbox request failed: ${errors.join(' | ')}`);
  error.errorCode = classifyMicrosoftError(error.message);
  error.logs = logs;
  throw error;
}
