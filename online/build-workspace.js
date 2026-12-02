import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
const out='docs/office';mkdirSync(out+'/vendor',{recursive:true});mkdirSync('public/vendor',{recursive:true});
// Reuse the already published, pinned SDK bundle. No CDN dependency or credentials are introduced.
const bundle=readFileSync(out+'/client.js','utf8'),boundary=bundle.indexOf('if(location.protocol!=="https:")');
if(boundary<0)throw Error('Published SDK / application boundary not found');
const match=bundle.slice(boundary).match(/([A-Za-z_$][\w$]*)\([A-Za-z_$][\w$]*,[A-Za-z_$][\w$]*,\{auth:\{persistSession:!0/);
if(!match)throw Error('Pinned createClient export not found');
const prefix=bundle.slice(0,boundary).replace(/import\{[^}]*\}from"\.\/(?:document-access|auth-login)\.js";/g,'');
const sdk=prefix+'\nexport {'+match[1]+' as createClient};\n';
writeFileSync(out+'/vendor/supabase-client.js',sdk);writeFileSync('public/vendor/supabase-client.js',sdk);
const assets=['document-layouts.js','finance-model.js','finance-templates.js','job-readiness.js','field-reports.js','workflow-routing.js','workspace-pdf.js','workspace-client.js','workspace-app.js','workspace-offline.js','workspace.css','workspace.html','customer-financing.html','team.html','workspace-sw.js'];
for(const file of assets)copyFileSync('public/'+file,out+'/'+file);
const backend='supabase/functions/office-workflow-api/';for(const file of ['finance-model.js','finance-templates.js','job-readiness.js','field-reports.js','workflow-routing.js'])copyFileSync('public/'+file,backend+file);
console.log('Workspace assets and shared server models prepared.');
