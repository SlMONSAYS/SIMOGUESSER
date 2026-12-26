// Sample the public STAC catalog at population centres, one result per area.
import fs from 'node:fs'
import {feature} from 'topojson-client'
import inside from '@turf/boolean-point-in-polygon'
const atlas=JSON.parse(fs.readFileSync('node_modules/world-atlas/countries-10m.json'))
const shapes=feature(atlas,atlas.objects.countries).features
const names=new Intl.DisplayNames('en',{type:'region'})
const file='src/scenes.json'
const out=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):[]
const places=JSON.parse(fs.readFileSync('src/places.json'))
const geo=fs.readFileSync(process.argv[2]||'cities5000.txt','utf8').split('\n').map(l=>l.split('\t')).filter(x=>+x[14]>12000&&['PPL','PPLA','PPLA2','PPLA3','PPLC'].includes(x[7])).sort((a,b)=>+b[14]-a[14])
const groups={}
for(const x of geo){
 const country=names.of(x[8]),region=places.find(y=>y.country===country)?.region
 if(!region)continue
 const group=groups[country]??=[]
 const lat=+x[4],lng=+x[5]
 if(group.length>=12||group.some(y=>Math.hypot(lat-y.lat,lng-y.lng)<.45))continue
 group.push({country,region,lat,lng,town:x[1],code:x[8]})
}
const jobs=Array.from({length:+(process.argv[3]||3)},(_,i)=>Object.values(groups).map(g=>g[i]).filter(Boolean)).flat()
async function work(){
 while(jobs.length){
 const {country,region,lat,lng,town,code}=jobs.shift()
 if(out.some(x=>x.town===town&&x.country===country))continue
 const shape=shapes.find(s=>s.properties.name===({US:'United States of America',TR:'Turkey'}[code]||country))
 if(!shape)continue
 const bbox=[lng-.105,lat-.07,lng+.105,lat+.07].map(x=>x.toFixed(5))
 const url='https://api.panoramax.xyz/api/search?bbox='+bbox+'&limit=3&filter=field_of_view%3D360'
 try{
 const res=await fetch(url,{signal:AbortSignal.timeout(14000)})
 if(res.status===429){jobs.length=0;console.log('rate limited');return}
 if(!res.ok)throw Error(res.status)
 const {features}=await res.json()
 for(const f of features){
 const [a,b]=f.geometry.coordinates
 if(!inside([a,b],shape)||!f.assets.sd||!f.links.some(x=>x.rel==='next'||x.rel==='prev'))continue
 if(!['cc-by-sa-4.0','etalab-2.0','cc-by-4.0','cc0-1.0'].includes(f.properties.license.toLowerCase()))continue
 out.push({id:f.id,town,country,region,lat:b,lng:a,collection:f.collection})
 console.log(out.length,town,country,f.properties['pers:fov'],f.properties.license,f.assets.sd.href.split('/')[2])
 fs.writeFileSync(file,'[\n'+out.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n')
 break
 }
 }catch(e){console.log(town,e.message)}
 await new Promise(r=>setTimeout(r,450))
 }
}
await Promise.all([work(),work()])
