const SUPABASE_URL = 'https://hprfqlgbcnothpuroltd.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_1tmbh2Ofk7-9qGiC9iqfRA_aj4IY-zr';
const ANNOUNCEMENTS_URL = SUPABASE_URL + '/rest/v1/official_announcements';
const READ_KEY = 'crystal-factory-announcements-read-v1';

function isJapanese() {
  return localStorage.getItem('crystal-factory-language') !== 'en';
}

function loadReadIds() {
  try {
    const value = JSON.parse(localStorage.getItem(READ_KEY) || '[]');
    return new Set(Array.isArray(value) ? value.filter((id) => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

export function createAnnouncementsClient() {
  const button = document.querySelector('#announcements-toggle');
  const label = document.querySelector('#announcements-label');
  const unreadBadge = document.querySelector('#announcements-unread');
  const panel = document.querySelector('#announcements-panel');
  const closeButton = document.querySelector('#announcements-close');
  const title = document.querySelector('#announcements-title');
  const description = document.querySelector('#announcements-description');
  const status = document.querySelector('#announcements-status');
  const content = document.querySelector('#announcements-content');
  const refreshButton = document.querySelector('#announcements-refresh');
  const markAllButton = document.querySelector('#announcements-mark-all');

  let announcements = [];
  const readIds = loadReadIds();

  function saveReadIds() {
    try {
      localStorage.setItem(READ_KEY, JSON.stringify([...readIds]));
    } catch {
      // Read state is a convenience; storage failures must not block announcements.
    }
  }

  function updateUnreadCount() {
    const unread = announcements.filter((item) => !readIds.has(item.id)).length;
    unreadBadge.hidden = unread === 0;
    unreadBadge.textContent = unread > 99 ? '99+' : String(unread);
    button.setAttribute('aria-label', isJapanese()
      ? `公式通知、未読 ${unread} 件`
      : `Official announcements, ${unread} unread`);
  }

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.classList.toggle('is-error', isError);
  }

  function categoryLabel(category, ja) {
    const labels = {
      update: ja ? 'アップデート' : 'UPDATE',
      maintenance: ja ? 'メンテナンス' : 'MAINTENANCE',
      event: ja ? 'イベント' : 'EVENT',
      important: ja ? '重要' : 'IMPORTANT',
    };
    return labels[category] || (ja ? 'お知らせ' : 'ANNOUNCEMENT');
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(isJapanese() ? 'ja-JP' : 'en-US', {
      year: 'numeric', month: 'short', day: 'numeric',
    }).format(date);
  }

  function markRead(id) {
    readIds.add(id);
    saveReadIds();
    renderAnnouncements();
  }

  function renderAnnouncements() {
    const ja = isJapanese();
    content.replaceChildren();
    if (announcements.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'announcement-empty';
      empty.textContent = ja ? '現在、公開中のお知らせはありません。' : 'There are no announcements yet.';
      content.append(empty);
      updateUnreadCount();
      return;
    }

    for (const item of announcements) {
      const unread = !readIds.has(item.id);
      const important = item.is_important || item.category === 'important';
      const article = document.createElement('article');
      article.className = `announcement-item${unread ? ' is-unread' : ''}${important ? ' is-important' : ''}`;

      const head = document.createElement('div');
      head.className = 'announcement-item-head';
      const tag = document.createElement('span');
      tag.className = `announcement-tag${important ? ' important' : ''}`;
      tag.textContent = categoryLabel(item.category, ja);
      const date = document.createElement('time');
      date.className = 'announcement-meta';
      date.dateTime = item.published_at;
      date.textContent = formatDate(item.published_at);
      head.append(tag, date);

      const heading = document.createElement('h3');
      heading.textContent = ja ? item.title_ja : item.title_en;
      const body = document.createElement('p');
      body.textContent = ja ? item.body_ja : item.body_en;
      article.append(head, heading, body);

      if (unread) {
        const readButton = document.createElement('button');
        readButton.type = 'button';
        readButton.className = 'announcement-read';
        readButton.textContent = ja ? '既読にする' : 'Mark as read';
        readButton.addEventListener('click', () => markRead(item.id));
        article.append(readButton);
      } else {
        const readLabel = document.createElement('span');
        readLabel.className = 'announcement-meta';
        readLabel.textContent = ja ? '既読' : 'READ';
        article.append(readLabel);
      }
      content.append(article);
    }
    updateUnreadCount();
  }

  async function refreshAnnouncements() {
    const ja = isJapanese();
    refreshButton.disabled = true;
    setStatus(ja ? 'お知らせを読み込み中…' : 'Loading announcements…');
    try {
      const query = '?select=id,title_ja,title_en,body_ja,body_en,category,is_important,published_at'
        + '&published_at=not.is.null&order=published_at.desc&limit=100';
      const response = await fetch(ANNOUNCEMENTS_URL + query, {
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
      });
      if (!response.ok) throw new Error('Request failed (' + response.status + ')');
      const data = await response.json();
      announcements = Array.isArray(data) ? data : [];
      renderAnnouncements();
      setStatus(ja ? '最新のお知らせです。' : 'Announcements are up to date.');
    } catch (error) {
      setStatus(ja ? 'お知らせを読み込めませんでした。時間をおいて再度お試しください。'
        : 'Could not load announcements. Please try again later.', true);
    } finally {
      refreshButton.disabled = false;
    }
  }

  function openPanel() {
    panel.hidden = false;
    refreshAnnouncements();
  }

  function closePanel() {
    panel.hidden = true;
  }

  function markAllRead() {
    for (const item of announcements) readIds.add(item.id);
    saveReadIds();
    renderAnnouncements();
  }

  function refreshLanguage() {
    const ja = isJapanese();
    label.textContent = ja ? '公式通知' : 'Official';
    title.textContent = ja ? '公式からのお知らせ' : 'OFFICIAL ANNOUNCEMENTS';
    description.textContent = 'CRYSTAL FACTORY OFFICIAL';
    closeButton.setAttribute('aria-label', ja ? '閉じる' : 'Close');
    refreshButton.textContent = ja ? '更新' : 'Refresh';
    markAllButton.textContent = ja ? 'すべて既読にする' : 'Mark all as read';
    if (!panel.hidden) renderAnnouncements();
    else updateUnreadCount();
  }

  button.addEventListener('click', openPanel);
  closeButton.addEventListener('click', closePanel);
  panel.addEventListener('click', (event) => {
    if (event.target === panel) closePanel();
  });
  refreshButton.addEventListener('click', refreshAnnouncements);
  markAllButton.addEventListener('click', markAllRead);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) closePanel();
  });

  refreshLanguage();
  refreshAnnouncements();

  return { refreshLanguage, refreshAnnouncements };
}
