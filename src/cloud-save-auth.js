import { createClient } from '@supabase/supabase-js';
import { parseAndValidateSave, applySave, cloneSaveSnapshot } from './game/systems/save.js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY;

let supabaseClient;
let turnstileScriptPromise;

function getSupabaseClient() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  supabaseClient ??= createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  });
  return supabaseClient;
}

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (turnstileScriptPromise) return turnstileScriptPromise;

  turnstileScriptPromise = new Promise((resolve, reject) => {
    const existingScript = document.querySelector('#cloud-save-turnstile-script');
    const script = existingScript ?? document.createElement('script');
    const timeoutId = window.setTimeout(() => reject(new Error('turnstile-timeout')), 15000);

    const finish = () => {
      window.clearTimeout(timeoutId);
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error('turnstile-unavailable'));
    };

    script.addEventListener('load', finish, { once: true });
    script.addEventListener('error', () => {
      window.clearTimeout(timeoutId);
      reject(new Error('turnstile-load-failed'));
    }, { once: true });

    if (!existingScript) {
      script.id = 'cloud-save-turnstile-script';
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      document.head.append(script);
    }
  }).catch((error) => {
    turnstileScriptPromise = null;
    throw error;
  });

  return turnstileScriptPromise;
}

function setStatus(element, japanese, english, isError = false) {
  element.textContent = document.documentElement.lang === 'en' ? english : japanese;
  element.classList.toggle('is-error', isError);
}

function getValidLocalSave(scene) {
  for (const key of [scene.saveKey, scene.backupSaveKey]) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw && parseAndValidateSave(scene, raw)) return raw;
    } catch {
      // Try the next local recovery point.
    }
  }
  return null;
}

function stableStringify(value) {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function getSaveStateSignature(save) {
  return stableStringify({
    crystals: save.fields.crystals,
    autoMiners: save.autoMiners,
    pickaxeLevel: save.fields.pickaxeLevel,
    minerUpgradeLevel: save.fields.minerUpgradeLevel,
    lastPlayedAt: save.lastPlayedAt ?? save.savedAt,
    offlineProductionPerSecond: save.offlineProductionPerSecond,
    stats: save.stats,
    dailyMissions: save.dailyMissions,
    missionPoints: save.missionPoints,
    purchasedMissionBadges: save.purchasedMissionBadges,
    activeBoosts: save.activeBoosts,
    prestigeCount: save.prestigeCount,
    prestigePoints: save.prestigePoints,
    prestigeUpgrades: save.prestigeUpgrades,
    newYear2027Claimed: save.newYear2027Claimed,
  });
}

function hideConflictChoices(localButton, cloudButton) {
  localButton.hidden = true;
  cloudButton.hidden = true;
  localButton.disabled = false;
  cloudButton.disabled = false;
}

async function initializeCloudSaveSync({ supabase, userId, scene, status, localButton, cloudButton }) {
  if (!scene) {
    setStatus(status, 'ゲームを開始してからクラウド保存を設定してください。', 'Start the game before setting up cloud saves.', true);
    return;
  }

  const { data: cloudRow, error: readError } = await supabase
    .from('cloud_saves')
    .select('save_data, save_revision')
    .eq('user_id', userId)
    .maybeSingle();
  if (readError) throw readError;

  const localRaw = getValidLocalSave(scene);
  const localSave = localRaw ? JSON.parse(localRaw) : null;
  const localParsed = localRaw ? parseAndValidateSave(scene, localRaw) : null;
  const cloudSave = cloudRow
    ? parseAndValidateSave(scene, JSON.stringify(cloudRow.save_data))
    : null;

  let baseRevision = cloudRow ? Number(cloudRow.save_revision) : null;

  if (cloudRow && !cloudSave) {
    if (!localRaw || !localParsed) {
      setStatus(status, 'クラウド側のセーブデータを検証できません。復元可能なローカルセーブも見つからないため、データは変更していません。', 'The cloud save could not be validated, and no valid local save was found. No data was changed.', true);
      return;
    }

    setStatus(status, 'クラウド側のセーブデータに不整合があります。この端末の正常なセーブでクラウド側を置き換えますか？ローカルデータは変更されません。', 'The cloud save is invalid. Replace it with this device’s valid save? Your local data will not be changed.', true);
    localButton.hidden = false;
    cloudButton.hidden = true;
    localButton.textContent = document.documentElement.lang === 'en'
      ? 'Replace cloud save with this device save'
      : 'この端末のセーブでクラウドを修復';
    localButton.onclick = async () => {
      localButton.disabled = true;
      const latestLocalRaw = getValidLocalSave(scene);
      const latestLocalSave = latestLocalRaw ? parseAndValidateSave(scene, latestLocalRaw) : null;
      if (!latestLocalSave) {
        localButton.disabled = false;
        setStatus(status, 'この端末のセーブを再検証できませんでした。データは変更していません。', 'The local save could not be revalidated. No data was changed.', true);
        return;
      }

      const nextRevision = baseRevision + 1;
      const { data, error } = await supabase
        .from('cloud_saves')
        .update({ save_data: JSON.parse(latestLocalRaw), save_revision: nextRevision })
        .eq('user_id', userId)
        .eq('save_revision', baseRevision)
        .select('save_revision')
        .maybeSingle();

      if (error || !data) {
        localButton.disabled = false;
        setStatus(status, 'クラウドの修復に失敗しました。データは変更していません。ページを再読み込みして確認してください。', 'Cloud save repair failed. No data was changed. Reload and try again.', true);
        return;
      }

      baseRevision = Number(data.save_revision);
      hideConflictChoices(localButton, cloudButton);
      localButton.textContent = document.documentElement.lang === 'en' ? 'Use this device save' : 'この端末のセーブを使う';
      activateSync();
      setStatus(status, 'この端末の正常なセーブでクラウドデータを修復しました。', 'The cloud save was repaired using this device’s valid save.');
    };
    return;
  }
  let pendingSave = null;
  let syncRunning = false;

  const stopSyncOnConflict = () => {
    pendingSave = null;
    scene.cloudSaveSync = null;
    setStatus(status, '別の場所でセーブが更新されました。上書きを防ぐため同期を停止しました。ページを再読み込みして確認してください。', 'A save changed elsewhere. Sync was paused to prevent overwriting it. Reload and review the saves.', true);
  };

  const flushPendingSave = async () => {
    if (syncRunning) return;
    syncRunning = true;
    try {
      while (pendingSave) {
        const nextSave = pendingSave;
        pendingSave = null;

        if (baseRevision === null) {
          const { error } = await supabase.from('cloud_saves').insert({
            user_id: userId,
            save_data: nextSave,
            save_revision: 1,
          });
          if (error) {
            if (error.code === '23505') stopSyncOnConflict();
            else setStatus(status, 'クラウドへの保存に失敗しました。通信状態を確認してください。', 'Could not save to the cloud. Check your connection.', true);
            break;
          }
          baseRevision = 1;
        } else {
          const nextRevision = baseRevision + 1;
          const { data, error } = await supabase
            .from('cloud_saves')
            .update({ save_data: nextSave, save_revision: nextRevision })
            .eq('user_id', userId)
            .eq('save_revision', baseRevision)
            .select('save_revision')
            .maybeSingle();

          if (error) {
            setStatus(status, 'クラウドへの保存に失敗しました。通信状態を確認してください。', 'Could not save to the cloud. Check your connection.', true);
            break;
          }
          if (!data) {
            stopSyncOnConflict();
            break;
          }
          baseRevision = Number(data.save_revision);
        }
        setStatus(status, 'クラウドに同期しました。', 'Cloud save synchronized.');
      }
    } finally {
      syncRunning = false;
      if (pendingSave && scene.cloudSaveSync) void flushPendingSave();
    }
  };

  const activateSync = () => {
    scene.cloudSaveSync = (save) => {
      pendingSave = cloneSaveSnapshot(save);
      void flushPendingSave();
    };
  };

  if (cloudRow && localSave && getSaveStateSignature(localParsed) === getSaveStateSignature(cloudSave)) {
    hideConflictChoices(localButton, cloudButton);
    activateSync();
    setStatus(status, 'ローカルとクラウドのセーブは同期済みです。', 'Local and cloud saves are already synchronized.');
    return;
  }

  if (cloudRow && localSave) {
    setStatus(status, 'ローカルとクラウドの両方にセーブがあります。使用するデータを選んでください。', 'Both local and cloud saves exist. Choose which one to use.');
    localButton.hidden = false;
    cloudButton.hidden = false;

    localButton.onclick = async () => {
      localButton.disabled = true;
      cloudButton.disabled = true;
      const nextRevision = baseRevision + 1;
      // Re-save through the current serializer before uploading so older local
      // save versions are migrated without changing the selected game progress.
      scene.saveGameState();
      const normalizedLocalSave = JSON.parse(window.localStorage.getItem(scene.saveKey));
      const { data, error } = await supabase
        .from('cloud_saves')
        .update({ save_data: normalizedLocalSave, save_revision: nextRevision })
        .eq('user_id', userId)
        .eq('save_revision', baseRevision)
        .select('save_revision')
        .maybeSingle();
      if (error || !data) {
        stopSyncOnConflict();
        hideConflictChoices(localButton, cloudButton);
        return;
      }
      baseRevision = Number(data.save_revision);
      hideConflictChoices(localButton, cloudButton);
      activateSync();
      setStatus(status, 'この端末のセーブをクラウドに保存しました。', 'This device save is now stored in the cloud.');
    };

    cloudButton.onclick = () => {
      hideConflictChoices(localButton, cloudButton);
      activateSync();
      applySave(scene, cloudSave);
      scene.hasContinueData = true;
      scene.updateResourceDisplay();
      scene.updateShopUI();
      scene.saveGameState();
      setStatus(status, 'クラウドのセーブをこの端末に復元しました。', 'The cloud save was restored to this device.');
    };
    return;
  }

  hideConflictChoices(localButton, cloudButton);

  if (cloudRow) {
    activateSync();
    applySave(scene, cloudSave);
    scene.hasContinueData = true;
    scene.updateResourceDisplay();
    scene.updateShopUI();
    scene.saveGameState();
    setStatus(status, 'クラウドのセーブを復元しました。', 'Cloud save restored.');
  } else if (localSave) {
    // Re-save through the current serializer before uploading. This upgrades
    // older local saves to the canonical-checksum format used for JSONB.
    scene.saveGameState();
    const normalizedLocalSave = JSON.parse(window.localStorage.getItem(scene.saveKey));
    const { error } = await supabase.from('cloud_saves').insert({
      user_id: userId,
      save_data: normalizedLocalSave,
      save_revision: 1,
    });
    if (error) {
      scene.cloudSaveSync = null;
      throw error;
    }
    baseRevision = 1;
    activateSync();
    setStatus(status, 'この端末のセーブをクラウドに保存しました。', 'This device save is now stored in the cloud.');
  } else {
    activateSync();
    setStatus(status, 'クラウド保存の準備ができました。ゲームの進行は自動で同期されます。', 'Cloud saves are ready. Game progress will sync automatically.');
  }
}

export async function mountCloudSaveAuth({ button, status, captchaContainer, scene, localButton, cloudButton }) {
  if (button.dataset.cloudSaveInitialized === 'true') return;
  button.dataset.cloudSaveInitialized = 'true';

  const googleButton = document.querySelector('#cloud-save-google');
  const discordButton = document.querySelector('#cloud-save-discord');
  const logoutButton = document.querySelector('#cloud-save-logout');
  const supabase = getSupabaseClient();
  if (!supabase || !TURNSTILE_SITE_KEY) {
    button.disabled = true;
    if (googleButton) googleButton.disabled = true;
    if (discordButton) discordButton.disabled = true;
    setStatus(
      status,
      'Supabase URL・Anon Keyの環境変数を設定すると利用できます。',
      'Set the Supabase URL and anon key environment variables to continue.',
      true,
    );
    return;
  }

  const initializeSync = async (userId) => {
    button.disabled = true;
    button.textContent = document.documentElement.lang === 'en' ? 'CLOUD SAVE READY' : 'クラウド保存準備完了';
    try {
      await initializeCloudSaveSync({ supabase, userId, scene, status, localButton, cloudButton });
    } catch (error) {
      console.error('Cloud save initialization failed:', error);
      setStatus(status, 'クラウド保存を初期化できませんでした。通信状態を確認してください。', 'Could not initialize cloud saves. Check your connection.', true);
    }
  };

  const setGoogleButtonLabel = (session) => {
    if (!googleButton) return;
    const linked = Boolean(session?.user?.identities?.some((identity) => identity.provider === 'google'));
    googleButton.disabled = linked;
    googleButton.textContent = linked
      ? (document.documentElement.lang === 'en' ? 'GOOGLE ACCOUNT LINKED' : 'Google連携済み')
      : session
        ? (document.documentElement.lang === 'en' ? 'LINK GOOGLE ACCOUNT' : 'Googleアカウントと連携')
        : (document.documentElement.lang === 'en' ? 'SIGN IN WITH GOOGLE' : 'Googleでログイン');
  };

  const setDiscordButtonLabel = (session) => {
    if (!discordButton) return;
    const linked = Boolean(session?.user?.identities?.some((identity) => identity.provider === 'discord'));
    discordButton.disabled = linked;
    discordButton.textContent = linked
      ? (document.documentElement.lang === 'en' ? 'DISCORD ACCOUNT LINKED' : 'Discord連携済み')
      : session
        ? (document.documentElement.lang === 'en' ? 'LINK DISCORD ACCOUNT' : 'Discordアカウントと連携')
        : (document.documentElement.lang === 'en' ? 'SIGN IN WITH DISCORD' : 'Discordでログイン');
  };

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    setStatus(status, '認証状態を確認できませんでした。再読み込みしてください。', 'Could not check the authentication session. Please reload.', true);
    return;
  }

  // getSession() may contain a cached user object whose identities are stale
  // after an OAuth identity-linking redirect. Fetch the authoritative user
  // from Supabase before deciding whether the Google account is linked.
  let activeSession = sessionData.session;
  if (activeSession) {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (!userError && userData.user) {
      activeSession = { ...activeSession, user: userData.user };
    }
  }

  setGoogleButtonLabel(activeSession);
  setDiscordButtonLabel(activeSession);
  if (logoutButton) {
    logoutButton.hidden = !activeSession;
    logoutButton.addEventListener('click', async () => {
      logoutButton.disabled = true;
      setStatus(
        status,
        'ログアウトしています。クラウドのセーブデータは削除されません…',
        'Signing out. Your cloud save will not be deleted…',
      );
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) {
        console.error('Cloud save sign-out failed:', error);
        logoutButton.disabled = false;
        setStatus(status, 'ログアウトできませんでした。通信状態を確認してください。', 'Could not sign out. Check your connection.', true);
        return;
      }
      // Local-scope sign-out clears this browser session only. It does not
      // delete the Supabase user or its cloud_saves row.
      window.location.reload();
    });
  }
  if (discordButton) {
    discordButton.addEventListener('click', async () => {
      if (discordButton.disabled) return;
      discordButton.disabled = true;
      const currentSession = (await supabase.auth.getSession()).data.session;
      setStatus(
        status,
        currentSession
          ? 'Discordアカウントとの連携を開始しています…'
          : 'Discordでログインしています…',
        currentSession
          ? 'Starting Discord account linking…'
          : 'Signing in with Discord…',
      );

      try {
        const options = { redirectTo: window.location.origin };
        const result = currentSession
          ? await supabase.auth.linkIdentity({ provider: 'discord', options })
          : await supabase.auth.signInWithOAuth({ provider: 'discord', options });
        if (result.error) throw result.error;
        if (!result.data?.url) throw new Error('discord-oauth-url-not-returned');
        window.location.assign(result.data.url);
      } catch (error) {
        console.error('Discord authentication failed:', error);
        discordButton.disabled = false;
        setDiscordButtonLabel(currentSession);
        setStatus(
          status,
          'Discord認証を開始できませんでした。設定とネットワークを確認してください。',
          'Could not start Discord authentication. Check the configuration and network.',
          true,
        );
      }
    });
  }

  if (googleButton) {
    googleButton.addEventListener('click', async () => {
      if (googleButton.disabled) return;
      googleButton.disabled = true;
      const currentSession = (await supabase.auth.getSession()).data.session;
      setStatus(
        status,
        currentSession ? 'Googleアカウントとの連携を開始しています…' : 'Googleでログインしています…',
        currentSession ? 'Starting Google account linking…' : 'Starting Google sign-in…',
      );

      try {
        const options = { redirectTo: window.location.origin };
        const result = currentSession
          ? await supabase.auth.linkIdentity({ provider: 'google', options })
          : await supabase.auth.signInWithOAuth({ provider: 'google', options });
        if (result.error) throw result.error;
        if (!result.data?.url) throw new Error('google-oauth-url-not-returned');
        window.location.assign(result.data.url);
      } catch (error) {
        console.error('Google authentication failed:', error);
        googleButton.disabled = false;
        setGoogleButtonLabel(currentSession);
        setStatus(
          status,
          'Google認証を開始できませんでした。設定とネットワークを確認してください。',
          'Could not start Google authentication. Check the configuration and network.',
          true,
        );
      }
    });
  }

  if (sessionData.session) {
    await initializeSync(sessionData.session.user.id);
    return;
  }

  button.addEventListener('click', async () => {
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = document.documentElement.lang === 'en' ? 'LOADING…' : '読み込み中…';
    setStatus(status, '本人確認を準備しています…', 'Preparing verification…');

    try {
      const turnstile = await loadTurnstile();
      captchaContainer.hidden = false;
      captchaContainer.replaceChildren();

      turnstile.render(captchaContainer, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: 'dark',
        callback: async (captchaToken) => {
          setStatus(status, '匿名アカウントを作成しています…', 'Creating an anonymous account…');
          try {
            const { data, error } = await supabase.auth.signInAnonymously({
              options: { captchaToken },
            });
            if (error) throw error;
            if (!data.user) throw new Error('anonymous-user-not-returned');

            captchaContainer.hidden = true;
            await initializeSync(data.user.id);
          } catch (error) {
            console.error('Cloud save anonymous sign-in failed:', error);
            button.disabled = false;
            button.textContent = document.documentElement.lang === 'en' ? 'ENABLE CLOUD SAVE' : 'クラウド保存を有効にする';
            setStatus(
              status,
              'アカウントを作成できませんでした。設定とネットワークを確認して再試行してください。',
              'Could not create the account. Check the configuration and network, then try again.',
              true,
            );
            turnstile.reset();
          }
        },
        'error-callback': () => {
          button.disabled = false;
          button.textContent = document.documentElement.lang === 'en' ? 'ENABLE CLOUD SAVE' : 'クラウド保存を有効にする';
          setStatus(status, '本人確認に失敗しました。再試行してください。', 'Verification failed. Please try again.', true);
        },
        'expired-callback': () => {
          setStatus(status, '本人確認の有効期限が切れました。もう一度確認してください。', 'Verification expired. Please verify again.', true);
        },
      });
      button.textContent = document.documentElement.lang === 'en' ? 'COMPLETE VERIFICATION BELOW' : '下の本人確認を完了してください';
    } catch (error) {
      console.error('Cloud save Turnstile initialization failed:', error);
      button.disabled = false;
      button.textContent = document.documentElement.lang === 'en' ? 'ENABLE CLOUD SAVE' : 'クラウド保存を有効にする';
      setStatus(status, '本人確認を読み込めませんでした。ページを再読み込みしてください。', 'Could not load verification. Please reload the page.', true);
    }
  });
}
