const gameRoot = document.querySelector('#game-root');
const loadingMessage = document.createElement('p');
loadingMessage.className = 'game-loading';
loadingMessage.setAttribute('role', 'status');
loadingMessage.textContent = 'ゲームを読み込んでいます…';
gameRoot?.append(loadingMessage);

let gameModulesPromise = null;
let initializationScheduled = false;
let gameInstance = null;

// Diagnostic marks are available in DevTools Performance without logging noise.
performance.mark('cf:startup-begin');

function showLoadError(error) {
  console.error('Failed to load CRYSTAL FACTORY:', error);
  if (loadingMessage.isConnected) {
    loadingMessage.textContent = 'ゲームを読み込めませんでした。ページを再読み込みしてください。';
  }
  gameModulesPromise = null;
  initializationScheduled = false;
}

function scheduleIdleTask(callback, timeout = 2000) {
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(callback, { timeout });
  } else {
    window.setTimeout(callback, 0);
  }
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

    // Let the browser paint the page after module evaluation before creating
    // the Phaser renderer and booting the scene.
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
          loadingMessage.remove();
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

scheduleGameStart();
