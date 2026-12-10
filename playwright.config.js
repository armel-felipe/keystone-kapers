const { defineConfig } = require('@playwright/test');
module.exports = defineConfig({
  testDir: './tests',
  use: { headless: true },
  // O jogo é carregado via file:// em cada teste (ver helpers.js)
});