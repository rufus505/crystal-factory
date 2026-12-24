const gameRoot = document.querySelector('#game-root');
const titleStatus = document.querySelector('#title-status');
const titleContinueButton = document.querySelector('#continue-game');
const titleNewGameButton = document.querySelector('#new-game');
const titleSettingsButton = document.querySelector('#title-settings');
const titleButtons = [titleContinueButton, titleNewGameButton, titleSettingsButton].filter(Boolean);
const loadingMessage = document.createElement('p');
loadingMessage.className = 'game-loading';
loadingMessage.setAttribute('role', 'status');
loadingMessage.textContent = 'ゲームを読み込んでいます…';

let gameModulesPromise = null;
let initializationScheduled = false;
let gameInstance = null;
let pendingTitleIntent = null;

// Diagnostic marks are available in DevTools Performance without logging noise.
performance.mark('cf:startup-begin');

function isEnglish() {
  try {
    return localStorage.getItem('crystal-factory-language') === 'en';
  } catch {
    return false;
  }
}

function setTitleButtonsDisabled(disabled) {
  for (const button of titleButtons) button.disabled = disabled;
}

function setStatus(japanese, english) {
  if (titleStatus) titleStatus.textContent = isEnglish() ? english : japanese;
}

function hasPotentialSave() {
  try {
    return Boolean(
      localStorage.getItem('crystal-factory-save-v1') ||
      localStorage.getItem('crystal-factory-save-v1-backup')
    );
  } catch {
    return false;
  }
}

function showLoadError(error) {
  console.error('Failed to load CRYSTAL FACTORY:', error);
  loadingMessage.remove();
  pendingTitleIntent = null;
  setStatus('ゲームを読み込めませんでした。もう一度お試しください。', 'Could not load the game. Please try again.');
  gameModulesPromise = null;
  initializationScheduled = false;
  setTitleButtonsDisabled(false);
}

function scheduleIdleTask(callback, timeout = 2000) {
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(callback, { timeout });
  } else {
    window.setTimeout(callback, 0);
  }
}

function finishStartup() {
  loadingMessage.remove();
  document.removeEventListener('click', handleFirstTitleIntent, true);
  setTitleButtonsDisabled(false);

  const intentId = pendingTitleIntent;
  pendingTitleIntent = null;
  if (!intentId) return;

  const button = document.getElementById(intentId);
  // The game validates saves during initialization. A stale/corrupt save can
  // therefore hide the Continue button before the original click is replayed.
  if (button && !button.hidden && !button.disabled) button.click();
}

async function loadGameModules() {
  if (gameModulesPromise || gameInstance || initializationScheduled) return;
  if (document.visibilityState === 'hidden') {
    document.addEventListener('visibilitychange', scheduleGameStart, { once: true });
    return;
  }

  performance.mark('cf:module-import-start');
  gameModulesPromise = Promise.all([
    import('phaser'),
    import('./game.js'),
  ]);

  try {
    const [{ default: Phaser }, { startGame: initializeGame }] = await gameModulesPromise;
    performance.mark('cf:module-import-end');
    performance.measure('CF: module import and evaluation', 'cf:module-import-start', 'cf:module-import-end');

    // Let the browser paint the loading state before creating the Phaser
    // renderer and booting the scene.
    initializationScheduled = true;
    scheduleIdleTask(() => {
      initializationScheduled = false;

      if (document.visibilityState === 'hidden') {
        gameModulesPromise = null;
        document.addEventListener('visibilitychange', scheduleGameStart, { once: true });
        return;
      }

      try {
        performance.mark('cf:game-init-start');
        gameInstance = initializeGame(Phaser);
        performance.mark('cf:game-init-return');
        performance.measure('CF: startGame synchronous setup', 'cf:game-init-start', 'cf:game-init-return');
        const markGameReady = () => {
          if (performance.getEntriesByName('CF: scene ready').length === 0) {
            performance.mark('cf:scene-ready');
            performance.measure('CF: game startup to scene ready', 'cf:startup-begin', 'cf:scene-ready');
          }
          finishStartup();
        };

        if (gameInstance?.events) {
          // Subscribe before checking the current scene. The scene may become
          // ready either before or after this point, so cover both cases.
          gameInstance.events.once('crystal-factory-scene-ready', markGameReady);
          const scene = gameInstance.scene?.keys?.GameScene;
          if (scene?.sys?.isActive()) markGameReady();
        } else {
          markGameReady();
        }
      } catch (error) {
        showLoadError(error);
      }
    }, 2500);
  } catch (error) {
    showLoadError(error);
  }
}

function scheduleGameStart() {
  if (document.visibilityState === 'hidden') {
    document.addEventListener('visibilitychange', scheduleGameStart, { once: true });
    return;
  }

  if (gameModulesPromise || gameInstance || initializationScheduled) return;
  scheduleIdleTask(loadGameModules, 1500);
}

function handleFirstTitleIntent(event) {
  const button = event.target?.closest?.('#new-game, #continue-game, #title-settings');
  if (!button || button.disabled || button.hidden || gameModulesPromise || gameInstance || initializationScheduled) return;

  // Defer the action, load the game engine, then replay it after the scene and
  // its existing button handlers are ready.
  event.preventDefault();
  event.stopImmediatePropagation();
  pendingTitleIntent = button.id;
  setTitleButtonsDisabled(true);
  setStatus('ゲームを読み込んでいます…', 'Loading game…');
  if (gameRoot && !loadingMessage.isConnected) gameRoot.append(loadingMessage);
  loadGameModules();
}

// Keep the title screen available without parsing Phaser until a player chooses
// an action. Only key presence is checked here; the full save validator remains
// the source of truth once the game starts.
if (titleContinueButton) {
  titleContinueButton.hidden = !hasPotentialSave();
  titleContinueButton.disabled = false;
}
if (titleNewGameButton) titleNewGameButton.disabled = false;
if (titleSettingsButton) titleSettingsButton.disabled = false;
setStatus('メニューを選ぶとゲームを読み込みます。', 'Choose a menu option to load the game.');
document.addEventListener('click', handleFirstTitleIntent, true);
