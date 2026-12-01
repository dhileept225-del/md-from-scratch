import { build } from 'esbuild';
import fs from 'fs';

const r = await build({ entryPoints: ['src/os_main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2020' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const greek = w => fs.readFileSync(`node_modules/@fontsource/noto-sans/files/noto-sans-greek-${w}-normal.woff2`).toString('base64');
const font = w => fs.readFileSync(`node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-${w}-normal.woff2`).toString('base64');

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Onsager coefficients and transference numbers · 60-second explainer</title>
<style>
@font-face{font-family:"Space Grotesk";font-weight:500;src:url(data:font/woff2;base64,${font(500)}) format("woff2")}
@font-face{font-family:"Space Grotesk";font-weight:700;src:url(data:font/woff2;base64,${font(700)}) format("woff2")}
@font-face{font-family:"Noto Sans";font-weight:500;src:url(data:font/woff2;base64,${greek(500)}) format("woff2")}
@font-face{font-family:"Noto Sans";font-weight:700;src:url(data:font/woff2;base64,${greek(700)}) format("woff2")}
html,body{margin:0;background:#04080F;color:#F2F5FA;font-family:"Space Grotesk",system-ui,sans-serif}
main{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:16px;box-sizing:border-box}
canvas{width:min(94vw,78vh);height:auto;aspect-ratio:1;border-radius:14px;box-shadow:0 20px 60px rgba(0,0,0,.6)}
.bar{display:flex;gap:12px;flex-wrap:wrap;justify-content:center}
button,a.btn{font:700 17px "Space Grotesk",sans-serif;border:0;border-radius:999px;padding:12px 24px;cursor:pointer;text-decoration:none}
#play{background:#38E1FF;color:#06101F}#rec{background:#FF6B6B;color:#1A0606}a.btn{background:#FFC24B;color:#1A1206}
button:disabled{opacity:.45;cursor:default}
#status{font:500 15px "Space Grotesk",sans-serif;color:#8FA3C7;min-height:20px;text-align:center}
</style></head>
<body><main>
<canvas id="stage" width="1080" height="1080"></canvas>
<div class="bar"><button id="play">▶ Play</button><button id="rec">● Record video</button><a id="dl" class="btn" hidden>⬇ Save video</a></div>
<div id="status">1080×1080 · 60 s · sound on</div>
</main>
<script>${js}</script>
</body></html>`;
fs.writeFileSync('onsager.html', html);
console.log('bytes', html.length);
