import { currentSlot, slotHeaders, rememberSlot } from './session-slot.js';

const MESSAGE_LIMIT = 2000;
const REQUEST_TIMEOUT = 45000;

/** The model's prose never becomes a link. Only allow local, server-supplied sources. */
export function sourceHref(value, origin) {
  if (typeof value !== 'string' || !/^\/(?:app|portfolio)\//.test(value) || /[\\\u0000-\u0020\u007f]|%(?:5c|0[0-9a-f]|1[0-9a-f]|7f)/i.test(value)) return '';
  try {
    const url = new URL(value, origin);
    return url.origin === origin && /^\/(?:app|portfolio)\//.test(url.pathname) ? `${url.pathname}${url.search}${url.hash}` : '';
  } catch { return ''; }
}

/** Only public profile photos from Showlio storage are shown in creator cards. */
export function avatarSrc(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && /^\/storage\/v1\/object\/public\/avatars\/[\w/-]+\.(?:png|jpe?g|webp)$/i.test(url.pathname) && !url.search ? url.href : '';
  } catch { return ''; }
}

/**
 * The reply as safe DOM: paragraphs, "- " bullet lists and **highlighted** words. Every piece of text is
 * set with textContent, so nothing the model writes can become markup.
 */
export function richReply(text, doc = document) {
  const fragment = doc.createDocumentFragment();
  const inline = (parent, line) => {
    String(line).split(/(\*\*[^*\n]{1,80}\*\*)/g).forEach((part) => {
      if (!part) return;
      if (/^\*\*[^*\n]+\*\*$/.test(part)) {
        const key = doc.createElement('strong');
        key.className = 'assistant-key';
        key.textContent = part.slice(2, -2);
        parent.append(key);
      } else parent.append(doc.createTextNode(part.replace(/\*\*/g, '')));
    });
  };
  for (const block of String(text).split(/\n\s*\n/)) {
    const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
    let list = null;
    let paragraph = null;
    for (const line of lines) {
      const bullet = /^(?:[-•*]|\d+[.)])\s+(.*)$/.exec(line);
      if (bullet) {
        if (!list) { list = doc.createElement(/^\d/.test(line) ? 'ol' : 'ul'); list.className = 'assistant-list'; fragment.append(list); paragraph = null; }
        const item = doc.createElement('li');
        inline(item, bullet[1]);
        list.append(item);
      } else {
        list = null;
        if (!paragraph) { paragraph = doc.createElement('p'); fragment.append(paragraph); } else paragraph.append(doc.createElement('br'));
        inline(paragraph, line);
      }
    }
  }
  return fragment;
}

export function chatPayload(message, history, context) {
  const text = typeof message === 'string' ? message.trim() : '';
  if (!text) throw new Error('Write a question to get started.');
  if (text.length > MESSAGE_LIMIT) throw new Error('Keep your question under 2,000 characters.');
  return {
    message: text,
    history: (Array.isArray(history) ? history : [])
      .filter((turn) => turn && ['user', 'assistant'].includes(turn.role) && typeof turn.content === 'string' && turn.content.trim())
      .slice(-8).map(({ role, content }) => ({ role, content: content.trim().slice(0, MESSAGE_LIMIT) })),
    context: context === 'workspace' ? 'workspace' : 'landing',
  };
}

function mountAssistant() {
  if (document.getElementById('showlio-assistant')) return;
  const workspace = location.pathname.startsWith('/app');
  const context = workspace ? 'workspace' : 'landing';
  const root = document.createElement('div');
  root.id = 'showlio-assistant';
  root.className = `assistant assistant--${context}`;
  const paths = {
    spark: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z"/><path d="m20 2 .5 1.5L22 4l-1.5.5L20 6l-.5-1.5L18 4l1.5-.5L20 2Z"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    arrow: '<path d="M7 17 17 7M7 7h10v10"/>',
    send: '<path d="m12 19 0-14M6 11l6-6 6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    person: '<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',
    project: '<rect x="3" y="5" width="18" height="15" rx="3"/><path d="m8 5 1-2h6l1 2M3 11h18"/>',
  };
  const icon = (name) => `<svg class="assistant-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.spark}</svg>`;
  // This markup is static; all user, provider and source text is assigned with textContent.
  root.innerHTML = `
    <button class="assistant-launcher" type="button" aria-label="Open Showlio assistant" aria-controls="assistant-panel" aria-expanded="false"><span class="assistant-brand" aria-hidden="true"><img src="/assets/images/favicon.png" alt="" width="22" height="22" decoding="async"></span><span>Ask Showlio</span></button>
    <section class="assistant-panel" id="assistant-panel" role="dialog" aria-modal="false" aria-labelledby="assistant-title" hidden>
      <header class="assistant-header">
        <span class="assistant-brand-mark"><img src="/assets/images/favicon.png" alt="" width="24" height="24" decoding="async"></span>
        <div class="assistant-heading"><h2 id="assistant-title" tabindex="-1">Showlio assistant</h2><p>${workspace ? 'Find people. Discover work.' : 'A little help getting started.'}</p></div>
        <button class="assistant-icon-button assistant-new" type="button" aria-label="Start a new chat" title="New chat">${icon('plus')}</button>
        <button class="assistant-icon-button assistant-close" type="button" aria-label="Close assistant">${icon('close')}</button>
      </header>
      <div class="assistant-scroll">
        <div class="assistant-welcome">
          <span class="assistant-welcome-mark" aria-hidden="true"><img src="/assets/images/favicon.png" alt="" width="24" height="24" decoding="async"></span>
          <p class="assistant-eyebrow">YOUR CREATIVE SIDEKICK</p>
          <h3>${workspace ? 'What are you looking for?' : 'Make yourself at home.'}</h3>
          <p class="assistant-intro">${workspace ? 'Tell me what you want to build. I can help you find creators and projects on Showlio.' : 'Get to know Showlio, set up your profile, and find a place for your work.'}</p>
          <div class="assistant-suggestions" aria-label="Suggested questions"></div>
        </div>
        <div class="assistant-log" role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions" tabindex="0"></div>
        <div class="assistant-loading" hidden aria-hidden="true"><span class="assistant-loading-mark"><img src="/assets/images/favicon.png" alt="" width="18" height="18"></span><span class="assistant-dots"><i></i><i></i><i></i></span><span>Thinking</span></div>
      </div>
      <div class="assistant-error" hidden><p id="assistant-error-message"></p><button type="button" class="assistant-retry">Try again ${icon('arrow')}</button></div>
      <form class="assistant-form" novalidate>
        <label class="assistant-sr-only" for="assistant-message">Your question for Showlio</label>
        <div class="assistant-composer"><textarea id="assistant-message" rows="1" maxlength="2000" placeholder="Ask Showlio anything…" aria-describedby="assistant-composer-hint assistant-count"></textarea><button class="assistant-send" type="submit" aria-label="Send message" disabled>${icon('send')}</button></div>
        <div class="assistant-composer-meta"><span id="assistant-composer-hint">${workspace ? 'AI can make mistakes. Check the linked work.' : 'AI help for your Showlio journey.'}</span><span id="assistant-count" hidden>0 / 2,000</span></div>
      </form>
      <p class="assistant-sr-only assistant-status" role="status" aria-live="polite" aria-atomic="true"></p>
    </section>`;
  document.body.append(root);

  const $ = (selector) => root.querySelector(selector);
  const panel = $('.assistant-panel');
  const launcher = $('.assistant-launcher');
  const field = $('textarea');
  const send = $('.assistant-send');
  const scroll = $('.assistant-scroll');
  const log = $('.assistant-log');
  const welcome = $('.assistant-welcome');
  const loading = $('.assistant-loading');
  const errorBox = $('.assistant-error');
  const retry = $('.assistant-retry');
  const status = $('.assistant-status');
  const count = $('#assistant-count');
  const newChat = $('.assistant-new');
  const mobile = () => matchMedia('(max-width: 600px)').matches;
  let history = [];
  let active = null;
  let failed = null;
  let slot = currentSlot();
  let previousFocus = null;
  let accountCheck;

  function announce(text) { status.textContent = text; }
  function scrollDown() { scroll.scrollTop = scroll.scrollHeight; }
  function setError(text = '') {
    $('#assistant-error-message').textContent = text;
    errorBox.hidden = !text;
    if (text) announce(text);
  }
  function resizeField() {
    field.style.height = 'auto';
    field.style.height = `${Math.min(field.scrollHeight, 112)}px`;
    const length = field.value.length;
    count.textContent = `${length.toLocaleString()} / 2,000`;
    count.hidden = length < 1600;
    send.disabled = !active && !field.value.trim();
  }
  function setBusy(busy) {
    loading.hidden = !busy;
    log.setAttribute('aria-busy', String(busy));
    send.type = busy ? 'button' : 'submit';
    send.setAttribute('aria-label', busy ? 'Stop response' : 'Send message');
    send.innerHTML = icon(busy ? 'stop' : 'send');
    send.classList.toggle('is-stopping', busy);
    resizeField();
  }
  function stopRequest() {
    if (!active) return;
    const request = active;
    active = null;
    clearTimeout(request.timer);
    request.controller.abort();
    setBusy(false);
    return request;
  }
  function resetChat(notify = true) {
    stopRequest();
    history = [];
    failed = null;
    log.replaceChildren();
    welcome.hidden = false;
    field.value = '';
    newChat.disabled = true;
    setError();
    resizeField();
    scrollDown();
    if (notify) announce('New chat started.');
  }
  function syncAccount() {
    const nextSlot = currentSlot();
    if (nextSlot !== slot) {
      slot = nextSlot;
      resetChat(false);
      announce('Your account changed. A new chat is ready.');
      return true;
    }
    return false;
  }
  function updateViewport() {
    const viewport = window.visualViewport;
    root.style.setProperty('--assistant-viewport-height', `${viewport?.height || window.innerHeight}px`);
    root.style.setProperty('--assistant-keyboard-offset', `${Math.max(0, window.innerHeight - (viewport?.height || window.innerHeight) - (viewport?.offsetTop || 0))}px`);
  }
  function openPanel() {
    syncAccount();
    previousFocus = document.activeElement;
    panel.hidden = false;
    root.classList.add('is-open');
    launcher.setAttribute('aria-expanded', 'true');
    launcher.setAttribute('aria-label', 'Close Showlio assistant');
    updateViewport();
    requestAnimationFrame(() => {
      (mobile() ? $('#assistant-title') : field).focus({ preventScroll: true });
      resizeField();
      scrollDown();
    });
    accountCheck = setInterval(syncAccount, 1000);
  }
  function closePanel() {
    panel.hidden = true;
    root.classList.remove('is-open');
    launcher.setAttribute('aria-expanded', 'false');
    launcher.setAttribute('aria-label', 'Open Showlio assistant');
    clearInterval(accountCheck);
    if (panel.contains(document.activeElement)) {
      (previousFocus?.isConnected && !panel.contains(previousFocus) ? previousFocus : launcher).focus({ preventScroll: true });
    }
  }
  function appendMessage(role, text, sources = []) {
    const message = document.createElement('article');
    message.className = `assistant-message assistant-message--${role}`;
    const label = document.createElement('p');
    label.className = 'assistant-message-label';
    label.textContent = role === 'user' ? 'You' : 'Showlio';
    const body = document.createElement('div');
    body.className = 'assistant-message-text';
    if (role === 'assistant') body.append(richReply(text)); else body.textContent = text;
    message.append(label, body);
    // Creators show as profile cards with their photo; projects as compact rows below them.
    const people = document.createElement('ul');
    people.className = 'assistant-people';
    people.setAttribute('aria-label', 'Creators mentioned');
    const list = document.createElement('ul');
    list.className = 'assistant-sources';
    list.setAttribute('aria-label', 'Projects mentioned');
    const seen = new Set();
    for (const source of Array.isArray(sources) ? sources.slice(0, 8) : []) {
      if (!source || !['creator', 'project'].includes(source.type) || typeof source.title !== 'string' || !source.title.trim()) continue;
      const href = sourceHref(source.url, location.origin);
      if (!href || seen.has(href)) continue;
      seen.add(href);
      const creator = source.type === 'creator';
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = href;
      link.className = creator ? 'assistant-person' : 'assistant-source';
      const symbol = document.createElement('span');
      symbol.className = creator ? 'assistant-person-photo' : 'assistant-source-icon';
      const photo = creator ? avatarSrc(source.avatar) : '';
      if (photo) {
        const image = document.createElement('img');
        image.src = photo; image.alt = ''; image.width = 44; image.height = 44; image.loading = 'lazy'; image.decoding = 'async';
        symbol.append(image);
      } else if (creator) {
        symbol.textContent = source.title.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join('').toUpperCase();
      } else symbol.innerHTML = icon('project');
      const content = document.createElement('span');
      content.className = 'assistant-source-copy';
      const title = document.createElement('strong');
      title.textContent = source.title.slice(0, 160);
      const subtitle = document.createElement('span');
      subtitle.textContent = typeof source.subtitle === 'string' ? source.subtitle.slice(0, 180) : creator ? 'View creator' : 'View project';
      content.append(title, subtitle);
      const arrow = document.createElement('span');
      arrow.className = creator ? 'assistant-person-go' : 'assistant-source-arrow';
      if (creator) arrow.textContent = 'View profile';
      else arrow.innerHTML = icon('arrow');
      link.append(symbol, content, arrow);
      // In the workspace the card opens the profile or project right here, without reloading the page.
      if (workspace) link.addEventListener('click', (event) => { if (event.button || event.metaKey || event.ctrlKey || event.shiftKey) return; event.preventDefault(); document.dispatchEvent(new CustomEvent('showlio:assistant-link', { detail: href })); });
      item.append(link);
      (creator ? people : list).append(item);
    }
    if (people.childElementCount) message.append(people);
    if (list.childElementCount) message.append(list);
    log.append(message);
    welcome.hidden = true;
    newChat.disabled = false;
    scrollDown();
    return message;
  }
  function markFailed(request, message) {
    failed = { message: request.payload.message, history: request.payload.history, node: request.node };
    request.node.classList.add('is-failed');
    if (!field.value.trim()) field.value = request.payload.message;
    setError(message);
    retry.hidden = false;
    resizeField();
    scrollDown();
  }
  async function submitQuestion(retrying = false) {
    if (active || syncAccount()) return;
    let payload;
    const useFailed = failed && (retrying || field.value.trim() === failed.message);
    try { payload = chatPayload(useFailed ? failed.message : field.value, useFailed ? failed.history : history, context); }
    catch (error) { retry.hidden = true; setError(error.message); field.focus(); return; }
    const node = useFailed ? failed.node : appendMessage('user', payload.message);
    node.classList.remove('is-failed');
    failed = null;
    setError();
    const request = { payload, node, controller: new AbortController(), timedOut: false, timer: null };
    active = request;
    // A retry can run while a separate follow-up draft remains in the composer.
    if (!useFailed || field.value.trim() === payload.message) field.value = '';
    setBusy(true);
    announce('Showlio is thinking.');
    scrollDown();
    request.timer = setTimeout(() => { request.timedOut = true; request.controller.abort(); }, REQUEST_TIMEOUT);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', ...slotHeaders() },
        body: JSON.stringify(payload), signal: request.controller.signal,
      });
      if (active !== request || syncAccount()) return;
      rememberSlot(response);
      slot = currentSlot();
      const data = await response.json().catch(() => ({}));
      if (active !== request || syncAccount()) return;
      if (!response.ok) throw new Error(typeof data.error === 'string' && data.error.trim() ? data.error.slice(0, 300) : 'Showlio is unavailable right now. Please try again.');
      if (typeof data.reply !== 'string' || !data.reply.trim()) throw new Error('That response did not come through. Please try again.');
      const reply = data.reply.trim().slice(0, 16000);
      history = [...payload.history, { role: 'user', content: payload.message }, { role: 'assistant', content: reply }].slice(-8);
      appendMessage('assistant', reply, data.sources);
      announce('Showlio replied.');
    } catch (error) {
      if (active !== request) return;
      markFailed(request, request.timedOut ? 'That took a little too long. Your question is ready to try again.' : error.name === 'AbortError' ? 'Response stopped. Your question is ready to try again.' : error instanceof TypeError ? 'Could not connect. Check your connection and try again.' : error.message);
    } finally {
      clearTimeout(request.timer);
      if (active === request) { active = null; setBusy(false); }
    }
  }

  const suggestions = workspace
    ? ['Who can build an ecommerce website?', 'Find a video editor', 'Show me AI automation projects']
    : ['What can I do on Showlio?', 'How do I create my portfolio?', 'How can I connect with creators?'];
  for (const question of suggestions) {
    const button = document.createElement('button');
    button.type = 'button';
    const text = document.createElement('span');
    text.textContent = question;
    const arrow = document.createElement('span');
    arrow.innerHTML = icon('arrow');
    button.append(text, arrow);
    button.addEventListener('click', () => { field.value = question; submitQuestion(); });
    $('.assistant-suggestions').append(button);
  }
  launcher.addEventListener('click', () => panel.hidden ? openPanel() : closePanel());
  $('.assistant-close').addEventListener('click', closePanel);
  newChat.addEventListener('click', () => { resetChat(); field.focus({ preventScroll: true }); });
  $('.assistant-form').addEventListener('submit', (event) => { event.preventDefault(); submitQuestion(); });
  send.addEventListener('click', (event) => {
    if (!active) return;
    event.preventDefault();
    const request = stopRequest();
    markFailed(request, 'Response stopped. Your question is ready to try again.');
    field.focus({ preventScroll: true });
  });
  retry.addEventListener('click', () => submitQuestion(true));
  field.addEventListener('input', () => { syncAccount(); resizeField(); });
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      submitQuestion();
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !event.defaultPrevented && !panel.hidden && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      closePanel();
    }
  });
  root.addEventListener('pointerdown', syncAccount);
  window.addEventListener('focus', syncAccount);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncAccount(); });
  window.addEventListener('resize', updateViewport, { passive: true });
  window.visualViewport?.addEventListener('resize', updateViewport, { passive: true });
  window.visualViewport?.addEventListener('scroll', updateViewport, { passive: true });
  resetChat(false);
}

if (typeof document !== 'undefined') mountAssistant();
