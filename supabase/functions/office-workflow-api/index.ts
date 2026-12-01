import {createClient} from '@supabase/supabase-js';
import {createWorkflowHandler} from './workflow-api.js';
Deno.serve(createWorkflowHandler({createClient,env:name=>Deno.env.get(name)}));
