exec(open('base.py').read().replace('1366','1920').replace('768','904'))
wait('streetReady&&map.loaded()');tap('pilot');done()
total=0
for i in range(15):
 p.select_option('#phZone',str(i));done();wait('Photon.inspect().scene?.length===7')
 result=ev("""()=>{
 let info=Photon.inspect(),passed=0,miss=[];
 for(let [idx,e] of info.es.entries()){
 let a=info.scene[e.a],b=info.scene[e.b];
 for(let r of [.5,.35,.65,.2,.8]){
 let x=a[0]+(b[0]-a[0])*r,y=a[1]+(b[1]-a[1])*r;
 if(!document.elementFromPoint(x,y)?.closest('#map'))continue;
 Photon.click({point:{x,y}});
 let cur=Photon.inspect();
 if(phView.open){phView.close();continue}
 if(cur.es[idx].cut&&cur.route.length&&cur.es.filter(e=>e.cut).length===1){passed++;phUndo.click();break}
 if(cur.es.some(e=>e.cut))phUndo.click();
 if(cur.sel>=0)phClose.click();
 }
 if(passed!==idx+1){miss.push(idx);break}
 }
 return {passed,miss}
}""")
 total+=result['passed'];print(i,result)
tap('phExit');done()
assert total==120 and not errors
print('success',total)
b.close()
