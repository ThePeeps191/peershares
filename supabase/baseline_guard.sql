-- PeerShares: stop players from dragging their "usual" down to 0 to farm gains.
-- 1. A mark only updates the usual if it moves the price in at least one league
--    (filings past a league's daily count, which move nothing, no longer teach the average).
-- 2. The usual never falls below 50%, the same floor starting averages already have.
-- 3. Corrections only undo usual changes that actually happened.
-- 4. Existing usuals below 50% are raised to 50%.

alter table public.grade_entries add column if not exists learned boolean not null default true;

do $mig$
declare d text; o text;
begin
  -- apply_grade
  d := pg_get_functiondef('private.apply_grade(uuid,text,text,numeric,text,bigint)'::regprocedure); o := d;
  d := replace(d, E'v_results jsonb := \'[]\'::jsonb;\nbegin', E'v_results jsonb := \'[]\'::jsonb; v_learn boolean;\nbegin');
  d := replace(d, '  select hi_streak into v_prev from public.grade_entries where user_id = p_uid order by',
    E'  -- only marks that can still move a price somewhere teach the usual\n'
    || E'  select exists (select 1 from public.players pl join public.leagues lg on lg.id = pl.league_id where pl.user_id = p_uid\n'
    || E'    and (select count(*) from public.price_events pe where pe.player_id = pl.id and pe.event in (\'filing\',\'baseline\') and pe.counted\n'
    || E'         and pe.created_at > now() - interval \'24 hours\') < lg.rule_filings_day) into v_learn;\n'
    || '  select hi_streak into v_prev from public.grade_entries where user_id = p_uid order by');
  d := replace(d, E'      ema = round(ema + least(0.6, 0.3 * v_weight) * (p_score - ema), 2),\n      var = round(0.75 * var + 0.25 * power(p_score - ema, 2), 4),\n      mom = v_mom, entries = entries + 1, updated_at = now()',
    E'      ema = case when v_learn then greatest(50, round(ema + least(0.6, 0.3 * v_weight) * (p_score - ema), 2)) else ema end,\n'
    || E'      var = case when v_learn then round(0.75 * var + 0.25 * power(p_score - ema, 2), 4) else var end,\n'
    || E'      mom = case when v_learn then v_mom else mom end, entries = entries + 1, updated_at = now()');
  d := replace(d, E'    returning id into v_entry;\n', E'    returning id into v_entry;\n  update public.grade_entries set learned = v_learn where id = v_entry;\n');
  if position('v_learn boolean' in d) = 0 or position('into v_learn' in d) = 0 or position('greatest(50, round(ema + least' in d) = 0
     or position('set learned = v_learn' in d) = 0 then raise exception 'apply_grade patch failed'; end if;
  execute d;

  -- regrade
  d := pg_get_functiondef('private.regrade(bigint,numeric,text,text,text)'::regprocedure); o := d;
  d := replace(d, 'ema = round(ema - least(0.6, 0.3 * w_old) * (e.score - e.baseline), 2),',
    'ema = case when e.learned then greatest(50, round(ema - least(0.6, 0.3 * w_old) * (e.score - e.baseline), 2)) else ema end,');
  d := replace(d, 'var = round(greatest(25, (var - 0.25 * power(e.score - e.baseline, 2)) / 0.75), 4),',
    'var = case when e.learned then round(greatest(25, (var - 0.25 * power(e.score - e.baseline, 2)) / 0.75), 4) else var end,');
  d := replace(d, 'ema = round(ema + least(0.6, 0.3 * w_new) * (p_score - v_ref), 2),',
    'ema = case when e.learned then greatest(50, round(ema + least(0.6, 0.3 * w_new) * (p_score - v_ref), 2)) else ema end,');
  d := replace(d, 'var = round(0.75 * var + 0.25 * power(p_score - v_ref, 2), 4),',
    'var = case when e.learned then round(0.75 * var + 0.25 * power(p_score - v_ref, 2), 4) else var end,');
  if (length(d) - length(replace(d, 'e.learned', ''))) / length('e.learned') <> 4 then raise exception 'regrade patch failed'; end if;
  execute d;
end $mig$;

update public.subject_baselines set ema = 50, updated_at = now() where ema < 50;
