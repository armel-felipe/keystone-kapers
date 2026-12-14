/* Sondagem estruturada do D-pad (8BitDo Ultimate 2C / 81HD, mapping="" no Chrome).
   Abre Chromium headed; a página guia o dono fase a fase (← → ↑ ↓ A START) e registra
   automaticamente quais eixos/botões mudam em cada fase. R (teclado) reinicia.
   Uso: node tests/gp-probe.js [segundos] */
const { chromium } = require('@playwright/test');

const PAGE = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  body{background:#0a0f30;color:#f0f0f0;font:24px 'Courier New',monospace;display:flex;flex-direction:column;
       align-items:center;justify-content:center;height:100vh;margin:0;text-align:center}
  #phase{font-size:46px;color:#ffe066;margin:18px;text-shadow:3px 3px 0 #000}
  #detected{font-size:26px;color:#639aab;min-height:70px;white-space:pre-wrap;max-width:90vw}
  #log{font-size:16px;color:#c8c8d8;white-space:pre;text-align:left;max-height:30vh;overflow:auto}
  #hint{font-size:14px;color:#639aab}
</style></head><body>
<div id="phase">…</div><div id="detected"></div><div id="log"></div>
<div id="hint">R (teclado) reinicia a sondagem · não aperte mais nada além do pedido na tela</div>
<script>
window.__log=[]; window.__done=false;
const PHASES=['CLIQUE NESTA PÁGINA (mouse)','APERTE  ←  ESQUERDA no D-pad','APERTE  →  DIREITA no D-pad',
  'APERTE  ↑  CIMA no D-pad','APERTE  ↓  BAIXO no D-pad','APERTE  A (pulo)','APERTE  START/MENU'];
let pi=0, baseline=null, cooldown=0;
const $=id=>document.getElementById(id);
function snap(){
  const gps=navigator.getGamepads?navigator.getGamepads():[];
  for(const g of gps){ if(g&&g.connected) return {axes:Array.from(g.axes),btns:g.buttons.map(b=>b.pressed?1:0),id:g.id}; }
  return null;
}
function diff(a,b){
  if(!a||!b)return'';
  const p=[];
  for(let i=0;i<b.axes.length;i++){const av=a.axes[i]||0,bv=b.axes[i];
    if(Math.abs(bv-av)>0.05)p.push('eixo'+i+':'+av.toFixed(2)+'→'+bv.toFixed(2));}
  for(let i=0;i<b.btns.length;i++){if(b.btns[i]&&!a.btns[i])p.push('btn'+i);}
  return p.join('  ');
}
function setPhase(){
  if(pi>=PHASES.length){window.__done=true;$('phase').textContent='PRONTO! JÁ PODE FECHAR A JANELA.';$('detected').textContent='';return;}
  $('phase').textContent=PHASES[pi]; baseline=null; cooldown=0;
}
function record(d){
  window.__log.push({fase:PHASES[pi],d});
  $('log').textContent=window.__log.map(l=>l.fase+'  ⇒  '+l.d).join('\\n');
  $('detected').textContent='detectado: '+d;
}
addEventListener('keydown',e=>{if(e.key==='r'||e.key==='R'){pi=0;window.__done=false;window.__log=[];$('log').textContent='';$('detected').textContent='';setPhase();}});
addEventListener('click',()=>{if(pi===0){pi=1;setPhase();}});
setInterval(()=>{
  if(window.__done)return;
  const s=snap();
  if(!s){if(pi>=1)$('detected').textContent='(aguardando o Chrome liberar o controle…)';return;}
  if(pi===0)return;
  if(!baseline){baseline=s;return;}
  if(performance.now()<cooldown)return;
  const d=diff(baseline,s);
  if(d){record(d);cooldown=performance.now()+1100;setTimeout(()=>{cooldown=0;if(pi<PHASES.length-1){pi++;setPhase();}},900);}
},100);
setPhase();
</script></body></html>`;

(async () => {
  const ms = parseInt(process.argv[2] || '120000', 10);
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  await page.setContent(PAGE);
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await page.evaluate(() => window.__done)) break;
    await page.waitForTimeout(250);
  }
  const log = await page.evaluate(() => window.__log);
  console.log('=== RESULTADO DA SONDAGEM ===');
  for (const l of log) console.log(`${l.fase}  ⇒  ${l.d}`);
  console.log('=== FIM (' + log.length + ' fases registradas) ===');
  await browser.close();
})();