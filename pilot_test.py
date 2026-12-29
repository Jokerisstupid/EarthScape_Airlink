exec(open('base.py').read())
wait('streetReady&&map.loaded()');tap('pilot');done();tap('phRace');done()
def state():return ev("()=>{let s=Photon.inspect();return [s.challenge,s.placeDrone,s.lanes.length,s.count,s.matched,s.boxRect]}")
snap('pilot');print(state());p.mouse.click(683,384)
for i in range(110):
 p.wait_for_timeout(630)
 v=state();print(i,v[0],v[2:5])
 if i==3:snap('rescue')
 if v[4]:break
 if v[1] and abs(v[1][0]-683)>42:p.mouse.click(683,384)
assert state()[4]
snap('won');tap('phRetry');done();assert not state()[0][0]
p.keyboard.press('d');wait('Photon.inspect().challenge[0]');tap('phReturn');done()
assert state()[0] is None and state()[2]==2
assert not errors
print('pilot OK')
b.close()
