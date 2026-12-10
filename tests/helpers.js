const path = require('path');
const GAME_URL = 'file://' + path.resolve(__dirname, '..', 'kk.html');

async function openGame(page) {
  await page.goto(GAME_URL);
  // T0.2: o núcleo testável expõe window.KK.test.ready quando o jogo está pronto para testes.
  await page.waitForFunction(() => window.KK && window.KK.test && window.KK.test.ready);
}
module.exports = { openGame, GAME_URL };