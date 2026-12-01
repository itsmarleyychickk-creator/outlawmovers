const protectedFields=['financing','readiness','readinessByPhase','crewIds','fieldHolds','scheduling','workflow','fieldProgress','completionReview'];
const changed=(a,b,key)=>JSON.stringify(a?.[key]??null)!==JSON.stringify(b?.[key]??null);
export function guardLegacyJob(previous,body){
 const old=previous||{};
 if(protectedFields.some(k=>changed(old,body,k)))throw Error('Use the job workspace for financing, requirements, crew, field progress and approvals.');
 if(body.status==='Scheduled'&&(old.status!=='Scheduled'||['date','time','endDate','employeeId','equipmentId'].some(k=>changed(old,body,k))))throw Error('Use Weekly schedule to verify requirements, crew, agency hours and weather before booking.');
 if(body.status==='Delivered'&&old.status!=='Delivered'){
  const r=old.completionReview;if(!r?.fieldVerified||!r.inspectionsVerified||!r.customerAcceptanceVerified||!r.evidence)throw Error('Verify the actual field results, applicable inspections and signed customer acceptance in the job workspace before completing this job.');
 }
 const material=['customerId','service','scope','origin','destination','length','width','height','unit'];
 const scopeChanged=!!previous&&material.some(k=>changed(old,body,k));
 if(scopeChanged&&(old.readiness||old.readinessByPhase)){
  const invalidate=r=>r?{...r,verifications:Object.fromEntries(Object.entries(r.verifications||{}).map(([key,v])=>[key,{...v,status:'Needs review',priorStatus:v.status,invalidatedBecause:'Scope / identity / location / dimensions changed; review the actual revised phase.'}]))}:r;
  body.readiness=invalidate(old.readiness);body.readinessByPhase=Object.fromEntries(Object.entries(old.readinessByPhase||{}).map(([key,r])=>[key,invalidate(r)]));
  body.workflow={department:'Compliance',stage:'Changed scope / readiness review',next:'Reverify the affected approvals, field documents and phase before booking or release.',complete:false};
 }
 return {needsDispatchCheck:body.status==='Dispatched'&&(old.status!=='Dispatched'||scopeChanged),scopeChanged};
}
