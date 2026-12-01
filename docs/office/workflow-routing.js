import {closingSteps,completedStep} from './finance-model.js';
import {requiredChecks,suggestedPhase} from './job-readiness.js';
export function progressKey(slot,phase){return slot?.id||'phase:'+phase;}
export function fieldProgressFor(job,slot,phase){const key=progressKey(slot,phase);return job.fieldProgress?.byWorkpack?.[key]||{steps:{}};}
export function crewSteps(phase){
 const steps=[['arrival','Confirm arrival, access and job identity',false],['documents','Review scope, plans, permits and stop conditions',false],['safety','Complete site and equipment safety checks',false]];
 if(['trench','foundation','utilities'].includes(phase))steps.push(['locates','Recheck utility marks, private facilities and dig limits',false]);
 steps.push(['work','Perform only the released phase of work',true],['inspection','Record inspection hold points / results where applicable',true],['evidence','Record photos, quantities, progress and remaining work',false],['signatures','Obtain required acknowledgments using the accepted method',false],['secure','Secure the site and report the stage left',false],['return','Return the work record to the office',false]);
 return steps.map(([id,title,workOnly])=>({id,title,workOnly}));
}
export function routeJob(job){
 const hold=(job.fieldHolds||[]).find(h=>!h.resolved);
 if(hold){const department={UTILITY_HOLD:'Compliance',PERMIT_HOLD:'Compliance',AGENCY_CLOSED:'Compliance',EQUIPMENT:'Fleet',ACCESS_BLOCKED:'Customer Service',CUSTOMER_STOP:'Customer Service',SCOPE_CHANGE:'Customer Service',WEATHER_RAIN:'Dispatch',WEATHER_WIND:'Dispatch'}[hold.code]||'Operations';return {stage:'Returned / on hold',department,next:hold.next||'Review the return report and evidence before proceeding.',stageLeft:hold.stageLeft||'',complete:false};}
 if(job.financing){const f=job.financing;const missing=closingSteps.find(s=>!completedStep(f.closing?.[s.id]));return {stage:missing?'Financing: '+missing.title:'Financing closing record complete',department:!missing?'Finance':['purchaser','contract','account','title','lien','disputes'].includes(missing.id)?'Compliance':['fullPayment','funding','compensation'].includes(missing.id)?'Finance':['customerNotice','records','retention'].includes(missing.id)?'Customer Service':'Finance',next:missing?.title||'Retain the complete closing and account records.',complete:!missing};}
 const completion=job.completionReview||{};
 if(completion.crewReportedComplete&&!completion.fieldVerified)return {stage:'Completion verification',department:'Compliance',next:'Review the crew report, actual work, inspections, corrections and acceptance.',complete:false};
 if(completion.fieldVerified&&completion.inspectionsVerified&&completion.customerAcceptanceVerified&&completion.evidence){if(completion.financialReconciled)return {stage:'Closed / records retained',department:'Finance',next:'Retain signed originals, approvals, accounting and source evidence.',complete:true};return {stage:'Financial reconciliation',department:'Finance',next:'Reconcile actual payments, costs, authorized charges and final account.',complete:false};}
 const activePhase=job.scheduling?.lastPhase||job.readiness?.phase||suggestedPhase(job);const progress=job.fieldProgress?.byWorkpack?.[job.scheduling?.lastSlotId||'phase:'+activePhase]||{};const steps=crewSteps(activePhase);
 if(progress.steps&&steps.every(s=>progress.steps[s.id]?.reportedComplete))return {stage:'Completion verification',department:'Compliance',next:'Verify field completion, applicable final inspections, corrections and customer acceptance.',complete:false};
 if(job.scheduling?.lastStatus==='Released')return {stage:'Field work',department:'Operations',next:'Follow the released work phase and record progress, evidence and hold points.',complete:false};
 if(job.scheduling?.lastStatus==='Scheduled')return {stage:'Crew / daily work preparation',department:'Dispatch',next:'Prepare the daily packet and complete the day-of-work release checks.',complete:false};
 const r=job.readiness;if(r&&requiredChecks(r).every(d=>['Verified','Not applicable'].includes(r.verifications?.[d.id]?.status)))return {stage:'Scheduling review',department:'Dispatch',next:'Verify the work window, dry forecast, agency hours and crew / equipment conflicts.',complete:false};
 return {stage:r?'Permits and readiness review':'Intake and scope',department:r?'Compliance':'Customer Service',next:r?'Resolve each applicable phase requirement and retain its evidence.':'Confirm the customer, ownership, scope, agreement and work phase.',complete:false};
}
export function signatureFields(){return ['signerName','role','capacity','organization','method','consent','documentId','documentSHA256'];}
export function validateSignatureInput(input,metadata){
 if(!metadata?.signable)throw Error('The office has not released this document for on-site signing.');
 if(metadata.signatureReviewed&&metadata.signatureStatus==='Signed')throw Error('Keep this signed file unchanged. Use a separate counterpart or change notice.');
 if(!input.signerName?.trim()||!['Crew','Customer','Agency','Purchaser','Company','Other'].includes(input.role)||!input.capacity?.trim()||input.consent!==true)throw Error('Record the actual signer, role/capacity and express consent.');
 if(!['Drawn signature','Typed signature'].includes(input.method))throw Error('Choose the signer’s actual signing method.');
 if(input.method==='Drawn signature'&&!input.signatureImage)throw Error('The signer must draw the signature.');
 if(input.method==='Typed signature'&&!input.typedSignature?.trim())throw Error('The signer must enter and adopt their typed signature.');
 if(input.role==='Agency'&&(!metadata.agencyElectronicAllowed||!metadata.agencyAcceptanceEvidence||!input.organization?.trim()))throw Error('Use the agency’s accepted signing method and retain its acceptance / authority evidence.');
 if(input.documentSHA256!==metadata.sha256)throw Error('The document version changed. Review the exact saved version again.');
 if(metadata.signerRequests?.length){const party=metadata.signerRequests.find(p=>p.id===input.requestId);if(!party||party.role!==input.role)throw Error('Choose the requested signing party.');if(party.name&&party.name.trim().toLowerCase()!==input.signerName.trim().toLowerCase())throw Error('Signer differs from the requested party; obtain office authority review first.');}
 return input;
}
