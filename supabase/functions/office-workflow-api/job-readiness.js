// Work-phase checks. Applicability and approvals are recorded from actual job evidence.
// These checks are not permits, and later inspection results are not pre-work approvals.
export const READINESS_SCHEMA='outlaw-work-readiness-v1';
const requirement=(id,title,help,options={})=>({id,title,help,...options});
export const readinessRequirements=[
 requirement('scope','Authorized work phase and scope','Identify exactly what this shift may do, exclusions, location, jurisdiction and the approved plan revision.',{cannotNA:true}),
 requirement('coordination','Customer / site coordination','Confirm the appointment, responsible contact and who can give directions.',{cannotNA:true}),
 requirement('agreement','Signed controlling agreement','Retain the actual signed scope and accepted changes. A quote, payment or draft is not acceptance.',{cannotNA:true}),
 requirement('owners','Owner authority and access','Verify land and structure owners separately and retain applicable signed access / move authority.',{documentRequired:true,cannotNA:true}),
 requirement('jurisdiction','Agency and permit applicability review','Identify every applicable city, county, state, road, water and other authority for this phase. Record the basis for exemptions.',{cannotNA:true}),
 requirement('registration','Business / contractor registration','Confirm registrations and categories covering the actual work and jurisdiction.',{expires:true}),
 requirement('insurance','Insurance and workers’ compensation','Verify scope, insured entity, dates, and any documented lawful exemption. Do not use an unrelated policy.',{expires:true}),
 requirement('crew','Crew qualifications and licenses','Review the actual assigned people, required trade / installer / driver qualifications, restrictions and earliest expiration.',{expires:true,covered:'crew',cannotNA:true}),
 requirement('equipment','Equipment, inspection and availability','Review the actual assigned equipment, safe condition, inspections and service restrictions.',{expires:true,covered:'equipment'}),
 requirement('safety','Phase-specific safety and site controls','Document competent supervision, traffic/public protection, emergency arrangements, access and safe sequencing.',{cannotNA:true}),
 requirement('weatherPlan','Weather and work restrictions','Record weather limits from permits, equipment/manufacturer instructions and the site plan. A booking still needs a dry forecast and day-of review.',{cannotNA:true}),
 requirement('otherApprovals','Other required authorizations and hold points','Confirm the phase-specific permit register is complete, approvals are issued, conditions are met and inspection hold points are understood.',{cannotNA:true}),
 requirement('zoning','Zoning / placement / setbacks','Retain the required approval or the authority’s documented not-required determination.',{documentRequired:true,expires:true}),
 requirement('building','Building / foundation / installation permit','Use the actual issued permit, approved scope and conditions; an application or fee receipt does not equal issuance.',{documentRequired:true,expires:true}),
 requirement('grading','Grading / land disturbance approval','Confirm grading, fill, drainage and erosion permissions for this phase.',{documentRequired:true,expires:true}),
 requirement('floodplain','State AND local floodplain review','Review state and local requirements separately, water-quality decisions, elevation conditions and permitted limits.',{documentRequired:true,expires:true}),
 requirement('environment','Environmental / erosion / asbestos review','Confirm applicable water, erosion, asbestos, waste and other environmental decisions.',{documentRequired:true,expires:true}),
 requirement('plans','Accepted survey, plans and specifications','Retain the accepted revision, boundaries, elevations, layout, trench routes and design documents applicable to this phase.',{documentRequired:true}),
 requirement('engineering','Engineered foundation / structural design','Confirm accepted foundation, support, anchoring or structural design where required.',{documentRequired:true}),
 requirement('roads','Driveway, culvert and right-of-way permissions','Identify the road owner and whether actual repairs affect a road, ditch, culvert or right-of-way.',{documentRequired:true,expires:true}),
 requirement('utilities','Utility / septic approvals and responsible trade','Verify permits, provider coordination, responsible license/exemption and inspection sequence. Trenching is distinct from installing utilities.',{documentRequired:true,expires:true}),
 requirement('excavation','Excavation and trench protection plan','Confirm excavation permissions, protective systems, competent-person review, spoil/equipment placement and safe access.',{documentRequired:true}),
 requirement('locates','811 ticket and all utility responses','Use the actual ticket, exact legal-start and expiry timestamps, work limits, all operator responses and required private/nonmember locating.',{documentRequired:true,cannotNA:true}),
 requirement('privateUtilities','Private / nonmember facilities','Check private lines, tanks, septic, abandoned facilities and other hazards not covered by member utility marks.',{cannotNA:true}),
 requirement('demolition','Demolition authorization','Retain applicable demolition permissions and the approved scope.',{documentRequired:true,expires:true}),
 requirement('disconnects','Utility disconnect / no-utility evidence','Verify actual disconnects or documented absence of connections; do not assume a structure is disconnected.',{documentRequired:true}),
 requirement('disposal','Lawful disposal and receiving arrangements','Confirm materials, disposal restrictions, receiving authority and records to retain.',{cannotNA:true}),
 requirement('installer','Manufactured-home installer authority','Verify the actual responsible installer’s applicable license, approved work, plans and inspection requirements.',{expires:true}),
 requirement('carrier','Carrier and vehicle authority','Verify applicable carrier credentials, registration, insurance and authority for the actual vehicle/load.',{expires:true,cannotNA:true}),
 requirement('driver','Driver qualification','Verify the actual drivers, correct license/CDL class and medical/testing requirements applicable to this move.',{expires:true,covered:'crew',cannotNA:true}),
 requirement('unit','Home identity and transport release','Verify title/owner authority, full serial and dimensions, condition and actual pickup release.',{documentRequired:true,cannotNA:true}),
 requirement('route','Route / oversize / overweight approvals','Retain all required annual and trip/route permits, limits, bridges, dimensions, axle/weight conditions and movement windows.',{documentRequired:true,expires:true,cannotNA:true}),
 requirement('escorts','Escorts, pilot cars and traffic control','Verify applicability, qualified personnel, vehicle requirements and availability for this exact shift.',{expires:true}),
 requirement('destination','Pickup and destination readiness','Confirm lawful access, site readiness, receiving person and any destination permissions/installation arrangements needed before delivery.',{cannotNA:true}),
 requirement('inspections','Inspection booking and sequence','Confirm inspections required before covering work or entering this phase. A final inspection result is not required before its inspection visit.',{cannotNA:true}),
 requirement('priorPhase','Earlier phase approvals and corrections','Confirm prerequisite work, corrections and any authorization needed to proceed into this phase.',{cannotNA:true})
];
const base=['scope','coordination','agreement','owners','jurisdiction','registration','insurance','crew','equipment','safety','weatherPlan','otherApprovals'];
export const workPhases=[
 {id:'office',title:'Office / agency administration',outdoor:false,requirements:['scope','coordination']},
 {id:'indoor',title:'Indoor work',outdoor:false,requirements:base.filter(k=>k!=='weatherPlan')},
 {id:'site',title:'Site preparation / clearing / grading',outdoor:true,requirements:[...base,'zoning','grading','floodplain','environment','plans','roads','inspections']},
 {id:'trench',title:'Excavation / trenching',outdoor:true,ground:true,requirements:[...base,'grading','floodplain','environment','plans','utilities','excavation','inspections','locates','privateUtilities']},
 {id:'foundation',title:'Foundation / pad / supports',outdoor:true,ground:true,requirements:[...base,'zoning','building','floodplain','environment','plans','engineering','inspections','locates','privateUtilities']},
 {id:'demolition',title:'Demolition',outdoor:true,requirements:[...base,'demolition','disconnects','environment','disposal','plans','inspections']},
 {id:'driveway',title:'Driveway / culvert / access work',outdoor:true,requirements:[...base,'roads','grading','floodplain','environment','plans','inspections']},
 {id:'transport',title:'Home transport / house move',outdoor:true,requirements:[...base,'carrier','driver','unit','route','escorts','destination']},
 {id:'installation',title:'Manufactured-home installation',outdoor:true,requirements:[...base,'zoning','building','floodplain','plans','engineering','installer','utilities','inspections']},
 {id:'utilities',title:'Utility work',outdoor:true,ground:true,requirements:[...base,'utilities','plans','excavation','inspections','locates','privateUtilities']},
 {id:'inspection',title:'Inspection / closeout visit',outdoor:true,requirements:['scope','coordination','owners','crew','safety','weatherPlan','plans','inspections','priorPhase']}
];
export const phaseDefinition=id=>workPhases.find(p=>p.id===id);
export function suggestedPhase(job){const s=(job.service||'').toLowerCase();if(job.financing)return 'office';if(/transport|house moving/.test(s))return 'transport';if(/trench|excavat/.test(s))return 'trench';if(/demoli/.test(s))return 'demolition';if(/driveway/.test(s))return 'driveway';return 'site';}
export function newReadiness(phase='site'){return {schema:READINESS_SCHEMA,phase,scope:'',groundDisturbance:'Needs review',noGroundEvidence:'',locationVerified:false,latitude:null,longitude:null,verifications:{},ticket:{number:'',workArea:'',legalStart:'',expires:'',allResponses:false,privateUtilities:false,evidence:''},agencyId:'',agencyAppointment:false,weatherLimits:'',crewIds:[],equipmentIds:[]};}
const text=v=>typeof v==='string'&&v.trim().length>0;
export const isoTimestamp=v=>typeof v==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v));
export const dateOnly=v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(v||''))return false;const d=new Date(v+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;};
export function localParts(at,timeZone='America/Chicago'){return Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(at)).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));}
export function localDate(at,timeZone='America/Chicago'){const p=localParts(at,timeZone);return `${p.year}-${p.month}-${p.day}`;}
export function zonedISO(date,time,timeZone='America/Chicago'){
 if(!dateOnly(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time||''))throw Error('Enter a valid local date and time.');
 const [y,m,d]=date.split('-').map(Number),[h,min]=time.split(':').map(Number);const target=Date.UTC(y,m-1,d,h,min);let value=target;
 for(let i=0;i<4;i++){const p=localParts(value,timeZone);const rendered=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute);const delta=target-rendered;if(!delta)break;value+=delta;}
 const key=at=>{const p=localParts(at,timeZone);return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;};
 if(key(value)!==date+' '+time)throw Error('This local time does not exist during the daylight-saving change.');
 if(key(value-3600000)===key(value)||key(value+3600000)===key(value))throw Error('This local time is ambiguous during the daylight-saving change. Choose an unambiguous time.');
 return new Date(value).toISOString();
}
export function requiredChecks(r){const p=phaseDefinition(r.phase);if(!p)return [];const ids=[...p.requirements];if(p.ground||r.groundDisturbance==='Yes')ids.push('locates','privateUtilities');return [...new Set(ids)].map(id=>readinessRequirements.find(d=>d.id===id));}
export function rainRisk(period){const words=[period.shortForecast,period.detailedForecast].filter(Boolean).join(' ');return /\b(rain|showers|thunderstorms?|drizzle|sleet|snow|freezing rain|wintry mix)\b/i.test(words)||Number(period.probabilityOfPrecipitation?.value)>0;}
export function weatherReadiness(weather,slot,outdoor=true){
 const blockers=[],warnings=[];const start=Date.parse(slot.startAt),end=Date.parse(slot.endAt);
 if(weather?.status!=='ok'){(outdoor?blockers:warnings).push('Current forecast is unavailable; outdoor work cannot be booked or released.');return {blockers,warnings};}
 const periods=(weather.periods||[]).filter(p=>Date.parse(p.startTime)<end&&Date.parse(p.endTime)>start).sort((a,b)=>Date.parse(a.startTime)-Date.parse(b.startTime));
 if(outdoor){
  if(!periods.length||Date.parse(periods[0].startTime)>start||Date.parse(periods.at(-1).endTime)<end)blockers.push('The work window is outside the available forecast. Keep outdoor work unscheduled until it is covered.');
  let covered=start;for(const p of periods){if(Date.parse(p.startTime)>covered)blockers.push('The hourly forecast has a gap during the work window.');covered=Math.max(covered,Date.parse(p.endTime));}
  if(periods.some(rainRisk))blockers.push('Rain / precipitation risk is forecast during this outdoor shift. Choose a dry work window.');
 }
 for(const a of weather.alerts||[]){const from=Date.parse(a.effective||a.onset||0),until=Date.parse(a.expires||a.ends||0);if(from<end&&until>start){const msg=(a.event||'Weather alert')+': '+(a.headline||a.severity||'Review alert');if(['Severe','Extreme'].includes(a.severity))blockers.push(msg);else warnings.push(msg);}}
 if(periods.some(p=>/\b(wind|fog|ice)\b/i.test(p.shortForecast||'')))warnings.push('Review wind, visibility and equipment / permit limits for this shift.');
 return {blockers:[...new Set(blockers)],warnings:[...new Set(warnings)]};
}
export function agencyIssue(agency,slot){
 if(!agency?.hours||!agency.timeZone||!text(agency.source))return 'Agency hours have not been verified.';
 const start=localParts(slot.startAt,agency.timeZone),end=localParts(slot.endAt,agency.timeZone);const day=`${start.year}-${start.month}-${start.day}`;
 if(day!==`${end.year}-${end.month}-${end.day}`)return 'An agency appointment must fit within one open business day.';
 const weekday=new Date(day+'T12:00:00Z').getUTCDay(),exception=agency.exceptions?.[day];
 if(exception?.closed||agency.closedDates?.includes(day))return 'The agency is recorded as closed on this date.';
 const hours=exception?.hours||agency.hours[weekday];if(!hours)return 'The agency is closed on the selected weekday.';
 if(`${start.hour}:${start.minute}`<hours[0]||`${end.hour}:${end.minute}`>hours[1])return 'This appointment falls outside the agency’s verified hours.';
 return '';
}
export function evaluateReadiness(job,slot,context={}){
 const r=job.readinessByPhase?.[slot.phase]||job.readiness||newReadiness(slot.phase);const p=phaseDefinition(slot.phase);const blockers=[],warnings=[];
 if(!p||r.phase!==slot.phase)blockers.push('Review requirements for the exact work phase before booking.');
 if(!isoTimestamp(slot.startAt)||!isoTimestamp(slot.endAt)||Date.parse(slot.endAt)<=Date.parse(slot.startAt))return {ready:false,blockers:['Record valid start/end timestamps with a timezone.'],warnings};
 if(Date.parse(slot.endAt)-Date.parse(slot.startAt)>86400000)blockers.push('Create separate daily shifts instead of one continuous booking longer than 24 hours.');
 const from=localDate(slot.startAt,slot.timeZone),to=localDate(slot.endAt,slot.timeZone);const today=localDate(context.now||Date.now(),slot.timeZone);
 if(p?.id!=='office'&&(job.fieldHolds||[]).some(h=>!h.resolved))blockers.push('An unresolved crew return / field hold needs office review.');
 for(const d of requiredChecks(r)){
  const v=r.verifications?.[d.id];
  if(!v||!['Verified','Not applicable'].includes(v.status)){blockers.push(d.title+' — not verified');continue;}
  if(!text(v.evidence)||!text(v.reviewedBy)||!dateOnly(v.reviewedOn)||v.reviewedOn>today){blockers.push(d.title+' — evidence, reviewer and actual review date required');continue;}
  if(v.status==='Not applicable'){if(d.cannotNA)blockers.push(d.title+' — this review cannot be skipped');continue;}
  if(v.validFrom&&v.validFrom>from)blockers.push(d.title+' — not valid when work starts');
  if(d.expires&&!v.validUntil&&!v.noExpiry)blockers.push(d.title+' — actual expiration or documented no-expiration basis required');
  if(v.validUntil&&v.validUntil<to)blockers.push(d.title+' — expires before the shift is complete');
  const assigned=d.covered==='crew'?(slot.crewIds||[]):d.covered==='equipment'?(slot.equipmentIds||[]):[];
  if(assigned.some(id=>!v.coveredIds?.includes(id)))blockers.push(d.title+' — the assigned people / equipment are not all covered by this review');
  if(d.documentRequired){const ids=v.documentIds||[];if(!ids.length||ids.some(id=>!(context.documents||[]).some(doc=>doc.id===id&&doc.crewVisible===true)))blockers.push(d.title+' — attach the reviewed field document copies');}
 }
 if(p?.outdoor&&!p.ground&&r.groundDisturbance==='Needs review')blockers.push('Confirm whether this phase disturbs the ground; 811 applicability is unresolved.');
 if(r.groundDisturbance==='No'&&!text(r.noGroundEvidence))blockers.push('Record the basis for no ground disturbance.');
 if(requiredChecks(r).some(d=>d.id==='locates')){
  const t=r.ticket||{};
  if(!text(t.number)||!text(t.workArea)||!text(t.evidence))blockers.push('Record the actual 811 ticket, exact work limits and evidence.');
  if(!isoTimestamp(t.legalStart)||!isoTimestamp(t.expires)||Date.parse(t.legalStart)>Date.parse(slot.startAt)||Date.parse(t.expires)<=Date.parse(slot.endAt))blockers.push('811 legal start / ticket expiry does not cover the entire work window.');
  if(t.allResponses!==true||t.privateUtilities!==true)blockers.push('All utility responses and private / nonmember utility review must be confirmed.');
 }
 if(!(slot.crewIds||[]).length)blockers.push('Assign the shift crew.');
 if(Number.isInteger(r.minimumCrew)&&r.minimumCrew>0&&(slot.crewIds||[]).length<r.minimumCrew)blockers.push('This phase requires at least '+r.minimumCrew+' qualified crew members.');
 for(const id of slot.crewIds||[]){const e=(context.employees||[]).find(e=>e.id===id);if(!e||/inactive|unavailable|suspended/i.test(e.status||''))blockers.push('An assigned crew member is unavailable or missing.');}
 for(const id of slot.equipmentIds||[]){const e=(context.equipment||[]).find(e=>e.id===id);if(!e||/repair|out of service|inactive|unavailable/i.test(e.status||''))blockers.push('Assigned equipment is unavailable or missing.');}
 for(const other of context.slots||[]){if(other.id===slot.id||['Cancelled','Returned','Completed'].includes(other.status))continue;if(Date.parse(other.startAt)<Date.parse(slot.endAt)&&Date.parse(other.endAt)>Date.parse(slot.startAt)){if((slot.crewIds||[]).some(id=>other.crewIds?.includes(id)))blockers.push('A crew member is already booked on an overlapping shift.');if((slot.equipmentIds||[]).some(id=>other.equipmentIds?.includes(id)))blockers.push('Equipment is already booked on an overlapping shift.');}}
 if(r.agencyAppointment){const issue=agencyIssue((context.agencies||[]).find(a=>a.id===r.agencyId),slot);if(issue)blockers.push(issue);}
 const wx=weatherReadiness(context.weather,slot,!!p?.outdoor);if(p?.outdoor||context.weather?.status==='ok'){blockers.push(...wx.blockers);warnings.push(...wx.warnings);}
 if(context.release){
  const now=context.now||Date.now();if(localDate(now,slot.timeZone)!==from&&!(now>=Date.parse(slot.startAt)&&now<Date.parse(slot.endAt)))blockers.push('Day-of-work release is only available on the work day.');
  const day=context.prestart;if(!day?.conditionsUnchanged||!day?.safetyBriefing||!day?.permitConditions||!text(day?.evidence))blockers.push('Complete and document the day-of site, safety and permit-conditions checks.');
  if(requiredChecks(r).some(d=>d.id==='locates')&&!day?.marksRechecked)blockers.push('Recheck actual utility markings and work limits before digging.');
 }
 return {ready:!blockers.length,blockers:[...new Set(blockers)],warnings:[...new Set(warnings)]};
}
export function defaultAgencies(){return [{id:'mccracken-planning',name:'McCracken County Planning & Zoning',timeZone:'America/Chicago',hours:{1:['08:30','16:30'],2:['08:30','16:30'],3:['08:30','16:30'],4:['08:30','16:30'],5:['08:30','16:30']},closedDates:[],exceptions:{},source:'https://mccrackencountyky.gov/planning-zoning/',note:'Published Monday–Friday hours. Confirm holidays, appointment availability and any special closure; online submission is not agency approval.'}];}
