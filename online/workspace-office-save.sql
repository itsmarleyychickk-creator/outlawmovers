-- Preserve the existing office_save behavior while versioning jobs to prevent
-- older office tabs from overwriting a newer field report or scheduling review.
CREATE OR REPLACE FUNCTION public.office_save(p_kind text, p_id text, p_body jsonb, p_expected integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare old_body jsonb; result jsonb; route text; title text; task_id text; task jsonb;
begin
 if not office_private.is_admin() then raise exception 'Administrator access required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_id,0));
 select body into old_body from public.office_records where id=p_id and kind=p_kind for update;
 if exists(select 1 from public.office_records where id=p_id and kind<>p_kind) then raise exception 'Record kind cannot change'; end if;
 if (p_kind in ('forms','compliance') or p_kind='jobs' and old_body ? 'version') and old_body is not null and (p_expected is null or p_expected<>coalesce((old_body->>'version')::integer,0)) then raise exception 'This worksheet changed in another window. Refresh before saving.'; end if;
 result=p_body || jsonb_build_object('id',p_id,'updatedAt',to_char(now() at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
 if p_kind in ('forms','compliance','jobs') then result=(result-'history') || jsonb_build_object('version',coalesce((old_body->>'version')::integer,0)+1); end if;
 insert into public.office_records(kind,id,body) values(p_kind,p_id,result) on conflict(id) do update set body=excluded.body,updated_at=now();
 insert into public.office_audit(record_id,body) values(p_id,jsonb_build_object('recordId',p_id,'kind',p_kind,'action',case when old_body is null then 'Record created' else 'Record updated' end,'at',result->>'updatedAt','before',old_body,'after',result));
 if p_kind='jobs' and (old_body->>'status') is distinct from (result->>'status') then
 route=case result->>'status' when 'Inquiry' then 'Customer Service' when 'Quoted' then 'Customer Service' when 'Scheduled' then 'Dispatch' when 'Dispatched' then 'Operations' when 'Delivered' then 'Finance' when 'Cancelled' then 'Customer Service' end;
 title=case result->>'status' when 'Inquiry' then 'Follow up on transport inquiry' when 'Quoted' then 'Confirm customer quote acceptance' when 'Scheduled' then 'Coordinate crew, vehicle, permits and route' when 'Dispatched' then 'Track move and collect delivery acceptance' when 'Delivered' then 'Reconcile income, expenses and final balance' when 'Cancelled' then 'Confirm cancellation and any refund review' end;
 elsif p_kind='compliance' and result->>'status' in ('In progress','Waiting on agency') and (old_body->>'status') is distinct from (result->>'status') then route='Compliance';title='Follow up: '||(result->>'title');
 elsif p_kind='equipment' and coalesce(result->>'status','') ~* 'repair|needed' and (old_body->>'status') is distinct from (result->>'status') then route='Fleet';title='Review repairs / needed items: '||(result->>'name');
 elsif p_kind='ledger' and old_body is null then route='Finance';title='Review '||lower(result->>'type')||': '||(result->>'description'); end if;
 if route is not null then
 task_id=gen_random_uuid()::text;task=jsonb_build_object('id',task_id,'title',title,'department',route,'sourceId',p_id,'sourceKind',p_kind,'jobId',case when p_kind='jobs' then p_id else coalesce(result->>'jobId','') end,'priority','Normal','done',false,'due',case when p_kind='jobs' then coalesce(result->>'date','') else '' end,'notes','Automatically routed. Review and assign an employee.','updatedAt',result->>'updatedAt');
 insert into public.office_records(kind,id,body) values('tasks',task_id,task);
 insert into public.office_audit(record_id,body) values(task_id,jsonb_build_object('recordId',task_id,'action','Department handoff','department',route,'at',result->>'updatedAt','after',task));
 end if;
 return result;
end;$function$
