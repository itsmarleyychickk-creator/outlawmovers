import {createClient} from './vendor/supabase-client.js';
export const project='https://uuwaomequwaktlvgmaid.supabase.co';
export const publishableKey='sb_publishable_M5JNDnIHWqObZd8iwVwc4A_ug3IxVYJ';
export const db=createClient(project,publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
export async function currentUser(){const r=await db.auth.getSession();if(r.error)throw r.error;return r.data.session?.user||null;}
export function notifySync(){try{localStorage.setItem('office-workspace-sync',String(Date.now()));}catch{}window.dispatchEvent(new Event('office-refresh'));}
async function request(route,body=null,params={}){
 if(location.protocol!=='https:')throw Error('Use the HTTPS private office.');const s=await db.auth.getSession();if(s.error)throw s.error;if(!s.data.session)throw Error('Sign in to the private office first.');
 const url=new URL(project+'/functions/v1/office-workflow-api');url.searchParams.set('path',route);for(const[k,v]of Object.entries(params))if(v!==null&&v!==undefined&&v!=='')url.searchParams.set(k,v);
 const r=await fetch(url,{method:body?'POST':'GET',headers:{apikey:publishableKey,Authorization:'Bearer '+s.data.session.access_token,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
 if(!r.ok){let value;try{value=await r.json();}catch{value={error:'Unable to complete request'};}const error=Error(value.error||'Unable to complete request');error.blockers=value.blockers;throw error;}
 return r;
}
export async function api(route,body=null,params={}){const r=await request(route,body,params),data=await r.json();if(body&&route!=='check-slot')notifySync();return data;}
export async function getFile(route,params){const r=await request(route,null,params);return {blob:await r.blob(),disposition:r.headers.get('Content-Disposition')||''};}
export function bytesBase64(bytes){let value='';for(let i=0;i<bytes.length;i+=8192)value+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(value);}
export function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}
export async function loginCrew(email){try{localStorage.setItem('om-team-signin-return','1');}catch{}const r=await db.auth.signInWithOtp({email,options:{shouldCreateUser:true,emailRedirectTo:new URL('./login.html',location.href).href}});if(r.error)throw r.error;}
