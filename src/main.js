const gameRoot = document.querySelector('#game-root');
const loadingMessage = document.createElement('p');
loadingMessage.className = 'game-loading';
loadingMessage.setAttribute('role', 'status');
loadingMessage.textContent = 'ゲームを読み込んでいます…';
gameRoot?.append(loadingMessage);

let gameStarted = false;

async function startGame() {
  if (gameStarted) return;
  if (document.visibilityState === 'hidden') {
    document.addEventListener('visibilitychange', scheduleGameStart, { once: true });
    return;
  }
  gameStarted = true;

  try {
    const [{ default: Phaser }, { startGame: initializeGame }] = await Promise.all([
      import('phaser'),
      import('./game.js'),
    ]);
    initializeGame(Phaser);
  } catch (error) {
    console.error('Failed to load CRYSTAL FACTORY:', error);
    if (loadingMessage.isConnected) {
      loadingMessage.textContent = 'ゲームを読み込めませんでした。ページを再読み込みしてください。';
    }
    gameStarted = false;
    return;
  }

  loadingMessage.remove();
}

function scheduleGameStart() {
  if (document.visibilityState === 'hidden') {
    document.addEventListener('visibilitychange', scheduleGameStart, { once: true });
    return;
  }

  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(startGame, { timeout: 1500 });
  } else {
    window.setTimeout(startGame, 0);
  }
}

scheduleGameStart();
