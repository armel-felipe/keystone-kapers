const path = require('path');
const GAME_URL = 'file://' + path.resolve(__dirname, '..', 'kk.html');

async function openGame(page) {
  await page.goto(GAME_URL);
  // T0.1: o jogo base já expõe window.KK (getters de estado).
  // T0.2 passará a exigir window.KK.test.ready quando o hook de teste existir.
  await page.waitForFunction(() => !!window.KK);
}
module.exports = { openGame, GAME_URL };