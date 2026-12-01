import asyncio, base64, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1200,'height':1300}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file:///home/claude/mdvid/shake-hmr.html'); await pg.evaluate('window.MD.ready')
        for t in [float(x) for x in sys.argv[1:]]:
            d = await pg.evaluate(f'(window.MD.renderFrame({t}), window.MD.frameJPEG(0.85))')
            open(f'/tmp/hmr/fr/f{t:05.1f}.jpg','wb').write(base64.b64decode(d.split(',')[1]))
        print('errors', errs); await b.close()
asyncio.run(main())
