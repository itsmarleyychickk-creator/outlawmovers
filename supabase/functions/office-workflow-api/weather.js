const cache=new Map();
async function nws(url,fetcher){const u=new URL(url);if(u.protocol!=='https:'||u.hostname!=='api.weather.gov')throw Error('Invalid weather source');const r=await fetcher(u,{headers:{'User-Agent':'OutlawMoversOffice (https://outlawmoversllc.com)','Accept':'application/geo+json'},signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('Weather service unavailable');return r.json();}
export async function getWeather(readiness,fetcher=fetch){
 const lat=readiness?.latitude,lon=readiness?.longitude;
 if(readiness?.locationVerified!==true||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return {status:'unknown',checkedAt:new Date().toISOString(),reason:'Job coordinates are not verified.',periods:[],alerts:[]};
 const key=lat.toFixed(4)+','+lon.toFixed(4);const previous=cache.get(key);if(previous&&Date.now()-previous.saved<300000)return previous.value;
 try{
  const [point,alerts]=await Promise.all([nws('https://api.weather.gov/points/'+key,fetcher),nws('https://api.weather.gov/alerts/active?point='+key,fetcher)]);
  const forecast=await nws(point.properties.forecastHourly,fetcher);
  const value={status:'ok',checkedAt:new Date().toISOString(),source:'https://api.weather.gov/points/'+key,periods:forecast.properties?.periods||[],alerts:(alerts.features||[]).map(a=>a.properties),coverage:'Verified site coordinates only; review the full route separately where applicable.'};cache.set(key,{saved:Date.now(),value});return value;
 }catch{return {status:'unknown',checkedAt:new Date().toISOString(),reason:'The live forecast could not be retrieved. Outdoor booking / release remains blocked.',periods:[],alerts:[]};}
}
