const isBrowser = typeof document !== 'undefined';

let latestMessages = [];
let latestAccountPayload = null;

export function escapeHtml(value = '') {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function parseAccountCard(text = '') {
  const firstLine = String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean) || '';
  if (!firstLine) return null;

  if (firstLine.includes('----')) {
    const parts = firstLine.split('----').map((part) => part.trim());
    if (parts.length < 4) return null;
    const [email, password, clientId, ...tokenParts] = parts;
    const refreshToken = tokenParts.join('----').trim();
    if (!email || !clientId || !refreshToken) return null;
    return { email: email.toLowerCase(), password, clientId, refreshToken };
  }

  if (firstLine.includes('|')) {
    const parts = firstLine.split('|').map((part) => part.trim());
    if (parts.length < 4) return null;
    const email = parts[0];
    const password = parts[1];
    const clientId = parts[parts.length - 1];
    const refreshToken = parts.slice(2, -1).join('|').trim();
    if (!email || !clientId || !refreshToken) return null;
    return { email: email.toLowerCase(), password, refreshToken, clientId };
  }

  return null;
}

export function formatRelativeTime(iso, now = Date.now()) {
  if (!iso) return '';
  const timestamp = Date.parse(iso);
  if (!Number.isFinite(timestamp)) return '';
  const diff = Math.max(0, now - timestamp);
  if (diff < 60_000) return '刚刚';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}分钟前`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}小时前`;
  const date = new Date(timestamp);
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

export function formatMailboxLabel(mailbox = '') {
  const normalized = String(mailbox || '').trim().toLowerCase();
  if (normalized === 'inbox') return '收件箱';
  if (normalized === 'junk' || normalized === 'junkemail' || normalized === 'junk email') {
    return '垃圾邮件';
  }
  return String(mailbox || '').trim();
}

export function renderMailListHtml(messages = [], now = Date.now()) {
  if (!messages.length) {
    return '<div class="empty">没有找到邮件</div>';
  }

  return messages.map((message, index) => {
    const unreadClass = message.isRead ? '' : ' mail-unread';
    const sender = message.fromName || message.from || '未知发件人';
    const subject = message.subject || '（无主题）';
    const preview = message.preview || '';
    const mailbox = message.mailbox || 'INBOX';
    const mailboxLabel = formatMailboxLabel(mailbox);
    const code = message.code || '';
    return `
      <article class="mail${unreadClass}" data-index="${index}">
        <div class="mail-row1">
          <div class="mail-from">${escapeHtml(sender)}</div>
          <div class="mail-time">${escapeHtml(formatRelativeTime(message.time, now))}</div>
        </div>
        <div class="mail-subject">${escapeHtml(subject)}</div>
        <div class="mail-row2">
          <div class="mail-preview">${escapeHtml(preview)}</div>
          <div class="mail-actions">
            <span class="badge">${escapeHtml(mailboxLabel)}</span>
            ${code ? `<button class="btn btn-ghost btn-sm copy-code" type="button" data-code="${escapeHtml(code)}">${escapeHtml(code)}</button>` : ''}
          </div>
        </div>
        <div class="mail-body"></div>
      </article>
    `;
  }).join('');
}

export function shouldShowRotatedTokenPanel() {
  return false;
}

export function findLatestVerificationMessage(messages = []) {
  const candidates = (Array.isArray(messages) ? messages : [])
    .filter((message) => String(message?.code || '').trim())
    .sort((left, right) => {
      const leftTime = Date.parse(left?.time || '') || 0;
      const rightTime = Date.parse(right?.time || '') || 0;
      return rightTime - leftTime;
    });
  return candidates[0] || null;
}

export function renderLatestCodePanelHtml(message, now = Date.now()) {
  if (!message?.code) {
    return '';
  }
  const sender = message.fromName || message.from || '未知发件人';
  const subject = message.subject || '（无主题）';
  const mailbox = message.mailbox || 'INBOX';
  const mailboxLabel = formatMailboxLabel(mailbox);
  const time = formatRelativeTime(message.time, now);
  return `
    <div class="latest-code-layout">
      <div class="latest-code-main">
        <div class="latest-code-value">${escapeHtml(message.code)}</div>
        <div class="latest-code-meta">
          <span>${escapeHtml(sender)}</span>
          <span>${escapeHtml(subject)}</span>
          <span>${escapeHtml(mailboxLabel)}</span>
          ${time ? `<span>${escapeHtml(time)}</span>` : ''}
        </div>
      </div>
      <button class="btn btn-primary copy-latest-code" type="button" data-code="${escapeHtml(message.code)}">复制验证码</button>
    </div>
  `;
}

function getElements() {
  return {
    accountInput: document.getElementById('accountInput'),
    countInput: document.getElementById('countInput'),
    inboxToggle: document.getElementById('inboxToggle'),
    junkToggle: document.getElementById('junkToggle'),
    loadBtn: document.getElementById('loadBtn'),
    refreshBtn: document.getElementById('refreshBtn'),
    clearInputBtn: document.getElementById('clearInputBtn'),
    clearLogBtn: document.getElementById('clearLogBtn'),
    statusText: document.getElementById('statusText'),
    latestCodePanel: document.getElementById('latestCodePanel'),
    latestCodeContent: document.getElementById('latestCodeContent'),
    resultPanel: document.getElementById('resultPanel'),
    countBadge: document.getElementById('countBadge'),
    transportBadge: document.getElementById('transportBadge'),
    mailList: document.getElementById('mailList'),
    logBox: document.getElementById('logBox'),
  };
}

function selectedMailboxes(elements) {
  const mailboxes = [];
  if (elements.inboxToggle.checked) mailboxes.push('INBOX');
  if (elements.junkToggle.checked) mailboxes.push('Junk');
  return mailboxes.length ? mailboxes : ['INBOX'];
}

function setStatus(elements, html) {
  elements.statusText.innerHTML = html;
}

function logLine(elements, message, type = 'info') {
  const line = document.createElement('div');
  line.className = `log-${type}`;
  line.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
  elements.logBox.appendChild(line);
  elements.logBox.scrollTop = elements.logBox.scrollHeight;
}

async function copyText(value) {
  await navigator.clipboard.writeText(String(value || ''));
}

function renderMessages(elements, response) {
  latestMessages = Array.isArray(response.messages) ? response.messages : [];
  const latestCodeMessage = findLatestVerificationMessage(latestMessages);
  elements.latestCodePanel.hidden = !latestCodeMessage;
  elements.latestCodeContent.innerHTML = latestCodeMessage
    ? renderLatestCodePanelHtml(latestCodeMessage)
    : '';
  elements.resultPanel.hidden = false;
  elements.countBadge.textContent = String(latestMessages.length);
  elements.transportBadge.textContent = response.transport
    ? `${response.transport} / ${response.tokenStrategy || 'token'}`
    : '';
  elements.mailList.innerHTML = renderMailListHtml(latestMessages);

  void response.nextRefreshToken;
}

function renderMailBody(bodyEl, message) {
  bodyEl.innerHTML = '';
  const body = message.body || message.preview || '';
  if (message.bodyType === 'html' || /<[^>]+>/.test(body)) {
    const iframe = document.createElement('iframe');
    iframe.className = 'mail-body-frame';
    iframe.sandbox = 'allow-same-origin';
    bodyEl.appendChild(iframe);
    const doc = iframe.contentDocument;
    doc.open();
    doc.write(`<style>
      body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:13px;color:#1f2328;padding:12px;margin:0;line-height:1.6;word-break:break-word}
      img{max-width:100%;height:auto}
      a{color:#1f6feb}
    </style>${body}`);
    doc.close();
    const resize = () => {
      iframe.style.height = `${Math.min(Math.max(doc.documentElement.scrollHeight + 12, 180), 520)}px`;
    };
    iframe.onload = resize;
    setTimeout(resize, 80);
    setTimeout(resize, 400);
    return;
  }

  const text = document.createElement('div');
  text.className = 'mail-body-text';
  text.textContent = body;
  bodyEl.appendChild(text);
}

function toggleMail(target) {
  const mailEl = target.closest('.mail');
  if (!mailEl) return;
  const wasExpanded = mailEl.classList.contains('expanded');
  document.querySelectorAll('.mail.expanded').forEach((item) => {
    item.classList.remove('expanded');
    const body = item.querySelector('.mail-body');
    if (body) body.innerHTML = '';
  });
  if (wasExpanded) return;
  const index = Number(mailEl.dataset.index);
  const message = latestMessages[index];
  if (!message) return;
  mailEl.classList.add('expanded');
  renderMailBody(mailEl.querySelector('.mail-body'), message);
}

async function loadMessages(elements) {
  const account = parseAccountCard(elements.accountInput.value);
  if (!account) {
    setStatus(elements, '请输入正确格式');
    logLine(elements, '账号卡密格式不正确', 'error');
    return;
  }

  const count = Number(elements.countInput.value) || 20;
  const mailboxes = selectedMailboxes(elements);
  latestAccountPayload = { ...account, count, mailboxes };
  localStorage.setItem('cf-hotmail-viewer-count', String(count));
  localStorage.setItem('cf-hotmail-viewer-mailboxes', JSON.stringify(mailboxes));

  elements.loadBtn.disabled = true;
  elements.refreshBtn.disabled = true;
  setStatus(elements, '<span class="spinner"></span> 加载中...');
  logLine(elements, `读取 ${account.email} (${mailboxes.map(formatMailboxLabel).join(', ')}) ...`, 'info');

  try {
    const response = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(latestAccountPayload),
    });
    const payload = await response.json();
    (payload.logs || []).forEach((line) => logLine(elements, line, payload.success ? 'info' : 'error'));
    if (!response.ok || !payload.success) {
      throw new Error(payload.error || `HTTP ${response.status}`);
    }
    renderMessages(elements, payload);
    setStatus(elements, `${payload.count} 封`);
    logLine(elements, `成功获取 ${payload.count} 封邮件`, 'success');
  } catch (error) {
    setStatus(elements, escapeHtml(error.message));
    logLine(elements, error.message, 'error');
  } finally {
    elements.loadBtn.disabled = false;
    elements.refreshBtn.disabled = false;
  }
}

function restorePreferences(elements) {
  const count = localStorage.getItem('cf-hotmail-viewer-count');
  if (count) elements.countInput.value = count;
  try {
    const mailboxes = JSON.parse(localStorage.getItem('cf-hotmail-viewer-mailboxes') || '[]');
    if (Array.isArray(mailboxes) && mailboxes.length) {
      elements.inboxToggle.checked = mailboxes.includes('INBOX');
      elements.junkToggle.checked = mailboxes.includes('Junk');
    }
  } catch {
    // Ignore malformed local preferences.
  }
}

export function initApp() {
  const elements = getElements();
  restorePreferences(elements);

  elements.loadBtn.addEventListener('click', () => loadMessages(elements));
  elements.refreshBtn.addEventListener('click', () => {
    if (latestAccountPayload) {
      elements.accountInput.value = [
        latestAccountPayload.email,
        latestAccountPayload.password || '',
        latestAccountPayload.refreshToken,
        latestAccountPayload.clientId,
      ].join('|');
    }
    loadMessages(elements);
  });
  elements.clearInputBtn.addEventListener('click', () => {
    elements.accountInput.value = '';
    elements.accountInput.focus();
  });
  elements.clearLogBtn.addEventListener('click', () => {
    elements.logBox.innerHTML = '';
  });
  elements.mailList.addEventListener('click', async (event) => {
    const copyButton = event.target.closest('.copy-code');
    if (copyButton) {
      event.stopPropagation();
      await copyText(copyButton.dataset.code || '');
      logLine(elements, `已复制验证码 ${copyButton.dataset.code}`, 'success');
      return;
    }
    toggleMail(event.target);
  });
  elements.latestCodePanel.addEventListener('click', async (event) => {
    const copyButton = event.target.closest('.copy-latest-code');
    if (!copyButton) return;
    await copyText(copyButton.dataset.code || '');
    logLine(elements, `已复制验证码 ${copyButton.dataset.code}`, 'success');
  });
}

if (isBrowser) {
  initApp();
}
