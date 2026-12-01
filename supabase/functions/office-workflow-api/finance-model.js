export const FINANCE_SCHEMA='outlaw-receivable-v1';
export const closingSteps=[
 ['purchaser','Verify purchaser identity, authority and legal eligibility'],
 ['contract','Verify customer contract and original promissory note'],
 ['account','Certify outstanding principal, payments and credits'],
 ['title','Verify replacement home ownership, title and collateral'],
 ['lien','Verify lien attachment, perfection and assignment method'],
 ['disputes','Disclose customer disputes, defenses and unfinished services'],
 ['allocation','Resolve pending deposit and trade-in allocation'],
 ['agreement','Execute the private purchase agreement'],
 ['fullPayment','Receive the entire agreed purchase price in one lump sum'],
 ['funding','Verify settled funds and satisfy closing conditions'],
 ['assignments','Execute and deliver the note and lien assignments'],
 ['compensation','Authorize lawful contractor compensation'],
 ['customerNotice','Issue the customer transfer notice and applicable disclosures'],
 ['records','Transfer permitted account records securely'],
 ['retention','Retain signed copies, notices and payment evidence']
].map(([id,title])=>({id,title}));
export const customerNotices=[
 ['welcome','Welcome and account confirmation letter'],['lien_notice','Notice of recorded lien'],
 ['assignment_notice','Notice of assignment and new creditor'],['payment_statement','Payment receipt and principal balance statement'],
 ['deposit_reminder','Outstanding deposit and title reminder'],['past_due','Past-due payment notice'],
 ['default_cure','Formal notice of default and right to cure'],['cure_expiration','Notice of expiration of cure period'],
 ['acceleration','Notice of acceleration, when authorized'],['surrender','Voluntary surrender agreement'],
 ['recovery_report','Collateral recovery and condition report'],['disposition','Notice of intended public or private sale'],
 ['redemption','Redemption rights and payoff statement'],['post_sale','Post-sale accounting and deficiency or surplus notice'],
 ['transfer_rescinded','Notice of rescinded financing transfer'],['paid_full','Paid-in-full statement'],['lien_release','Official lien release documentation']
].map(([id,title])=>({id,title}));
export const regulatorySources=[
 {title:'Kentucky title lien statement timing — KRS 186A.200',url:'https://apps.legislature.ky.gov/Law/statutes/statute.aspx?id=57807',note:'Thirty days for the stated previously-titled-in-debtor-name situation; effective July 15, 2026. Review the actual title and KRS 186A.195 process.'},
 {title:'Kentucky consumer-collateral disposition model — KRS 355.9-614',url:'https://apps.legislature.ky.gov/law/statutes/statute.aspx?id=55710',note:'Use the statutory public OR private sale alternative and its instructions when applicable; do not send both alternatives.'},
 {title:'Kentucky UCC Article 9',url:'https://apps.legislature.ky.gov/law/statutes/chapter.aspx?id=39011',note:'Check attachment, perfection, transfer, lawful recovery, disposition, redemption and accounting. Do not assume a universal consumer cure period.'},
 {title:'Kentucky financial-services statutes',url:'https://apps.legislature.ky.gov/law/statutes/chapter.aspx?id=38027',note:'Confirm the relevant Chapter 286 provisions, lender/purchaser/servicer activities and any documented exemption; a moving-business license is not lending authority.'},
 {title:'Regulation Z definitions and creditor coverage',url:'https://www.consumerfinance.gov/rules-policy/regulations/1026/2/',note:'A zero stated interest rate alone does not determine credit-law coverage or APR.'},
 {title:'Closed-end credit disclosures — 12 CFR 1026.18',url:'https://www.consumerfinance.gov/rules-policy/regulations/1026/18/',note:'Determine the correct disclosure regime and prepare actual amounts, finance charges, APR and payment schedule before consummation where required.'},
 {title:'High-cost mortgage rules — 12 CFR 1026.32',url:'https://www.consumerfinance.gov/rules-policy/regulations/1026/32/',note:'Conditional review; no automatic exemption or coverage conclusion is made.'},
 {title:'Loan originator and compensation rules — 12 CFR 1026.36',url:'https://www.consumerfinance.gov/rules-policy/regulations/1026/36/',note:'Review actual activities, seller-financer conditions, licensing, clerical-work boundaries and the compensation arrangement before approval.'},
 {title:'Mortgage ownership-transfer disclosures — 12 CFR 1026.39',url:'https://www.consumerfinance.gov/rules-policy/regulations/1026/39/',note:'Conditional notice, generally within 30 calendar days when applicable. Review covered-person and mortgage-loan definitions and exceptions.'},
 {title:'Ability to repay — 12 CFR 1026.43',url:'https://www.consumerfinance.gov/rules-policy/regulations/1026/43/',note:'Applicability and exceptions must be determined from actual facts.'},
 {title:'Servicing transfer notices — 12 CFR 1024.33',url:'https://www.consumerfinance.gov/rules-policy/regulations/1024/33/',note:'Separate, conditional servicing-transfer review; ownership and servicing are not interchangeable.'},
 {title:'FTC Holder Rule — 16 CFR Part 433',url:'https://www.ecfr.gov/current/title-16/chapter-I/subchapter-D/part-433',note:'Preserve any required holder notice and customer claims and defenses.'},
 {title:'Bankruptcy automatic stay — 11 USC 362',url:'https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title11-section362&num=0&edition=prelim',note:'Stop collection and recovery when legally required; obtain appropriate review before further action.'},
 {title:'IRS Form W-9',url:'https://www.irs.gov/pub/irs-pdf/fw9.pdf',note:'Use the current official form. Do not infer a tax classification or enter unknown tax identifiers.'},
 {title:'Kentucky title and lien forms',url:'https://drive.ky.gov/Vehicles/Pages/Vehicle-Titling.aspx',note:'Confirm the current clerk/cabinet forms, fees, title status and release/assignment instructions before filing.'}
];
export function newFinancing(reference=''){
 return {schema:FINANCE_SCHEMA,reference,version:0,
  purchaser:{name:'',type:'',address:'',email:'',phone:'',authority:''},
  collateral:{description:'',year:'',make:'',model:'',serial:'',titleNumber:'',titleOwner:'',location:'',propertyType:'Needs review',dwellingUse:'Needs review'},
  terms:{contractDate:'',annualInterestRate:null,apr:null,paymentAmount:null,paymentCount:null,frequency:'',firstDueDate:'',maturityDate:'',sourceNoteId:''},
  account:{principal:null,asOf:'',verified:false,reviewedBy:'',evidence:''},
  purchase:{price:null,received:null,settled:null,oneLumpSum:false,bankConfirmed:false,reviewedBy:'',reviewedOn:'',evidence:''},
  consideration:{depositAmount:null,tradeAmount:null,depositStatus:'Unverified',tradeStatus:'Unverified',allocation:''},
  compensation:{name:'',percentage:null,basis:'',alternative:'',w9DocumentId:'',authorizedBy:'',authorizationDate:'',paidAmount:null,paymentEvidence:''},
  licensingReview:{status:'Needs review',reviewedBy:'',reviewedOn:'',evidence:''},
  compensationReview:{status:'Needs review',reviewedBy:'',reviewedOn:'',evidence:''},
  disclosureReview:{status:'Needs review',reviewedBy:'',reviewedOn:'',evidence:''},
  closing:Object.fromEntries(closingSteps.map(s=>[s.id,{complete:false,evidence:'',reviewedBy:'',reviewedOn:''}])),
  notices:Object.fromEntries(customerNotices.map(n=>[n.id,{status:'Needs review',applicability:'Needs review',date:'',evidence:''}])),
  assignment:{status:'Not assigned',effectiveDate:'',noteDocumentId:'',lienDocumentId:'',certificateDocumentId:''},
  customerAccess:{enabled:false,email:''},payments:[],publicUpdate:'Account preparation is in progress. No financing transfer has been confirmed.',
  enforcement:{status:'Needs review',bankruptcyStatus:'Unknown',reviewedBy:'',reviewedOn:'',evidence:''},fundingFailure:{reported:false,date:'',evidence:'',restorationDocumentId:''},
  documentValues:{},internalNotes:''};
}
const present=v=>typeof v==='string'&&v.trim().length>0;
export const validDate=v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(v||''))return false;const d=new Date(v+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;};
export const validReview=r=>r?.status==='Complete'&&present(r.reviewedBy)&&validDate(r.reviewedOn)&&present(r.evidence);
export const completedStep=s=>s?.complete===true&&present(s.reviewedBy)&&validDate(s.reviewedOn)&&present(s.evidence);
export function closingProgress(f){return {complete:closingSteps.filter(s=>completedStep(f.closing?.[s.id])).length,total:closingSteps.length};}
export function fullFunding(f){const p=f.purchase;return Number.isFinite(p.price)&&p.price>0&&p.received===p.price&&p.settled>=p.price&&p.oneLumpSum===true&&p.bankConfirmed===true&&present(p.reviewedBy)&&validDate(p.reviewedOn)&&present(p.evidence)&&!f.fundingFailure?.reported;}
export function assignmentBlockers(f){
 const out=closingSteps.slice(0,10).filter(s=>!completedStep(f.closing?.[s.id])).map(s=>s.title);
 if(!validReview(f.licensingReview))out.push('Document licensing, purchaser and servicing applicability review');
 if(!validReview(f.disclosureReview))out.push('Document applicable consumer disclosure review');
 if(!fullFunding(f))out.push('Verify the full purchase price, one-lump-sum receipt and settled funding evidence');
 if(!f.account?.verified||!Number.isFinite(f.account.principal)||!validDate(f.account.asOf)||!present(f.account.evidence)||!present(f.account.reviewedBy))out.push('Certify actual outstanding principal');
 for(const [key,label]of [['noteDocumentId','Signed note assignment'],['lienDocumentId','Signed lien assignment'],['certificateDocumentId','Signed closing certification']])if(!present(f.assignment?.[key]))out.push(label);
 if(!validDate(f.assignment?.effectiveDate))out.push('Record the actual effective assignment date');
 return out;
}
export function phase(f){if(f.fundingFailure?.reported)return 'Funding dispute / restoration review';if(f.assignment?.status==='Assigned')return closingProgress(f).complete===15?'Closing record complete':'Assigned — notices / closeout pending';if(!assignmentBlockers(f).length)return 'Ready to record effective assignment';if(closingProgress(f).complete)return 'Review and closing preparation';return 'Preparation — information needed';}
export function compensationBlockers(f){const out=[];if(!validReview(f.compensationReview))out.push('Compensation legal/classification review');if(!present(f.compensation?.w9DocumentId))out.push('Completed W-9 retained privately');if(!present(f.compensation?.basis))out.push('Written lawful compensation calculation basis');if(!present(f.compensation?.authorizedBy)||!validDate(f.compensation?.authorizationDate))out.push('Owner authorization and date');if(!fullFunding(f))out.push('Full funding verification');return out;}
export function balance(f){if(!f.account?.verified||!Number.isFinite(f.account.principal))return null;return Math.round((f.account.principal-(f.payments||[]).filter(p=>p.status==='Posted').reduce((sum,p)=>sum+Number(p.principal||0),0))*100)/100;}
export function assertFinancing(f,previous=null){
 if(!f||f.schema!==FINANCE_SCHEMA)throw Error('Invalid financing record');
 if(JSON.stringify(f).length>65000)throw Error('Keep large evidence and document copies in attachments.');
 for(const [name,value]of [['principal',f.account?.principal],['purchase price',f.purchase?.price],['received funding',f.purchase?.received],['settled funding',f.purchase?.settled],['pending deposit',f.consideration?.depositAmount],['trade value',f.consideration?.tradeAmount],['compensation percentage',f.compensation?.percentage]])if(value!==null&&value!==''&&value!==undefined&&(!Number.isFinite(value)||value<0))throw Error('Invalid '+name);
 if(f.compensation?.percentage>100)throw Error('Compensation percentage must be 0–100.');
 for(const s of closingSteps)if(f.closing?.[s.id]?.complete&&!completedStep(f.closing[s.id]))throw Error('Completion requires evidence, reviewer and actual date: '+s.title);
 for(const key of ['licensingReview','compensationReview','disclosureReview'])if(f[key]?.status==='Complete'&&!validReview(f[key]))throw Error('A completed review requires reviewer, actual date and evidence.');
 for(const p of f.payments||[]){if(!Number.isFinite(p.amount)||p.amount<=0||!Number.isFinite(p.principal)||p.principal<0||p.principal>p.amount||!validDate(p.date))throw Error('A payment needs its actual date, positive amount and valid principal allocation.');if(p.status==='Posted'&&(!present(p.evidence)||!f.account?.verified||p.date<f.account.asOf))throw Error('Post only evidenced payments after the certified opening balance date.');}
 if(balance(f)!==null&&balance(f)<0)throw Error('Review overpayment and surplus before posting these principal credits.');
 if(f.assignment?.status==='Assigned'&&(!previous||previous.assignment?.status!=='Assigned')){const b=assignmentBlockers(f);if(b.length)throw Error('Assignment blocked: '+b.join('; '));}
 if(previous?.assignment?.status==='Assigned'&&f.assignment?.status!=='Assigned')throw Error('Retain the recorded assignment. Document an actual re-transfer or correction separately.');
 if(previous?.assignment?.status==='Assigned')for(const key of ['purchaser','collateral','terms','account'])if(JSON.stringify(f[key])!==JSON.stringify(previous[key])&&!present(f.changeNoticeDocumentId))throw Error('A signed change notice is needed before changing assigned '+key+' details. Original signed documents remain unchanged.');
 if(f.compensation?.paidAmount!==null&&f.compensation?.paidAmount!==undefined&&f.compensation?.paidAmount>0){const b=compensationBlockers(f);if(b.length||!present(f.compensation.paymentEvidence))throw Error('Compensation payment record needs lawful approval, funding, basis, W-9 and actual payment evidence.');}
 for(const n of customerNotices){const r=f.notices?.[n.id];if(r&&['Delivered','Not applicable'].includes(r.status)&&(!validDate(r.date)||!present(r.evidence)))throw Error('Record the actual date and evidence for '+n.title);}
 return f;
}
export function customerProjection(job,customer,company,documents=[],preview=false){
 const f=job.financing;
 return {preview,jobId:job.id,reference:f.reference,customer:{name:customer.legalName||(!/pending/i.test(customer.name||'')?customer.name:''),email:customer.email||'',phone:customer.phone||'',address:customer.address||''},company:Object.fromEntries(['name','owner','manager','phone','ownerPhone','email','address','website'].map(k=>[k,company[k]||''])),
  account:{principal:balance(f),asOf:f.account?.verified?f.account.asOf:'',paymentAmount:f.terms?.paymentAmount??null,frequency:f.terms?.frequency||'',firstDueDate:f.terms?.firstDueDate||''},
  collateral:{description:f.collateral?.description||'',serial:f.collateral?.serial||'',location:f.collateral?.location||''},
  transferConfirmed:f.assignment?.status==='Assigned'&&f.notices?.assignment_notice?.status==='Delivered'&&!f.fundingFailure?.reported,
  creditor:f.assignment?.status==='Assigned'&&f.notices?.assignment_notice?.status==='Delivered'&&!f.fundingFailure?.reported?{name:f.purchaser.name,address:f.purchaser.address,phone:f.purchaser.phone}:null,
  update:f.publicUpdate||'',documents:documents.filter(d=>d.audience==='Customer'&&(preview||d.customerApproved===true)&&!d.archived).map(d=>({id:d.id,name:d.name,templateId:d.templateId||'',signed:d.signatureReviewed===true&&d.signatureStatus==='Signed',released:d.customerApproved===true}))};
}
export function canCustomerAccess(user,customer,f){return !!(user?.email_confirmed_at&&user.email&&f.customerAccess?.enabled===true&&customer.email&&f.customerAccess.email&&user.email.toLowerCase()===customer.email.toLowerCase()&&user.email.toLowerCase()===f.customerAccess.email.toLowerCase());}
