// Offline validation can use the already published pdf-lib 1.17.1 ESM bundle.
// Normal installations continue using the pinned npm dependency.
import {registerHooks} from 'node:module';
registerHooks({resolve(specifier,context,next){if(specifier==='pdf-lib'){try{return next(specifier,context);}catch(error){if(error.code!=='ERR_MODULE_NOT_FOUND')throw error;return {url:new URL('../public/vendor/pdf-lib.esm.min.js',import.meta.url).href,shortCircuit:true};}}return next(specifier,context);}});
