import sys, base64, asyncio
from playwright.async_api import async_playwright
html, outdir, times = sys.argv[1], sys.argv[2], [float(x) for x in sys.argv[3].split(',')]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1200,'height':1300})
        pg.on('console', lambda m: print('console:', m.text))
        pg.on('pageerror', lambda e: print('pageerror:', e))
        await pg.goto('file://'+html); await pg.evaluate('window.MD.ready')
        for t in times:
            d = await pg.evaluate(f'(window.MD.renderFrame({t}), window.MD.frameJPEG(0.92))')
            open(f'{outdir}/f_{t:05.1f}.jpg','wb').write(base64.b64decode(d.split(',')[1]))
        await b.close()
asyncio.run(main())
