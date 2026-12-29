exec(open('base.py').read())
s=lambda:ev('Photon.inspect()')
wait('streetReady&&map.loaded()');tap('pilot');done()
snap('manual')
assert len(s()['lanes'])==2
tap('phSound');tap('phStudio')
r=p.locator('#phInk').bounding_box()
p.mouse.move(r['x']+32,r['y']+30);p.mouse.down();p.mouse.move(r['x']+184,r['y']+145,steps=7);p.mouse.up()
p.locator('#phType').fill('ATTA • COMMECS');tap('phTransmit')
wait('Photon.inspect().count>28');tap('phBreak');assert len(s()['lanes'])==1
tap('phBlack');n=s()['count'];assert 0<n<240 and s()['lanes']==[]
p.wait_for_timeout(750);assert s()['count']==n
print('cut and hold',n);snap('custom')
tap('phDeploy');done();wait('Photon.inspect().drone?.locked&&Photon.inspect().placeDrone')
assert len(s()['lanes'])==1;print('active',s()['lanes'])
p.mouse.move(*s()['placeDrone'][:2]);p.mouse.down();p.mouse.move(275,350,steps=5);p.mouse.up()
print('drag',s()['drone']['p'],s()['lanes'])
assert not s()['lanes'];tap('phAlign');done();wait('Photon.inspect().lanes.length===1')
p.keyboard.press('d');tap('phAlign');done();wait('Photon.inspect().matched',timeout=120000)
print('recovery',s()['count']);snap('after')
x,y,w0,h0=s()['boxRect'];p.mouse.click(x+w0*.5,y+h0*.5);wait('phView.open')
print(ev('phStats.textContent'));assert '460,800' in ev('phStats.textContent');tap('phShrink')
tap('phRecall');done();tap('phFix');assert len(s()['lanes'])==2
tap('phStudio')
import base64
png=ev("phSrc.toDataURL().split(',')[1]")
p.locator('#phFile').set_input_files({'name':'test.png','mimeType':'image/png','buffer':base64.b64decode(png)})
wait("phInk.toDataURL()===phSrc.toDataURL()");tap('phTransmit');assert s()['count']<100
tap('phTools');tap('phCheck');assert '8/8' in ev('phFeed.textContent')
tap('phTools');p.mouse.click(*s()['scene'][0][:2]);tap('phOff');assert not s()['lanes'];tap('phFix');assert len(s()['lanes'])==2
tap('phLight');tap('phLight');tap('phInfo');tap('phDismiss');tap('phExit');done()
assert not errors,errors
print('Free play OK')
b.close()
