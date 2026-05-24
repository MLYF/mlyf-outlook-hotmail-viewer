import { describe, expect, test, vi } from 'vitest';
import { fetchMailboxMessages } from '../src/worker/microsoft.js';

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('fetchMailboxMessages', () => {
  test('uses token fallback and returns normalized graph messages', async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(jsonResponse({ error: 'invalid_grant' }, 400))
      .mockResolvedValueOnce(jsonResponse({ access_token: 'at', refresh_token: 'next-rt' }))
      .mockResolvedValueOnce(jsonResponse({ value: [{
        id: 'm1',
        subject: 'Code',
        bodyPreview: 'Your code is 123456',
        receivedDateTime: '2026-05-24T06:30:00Z',
        from: { emailAddress: { address: 'sender@example.com' } },
      }] }));

    const logs = [];
    const result = await fetchMailboxMessages({
      clientId: 'client-id',
      refreshToken: 'rt',
      mailboxes: ['INBOX'],
      count: 5,
      fetchImpl,
      log: (line) => logs.push(line),
    });

    expect(result.transport).toBe('graph');
    expect(result.tokenStrategy).toBe('entra-consumers-delegated');
    expect(result.nextRefreshToken).toBe('next-rt');
    expect(result.messages[0].code).toBe('123456');
    expect(logs[0]).toContain('entra-common-delegated failed');
  });
});
