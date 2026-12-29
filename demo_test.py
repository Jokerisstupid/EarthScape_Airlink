exec(open('base.py').read())
p.emulate_media(reduced_motion='no-preference')
test=lambda:ev('()=>{const s=Photon.inspect();return [s.show,s.step,s.count,s.lanes.length,s.matched,s.drone?.locked,!!s.scene,map.isMoving()]}')
wait('streetReady&&map.loaded()');tap('autoAir'); wait("Photon.inspect().show", timeout=24000)
last=0;ok=False;states=[]
for i in range(155):
 state=test(); print(i,state,flush=True)
 if not state[0]:break
 if state[5]==False and not last:
  last=1;snap('rise')
 if state[1] not in states:
  states.append(state[1]);snap('at'+str(state[1]))
 if state[4]:
  ok=True;snap('verified')
  break
 p.wait_for_timeout(850)
assert ok and set(states)>={1,2,3,4},states
wait("Photon.inspect().step===0",timeout=45000)
tap('phShow');assert not test()[0]
tap('phExit');wait('!rescue&&map.getZoom()<14');assert not errors,errors
print('Loop OK');b.close()
