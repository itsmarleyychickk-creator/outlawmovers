-- Additive workspace RPCs. Existing records and policies are retained.
-- Boolean-only access check. It exposes no employee directory or job data.
create or replace function public.office_crew_access() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u join public.office_records e on e.kind='employees'
  where u.id=auth.uid() and u.email_confirmed_at is not null
   and e.body #>> '{crewAccess,enabled}'='true'
   and lower(coalesce(e.body #>> '{crewAccess,loginEmail}',e.body->>'email',''))=lower(u.email));
$$;
revoke all on function public.office_crew_access() from public,anon;
grant execute on function public.office_crew_access() to authenticated;

create or replace function public.office_workspace_save(p_job_id text,p_expected integer,p_patch jsonb,p_customer jsonb default null,p_slot jsonb default null,p_log jsonb default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare old_job jsonb; result jsonb; c jsonb; old_c jsonb; key text; cid text; stamp text; old_slot jsonb; slot_body jsonb; next_day text; next_time text;
begin
 if current_user<>'service_role' then if not public.office_access() then raise exception 'Office access required'; end if; end if;
 if p_patch is null or jsonb_typeof(p_patch)<>'object' then raise exception 'Invalid job patch'; end if;
 for key in select jsonb_object_keys(p_patch) loop
  if key not in ('financing','readiness','readinessByPhase','crewIds','fieldHolds','scheduling','workflow','fieldProgress','completionReview') then raise exception 'Unsupported workspace field'; end if;
 end loop;
 -- Serialize bookings before locking the job; the conflict check and write are atomic.
 if p_slot is not null then perform pg_advisory_xact_lock(hashtextextended('office-weekly-schedule',0));end if;
 perform pg_advisory_xact_lock(hashtextextended(p_job_id,0));
 select body into old_job from public.office_records where kind='jobs' and id=p_job_id for update;
 stamp:=to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
 if old_job is null then
  if p_expected<>0 or p_patch #>> '{financing,schema}' is distinct from 'outlaw-receivable-v1' then raise exception 'Job not found'; end if;
  cid:='customer-finance-'||gen_random_uuid()::text;
  c:=jsonb_build_object('id',cid,'name',coalesce(nullif(p_customer->>'legalName',''),'New financing customer — name pending'),'legalName',coalesce(p_customer->>'legalName',''),'email',coalesce(p_customer->>'email',''),'phone',coalesce(p_customer->>'phone',''),'address',coalesce(p_customer->>'address',''),'version',1,'updatedAt',stamp);
  insert into public.office_records(kind,id,body) values('customers',cid,c);
  old_job:=jsonb_build_object('id',p_job_id,'customerId',cid,'service','Customer financing / receivable sale','origin','Property location to confirm','destination','','status','Inquiry','quote',0,'deposit',0,'date','','scope','Customer financing and private receivable-sale preparation','version',0);
 else
  if coalesce((old_job->>'version')::integer,0)<>p_expected then raise exception 'This job changed in another window. Refresh before saving.'; end if;
  cid:=old_job->>'customerId';select body into c from public.office_records where kind='customers' and id=cid for update;
  if c is null then raise exception 'Customer relationship missing'; end if;
  if p_customer is not null then
   old_c:=c;
   for key in select jsonb_object_keys(p_customer) loop if key not in ('legalName','name','email','phone','address') then raise exception 'Unsupported customer field'; end if; end loop;
   c:=c||p_customer||jsonb_build_object('id',cid,'updatedAt',stamp,'version',coalesce((c->>'version')::integer,0)+1);
   if nullif(c->>'legalName','') is not null then c:=c||jsonb_build_object('name',c->>'legalName'); end if;
   update public.office_records set body=c,updated_at=now() where id=cid;
   insert into public.office_audit(record_id,body) values(cid,jsonb_build_object('action','Customer information synchronized','at',stamp,'before',old_c,'after',c));
  end if;
 end if;
 result:=old_job||p_patch||jsonb_build_object('id',p_job_id,'customerId',cid,'version',coalesce((old_job->>'version')::integer,0)+1,'updatedAt',stamp);
 if p_patch ? 'financing' then result:=jsonb_set(result,'{financing,version}',to_jsonb(coalesce((old_job #>> '{financing,version}')::integer,0)+1));end if;
 if p_patch ? 'crewIds' then result:=result||jsonb_build_object('employeeId',coalesce(p_patch #>> '{crewIds,0}',''));end if;
 if octet_length(result::text)>100000 then raise exception 'Keep large evidence in attachments';end if;
 insert into public.office_records(kind,id,body,updated_at) values('jobs',p_job_id,result,now()) on conflict(id) do update set body=excluded.body,updated_at=now();
 if p_slot is not null then
  if p_slot->>'jobId' is distinct from p_job_id then raise exception 'Shift relationship mismatch';end if;
  perform pg_advisory_xact_lock(hashtextextended(p_slot->>'id',0));
  select body into old_slot from public.office_records where kind='messages' and id=p_slot->>'id' for update;
  if old_slot is not null and not (old_slot ? 'scheduleSlot') then raise exception 'This reference is not a schedule shift';end if;
  if old_slot is not null and old_slot->>'jobId' is distinct from p_job_id then raise exception 'Cancel the former shift and create a new booking for a different job';end if;
  if old_slot is not null and coalesce((old_slot #>> '{scheduleSlot,version}')::integer,0)<>coalesce((p_slot->>'version')::integer,0) then raise exception 'This shift changed; refresh before moving it';end if;
  if p_slot->>'status' in ('Scheduled','Released') and exists(
   select 1 from public.office_records x where x.kind='messages' and x.id<>p_slot->>'id' and x.body ? 'scheduleSlot'
    and coalesce(x.body #>> '{scheduleSlot,status}','') not in ('Cancelled','Returned','Completed')
    and (x.body #>> '{scheduleSlot,startAt}')::timestamptz<(p_slot->>'endAt')::timestamptz
    and (x.body #>> '{scheduleSlot,endAt}')::timestamptz>(p_slot->>'startAt')::timestamptz
    and ((coalesce(x.body #> '{scheduleSlot,crewIds}','[]'::jsonb) ?| array(select jsonb_array_elements_text(coalesce(p_slot->'crewIds','[]'::jsonb))))
      or (coalesce(x.body #> '{scheduleSlot,equipmentIds}','[]'::jsonb) ?| array(select jsonb_array_elements_text(coalesce(p_slot->'equipmentIds','[]'::jsonb)))))
  ) then raise exception 'Crew or equipment was booked by another scheduler. Refresh and choose an available shift';end if;
  slot_body:=p_slot-'fromJobExpected';slot_body:=slot_body||jsonb_build_object('version',coalesce((old_slot #>> '{scheduleSlot,version}')::integer,0)+1,'updatedAt',stamp);
  if old_slot is not null and old_slot->>'jobId'<>p_job_id then
   insert into public.office_audit(record_id,body) values(old_slot->>'jobId',jsonb_build_object('action','Shift moved to another job','at',stamp,'before',old_slot,'destinationJobId',p_job_id));
  end if;
  insert into public.office_records(kind,id,body,updated_at) values('messages',p_slot->>'id',jsonb_build_object('id',p_slot->>'id','jobId',p_job_id,'customerId',cid,'channel','Schedule','text','Internal shift: '||coalesce(p_slot->>'phase','')||' / '||coalesce(p_slot->>'status',''),'draft',false,'audience','Internal','scheduleSlot',slot_body,'updatedAt',stamp),now()) on conflict(id) do update set body=excluded.body,updated_at=now();
  insert into public.office_audit(record_id,body) values(p_job_id,jsonb_build_object('action','Shift / crew assignment saved','at',stamp,'before',old_slot,'after',slot_body));
  if p_slot->>'status' in ('Scheduled','Released') then
   next_day:=to_char((p_slot->>'startAt')::timestamptz at time zone coalesce(p_slot->>'timeZone','America/Chicago'),'YYYY-MM-DD');
   next_time:=to_char((p_slot->>'startAt')::timestamptz at time zone coalesce(p_slot->>'timeZone','America/Chicago'),'HH24:MI');
   result:=result||jsonb_build_object('date',next_day,'time',next_time,'status',case when result->>'status'='Dispatched' then 'Dispatched' else 'Scheduled' end);
  elsif result #>> '{scheduling,lastSlotId}'=p_slot->>'id' then
   select x.body #>> '{scheduleSlot,startAt}',x.body #>> '{scheduleSlot,timeZone}' into next_day,next_time from public.office_records x where x.kind='messages' and x.body->>'jobId'=p_job_id and x.body #>> '{scheduleSlot,status}' in ('Scheduled','Released') order by x.body #>> '{scheduleSlot,startAt}' limit 1;
   if next_day is null then result:=result||jsonb_build_object('date','','time','');
   else result:=result||jsonb_build_object('date',to_char(next_day::timestamptz at time zone coalesce(next_time,'America/Chicago'),'YYYY-MM-DD'),'time',to_char(next_day::timestamptz at time zone coalesce(next_time,'America/Chicago'),'HH24:MI'));end if;
  end if;
  update public.office_records set body=result,updated_at=now() where id=p_job_id;
 end if;
 if p_log is not null then
  insert into public.office_records(kind,id,body) values('messages',p_log->>'id',p_log||jsonb_build_object('jobId',p_job_id,'customerId',cid,'updatedAt',stamp));
  if p_log ? 'fieldReport' then
   insert into public.office_records(kind,id,body) values('tasks','review-'||(p_log->>'id'),jsonb_build_object('id','review-'||(p_log->>'id'),'jobId',p_job_id,'customerId',cid,'department','Operations','title','Review crew return, stage left, rescheduling and fee proposals','done',false,'priority','High','due','','notes','Internal review only. No customer charge or notification is posted automatically.','updatedAt',stamp));
  end if;
 end if;
 if result ? 'workflow' then
  insert into public.office_records(kind,id,body,updated_at) values('tasks','workspace-handoff-'||p_job_id,jsonb_build_object('id','workspace-handoff-'||p_job_id,'jobId',p_job_id,'customerId',cid,'sourceId',p_job_id,'sourceKind','jobs','department',result #>> '{workflow,department}','title',result #>> '{workflow,stage}','notes',result #>> '{workflow,next}','done',coalesce((result #>> '{workflow,complete}')::boolean,false),'priority','Normal','due','','updatedAt',stamp),now()) on conflict(id) do update set body=excluded.body,updated_at=now();
  if old_job->'workflow' is distinct from result->'workflow' then insert into public.office_audit(record_id,body) values(p_job_id,jsonb_build_object('action','Department handoff','at',stamp,'before',old_job->'workflow','after',result->'workflow'));end if;
  update public.office_records set body=body||jsonb_build_object('done',true,'notes','Continued in the synchronized workspace handoff task.','updatedAt',stamp),updated_at=now() where id='finance-intake-'||p_job_id and body->>'jobId'=p_job_id;
 end if;
 insert into public.office_audit(record_id,body) values(p_job_id,jsonb_build_object('action','Job workspace saved','at',stamp,'before',old_job,'after',result,'customerNotificationSent',false));
 return jsonb_build_object('job',result,'customer',c,'slot',slot_body);
end;$$;
revoke all on function public.office_workspace_save(text,integer,jsonb,jsonb,jsonb,jsonb) from public,anon;
grant execute on function public.office_workspace_save(text,integer,jsonb,jsonb,jsonb,jsonb) to authenticated,service_role;

create or replace function public.office_workspace_attach(p_job_id text,p_document_id uuid,p_name text,p_path text,p_meta jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare j jsonb; m jsonb; stamp text;
begin
 if current_user<>'service_role' then if not public.office_access() then raise exception 'Office access required';end if;end if;
 select body into j from public.office_records where kind='jobs' and id=p_job_id;if j is null then raise exception 'Job not found';end if;
 stamp:=to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
 insert into public.office_documents(id,record_id,name,path) values(p_document_id,p_job_id,p_name,p_path);
 m:=jsonb_build_object('id','filing-'||p_document_id::text,'jobId',p_job_id,'customerId',j->>'customerId','channel','Document filing','text',p_name,'draft',true,'documentMeta',p_meta||jsonb_build_object('documentId',p_document_id::text,'jobId',p_job_id),'updatedAt',stamp);
 insert into public.office_records(kind,id,body) values('messages',m->>'id',m);
 insert into public.office_audit(record_id,body) values(p_job_id,jsonb_build_object('action','Immutable workspace document added','at',stamp,'documentId',p_document_id,'name',p_name,'sha256',p_meta->>'sha256','customerApproved',false));
 return jsonb_build_object('id',p_document_id,'name',p_name,'recordId',p_job_id);
end;$$;
revoke all on function public.office_workspace_attach(text,uuid,text,text,jsonb) from public,anon;
grant execute on function public.office_workspace_attach(text,uuid,text,text,jsonb) to authenticated,service_role;
