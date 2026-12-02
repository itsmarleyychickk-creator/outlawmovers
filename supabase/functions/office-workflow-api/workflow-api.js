import {FINANCE_SCHEMA,newFinancing,assertFinancing,assignmentBlockers,customerProjection,validReview} from './finance-model.js';
import {newReadiness,suggestedPhase,evaluateReadiness,defaultAgencies,phaseDefinition,requiredChecks,READINESS_SCHEMA} from './job-readiness.js';
import {returnReasons,validateFieldReport,proposedReturnCharges,crewProjection,matchDocumentGroup} from './field-reports.js';
import {getWeather} from './weather.js';
import {routeJob,crewSteps,validateSignatureInput,fieldProgressFor,progressKey} from './workflow-routing.js';
import {signatureCertificate,signatureConsent} from './signing.js';
import {financeTemplates} from './finance-templates.js';
import {PDFDocument} from 'pdf-lib';

export const CUSTOMER_RELEASE_HOLD=true;
export async function assertFrozenPDF(bytes,name){
 if(!/\.pdf$/i.test(name))throw Error('Prepare a finalized PDF copy for on-site signing.');
 const pdf=await PDFDocument.load(bytes);if(pdf.getForm().getFields().length)throw Error('Save a finalized copy before signing so editable form fields cannot change what the signer reviews. The original template remains unchanged.');return pdf;
}
const origins=['https://outlawmoversllc.com','https://www.outlawmoversllc.com','https://itsmarleyychickk-creator.github.io'];
const bucket='office-documents';
const ok=r=>{if(r.error)throw Error(r.error.message);return r.data;};
const text=v=>typeof v==='string'&&v.trim().length>0;
function encode(bytes){let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(raw);}
const contact=c=>Object.fromEntries(['name','owner','manager','address','phone','ownerPhone','email','website'].map(k=>[k,c?.[k]||'']));
const safeId=id=>typeof id==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,180}$/.test(id);
async function record(db,id,kind){if(!safeId(id))throw Error('Invalid record reference');const r=ok(await db.from('office_records').select('kind,body').eq('id',id).maybeSingle());if(!r||kind&&r.kind!==kind)throw Error('Record not found');return r.body;}
async function settings(db,id,fallback){const r=ok(await db.from('office_settings').select('body').eq('id',id).maybeSingle());return r?.body??fallback;}
async function setSetting(db,id,value){ok(await db.from('office_settings').upsert({id,body:value}));}
async function digest(bytes){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');}
function decode(content){if(typeof content!=='string'||content.length>14000000||!/^[A-Za-z0-9+/]*={0,2}$/.test(content))throw Error('Invalid attachment');const s=atob(content);if(!s.length||s.length>10000000)throw Error('Attachment must be 1 byte to 10 MB');return Uint8Array.from(s,c=>c.charCodeAt(0));}
function mime(name){if(/\.pdf$/i.test(name))return 'application/pdf';if(/\.png$/i.test(name))return 'image/png';if(/\.jpe?g$/i.test(name))return 'image/jpeg';if(/\.docx$/i.test(name))return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';return 'application/octet-stream';}
async function documents(db,jobId){
 const [files,rows]=await Promise.all([db.from('office_documents').select('id,record_id,name,path,created_at').eq('record_id',jobId),db.from('office_records').select('body').eq('kind','messages').eq('body->>jobId',jobId)]);
 const messages=ok(rows).map(r=>r.body);return ok(files).map(d=>({id:d.id,name:d.name,path:d.path,recordId:d.record_id,createdAt:d.created_at,...(messages.find(m=>m.documentMeta?.documentId===d.id)?.documentMeta||{audience:'Internal',customerApproved:false,crewVisible:false})}));
}
async function shiftRows(db){return ok(await db.from('office_records').select('body').eq('kind','messages').eq('body->>channel','Schedule')).map(r=>r.body.scheduleSlot).filter(Boolean);}
async function rowsOf(db,kind){const rows=[];for(let offset=0;;offset+=1000){const page=ok(await db.from('office_records').select('body').eq('kind',kind).order('id').range(offset,offset+999));rows.push(...page.map(r=>r.body));if(page.length<1000)return rows;}}
async function context(db,job,slot,weatherFetcher){
 const [employees,equipment,slots,docs,agencies]=await Promise.all([rowsOf(db,'employees'),rowsOf(db,'equipment'),shiftRows(db),documents(db,job.id),settings(db,'workspace-agency-hours',defaultAgencies())]);
 const readiness=job.readinessByPhase?.[slot.phase]||job.readiness||newReadiness(slot.phase);const weather=await getWeather(readiness,weatherFetcher);
 return {employees,equipment,slots,documents:docs,agencies,weather};
}
async function save(db,job,patch,customer=null,slot=null,log=null,expected=job.version??0){
 if(slot)patch.scheduling={...(job.scheduling||{}),lastSlotId:slot.id,lastStatus:slot.status,lastPhase:slot.phase};
 patch.workflow=routeJob({...job,...patch});
 return ok(await db.rpc('office_workspace_save',{p_job_id:job.id,p_expected:expected,p_patch:patch,p_customer:customer,p_slot:slot,p_log:log}));
}
async function fileResponse(db,d,headers){
 let bytes;
 if(d.path.startsWith('inline/')){const saved=ok(await db.from('office_settings').select('body').eq('id','evidence-inline-'+d.id).single()).body;if(saved.recordId!==d.recordId||saved.name!==d.name)throw Error('Document relationship mismatch');bytes=decode(saved.content);if(saved.sha256!==await digest(bytes))throw Error('Document integrity check failed');}
 else bytes=new Uint8Array(await ok(await db.storage.from(bucket).download(d.path)).arrayBuffer());
 if(d.sha256&&d.sha256!==await digest(bytes))throw Error('Document integrity check failed');
 return new Response(bytes,{headers:{...headers,'Content-Type':mime(d.name),'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(d.name)}});
}
async function attachFile(db,job,b,actor,crew=false){
 const bytes=decode(b.content),id=crypto.randomUUID(),name=String(b.name||'document.pdf').replace(/[\r\n/\\]/g,'_').slice(0,200),path='workspace/'+job.id+'/'+id;
 if(/\.pdf$/i.test(name)&&new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')throw Error('This file is not a PDF.');
 const docs=await documents(db,job.id);if(!b.sourceDocumentId){const matched=matchDocumentGroup(name,docs.filter(d=>!crew||d.crewVisible));if(matched)b={...b,sourceDocumentId:matched.id,rootId:matched.rootId||'file:'+matched.id};}if(b.sourceDocumentId&&!docs.some(d=>d.id===b.sourceDocumentId&&(!crew||d.crewVisible)))throw Error('Original document is not available in this job.');
 if(b.rootId&&!docs.some(d=>d.rootId===b.rootId||'file:'+d.id===b.rootId))throw Error('Version group must belong to this job.');
 if(crew&&b.rootId&&!docs.some(d=>d.crewVisible&&(d.rootId===b.rootId||'file:'+d.id===b.rootId)))throw Error('Version group is not available to this crew.');
 const sha256=await digest(bytes),requestId=safeId(b.clientOperationId)?b.clientOperationId:'';
 const previous=requestId&&docs.find(d=>d.uploadRequestId===requestId&&d.createdBy===actor.email);if(previous){if(previous.sha256!==sha256)throw Error('This upload request already refers to a different original.');return {id:previous.id,name:previous.name,recordId:job.id};}
 const source=docs.find(d=>d.id===b.sourceDocumentId);
 const privatePacket=/^packet-0[2356]$/.test(b.templateId||source?.templateId||'')||financeTemplates.find(t=>t.id===(b.templateId||source?.templateId))?.audience==='Internal';
 const meta={audience:!crew&&!privatePacket&&b.audience==='Customer'?'Customer':'Internal',category:crew?'Crew evidence':String(b.category||'Document').slice(0,80),templateId:String(b.templateId||'').slice(0,100),rootId:b.rootId||source?.rootId||source&&'file:'+source.id||'file:'+id,sourceDocumentId:b.sourceDocumentId||'',crewVisible:crew||!privatePacket&&b.crewVisible===true,fieldRequired:!crew&&!privatePacket&&b.fieldRequired===true,customerApproved:false,signatureReviewed:false,signatureStatus:crew&&b.reportedSigned?'Reported signed — review pending':'Unsigned / not reviewed',sha256,size:bytes.length,uploadRequestId:requestId,versionRole:'New immutable version',sourceVersion:job.version,templateText:!crew&&typeof b.templateText==='string'?b.templateText.slice(0,60000):'',layoutId:!crew&&['letterhead','contract'].includes(b.layoutId)?b.layoutId:'',layoutValues:!crew&&b.layoutValues&&JSON.stringify(b.layoutValues).length<40000?b.layoutValues:null,createdBy:actor.email,customerNotificationSent:false};
 ok(await db.storage.from(bucket).upload(path,bytes,{contentType:mime(name),upsert:false}));return ok(await db.rpc('office_workspace_attach',{p_job_id:job.id,p_document_id:id,p_name:name,p_path:path,p_meta:meta}));
}
async function crewMember(db,user){
 const candidates=ok(await db.from('office_records').select('body').eq('kind','employees')).map(r=>r.body);
 return candidates.find(e=>e.crewAccess?.enabled===true&&String(e.crewAccess.loginEmail||e.email||'').toLowerCase()===user.email.toLowerCase());
}
const crewAssigned=(job,employee,slot=null)=>!!employee&&((job.crewIds||[]).includes(employee.id)||job.employeeId===employee.id||slot?.crewIds?.includes(employee.id));
async function previousOperation(db,b,job,prefix,email){
 if(!safeId(b.clientOperationId))return null;const id=prefix+b.clientOperationId;const prior=ok(await db.from('office_records').select('body').eq('id',id).maybeSingle());if(!prior)return null;
 const row=prior.body,owner=row.signatureEvent?.witnessEmail||row.fieldReport?.reportedBy||row.fieldStep?.reportedBy;if(row.jobId!==job.id||owner!==email)throw Error('Operation reference belongs to a different record.');return {id,status:'Already received',certificateDocumentId:row.signatureEvent?.certificateDocumentId||'',originalChanged:false};
}
export function createWorkflowHandler({createClient,env,weatherFetcher=fetch}){
 return async req=>{
  const origin=req.headers.get('Origin');const headers={'Access-Control-Allow-Origin':origins.includes(origin)?origin:origins[0],'Vary':'Origin','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Expose-Headers':'Content-Disposition,Content-Type','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
  const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{...headers,'Content-Type':'application/json'}});
  if(origin&&!origins.includes(origin))return json({error:'Origin not permitted'},403);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  try{
   const authorization=req.headers.get('Authorization')||'';if(!/^Bearer [^ ]+$/.test(authorization))return json({error:'Verified staff login required'},401);
   const db=createClient(env('SUPABASE_URL'),env('SUPABASE_ANON_KEY'),{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
   const auth=await db.auth.getUser(authorization.slice(7));const user=auth.data?.user;if(auth.error||!user?.email_confirmed_at||!user?.email)return json({error:'Verified staff login required'},401);
   const access=await db.rpc('office_access');const staff=!access.error&&access.data===true;
   const u=new URL(req.url),route=u.searchParams.get('path')||'index';
   const read=async()=>{const raw=await req.text();if(raw.length>14500000)throw Error('Request too large');return JSON.parse(raw||'{}');};
   const service=()=>createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY'),{auth:{persistSession:false,autoRefreshToken:false}});
   if(route==='company-logo'){
    const logoDB=staff?db:service();if(!staff&&!await crewMember(logoDB,user))return json({error:'Verified office or enabled crew access required'},403);
    const brand=await settings(logoDB,'workspace-brand-asset',null);if(!brand?.documentId)throw Error('The original company logo is not configured.');
    const d=ok(await logoDB.from('office_documents').select('id,record_id,name,path').eq('id',brand.documentId).eq('record_id','company').single());if(!d)throw Error('Company logo not found.');return fileResponse(logoDB,{...d,recordId:d.record_id,sha256:brand.sha256},headers);
   }
   if(route==='portal'||route==='portal-doc'){
    if(!staff||u.searchParams.get('preview')!=='1')return json({error:'Customer access and live customer updates are held while the site is being built.'},403);
    const job=await record(db,u.searchParams.get('job'),'jobs');if(job.financing?.schema!==FINANCE_SCHEMA)throw Error('Financing job not found');
    const customer=await record(db,job.customerId,'customers'),company=await record(db,'company','company'),docs=await documents(db,job.id);
    if(route==='portal-doc'){const d=docs.find(d=>d.id===u.searchParams.get('id')&&d.audience==='Customer');if(!d)throw Error('Customer document not available');return fileResponse(db,d,headers);}
    return json(customerProjection(job,customer,company,docs,true));
   }
   if(route.startsWith('crew-')){
    const teamDB=staff?db:service();const employee=staff&&u.searchParams.get('employee')?await record(db,u.searchParams.get('employee'),'employees'):await crewMember(teamDB,user);
    if(!employee&&!staff)return json({error:'This account is not linked to an enabled crew member.'},403);
    const slots=await shiftRows(teamDB);const jobs=(await rowsOf(teamDB,'jobs')).filter(j=>staff&&!employee||crewAssigned(j,employee)||slots.some(s=>s.jobId===j.id&&s.status!=='Cancelled'&&s.crewIds?.includes(employee?.id)));const company=await record(teamDB,'company','company');
    if(route==='crew-index')return json({preview:staff,employee:employee?{id:employee.id,name:employee.name}:null,employees:staff?(await rowsOf(db,'employees')).map(e=>({id:e.id,name:e.name})):[],jobs:jobs.map(j=>({id:j.id,reference:j.externalId||j.id,service:j.service,origin:j.origin,scope:j.scope,crewIds:j.crewIds||[]})),slots:slots.filter(s=>jobs.some(j=>j.id===s.jobId)&&(!employee||s.crewIds?.includes(employee.id))),company:contact(company),returnReasons});
    const job=jobs.find(j=>j.id===u.searchParams.get('job'));if(!job)return json({error:'Assigned job not found'},404);
    const slotId=u.searchParams.get('slot'),slot=slots.find(s=>s.id===slotId&&s.jobId===job.id);if(slotId&&!slot)return json({error:'Assigned shift not found'},404);if(!staff&&(slot?!slot.crewIds?.includes(employee.id):!crewAssigned(job,employee)))return json({error:'Assigned job / shift not found'},404);
    if(route==='crew-upload'&&req.method==='POST'){
     if(staff)return json({error:'Use the office upload action; previews do not submit crew files.'},403);
     const b=await read();return json(await attachFile(teamDB,job,b,user,true),201);
    }
    if(route==='crew-step'&&req.method==='POST'){
     if(staff)return json({error:'Preview is read-only. Office users can record verified progress in the workspace.'},403);
     const b=await read(),prior=await previousOperation(teamDB,b,job,'field-step-',user.email);if(prior)return json(prior);const plan=crewSteps(slot?.phase||job.readiness?.phase||suggestedPhase(job)),index=plan.findIndex(s=>s.id===b.stepId);if(index<0||!text(b.evidence))throw Error('Choose a step and record its actual work / evidence.');
     const progress=structuredClone(fieldProgressFor(job,slot,slot?.phase||job.readiness?.phase||suggestedPhase(job)));progress.steps=progress.steps||{};
     if(plan.slice(0,index).some(s=>!progress.steps[s.id]?.reportedComplete))throw Error('Complete and report the preceding steps first.');
     if(plan[index].workOnly){if(slot?.status!=='Released')throw Error('This work phase has not been released.');const check=evaluateReadiness(job,slot,await context(teamDB,job,slot,weatherFetcher));if(!check.ready)throw Error('Stop / return this work: '+check.blockers.join('; '));}
     const evidenceDocs=await documents(teamDB,job.id);if((b.documentIds||[]).some(id=>!evidenceDocs.some(d=>d.id===id&&d.crewVisible)))throw Error('Attach evidence from this job only.');
     if(b.stepId==='signatures'){
      const requested=evidenceDocs.filter(d=>d.crewVisible&&d.signable&&d.signatureRequired);const events=(await rowsOf(teamDB,'messages')).filter(m=>m.jobId===job.id&&m.signatureEvent).map(m=>m.signatureEvent);
      if(requested.some(d=>!(d.signatureReviewed&&d.signatureStatus==='Signed')&&!(d.signerRequests?.length?d.signerRequests.filter(p=>p.required!==false).every(p=>events.some(e=>e.documentId===d.id&&e.requestId===p.id)):(d.requiredSignerRoles||['Customer']).every(role=>events.some(e=>e.documentId===d.id&&e.role===role)))))throw Error('Retain the required signature counterparts or accepted signed return before reporting this step complete.');
     }
     progress.steps[b.stepId]={reportedComplete:true,evidence:b.evidence,documentIds:b.documentIds||[],reportedBy:user.email,reportedAt:new Date().toISOString()};
     const log={id:'field-step-'+(safeId(b.clientOperationId)?b.clientOperationId:crypto.randomUUID()),channel:'Field progress',text:plan[index].title+' — reported by crew',draft:false,audience:'Internal',fieldStep:{stepId:b.stepId,...progress.steps[b.stepId]}};
     const workKey=progressKey(slot,slot?.phase||job.readiness?.phase||suggestedPhase(job));
     return json(await save(teamDB,job,{fieldProgress:{byWorkpack:{...(job.fieldProgress?.byWorkpack||{}),[workKey]:progress}}},null,null,log));
    }
    if(route==='crew-sign'&&req.method==='POST'){
     const b=await read();if(staff&&b.confirmActualSigning!==true)return json({error:'Read-only preview: start an actual on-site signing session to capture a real signature.'},403);
     const prior=await previousOperation(teamDB,b,job,'signature-',user.email);if(prior)return json(prior);
     const docs=await documents(teamDB,job.id),d=docs.find(d=>d.id===b.documentId&&(staff||d.crewVisible===true));if(!d)throw Error('Signing document not found.');
     validateSignatureInput(b,d);const original=new Uint8Array(await (await fileResponse(teamDB,d,headers)).arrayBuffer());if(await digest(original)!==b.documentSHA256)throw Error('Review the exact unchanged original before signing.');await assertFrozenPDF(original,d.name);
     let imageBytes=null;if(b.method==='Drawn signature'){imageBytes=decode(b.signatureImage);if(imageBytes.length>500000||imageBytes[0]!==137||imageBytes[1]!==80)throw Error('Use a signature drawn in the signing pad.');const view=new DataView(imageBytes.buffer,imageBytes.byteOffset,imageBytes.byteLength);if(view.getUint32(16)>2000||view.getUint32(20)>1000)throw Error('Signature image is too large.');}
     const event={id:'signature-'+(safeId(b.clientOperationId)?b.clientOperationId:crypto.randomUUID()),documentId:d.id,documentSHA256:b.documentSHA256,requestId:b.requestId||'',signerName:b.signerName,role:b.role,capacity:b.capacity,organization:b.organization||'',method:b.method,typedSignature:b.method==='Typed signature'?b.typedSignature:'',signatureImageSHA256:imageBytes?await digest(imageBytes):'',consentText:signatureConsent,consent:true,deviceSignedAt:b.deviceSignedAt||'',receivedAt:new Date().toISOString(),witnessEmail:user.email,witnessEmployeeId:staff?'':employee.id,witnessRole:staff?'Office staff':'Crew member',officeReviewed:false,sourceOriginalChanged:false};
     const certificate=await signatureCertificate({company,document:d,event,imageBytes});const encoded=encode(certificate);
     const attached=await attachFile(teamDB,job,{name:'Signature-counterpart-'+event.id+'.pdf',content:encoded,sourceDocumentId:d.id,rootId:d.rootId||'file:'+d.id,reportedSigned:true},user,true);
     event.certificateDocumentId=attached.id;await save(teamDB,job,{},null,null,{id:event.id,channel:'Signature counterpart',text:'Signature counterpart captured for '+d.name,draft:false,audience:'Internal',signatureEvent:event});
     return json({id:event.id,certificateDocumentId:attached.id,status:'Captured; office signature / authority review pending',originalChanged:false},201);
    }
    if(route==='crew-return'&&req.method==='POST'){
     if(staff)return json({error:'Use the office return-report action to record an actual report; previews cannot submit crew reports.'},403);
     const b=await read(),prior=await previousOperation(teamDB,b,job,'field-report-',user.email);if(prior)return json(prior);validateFieldReport(b);const available=await documents(teamDB,job.id);if((b.documentIds||[]).some(id=>!available.some(d=>d.id===id&&d.crewVisible)))throw Error('Attach field evidence from this assigned job.');const reason=returnReasons.find(r=>r.code===b.code);const id='field-report-'+(safeId(b.clientOperationId)?b.clientOperationId:crypto.randomUUID());const rates=await settings(teamDB,'workspace-return-fees',[]);const charges=proposedReturnCharges(b,rates);
     const report={...b,id,jobId:job.id,slotId:slot?.id||'',employeeId:employee.id,reportedBy:user.email,reportedAt:new Date().toISOString(),proposedCharges:charges,customerChargePosted:false};
     const holds=[...(job.fieldHolds||[])];if(b.code!=='COMPLETE_REVIEW')holds.push({reportId:id,code:b.code,reason:b.notes,stageLeft:b.stageLeft,next:reason.next,resolved:false});
     const log={id,channel:'Crew return report',text:reason.label+' — stage left: '+b.stageLeft,draft:false,audience:'Internal',fieldReport:report};
     const patch={fieldHolds:holds};if(b.code==='COMPLETE_REVIEW')patch.completionReview={...(job.completionReview||{}),crewReportedComplete:true,reportId:id};
     await save(teamDB,job,patch,null,slot?{...slot,status:b.code==='COMPLETE_REVIEW'?'Completed':'Returned'}:null,log);
     return json({id,status:'Received for office review',feeReviewLines:charges.length,customerChargePosted:false},201);
    }
    const customer=await record(teamDB,job.customerId,'customers'),docs=await documents(teamDB,job.id);
    if(route==='crew-doc'){const d=docs.find(d=>d.id===u.searchParams.get('id')&&d.crewVisible===true);if(!d)return json({error:'Field document not available'},404);return fileResponse(teamDB,d,headers);}
    const selected=slot||{phase:job.readiness?.phase||suggestedPhase(job),startAt:new Date().toISOString(),endAt:new Date(Date.now()+3600000).toISOString(),timeZone:'America/Chicago',crewIds:job.crewIds||[],equipmentIds:[]};
    const ctx=await context(teamDB,job,selected,weatherFetcher);const signs=(await rowsOf(teamDB,'messages')).filter(m=>m.jobId===job.id&&m.signatureEvent).map(m=>m.signatureEvent);const phaseReadiness=job.readinessByPhase?.[selected.phase]||job.readiness||newReadiness(selected.phase);
    const requirements=requiredChecks(phaseReadiness).map(def=>{const v=phaseReadiness.verifications?.[def.id]||{};return {title:def.title,status:v.status||'Needs review',evidence:def.covered?'Office credential / equipment verification — see approved field documents.':v.evidence||'',validUntil:v.validUntil||'',documentIds:v.documentIds||[]};});
    return json({...crewProjection(job,customer,company,slot,docs,evaluateReadiness(job,selected,ctx)),weather:ctx.weather,requirements,preview:staff,steps:crewSteps(selected.phase),progress:fieldProgressFor(job,slot,selected.phase),signingDocuments:docs.filter(d=>d.crewVisible&&d.signable).map(d=>({id:d.id,name:d.name,sha256:d.sha256,signable:d.signable,signatureRequired:d.signatureRequired,requiredSignerRoles:d.requiredSignerRoles||[],signerRequests:d.signerRequests||[],agencyElectronicAllowed:d.agencyElectronicAllowed,agencyAcceptanceEvidence:d.agencyAcceptanceEvidence,signatureReviewed:d.signatureReviewed,signatureStatus:d.signatureStatus})),signatureRecords:signs.map(e=>({id:e.id,documentId:e.documentId,signerName:e.signerName,role:e.role,receivedAt:e.receivedAt,officeReviewed:e.officeReviewed}))});
   }
   if(!staff)return json({error:'Office administrator access required'},403);
   if(route==='index'){
    const [jobs,customers,employees,equipment,messages,company,agencies,rates,templates]=await Promise.all([rowsOf(db,'jobs'),rowsOf(db,'customers'),rowsOf(db,'employees'),rowsOf(db,'equipment'),rowsOf(db,'messages'),record(db,'company','company'),settings(db,'workspace-agency-hours',defaultAgencies()),settings(db,'workspace-return-fees',[]),settings(db,'workspace-reusable-templates',[])]);
    return json({jobs,customers,employees,equipment,messages:messages.filter(m=>m.scheduleSlot||m.fieldReport||m.financeDraft||m.documentMeta||m.signatureEvent||m.fieldStep),company:contact(company),agencies,returnFees:rates,templates,customerReleaseHold:CUSTOMER_RELEASE_HOLD});
   }
   if(route==='master-document'){
    const masters=await settings(db,'workspace-reusable-templates',[]),master=masters.find(d=>d.id===u.searchParams.get('id'));if(!master)throw Error('Reusable master not found.');
    const d=ok(await db.from('office_documents').select('id,record_id,name,path').eq('id',master.id).eq('record_id','company').single());return fileResponse(db,{...d,recordId:d.record_id,sha256:master.sha256},headers);
   }
   if(route==='document'){
    const job=await record(db,u.searchParams.get('job'),'jobs');const d=(await documents(db,job.id)).find(d=>d.id===u.searchParams.get('id'));if(!d)throw Error('Document not found');return fileResponse(db,d,headers);
   }
   if(route==='documents'){const job=await record(db,u.searchParams.get('job'),'jobs');return json(await documents(db,job.id));}
   if(route==='weather'){const job=await record(db,u.searchParams.get('job'),'jobs');return json(await getWeather(job.readinessByPhase?.[u.searchParams.get('phase')]||job.readiness,weatherFetcher));}
   if(route==='scheduling-check'){
    const job=await record(db,u.searchParams.get('job'),'jobs'),slots=(await shiftRows(db)).filter(s=>s.jobId===job.id&&s.status==='Released');const slot=slots.find(s=>Date.parse(s.startAt)<=Date.now()+3600000&&Date.parse(s.endAt)>Date.now());
    if(!slot)return json({ready:false,error:'Release a verified shift from the weekly schedule before dispatch.'},409);
    const check=evaluateReadiness(job,slot,await context(db,job,slot,weatherFetcher));return json(check,check.ready?200:409);
   }
   if(req.method!=='POST')return json({error:'Method not allowed'},405);
   const b=await read();
   if(route==='create-financing'){
    const id='job-finance-'+crypto.randomUUID(),f=newFinancing(String(b.reference||'').slice(0,100));assertFinancing(f);return json(ok(await db.rpc('office_workspace_save',{p_job_id:id,p_expected:0,p_patch:{financing:f,workflow:routeJob({financing:f})},p_customer:{legalName:b.legalName||'',email:b.email||'',phone:b.phone||'',address:b.address||''},p_slot:null,p_log:null})),201);
   }
   if(route==='crew-member'){
    if(!text(b.name))throw Error('Crew member name is required');const id=b.id||crypto.randomUUID();const old=b.id?await record(db,b.id,'employees'):{};
    const employee={...old,name:b.name,role:b.role||old.role||'',phone:b.phone||'',email:b.email||'',status:b.status||'Active',crewAccess:{enabled:b.enableAccess===true,loginEmail:String(b.loginEmail||b.email||'').trim().toLowerCase()}};
    if(employee.crewAccess.enabled&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(employee.crewAccess.loginEmail))throw Error('An enabled crew login needs the actual work email.');
    if(employee.crewAccess.enabled&&(await rowsOf(db,'employees')).some(e=>e.id!==id&&e.crewAccess?.enabled&&String(e.crewAccess.loginEmail||e.email||'').toLowerCase()===employee.crewAccess.loginEmail))throw Error('This crew login email is already linked to another employee.');
    return json(ok(await db.rpc('office_save',{p_kind:'employees',p_id:id,p_body:employee,p_expected:old.version??null})),201);
   }
   if(route==='settings'){
    if(b.kind==='agencies'){if(!Array.isArray(b.value)||b.value.some(a=>!a.id||!a.name||!a.timeZone||!/^https:\/\//.test(a.source||'')))throw Error('Agency records need names, timezone and official source links.');await setSetting(db,'workspace-agency-hours',b.value);}
    else if(b.kind==='rates'){if(!Array.isArray(b.value)||b.value.some(r=>!returnReasons.some(c=>c.code===r.code)||r.active&&(!Number.isFinite(r.rate)||r.rate<0||!text(r.contractAuthority))))throw Error('Active fee policies need an actual rate and contract authority.');await setSetting(db,'workspace-return-fees',b.value);}
    else throw Error('Unknown setting');return json({ok:true,customerReleaseHold:true});
   }
   const job=await record(db,b.jobId,'jobs');
   if(route==='save-finance'){
    if(job.financing?.schema!==FINANCE_SCHEMA)throw Error('This is not a financing job');const f=b.financing;assertFinancing(f,job.financing);
    if(f.customerAccess?.enabled||Object.values(f.notices||{}).some((r)=>r.status==='Delivered'))throw Error('Customer updates are held while the site is being built.');
    if(f.assignment.status==='Assigned'&&job.financing.assignment.status!=='Assigned'){
     const docs=await documents(db,job.id);for(const key of ['noteDocumentId','lienDocumentId','certificateDocumentId'])if(!docs.some(d=>d.id===f.assignment[key]&&d.signatureReviewed===true&&d.signatureStatus==='Signed'))throw Error('Review and retain the actual signed assignment and closing documents first.');
    }
    if(job.financing.assignment?.status==='Assigned'&&['purchaser','collateral','terms','account'].some(key=>JSON.stringify(f[key])!==JSON.stringify(job.financing[key]))){const docs=await documents(db,job.id);if(!docs.some(d=>d.id===f.changeNoticeDocumentId&&d.signatureReviewed===true&&d.signatureStatus==='Signed'))throw Error('Retain and review the actual signed change notice in this job before updating assigned terms.');}
    if(f.compensation?.paidAmount>0)throw Error('This build retains compensation proposals only; no distribution is posted.');
    return json(await save(db,job,{financing:f},b.customer,null,null,b.expectedVersion));
   }
   if(route==='save-readiness'){
    const r=b.readiness;if(r?.schema!==READINESS_SCHEMA||!phaseDefinition(r.phase))throw Error('Choose a work phase.');
    const byPhase={...(job.readinessByPhase||{}),[r.phase]:r};return json(await save(db,job,{readiness:r,readinessByPhase:byPhase},null,null,null,b.expectedVersion));
   }
   if(route==='save-roster'){
    const crew=[...new Set(b.crewIds||[])],employees=await rowsOf(db,'employees');if(crew.some(id=>!employees.some(e=>e.id===id)))throw Error('Choose existing crew members.');return json(await save(db,job,{crewIds:crew},null,null,null,b.expectedVersion));
   }
   if(['check-slot','save-slot','release-slot','cancel-slot'].includes(route)){
    const slot={...b.slot,jobId:job.id};if(!phaseDefinition(slot.phase))throw Error('Choose the work phase');
    const previous=slot.id?(await shiftRows(db)).find(s=>s.id===slot.id):null;
    if(slot.id&&(!previous||previous.jobId!==job.id))throw Error('Review the original shift in its own job. Cancel it and create a new booking when changing jobs.');
    if(['release-slot','cancel-slot'].includes(route)&&!previous)throw Error('Choose an existing verified shift.');
    if(route==='save-slot'&&!previous&&Date.parse(slot.startAt)<Date.now())throw Error('A new booking must start in the future. Record earlier work through an actual field report.');
    if(route==='cancel-slot'){slot.status='Cancelled';return json(await save(db,job,{},null,slot,null,b.expectedVersion));}
    const ctx=await context(db,job,slot,weatherFetcher);if(route==='release-slot'){ctx.release=true;ctx.prestart=b.prestart;}
    const check=evaluateReadiness(job,slot,ctx);if(route==='check-slot')return json({...check,weather:ctx.weather});if(!check.ready)return json({error:'This shift cannot proceed.',...check},409);
    slot.id=slot.id||'shift-'+crypto.randomUUID();slot.status=route==='release-slot'?'Released':'Scheduled';slot.verifiedAt=new Date().toISOString();slot.verifiedBy=user.email;if(route==='release-slot')slot.prestart={...b.prestart,reviewedBy:user.email,reviewedAt:slot.verifiedAt};
    return json(await save(db,job,{crewIds:[...new Set([...(job.crewIds||[]),...(slot.crewIds||[])])]},null,slot,null,b.expectedVersion));
   }
   if(route==='resolve-hold'){
    if(!text(b.evidence))throw Error('Record why the hold is resolved and the supporting evidence.');const holds=(job.fieldHolds||[]).map(h=>h.reportId===b.reportId?{...h,resolved:true,resolutionEvidence:b.evidence,resolvedBy:user.email,resolvedAt:new Date().toISOString()}:h);return json(await save(db,job,{fieldHolds:holds},null,null,null,b.expectedVersion));
   }
   if(route==='finalize-document'){
    const d=(await documents(db,job.id)).find(d=>d.id===b.documentId);if(!d||!/\.pdf$/i.test(d.name))throw Error('Select an unsigned PDF in this job.');if(d.signatureReviewed&&d.signatureStatus==='Signed')throw Error('Retain the signed original unchanged. Use a separate signed change notice for changed wording.');
    const bytes=new Uint8Array(await (await fileResponse(db,d,headers)).arrayBuffer()),pdf=await PDFDocument.load(bytes);pdf.getForm().flatten();const final=await pdf.save();
    return json(await attachFile(db,job,{name:'Finalized-'+d.name,content:encode(final),sourceDocumentId:d.id,rootId:d.rootId||'file:'+d.id,audience:d.audience,crewVisible:d.crewVisible,fieldRequired:d.fieldRequired,category:d.category,templateId:d.templateId,layoutId:d.layoutId,layoutValues:d.layoutValues},user),201);
   }
   if(route==='upload'){
    return json(await attachFile(db,job,b,user),201);
   }
   if(route==='document-review'){
    if(b.customerApproved===true)throw Error('Customer document release is held while the site is being built.');
    const row=ok(await db.from('office_records').select('body').eq('id','filing-'+b.documentId).single()).body;if(row.jobId!==job.id)throw Error('Document does not belong to this job.');
    const m=row.documentMeta;if(m.signatureReviewed===true&&m.signatureStatus==='Signed'&&b.signatureStatus&&b.signatureStatus!=='Signed')throw Error('Keep the signed record; use a separate signed correction notice.');
    const privatePacket=/^packet-0[2356]$/.test(m.templateId||'')||financeTemplates.find(t=>t.id===m.templateId)?.audience==='Internal';
    const next={...m,customerApproved:false,crewVisible:!privatePacket&&b.crewVisible===true,fieldRequired:!privatePacket&&b.fieldRequired===true,category:b.category||m.category,reviewedBy:user.email,reviewedAt:new Date().toISOString()};
    const signedAlready=m.signatureReviewed&&m.signatureStatus==='Signed'||(await rowsOf(db,'messages')).some(r=>r.jobId===job.id&&r.signatureEvent?.documentId===b.documentId);
    if(b.signable===true&&!signedAlready){
     const d=(await documents(db,job.id)).find(d=>d.id===b.documentId);await assertFrozenPDF(new Uint8Array(await (await fileResponse(db,d,headers)).arrayBuffer()),d.name);
     if(job.financing&&(!validReview(job.financing.licensingReview)||!validReview(job.financing.disclosureReview)))throw Error('Complete the applicable financing / disclosure review before preparing a financing document for signature.');
     next.signable=true;next.signatureRequired=b.signatureRequired===true;next.signerRequests=(b.signerRequests||[]).filter(p=>['Crew','Customer','Agency','Purchaser','Company','Other'].includes(p.role)).map(p=>({id:p.id||crypto.randomUUID(),role:p.role,name:p.name||'',capacity:p.capacity||'',required:p.required!==false}));next.agencyElectronicAllowed=b.agencyElectronicAllowed===true;next.agencyAcceptanceEvidence=b.agencyAcceptanceEvidence||'';
    }
    if(!next.sha256){const d=(await documents(db,job.id)).find(d=>d.id===b.documentId);next.sha256=await digest(new Uint8Array(await (await fileResponse(db,d,headers)).arrayBuffer()));}
    if(b.signatureStatus==='Signed'){if(!text(b.evidence))throw Error('Record the actual signature review evidence.');next.signatureStatus='Signed';next.signatureReviewed=true;next.signatureEvidence=b.evidence;}
    return json(ok(await db.rpc('office_save',{p_kind:'messages',p_id:row.id,p_body:{...row,documentMeta:next},p_expected:null})));
   }
   if(route==='office-return'){
    validateFieldReport(b.report);const available=await documents(db,job.id);if((b.report.documentIds||[]).some(id=>!available.some(d=>d.id===id)))throw Error('Attach evidence from this job only.');const id='field-report-'+crypto.randomUUID(),reason=returnReasons.find(r=>r.code===b.report.code),charges=proposedReturnCharges(b.report,await settings(db,'workspace-return-fees',[]));
    const report={...b.report,id,reportedBy:user.email,reportedAt:new Date().toISOString(),reportedByRole:'Office record of crew report',proposedCharges:charges,customerChargePosted:false};const holds=[...(job.fieldHolds||[])];if(report.code!=='COMPLETE_REVIEW')holds.push({reportId:id,code:report.code,reason:report.notes,stageLeft:report.stageLeft,next:reason.next,resolved:false});
    const patch={fieldHolds:holds};if(report.code==='COMPLETE_REVIEW')patch.completionReview={...(job.completionReview||{}),crewReportedComplete:true,reportId:id};
    return json(await save(db,job,patch,null,null,{id,channel:'Crew return report',text:reason.label+' — '+report.stageLeft,draft:false,audience:'Internal',fieldReport:report},b.expectedVersion));
   }
   if(route==='completion-review'){
    if(!text(b.review?.evidence))throw Error('Record actual completion / inspection / acceptance and accounting evidence.');
    const review={...b.review,reviewedBy:user.email,reviewedAt:new Date().toISOString()};
    if(review.customerAcceptanceVerified){const docs=await documents(db,job.id);if(!docs.some(d=>d.id===review.acceptanceDocumentId&&d.signatureReviewed===true&&d.signatureStatus==='Signed'))throw Error('Retain and review the actual signed acceptance / authorized counterpart.');}
    return json(await save(db,job,{completionReview:review},null,null,null,b.expectedVersion));
   }
   return json({error:'Not found'},404);
  }catch(error){return json({error:error.message||'Unable to complete the request'},400);}
 };
}
