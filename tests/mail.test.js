import { describe, expect, test } from 'vitest';
import { extractVerificationCode, normalizeApiMessage, sortMessagesByTimeDesc } from '../src/shared/mail.js';

describe('extractVerificationCode', () => {
  test('extracts six digit code from common text', () => {
    expect(extractVerificationCode('Your code is 123456')).toBe('123456');
  });

  test('returns empty string when no code exists', () => {
    expect(extractVerificationCode('hello')).toBe('');
  });
});

describe('normalizeApiMessage', () => {
  test('normalizes Graph style message', () => {
    const message = normalizeApiMessage({
      id: '1',
      subject: 'Code',
      bodyPreview: 'Your code is 123456',
      receivedDateTime: '2026-05-24T06:30:00Z',
      isRead: false,
      from: { emailAddress: { address: 'sender@example.com', name: 'Sender' } },
      body: { contentType: 'html', content: '<b>Your code is 123456</b>' },
    }, 'INBOX');

    expect(message).toMatchObject({
      id: '1',
      mailbox: 'INBOX',
      from: 'sender@example.com',
      fromName: 'Sender',
      subject: 'Code',
      preview: 'Your code is 123456',
      bodyType: 'html',
      isRead: false,
      code: '123456',
    });
  });
});

describe('sortMessagesByTimeDesc', () => {
  test('sorts newest first', () => {
    const sorted = sortMessagesByTimeDesc([
      { time: '2026-01-01T00:00:00Z' },
      { time: '2026-05-24T00:00:00Z' },
    ]);
    expect(sorted[0].time).toBe('2026-05-24T00:00:00Z');
  });
});
