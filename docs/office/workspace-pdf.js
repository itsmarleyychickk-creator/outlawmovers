import {PDFDocument,StandardFonts,rgb,degrees} from './vendor/pdf-lib.esm.min.js';
import {financePackets,documentsForPacket,templateContext,renderFinanceText} from './finance-templates.js';
const normalize=value=>String(value??'').replace(/[\u2013\u2014]/g,'-').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/☐/g,'[ ]').replace(/•/g,'-').replace(/…/g,'...').replace(/\t/g,'    ');
const INK=rgb(.14,.21,.17),GOLD=rgb(.49,.36,.18),PALE=rgb(.84,.81,.75);
export async function makeTextPdf({company={},reference='',sections=[],logoBytes=null}){
 const pdf=await PDFDocument.create(),font=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);let logo=null;if(logoBytes)logo=logoBytes[0]===255?await pdf.embedJpg(logoBytes):await pdf.embedPng(logoBytes);
 let page,y;const contacts=[company.name||'Outlaw Movers LLC',company.owner?company.owner+' | Owner':'',company.manager?company.manager+' | Office manager':'',company.address||'',[company.phone&&'Office: '+company.phone,company.ownerPhone&&'Owner: '+company.ownerPhone].filter(Boolean).join(' | '),[company.email,company.website].filter(Boolean).join(' | ')].filter(Boolean);
 const newPage=()=>{page=pdf.addPage([612,792]);if(logo){const ratio=logo.height/logo.width;page.drawImage(logo,{x:46,y:705,width:65,height:65*ratio});page.drawImage(logo,{x:176,y:270,width:260,height:260*ratio,opacity:.035});}contacts.forEach((t,i)=>{const size=i===0?10:7.7,f=i===0?bold:font,text=normalize(t);page.drawText(text,{x:566-f.widthOfTextAtSize(text,size),y:758-i*11,size,font:f,color:GOLD});});page.drawLine({start:{x:46,y:681},end:{x:566,y:681},thickness:.5,color:PALE});y=662;};
 const lines=(value,size=10)=>{const out=[];for(const paragraph of normalize(value).split('\n')){if(!paragraph){out.push('');continue;}let row='';for(const word of paragraph.split(/\s+/)){if(font.widthOfTextAtSize((row?row+' ':'')+word,size)>520){if(row)out.push(row);row=word;}else row+=(row?' ':'')+word;}out.push(row);}return out;};
 for(const section of sections){newPage();for(const line of lines(section.title,15)){if(y<75)newPage();page.drawText(line,{x:46,y,size:15,font:bold,color:GOLD});y-=20;}y-=10;for(const line of lines(section.text,10)){if(y<57)newPage();if(line)page.drawText(line,{x:46,y,size:10,font,color:INK});y-=line?14:8;}}
 const pages=pdf.getPages();for(let i=0;i<pages.length;i++){const label=normalize((company.name||'Outlaw Movers LLC')+(reference?' | '+reference:''));pages[i].drawText(label,{x:46,y:29,size:7,font,color:INK});pages[i].drawText('Page '+(i+1)+' of '+pages.length,{x:505,y:29,size:7,font,color:INK});}
 pdf.setTitle((company.name||'Outlaw Movers LLC')+' - '+(sections[0]?.title||'Job record'));pdf.setAuthor(company.name||'Outlaw Movers LLC');return pdf.save();
}
export async function makeFinancePacket({company,customer,job,packetId,logoBytes}){
 const packet=financePackets.find(p=>p.id===packetId);if(!packet)throw Error('Unknown packet');const docs=documentsForPacket(packetId);
 const sections=[{title:packetId+' - '+packet.title,text:(job.financing?.reference||'Transaction reference: ____________________')+'\n\n'+docs.map((d,i)=>(i+1)+'. '+d.title).join('\n')+(packet.audience==='Internal'?'\n\nINTERNAL OFFICE RECORD\nKnown company and transaction facts are applied where available. Unknowns and signatures remain blank. Review actual applicability, ownership, licensing, financing terms and authority before use. Customer release and outgoing updates remain held during the site build.':'\n\nCompany: '+(company.name||'Outlaw Movers LLC')+'\nCustomer: '+(customer.legalName||'____________________')+'\n\nThese separate records must be completed for the actual transaction and accepted where applicable. Original signed documents are retained unchanged; a later agreed change requires a separate accepted record.')},...docs.map(d=>({title:d.title,text:renderFinanceText(d,templateContext(company,customer,job,d.id))}))];
 return makeTextPdf({company,reference:job.financing?.reference,sections,logoBytes});
}
export async function makeCrewPacket({info,logoBytes,attachments=[]}){
 const sections=[{title:'Daily crew work order',text:[
  'Job: '+info.reference,'Service / phase: '+info.service+' / '+info.phase,
  'Work window: '+(info.schedule?.startAt||'Not scheduled')+' to '+(info.schedule?.endAt||'')+' ('+(info.schedule?.timeZone||'')+')',
  'Shift status: '+(info.schedule?.status||'Not released'),
  'Work authority: '+(info.readiness?.ready&&info.schedule?.status==='Released'?'Released phase only; recheck conditions and stop for changes.':'NOT RELEASED / REVIEW REQUIRED - do not start the affected work.'),
  'Site: '+info.locations.site,'Delivery / other site: '+info.locations.destination,
  'Customer / site contact: '+info.contact.name+' | '+info.contact.phone+' | '+info.contact.email,
  'Office: '+info.office.manager+' | '+info.office.phone,'Owner: '+info.office.owner+' | '+info.office.ownerPhone,
  '\nAuthorized scope / exclusions:\n'+info.scope,
  '\nStop conditions / blockers:\n'+(info.readiness.blockers||[]).join('\n'),
  '\nWarnings:\n'+(info.readiness.warnings||[]).join('\n'),
  '\nWeather checked: '+(info.weather?.checkedAt||'Not available')+'\n'+(info.weather?.reason||info.weather?.coverage||''),
  '\n811 ticket: '+(info.ticket?.number||'Applicability / evidence must be reviewed')+'\nWork limits: '+(info.ticket?.workArea||'')+'\nLegal start: '+(info.ticket?.legalStart||'')+'\nExpiry: '+(info.ticket?.expires||''),
  '\nStage / active holds:\n'+(info.holds||[]).map(h=>h.code+' | '+h.stageLeft+' | '+h.reason+'\nNext: '+h.next).join('\n'),
  '\nRequired field documents:\n'+(info.documents||[]).map(d=>(d.required?'REQUIRED: ':'')+d.name).join('\n'),
  '\nPhase requirements / permit references:\n'+(info.requirements||[]).map(r=>r.title+' | '+r.status+'\n'+(r.evidence||'')+'\nValidity: '+(r.validUntil||'See actual record')).join('\n'),
  '\nCrew steps:\n'+(info.steps||[]).map(s=>'[ ] '+s.title).join('\n'),
  '\nRecord actual work, photos, signatures / accepted counterparts, quantities and stage left. A return report or crew completion claim goes to the office for review. No automatic customer charge, message or final approval is created.'
 ].join('\n')}];
 const initial=await makeTextPdf({company:info.office,reference:info.reference,sections,logoBytes});if(!attachments.length)return initial;
 const pdf=await PDFDocument.load(initial);
 for(const file of attachments){
  if(/\.pdf$/i.test(file.name)){const other=await PDFDocument.load(file.bytes);try{other.getForm().flatten();}catch{throw Error('Open and print the original separately: '+file.name+' could not be faithfully prepared as a packet print copy.');}for(const source of other.getPages()){const embedded=await pdf.embedPage(source),page=pdf.addPage([612,792]);const w=embedded.width,h=embedded.height;if(w>h){const scale=Math.min(720/w,540/h);page.drawPage(embedded,{x:36+h*scale,y:(792-w*scale)/2,width:w*scale,height:h*scale,rotate:degrees(90)});}else{const scale=Math.min(540/w,720/h);page.drawPage(embedded,{x:(612-w*scale)/2,y:(792-h*scale)/2,width:w*scale,height:h*scale});}}}
  else if(/\.(png|jpe?g)$/i.test(file.name)){const image=/\.png$/i.test(file.name)?await pdf.embedPng(file.bytes):await pdf.embedJpg(file.bytes);const p=pdf.addPage([612,792]),scale=Math.min(540/image.width,720/image.height);p.drawImage(image,{x:(612-image.width*scale)/2,y:(792-image.height*scale)/2,width:image.width*scale,height:image.height*scale});}
 }
 return pdf.save();
}
