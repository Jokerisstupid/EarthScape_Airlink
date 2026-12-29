import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const read=name=>fs.readFileSync(name,'utf8')
const escaped=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#x27;")
const parts={LICENSE:escaped(read('license.txt')+read('font.txt')),CSS:read('maplibre-gl.css')+'\n'+read('ui.css')+'\n'+read('photon.css'),EMS:read('photon.html'),MAIN:read('main.js')+'\n'+read('detail.js')+'\n'+read('atlas.js')+'\n'+read('controls.js')+'\n'+read('explore.js')+'\n'+read('engine.js')+'\n'+read('optics.js')+'\n'+read('flow.js')+'\n'+read('studio.js')+'\n'+read('craft.js')+'\n'+read('photon.js').replace('@@MISSION@@',()=>read('mission.js')).replace('@@ZONES@@',()=>read('zones.json')),LIB:read('maplibre-gl.js').replaceAll('</script','<\\/script'),DATA:read('atlas.json')}
for(const [file,fam,w] of [['DMSans_400Regular','DM',400],['DMSans_700Bold','DM',700],['SpaceGrotesk_700Bold','Space',700]])parts.CSS+='@font-face{font-family:'+fam+';font-weight:'+w+';src:url(data:font/ttf;base64,'+fs.readFileSync(file+'.ttf').toString('base64')+')}'
let out=read('base.html')
for(const [name,content] of Object.entries(parts))out=out.replace('@@'+name+'@@',()=>content)
fs.writeFileSync('../EarthScape_Airlink.html',out)
console.log('Rebuilt EarthScape_Airlink.html')
