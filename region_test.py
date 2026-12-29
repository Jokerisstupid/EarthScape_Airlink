exec(open('base.py').read())
wait('streetReady&&map.loaded()');tap('pilot');done()
def check():
 return ev("""() => {
 const s=Photon.inspect()
 return [s.zone,s.lanes.length,s.airlinks.map(e=>[e.hit,e.far]),s.challenge,s.count]
 }""")
for i in [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14]:
 p.select_option('#phZone',str(i));done();wait('Photon.inspect().scene?.length===7')
 assert check()[:2]==[i,2]
 ev("()=>{phBlack.click();phDeploy.click()}")
 done();wait('Photon.inspect().placeDrone!==null')
 r=check();print(i,r)
 assert r[:2]==[i,1] and len(r[2])==2 and all(not far and not hit for hit,far in r[2])
 ev("()=>{phRecall.click();phFix.click()}")
 done()
assert not errors
print('15 areas OK')
b.close()
