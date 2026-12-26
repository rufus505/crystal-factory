import { formatCompactNumber } from './format-number.js';

const SUPABASE_URL = 'https://hprfqlgbcnothpuroltd.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_1tmbh2Ofk7-9qGiC9iqfRA_aj4IY-zr';
const FUNCTION_URL = SUPABASE_URL + '/functions/v1/leaderboard';
const PROFILE_KEY = 'crystal-factory-player-profile-v1';
const PROFILE_PROMPT_DISMISSED_KEY = 'crystal-factory-profile-prompt-dismissed-v1';

function languageIsJapanese() {
  return localStorage.getItem('crystal-factory-language') !== 'en';
}

function validPlayerName(value) {
  const name = String(value ?? '').trim();
  return name.length >= 1 && name.length <= 20 ? name : null;
}

function loadProfile() {
  try {
    const profile = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
    if (profile && /^[0-9a-f-]{36}$/i.test(profile.guestId) && validPlayerName(profile.playerName)) {
      return { guestId: profile.guestId, playerName: validPlayerName(profile.playerName) };
    }
  } catch (error) {
    // A damaged profile is treated as a first-time visit.
  }
  return null;
}

function createGuestId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
}

export function createLeaderboardClient() {
  const profilePanel = document.querySelector('#profile-panel');
  const profileForm = document.querySelector('#profile-form');
  const profileInput = document.querySelector('#profile-name');
  const profileError = document.querySelector('#profile-error');
  const profileCancel = document.querySelector('#profile-cancel');
  const leaderboardButton = document.querySelector('#leaderboard-toggle');
  const leaderboardPanel = document.querySelector('#leaderboard-panel');
  const leaderboardClose = document.querySelector('#leaderboard-close');
  const leaderboardRefresh = document.querySelector('#leaderboard-refresh');
  const leaderboardEdit = document.querySelector('#leaderboard-edit');
  const leaderboardContent = document.querySelector('#leaderboard-content');
  const leaderboardStatus = document.querySelector('#leaderboard-status');
  const playerNameLabel = document.querySelector('#player-name-label');

  let profile = loadProfile();
  let scene = null;
  let lastQueuedScore = -1;
  let syncTimer = null;
  let syncInFlight = false;
  let pendingScore = null;
  let worldChampionStatus = null;
  let profileEditorSource = null;
  let openLeaderboardAfterRegistration = false;
  let profilePromptTimer = null;

  function setStatus(message, isError = false) {
    if (!leaderboardStatus) return;
    leaderboardStatus.textContent = message;
    leaderboardStatus.classList.toggle('is-error', isError);
  }

  function publishChampionStatus(data) {
    worldChampionStatus = typeof data?.isWorldChampion === 'boolean'
      ? data.isWorldChampion
      : null;
    document.dispatchEvent(new CustomEvent('crystal-factory-world-champion-updated', {
      detail: { isWorldChampion: worldChampionStatus },
    }));
  }

  async function refreshChampionStatus() {
    if (!profile) {
      publishChampionStatus({ isWorldChampion: false });
      return false;
    }
    try {
      const data = await callFunction({ action: 'leaderboard', guestId: profile.guestId });
      publishChampionStatus(data);
      return worldChampionStatus;
    } catch (error) {
      publishChampionStatus({ isWorldChampion: null });
      return null;
    }
  }

  function saveProfile(name) {
    const playerName = validPlayerName(name);
    if (!playerName) {
      profileError.textContent = languageIsJapanese()
        ? '名前は1〜20文字で入力してください。'
        : 'Enter a name between 1 and 20 characters.';
      return false;
    }
    profile = { guestId: profile?.guestId || createGuestId(), playerName };
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    profileError.textContent = '';
    profilePanel.hidden = true;
    playerNameLabel.textContent = playerName;
    setStatus(languageIsJapanese() ? 'プレイヤー名を保存しました。' : 'Player name saved.');
    if (scene) queueScoreSync(scene.stats.crystalsEarned, true);
    if (openLeaderboardAfterRegistration) {
      openLeaderboardAfterRegistration = false;
      openLeaderboardPanel();
    }
    return true;
  }

  function openProfileEditor(source = 'edit') {
    profileEditorSource = source;
    profileInput.value = profile?.playerName || '';
    profileError.textContent = '';
    profilePanel.hidden = false;
    profileInput.focus();
  }

  function closeProfileEditor() {
    if (profileEditorSource === 'welcome') {
      localStorage.setItem(PROFILE_PROMPT_DISMISSED_KEY, '1');
    }
    profileEditorSource = null;
    openLeaderboardAfterRegistration = false;
    profilePanel.hidden = true;
  }

  async function callFunction(payload) {
    const response = await fetch(FUNCTION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Request failed (' + response.status + ')');
    return data;
  }

  async function sendScore(totalCrystals) {
    if (!profile) return;
    return callFunction({
      action: 'sync',
      guestId: profile.guestId,
      playerName: profile.playerName,
      totalCrystals: Math.max(0, Math.floor(totalCrystals)),
    });
  }

  async function queueScoreSync(totalCrystals, immediate = false) {
    if (!profile || !Number.isFinite(totalCrystals)) return;
    const score = Math.max(0, Math.floor(totalCrystals));
    if (score <= lastQueuedScore && !immediate) return;
    lastQueuedScore = Math.max(lastQueuedScore, score);
    pendingScore = score;
    clearTimeout(syncTimer);
    if (immediate) {
      await flushScoreSync();
    } else {
      syncTimer = setTimeout(flushScoreSync, 5000);
    }
  }

  async function flushScoreSync() {
    if (syncInFlight || pendingScore === null || !profile) return;
    const score = pendingScore;
    pendingScore = null;
    syncInFlight = true;
    try {
      await sendScore(score);
      setStatus(languageIsJapanese() ? 'ランキングを更新しました。' : 'Leaderboard updated.');
    } catch (error) {
      pendingScore = Math.max(pendingScore ?? 0, score);
      setStatus(languageIsJapanese() ? 'ランキングへの送信に失敗しました。再試行します。' : 'Could not update leaderboard. Will retry.', true);
      clearTimeout(syncTimer);
      syncTimer = setTimeout(flushScoreSync, 15000);
    } finally {
      syncInFlight = false;
      if (pendingScore !== null && pendingScore > score) {
        clearTimeout(syncTimer);
        syncTimer = setTimeout(flushScoreSync, 1000);
      }
    }
  }

  function renderLeaderboard(data) {
    leaderboardContent.replaceChildren();
    const ja = languageIsJapanese();
    const rows = Array.isArray(data.top) ? data.top : [];
    if (rows.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'leaderboard-empty';
      empty.textContent = ja ? 'まだランキングデータがありません。' : 'No leaderboard entries yet.';
      leaderboardContent.append(empty);
    } else {
      rows.forEach((entry, index) => {
        const row = document.createElement('div');
        row.className = 'leaderboard-row' + (profile && entry.isYou ? ' is-you' : '');
        const rank = document.createElement('span');
        rank.className = 'leaderboard-rank';
        rank.textContent = '#' + (index + 1);
        const name = document.createElement('span');
        name.className = 'leaderboard-player';
        name.textContent = entry.playerName + (entry.isYou ? (ja ? '（あなた）' : ' (You)') : '');
        const score = document.createElement('strong');
        score.className = 'leaderboard-score';
        score.textContent = formatCompactNumber(Number(entry.totalCrystals));
        row.append(rank, name, score);
        leaderboardContent.append(row);
      });
    }

    const own = document.createElement('div');
    own.className = 'leaderboard-own';
    const ownLabel = document.createElement('span');
    ownLabel.textContent = ja ? 'あなたの順位' : 'YOUR RANK';
    const ownValue = document.createElement('strong');
    if (data.self) {
      ownValue.textContent = '#' + data.self.rank + ' · ' + formatCompactNumber(Number(data.self.totalCrystals));
    } else {
      ownValue.textContent = ja ? '未登録' : 'Not registered';
    }
    own.append(ownLabel, ownValue);
    leaderboardContent.append(own);
  }

  async function refreshLeaderboard() {
    setStatus(languageIsJapanese() ? 'ランキングを読み込み中…' : 'Loading leaderboard…');
    leaderboardRefresh.disabled = true;
    try {
      const data = await callFunction({
        action: 'leaderboard',
        guestId: profile?.guestId || null,
      });
      publishChampionStatus(data);
      renderLeaderboard(data);
      setStatus(languageIsJapanese() ? '最新のランキングです。' : 'Leaderboard is up to date.');
    } catch (error) {
      setStatus(languageIsJapanese() ? 'ランキングを読み込めませんでした。' : 'Could not load leaderboard.', true);
    } finally {
      leaderboardRefresh.disabled = false;
    }
  }

  function openLeaderboardPanel() {
    leaderboardPanel.hidden = false;
    refreshLeaderboard();
  }

  function openLeaderboard() {
    if (!profile) {
      openLeaderboardAfterRegistration = true;
      openProfileEditor('leaderboard');
      return;
    }
    openLeaderboardPanel();
  }

  function refreshLanguage() {
    const ja = languageIsJapanese();
    leaderboardButton.textContent = ja ? 'ランキング' : 'Leaderboard';
    leaderboardClose.setAttribute('aria-label', ja ? '閉じる' : 'Close');
    leaderboardRefresh.textContent = ja ? '更新' : 'Refresh';
    leaderboardEdit.textContent = ja ? '名前を変更' : 'Change name';
    document.querySelector('#leaderboard-title').textContent = ja ? 'オンラインランキング' : 'ONLINE LEADERBOARD';
    document.querySelector('#profile-title').textContent = ja ? 'プレイヤー登録' : 'PLAYER PROFILE';
    document.querySelector('#profile-description').textContent = ja
      ? 'ランキングに参加する場合は、表示名を登録してください（1〜20文字）。登録せずにゲームを続けることもできます。'
      : 'Register a display name to join the leaderboard (1–20 characters). You can also keep playing without registering.';
    profileInput.placeholder = ja ? 'プレイヤー名' : 'Player name';
    document.querySelector('#profile-save').textContent = ja ? '保存して参加' : 'Save and join';
    profileCancel.textContent = ja ? 'キャンセル' : 'Cancel';
    if (profile) playerNameLabel.textContent = profile.playerName;
    if (!leaderboardPanel.hidden) refreshLeaderboard();
  }

  profileForm.addEventListener('submit', (event) => {
    event.preventDefault();
    saveProfile(profileInput.value);
  });
  profileCancel.addEventListener('click', closeProfileEditor);
  profilePanel.addEventListener('click', (event) => {
    if (event.target === profilePanel) closeProfileEditor();
  });
  leaderboardButton.addEventListener('click', openLeaderboard);
  leaderboardClose.addEventListener('click', () => { leaderboardPanel.hidden = true; });
  leaderboardPanel.addEventListener('click', (event) => {
    if (event.target === leaderboardPanel) leaderboardPanel.hidden = true;
  });
  leaderboardRefresh.addEventListener('click', refreshLeaderboard);
  leaderboardEdit.addEventListener('click', openProfileEditor);
  window.setInterval(() => {
    if (document.visibilityState === 'visible') refreshChampionStatus();
  }, 60000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refreshChampionStatus();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!leaderboardPanel.hidden) leaderboardPanel.hidden = true;
      else if (!profilePanel.hidden) closeProfileEditor();
    }
  });

  return {
    attachScene(gameScene) {
      scene = gameScene;
      if (profile) {
        playerNameLabel.textContent = profile.playerName;
        queueScoreSync(scene.stats.crystalsEarned, true);
      } else if (localStorage.getItem(PROFILE_PROMPT_DISMISSED_KEY) !== '1') {
        // Let first-time players enjoy the game before showing an optional invitation.
        profilePromptTimer = window.setTimeout(() => {
          if (!profile && profilePanel.hidden && leaderboardPanel.hidden) {
            openProfileEditor('welcome');
          }
        }, 60000);
      }
      refreshLanguage();
    },
    syncScore(totalCrystals) {
      queueScoreSync(totalCrystals);
    },
    refreshLanguage,
    refreshChampionStatus,
    isWorldChampion() { return worldChampionStatus === true; },
  };
}
