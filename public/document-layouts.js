// Blank layouts. Business/customer facts come from private records at use time.
export const documentLayouts=[
 {id:'letterhead',title:'Company letterhead',sections:[{title:'Correspondence',fields:[['date','Date'],['reference','Reference / file number'],['recipient','Recipient / company'],['address','Recipient address / contact',true],['subject','Subject'],['salutation','Salutation'],['message','Correspondence / wording',true],['closing','Closing'],['sender','Printed name / title'],['enclosures','Enclosures / copy recipients']]}]},
 {id:'contract',title:'Contract layout',sections:[
  {title:'Agreement details',fields:[['title','Agreement title'],['reference','Agreement / job reference'],['date','Agreement date'],['customer','Customer / other party — full legal name'],['contact','Mailing address / phone / email',true],['location','Project / property / service location'],['description','Project / transaction description',true],['scope','Scope of work / goods / services',true],['exclusions','Exclusions / limits of scope',true],['schedule','Schedule / milestones / conditions',true],['price','Price / payment terms / credits',true]]},
  {title:'Responsibilities and terms',fields:[['responsibilities','Responsibilities / permits / access / utilities',true],['changes','Changes / extra work / written approvals',true],['delays','Delays / cancellation / rescheduling terms',true],['additional','Additional agreed terms / wording',true],['notices','Notices / correspondence instructions',true],['attachments','Attachments / referenced documents',true]]},
  {title:'Acceptance and signatures',fields:[['continuation','Additional wording / continuation',true],['acceptance','Acceptance / acknowledgment wording',true],['company_name','Company signer — printed name / capacity'],['company_date','Actual signing date'],['customer_name','Customer / other party — printed name / capacity'],['customer_date','Actual signing date'],['additional_name','Additional authorized party — name / capacity'],['additional_date','Actual signing date']]}
 ]}
];
export function layoutValues(id,company={},customer={},job={}){
 const legal=customer.legalName||(!/pending/i.test(customer.name||'')?customer.name||'':'');const reference=job.externalId||job.financing?.reference||'';
 if(id==='letterhead')return {reference,recipient:legal,address:[customer.address,customer.phone,customer.email].filter(Boolean).join('\n'),sender:company.manager?company.manager+' | Office Manager':''};
 return {title:'Agreement',reference,customer:legal,contact:[customer.address,customer.phone,customer.email].filter(Boolean).join('\n'),location:/pending|to confirm|location to/i.test(job.origin||'')?'':job.origin||'',company_name:company.owner?company.owner+' | Owner, '+(company.name||''):'',customer_name:legal};
}
export function layoutSections(id,values){
 const layout=documentLayouts.find(l=>l.id===id);if(!layout)throw Error('Unknown document layout');
 return layout.sections.map(section=>({title:id==='letterhead'?(values.subject||'Correspondence'):section.title==='Agreement details'?(values.title||'Agreement'):section.title,
  text:section.fields.map(([key,label])=>{if(id==='letterhead'&&key==='subject'||key==='title')return '';const text=String(values[key]??'').trim();const signature=id==='contract'&&['company_date','customer_date','additional_date'].includes(key)?'\nSignature: __________________________________________':'';return label+':\n'+(text||'__________________________________________')+signature;}).filter(Boolean).join('\n\n')}));
}
