import sys, base64, asyncio, subprocess, os, time
from playwright.async_api import async_playwright
html, outdir = sys.argv[1], sys.argv[2]
FPS=30; os.makedirs(outdir, exist_ok=True)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1200,'height':1300})
        await pg.goto('file://'+html); await pg.evaluate('window.MD.ready')
        wav = await pg.evaluate('window.MD.renderAudioWav()')
        open(f'{outdir}/audio.wav','wb').write(base64.b64decode(wav))
        t0=time.time()
        for s in range(10):
            fin=f'{outdir}/s{s}.mp4'
            if os.path.exists(fin): continue
            tmp=f'{outdir}/s{s}.tmp.mp4'
            ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate',str(FPS),'-c:v','mjpeg','-i','-','-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p','-r',str(FPS),tmp],stdin=subprocess.PIPE)
            for f in range(s*180, s*180+180):
                d = await pg.evaluate(f'(window.MD.renderFrame({f/FPS}), window.MD.frameJPEG(0.92))')
                ff.stdin.write(base64.b64decode(d.split(',')[1]))
            ff.stdin.close()
            if ff.wait()==0: os.rename(tmp,fin)
            print('shot',s,'done',round(time.time()-t0),'s',flush=True)
        await b.close()
asyncio.run(main())
