import { createClient } from '@supabase/supabase-js';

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
  element.textContent = japanese && english
    ? (document.documentElement.lang === 'en' ? english : japanese)
    : '';
  element.classList.toggle('is-error', isError);
}

export async function mountCloudSaveAuth({ button, status, captchaContainer }) {
  if (button.dataset.cloudSaveInitialized === 'true') return;
  button.dataset.cloudSaveInitialized = 'true';

  const supabase = getSupabaseClient();
  if (!supabase || !TURNSTILE_SITE_KEY) {
    button.disabled = true;
    setStatus(
      status,
      'Supabase URL・Anon Keyの環境変数を設定すると利用できます。',
      'Set the Supabase URL and anon key environment variables to continue.',
      true,
    );
    return;
  }

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    setStatus(status, '認証状態を確認できませんでした。再読み込みしてください。', 'Could not check the authentication session. Please reload.', true);
    return;
  }
  if (sessionData.session) {
    button.disabled = true;
    button.textContent = document.documentElement.lang === 'en' ? 'ACCOUNT READY' : 'アカウント準備完了';
    setStatus(status, 'アカウントは準備済みです。セーブ同期機能は次の開発段階で追加します。', 'Account ready. Save synchronization will be added in the next development step.');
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

            button.textContent = document.documentElement.lang === 'en' ? 'ACCOUNT READY' : 'アカウント準備完了';
            setStatus(
              status,
              '匿名アカウントを作成しました。既存セーブは変更していません。クラウド同期は次の開発段階で追加します。',
              'Anonymous account created. Your local save was not changed. Cloud synchronization comes in the next development step.',
            );
            captchaContainer.hidden = true;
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
