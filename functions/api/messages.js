import { validateMessagesRequest } from '../../src/shared/account.js';
import { fetchMailboxMessages } from '../../src/worker/microsoft.js';

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export async function onRequestPost(context) {
  const payload = await readJson(context.request);
  if (!payload || typeof payload !== 'object') {
    return json({
      success: false,
      errorCode: 'invalid_json',
      error: 'Invalid JSON request body.',
      logs: [],
    }, 400);
  }

  const validation = validateMessagesRequest(payload);
  if (!validation.ok) {
    return json({
      success: false,
      errorCode: validation.errorCode,
      error: validation.error,
      logs: [],
    }, validation.status || 400);
  }

  const logs = [];
  const client = context.env?.microsoftClient || { fetchMailboxMessages };

  try {
    const result = await client.fetchMailboxMessages({
      ...validation.value,
      fetchImpl: fetch,
      log: (line) => logs.push(line),
    });
    const mergedLogs = Array.isArray(result.logs) && result.logs.length ? result.logs : logs;
    return json({
      success: true,
      messages: result.messages || [],
      count: Array.isArray(result.messages) ? result.messages.length : 0,
      transport: result.transport || '',
      tokenStrategy: result.tokenStrategy || '',
      nextRefreshToken: result.nextRefreshToken || '',
      logs: mergedLogs,
    });
  } catch (error) {
    return json({
      success: false,
      errorCode: error?.errorCode || 'request_failed',
      error: error?.message || String(error),
      logs: Array.isArray(error?.logs) && error.logs.length ? error.logs : logs,
    }, 502);
  }
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      Allow: 'POST, OPTIONS',
    },
  });
}
