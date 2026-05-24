import { describe, expect, test, vi } from 'vitest';
import { onRequestPost } from '../functions/api/messages.js';

describe('messages route', () => {
  test('rejects missing request fields', async () => {
    const response = await onRequestPost({
      request: new Request('https://example.com/api/messages', {
        method: 'POST',
        body: JSON.stringify({ email: 'user@hotmail.com' }),
      }),
    });
    const payload = await response.json();
    expect(response.status).toBe(400);
    expect(payload.success).toBe(false);
    expect(payload.errorCode).toBe('missing_fields');
  });

  test('returns success payload from injected Microsoft client', async () => {
    const microsoftClient = {
      fetchMailboxMessages: vi.fn().mockResolvedValue({
        messages: [{ id: 'm1', time: '2026-05-24T00:00:00Z' }],
        transport: 'graph',
        tokenStrategy: 'entra-common-delegated',
        nextRefreshToken: '',
        logs: ['ok'],
      }),
    };
    const response = await onRequestPost({
      request: new Request('https://example.com/api/messages', {
        method: 'POST',
        body: JSON.stringify({
          email: 'user@hotmail.com',
          clientId: 'client-id',
          refreshToken: 'rt',
          count: 5,
        }),
      }),
      env: { microsoftClient },
    });
    const payload = await response.json();
    expect(response.status).toBe(200);
    expect(payload.success).toBe(true);
    expect(payload.count).toBe(1);
  });
});
