import test from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument} from '../public/vendor/pdf-lib.esm.min.js';
import {documentLayouts,layoutValues,layoutSections} from '../public/document-layouts.js';
import {assertFrozenPDF} from '../supabase/functions/office-workflow-api/workflow-api.js';
test('blank layouts use profile fields without internal financing details',()=>{
 const company={owner:'Example Owner',name:'Example LLC',manager:'Example Manager'},customer={legalName:'Example Customer',address:'Example address'};
 const job={id:'PRIVATE-ROW',origin:'Property location to confirm',scope:'PRIVATE-SCOPE',financing:{reference:'EXAMPLE-REF',purchase:{price:12345},internalNotes:'PRIVATE-NOTES'}};
 const value=layoutValues('contract',company,customer,job);assert.equal(value.customer,'Example Customer');assert.equal(value.location,'');assert.equal(value.reference,'EXAMPLE-REF');assert.equal(JSON.stringify(value).includes('PRIVATE-'),false);assert.equal(value.price,undefined);
 assert.equal(documentLayouts.find(l=>l.id==='letterhead').sections[0].fields.length,10);assert.equal(documentLayouts.find(l=>l.id==='contract').sections.flatMap(s=>s.fields).length,25);
});
test('wording and blank unknowns are retained in customer-facing preparation',()=>{
 const paragraphs=layoutSections('letterhead',{subject:'Example heading',message:'First paragraph.\n\nSecond paragraph.',recipient:'Example Person'});
 assert.equal(paragraphs[0].title,'Example heading');assert.ok(paragraphs[0].text.includes('First paragraph.\n\nSecond paragraph.'));assert.ok(paragraphs[0].text.includes('__________________________________________'));
});
test('editable PDF form fields must be finalized before an exact-version signature',async()=>{
 const pdf=await PDFDocument.create();pdf.addPage([612,792]);const field=pdf.getForm().createTextField('wording');field.setText('Actual saved wording');field.addToPage(pdf.getPages()[0],{x:40,y:400,width:500,height:100});const original=await pdf.save(),unchanged=Buffer.from(original).toString('base64');
 await assert.rejects(()=>assertFrozenPDF(original,'Form.pdf'),/finalized copy/);await assert.rejects(()=>assertFrozenPDF(original,'Form.docx'),/finalized PDF/);
 const copy=await PDFDocument.load(original);copy.getForm().flatten();const final=await copy.save();await assert.doesNotReject(()=>assertFrozenPDF(final,'Finalized-form.pdf'));assert.equal(Buffer.from(original).toString('base64'),unchanged);
});
