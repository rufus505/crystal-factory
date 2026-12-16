const gameRoot = document.querySelector('#game-root');
const loadingMessage = document.createElement('p');
loadingMessage.className = 'game-loading';
loadingMessage.setAttribute('role', 'status');
loadingMessage.textContent = 'ゲームを読み込んでいます…';
gameRoot?.append(loadingMessage);

async function startGame() {
  try {
    await import('./game.js');
  } catch (error) {
    console.error('Failed to load CRYSTAL FACTORY:', error);
    if (loadingMessage.isConnected) {
      loadingMessage.textContent = 'ゲームを読み込めませんでした。ページを再読み込みしてください。';
    }
  } finally {
    loadingMessage.remove();
  }
}

if ('requestIdleCallback' in window) {
  window.requestIdleCallback(startGame, { timeout: 1200 });
} else {
  window.setTimeout(startGame, 0);
}
