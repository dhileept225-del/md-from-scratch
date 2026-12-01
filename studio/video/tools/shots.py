import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        for name, vp, mob in [('desk',{'width':1280,'height':900},False),('mob',{'width':390,'height':844},True)]:
            pg = await b.new_page(viewport=vp, device_scale_factor=1, is_mobile=mob, has_touch=mob)
            errs=[]; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type=='error' and errs.append(m.text))
            await pg.goto('http://localhost:4173/#home'); await pg.wait_for_timeout(2500)
            await pg.screenshot(path=f'/home/claude/mdfs/chk_{name}_home.jpg', full_page=True, quality=70, type='jpeg')
            await pg.goto('http://localhost:4173/#lesson-what-is-md'); await pg.wait_for_timeout(3500)
            await pg.click('[data-tab=Maths]'); 
            await pg.click('.q[data-q="0"] [data-o="1"]'); await pg.click('.q[data-q="1"] [data-o="2"]')
            await pg.wait_for_timeout(500)
            await pg.screenshot(path=f'/home/claude/mdfs/chk_{name}_lesson.jpg', full_page=True, quality=70, type='jpeg')
            print(name, 'errors:', errs)
        await b.close()
asyncio.run(main())
