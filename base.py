from pathlib import Path
import os
Path("/tmp/air").mkdir(exist_ok=True,parents=True)
from playwright.sync_api import sync_playwright
w=sync_playwright().start()
b=w.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium' if Path('/tmp/chromium').exists() else None),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--ignore-gpu-blocklist'])
p=b.new_page(viewport={'width':1366,'height':768},offline=True,reduced_motion='reduce')
errors=[]
def log(e):
 if len(errors)<6:print('ERR',str(e)[:300])
 errors.append(str(e))
p.on('pageerror',lambda e:log(e.stack))
p.on('console',lambda e:log(e.text) if e.type=='error' else None)
p.set_default_timeout(46000)
p.goto(Path('EarthScape_Airlink.html').resolve().as_uri(),wait_until='domcontentloaded')
ev=p.evaluate;wait=p.wait_for_function
def tap(id):p.locator('#'+id).click(timeout=15000)
def snap(n):
 p.wait_for_timeout(460);p.screenshot(path='/tmp/air/'+n+'.png')
def done():wait('map.loaded()&&!map.isMoving()')
