import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import {
  findLatestVerificationMessage,
  formatRelativeTime,
  formatMailboxLabel,
  renderLatestCodePanelHtml,
  renderMailListHtml,
  shouldShowRotatedTokenPanel,
} from '../public/app.js';

describe('page title copy', () => {
  test('uses MLYF title and does not show Cloudflare Pages in the header', () => {
    const html = readFileSync(resolve('public/index.html'), 'utf8');
    expect(html).toContain('MLYF Outlook/Hot Mail Viewer');
    expect(html).not.toContain('Cloudflare Pages');
    expect(html).toContain('Microsoft Graph');
    expect(html).toContain('Outlook REST');
  });
});

describe('formatRelativeTime', () => {
  test('formats recent minutes', () => {
    const now = Date.parse('2026-05-24T06:30:00Z');
    expect(formatRelativeTime('2026-05-24T06:25:00Z', now)).toBe('5分钟前');
  });
});

describe('renderMailListHtml', () => {
  test('renders code and localized mailbox badges', () => {
    const html = renderMailListHtml([{
      from: 'sender@example.com',
      fromName: '',
      subject: 'Code',
      preview: 'Your code is 123456',
      time: '2026-05-24T06:25:00Z',
      mailbox: 'Junk',
      code: '123456',
      isRead: false,
    }], Date.parse('2026-05-24T06:30:00Z'));
    expect(html).toContain('123456');
    expect(html).toContain('垃圾邮件');
    expect(html).not.toContain('>Junk<');
    expect(html).toContain('mail-unread');
  });
});

describe('formatMailboxLabel', () => {
  test('formats mailbox names in Chinese for display', () => {
    expect(formatMailboxLabel('INBOX')).toBe('收件箱');
    expect(formatMailboxLabel('Junk')).toBe('垃圾邮件');
    expect(formatMailboxLabel('Archive')).toBe('Archive');
  });
});

describe('shouldShowRotatedTokenPanel', () => {
  test('never shows refresh token rotation UI', () => {
    expect(shouldShowRotatedTokenPanel('new-refresh-token')).toBe(false);
    expect(shouldShowRotatedTokenPanel('')).toBe(false);
  });
});

describe('findLatestVerificationMessage', () => {
  test('selects the newest message that has a verification code', () => {
    const message = findLatestVerificationMessage([
      { subject: 'newest without code', time: '2026-05-24T06:30:00Z' },
      { subject: 'older code', code: '111111', time: '2026-05-24T06:10:00Z' },
      { subject: 'newer code', code: '222222', time: '2026-05-24T06:20:00Z' },
    ]);
    expect(message.subject).toBe('newer code');
    expect(message.code).toBe('222222');
  });

  test('returns null when no message has a code', () => {
    expect(findLatestVerificationMessage([{ subject: 'hello' }])).toBeNull();
  });
});

describe('renderLatestCodePanelHtml', () => {
  test('renders latest code details and copy button', () => {
    const html = renderLatestCodePanelHtml({
      code: '654321',
      subject: 'Login code',
      from: 'sender@example.com',
      mailbox: 'INBOX',
      time: '2026-05-24T06:25:00Z',
    }, Date.parse('2026-05-24T06:30:00Z'));
    expect(html).toContain('654321');
    expect(html).toContain('Login code');
    expect(html).toContain('收件箱');
    expect(html).not.toContain('>INBOX<');
    expect(html).toContain('copy-latest-code');
  });
});
