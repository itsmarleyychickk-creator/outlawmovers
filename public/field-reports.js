export const returnReasons=[
 ['WEATHER_RAIN','Rain / wet ground','Recheck dry forecast, drainage and site condition before rescheduling.'],
 ['WEATHER_WIND','Wind / weather unsafe','Review the weather and actual equipment, route and permit restrictions.'],
 ['UTILITY_HOLD','811 / utility markings or hazard','Resolve affected operators, marks, private facilities and ticket coverage before work.'],
 ['PERMIT_HOLD','Permit / inspection / agency hold','Obtain the applicable issued approval or inspection release.'],
 ['ACCESS_BLOCKED','No lawful / usable site access','Confirm owner access and safe entry before a return visit.'],
 ['CUSTOMER_NOT_READY','Customer preparation not ready','Record the specific missing preparation and confirm readiness.'],
 ['EQUIPMENT','Equipment problem','Confirm repairs, inspection and replacement equipment availability.'],
 ['MATERIALS','Materials / supplies missing','Confirm the required material and delivery / pickup arrangement.'],
 ['SCOPE_CHANGE','Scope or conditions changed','Review scope, owner authorization, plans and permits before proceeding.'],
 ['AGENCY_CLOSED','Agency / inspector unavailable','Confirm actual agency hours and a new appointment.'],
 ['CUSTOMER_STOP','Customer requested a stop','Obtain appropriate authorized written instructions and account review.'],
 ['PARTIAL','Partial work — follow-up needed','Review stage left, remaining work and the next phase’s requirements.'],
 ['COMPLETE_REVIEW','Reported complete — office review','Verify actual completion, inspections, punch list and acceptance; a crew report is not final approval.'],
 ['OTHER','Other — explain','Office to review the actual reason, remaining work and requirements.']
].map(([code,label,next])=>({code,label,next}));
const text=v=>typeof v==='string'&&v.trim().length>0;
export function matchDocumentGroup(filename,documents=[]){
 const key=s=>String(s||'').toLowerCase().replace(/\.(pdf|docx|jpe?g|png)$/,'').replace(/\b(signed|completed|executed|scanned|return|copy|version|v\d+)\b/g,'').replace(/[^a-z0-9]+/g,'').trim();
 const normalized=key(filename);if(normalized.length<8)return null;
 const candidates=documents.filter(d=>key(d.name)===normalized&&!/^Signature-counterpart-/i.test(d.name));const roots=[...new Set(candidates.map(d=>d.rootId||'file:'+d.id))];
 if(roots.length!==1)return null;return candidates.find(d=>!d.sourceDocumentId)||candidates[0]||null;
}
export function validateFieldReport(report){
 if(!returnReasons.some(r=>r.code===report.code))throw Error('Choose a return / completion reason code.');
 if(!text(report.stageLeft)||!text(report.workDone)||!text(report.workRemaining)||!text(report.notes))throw Error('Record the reason, stage left, work done and work remaining.');
 if(!['Yes','No'].includes(report.arrived))throw Error('Record whether the crew reached the site.');
 for(const key of ['reportedHours','miles'])if(report[key]!==null&&report[key]!==''&&report[key]!==undefined&&(!Number.isFinite(report[key])||report[key]<0))throw Error('Use valid reported quantities.');
 return report;
}
export function proposedReturnCharges(report,rates=[]){
 if(report.code==='COMPLETE_REVIEW')return [];
 const policies=rates.filter(r=>r.code===report.code&&r.active===true);
 if(!policies.length)return [{code:report.code,description:'Return reason fee / cost review',quantity:null,rate:null,amount:null,status:'Rate and contract basis not configured — office review'}];
 return policies.map(p=>{
  const quantity=p.unit==='hour'?report.reportedHours:p.unit==='mile'?report.miles:report.arrived==='Yes'?1:null;
  const configured=Number.isFinite(p.rate)&&p.rate>=0&&text(p.contractAuthority)&&Number.isFinite(quantity);
  return {code:report.code,description:p.description||'Return / standby review',unit:p.unit,quantity:quantity??null,rate:p.rate??null,amount:configured?Math.round(quantity*p.rate*100)/100:null,contractAuthority:p.contractAuthority||'',status:'Proposed only — office approval required',posted:false};
 });
}
export function crewProjection(job,customer,company,slot,documents=[],readiness={}){
 return {jobId:job.id,reference:job.externalId||job.id,service:job.service||'',scope:job.scope||'',phase:slot?.phase||'',schedule:slot?{id:slot.id,startAt:slot.startAt,endAt:slot.endAt,timeZone:slot.timeZone,status:slot.status,crewIds:slot.crewIds||[],equipmentIds:slot.equipmentIds||[]}:null,
  locations:{site:job.origin||'',destination:job.destination||''},contact:{name:customer.legalName||customer.name||'',phone:customer.phone||'',email:customer.email||''},office:{name:company.name||'',manager:company.manager||'',phone:company.phone||'',owner:company.owner||'',ownerPhone:company.ownerPhone||''},
  readiness:{ready:readiness.ready===true,blockers:readiness.blockers||[],warnings:readiness.warnings||[]},ticket:(job.readinessByPhase?.[slot?.phase]||job.readiness)?.ticket||null,
  holds:(job.fieldHolds||[]).filter(h=>!h.resolved).map(h=>({code:h.code,reason:h.reason,stageLeft:h.stageLeft,next:h.next})),
  documents:documents.filter(d=>d.crewVisible===true&&!d.archived).map(d=>({id:d.id,name:d.name,category:d.category||'Field document',required:d.fieldRequired===true})),
  financialInformationIncluded:false};
}
