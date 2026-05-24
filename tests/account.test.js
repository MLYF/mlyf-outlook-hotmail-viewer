import { describe, expect, test } from 'vitest';
import { parseAccountCard, validateMessagesRequest } from '../src/shared/account.js';

describe('parseAccountCard', () => {
  test('parses pipe format with token before client id', () => {
    expect(parseAccountCard('user@hotmail.com|pw|rt-token|client-id')).toEqual({
      email: 'user@hotmail.com',
      password: 'pw',
      refreshToken: 'rt-token',
      clientId: 'client-id',
    });
  });

  test('parses dash format with client id before token', () => {
    expect(parseAccountCard('user@hotmail.com----pw----client-id----rt-token')).toEqual({
      email: 'user@hotmail.com',
      password: 'pw',
      clientId: 'client-id',
      refreshToken: 'rt-token',
    });
  });

  test('returns null for invalid input', () => {
    expect(parseAccountCard('missing-token')).toBeNull();
  });
});

describe('validateMessagesRequest', () => {
  test('normalizes request count and mailboxes', () => {
    expect(validateMessagesRequest({
      email: 'USER@HOTMAIL.COM',
      clientId: 'client-id',
      refreshToken: 'rt',
      count: 80,
      mailboxes: ['inbox', 'junk email', 'bad'],
    })).toEqual({
      ok: true,
      value: {
        email: 'user@hotmail.com',
        password: '',
        clientId: 'client-id',
        refreshToken: 'rt',
        count: 50,
        mailboxes: ['INBOX', 'Junk'],
      },
    });
  });

  test('rejects missing required fields', () => {
    const result = validateMessagesRequest({ email: 'user@hotmail.com' });
    expect(result.ok).toBe(false);
    expect(result.errorCode).toBe('missing_fields');
  });
});
