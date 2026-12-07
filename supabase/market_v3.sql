-- PeerShares market v3
-- 1. The usual in each subject = average of your last x marks (x = league house rule, 5–50, default 10),
--    still floored at 50% and still only counting marks that moved a price somewhere.
--    Each league compares a mark against its own x. The site-wide usual shown on the File page uses x = 10.
-- 2. Market noise: an hourly job nudges each stock by a random ±(rule_noise_pct)% on the league's schedule
--    (rule_noise_hours: 0 = off, or every 1/2/4/6 hours, 7 AM–10 PM Edmonton time).
-- 3. Trading pressure: each trade pushes the price 0.05% per share (max 5% per trade) and fills at the
--    average of the before and after price, so buying and instantly selling earns nothing.
-- Noise and trading pressure live in players.mkt and fade ~10% an hour (about a day to mostly vanish),
-- so grades still decide where a stock settles: price = fair × e^(dev + mkt).

-- ---------- columns ----------
alter table public.leagues
  add column if not exists rule_baseline_n integer not null default 10,
  add column if not exists rule_noise_pct numeric not null default 1,
  add column if not exists rule_noise_hours integer not null default 1;
alter table public.leagues drop constraint if exists leagues_rule_baseline_n_check;
alter table public.leagues add constraint leagues_rule_baseline_n_check check (rule_baseline_n between 5 and 50);
alter table public.leagues drop constraint if exists leagues_rule_noise_pct_check;
alter table public.leagues add constraint leagues_rule_noise_pct_check check (rule_noise_pct between 0 and 10);
alter table public.leagues drop constraint if exists leagues_rule_noise_hours_check;
alter table public.leagues add constraint leagues_rule_noise_hours_check check (rule_noise_hours in (0,1,2,4,6));

alter table public.price_events drop constraint if exists price_events_event_check;
alter table public.price_events add constraint price_events_event_check
  check (event = any (array['ipo','filing','baseline','study','correction','tick','dividend','trade','noise']));

alter table public.players add column if not exists mkt double precision not null default 0;
update public.players set fair = price where fair is null;
create or replace function private.players_default_fair() returns trigger language plpgsql set search_path = '' as $f$
begin new.fair := coalesce(new.fair, new.price); return new; end $f$;
drop trigger if exists players_default_fair on public.players;
create trigger players_default_fair before insert on public.players for each row execute function private.players_default_fair();

-- the declared starting average counts as one mark until you have x real ones
alter table public.subject_baselines add column if not exists start_avg numeric;
update public.subject_baselines b set start_avg = coalesce(
    (select g.baseline from public.grade_entries g join public.accounts a on a.user_id = g.user_id
      where g.user_id = b.user_id and g.subject = b.subject and g.created_at > coalesce(a.baseline_reset_at, '-infinity') order by g.id limit 1),
    case when not exists (select 1 from public.grade_entries g join public.accounts a on a.user_id = g.user_id
      where g.user_id = b.user_id and g.subject = b.subject and g.learned and g.created_at > coalesce(a.baseline_reset_at, '-infinity')) then b.ema end)
  where b.start_avg is null;

-- ---------- the usual: average of the last x learned marks ----------
create or replace function private.usual_at(p_uid uuid, p_subject text, p_n integer, p_before_id bigint)
returns jsonb language plpgsql stable security definer set search_path = '' as $function$
declare v_vals numeric[]; v_start numeric; v_n int; v_avg numeric; v_sd numeric; v_reset timestamptz;
begin
  select baseline_reset_at into v_reset from public.accounts where user_id = p_uid;
  select array_agg(score) into v_vals from (
    select score from public.grade_entries
     where user_id = p_uid and subject = p_subject and learned and (p_before_id is null or id < p_before_id)
       and created_at > coalesce(v_reset, '-infinity')
     order by id desc limit greatest(p_n, 1)) t;
  v_n := coalesce(array_length(v_vals, 1), 0);
  if v_n < p_n then
    select start_avg into v_start from public.subject_baselines where user_id = p_uid and subject = p_subject;
    if v_start is not null then v_vals := coalesce(v_vals, '{}') || v_start; v_n := v_n + 1; end if;
  end if;
  if v_n = 0 then return jsonb_build_object('ref', null, 'sigma', null, 'n', 0); end if;
  select avg(x), stddev_pop(x) into v_avg, v_sd from unnest(v_vals) x;
  return jsonb_build_object('ref', greatest(50, round(v_avg, 2)),
    'sigma', case when v_n < 3 then 6 else round(greatest(5, v_sd), 3) end, 'n', v_n);
end $function$;

create or replace function private.refresh_usual(p_uid uuid, p_subject text)
returns void language plpgsql security definer set search_path = '' as $function$
declare u jsonb; b public.subject_baselines%rowtype;
begin
  u := private.usual_at(p_uid, p_subject, 10, null);
  select * into b from public.subject_baselines where user_id = p_uid and subject = p_subject for update;
  if found then
    if (u->>'ref') is null then delete from public.subject_baselines where user_id = p_uid and subject = p_subject;
    else update public.subject_baselines set ema = (u->>'ref')::numeric, var = power((u->>'sigma')::numeric, 2),
      entries = (select count(*) from public.grade_entries g where g.user_id = p_uid and g.subject = p_subject), updated_at = now()
      where user_id = p_uid and subject = p_subject; end if;
  elsif (u->>'ref') is not null then
    insert into public.subject_baselines(user_id, subject, ema, var, entries) values (p_uid, p_subject, (u->>'ref')::numeric, power((u->>'sigma')::numeric, 2), 1);
  end if;
end $function$;

-- ---------- filing a mark ----------
create or replace function private.apply_grade(p_uid uuid, p_subject text, p_kind text, p_score numeric, p_title text, p_assignment bigint)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare
  v_subject text := private.norm_subject(p_subject);
  v_weight numeric; v_base public.subject_baselines%rowtype; v_found boolean;
  v_event text := 'filing'; u jsonb; ul jsonb; v_ref numeric; v_sigma numeric; v_z float8 := 0; v_mom int := 0; v_momf numeric := 1;
  v_prev int; v_streak int := 0; mv jsonb; v_raw float8; v_rawl float8; v_head float8; v_entry bigint; v_any_capped boolean := false;
  p record; l public.leagues%rowtype; v_n int; v_up float8; v_room float8; v_c float8; v_r float8; v_counted boolean; v_note text;
  v_fair numeric; v_nfair numeric; v_fmove numeric; v_dev float8; v_new numeric;
  v_results jsonb := '[]'::jsonb; v_learn boolean;
begin
  if not exists (select 1 from public.players where user_id = p_uid) then raise exception 'Join a league before filing grades.'; end if;
  perform private.ensure_account(p_uid);
  perform 1 from public.accounts where user_id = p_uid for update;
  perform private.require_subject(p_uid, v_subject);
  if p_score is null or p_score < 0 or p_score > 110 then raise exception 'Score must work out to between 0%% and 110%%.'; end if;
  v_weight := private.kind_weight(p_kind);
  if v_weight is null then raise exception 'Type must be quiz, assignment, test or exam.'; end if;
  if (select count(*) from public.grade_entries where user_id = p_uid and created_at > now() - interval '24 hours') >= 30 then
    raise exception 'Site-wide limit reached: 30 filings per 24 hours.'; end if;

  -- only marks that can still move a price somewhere teach the usual
  select exists (select 1 from public.players pl join public.leagues lg on lg.id = pl.league_id where pl.user_id = p_uid
    and (select count(*) from public.price_events pe where pe.player_id = pl.id and pe.event in ('filing','baseline') and pe.counted
         and pe.created_at > now() - interval '24 hours') < lg.rule_filings_day) into v_learn;
  select hi_streak into v_prev from public.grade_entries where user_id = p_uid order by created_at desc, id desc limit 1;
  v_prev := coalesce(v_prev, 0);

  select * into v_base from public.subject_baselines where user_id = p_uid and subject = v_subject for update;
  v_found := found;
  u := private.usual_at(p_uid, v_subject, 10, null);
  v_ref := (u->>'ref')::numeric; v_sigma := (u->>'sigma')::numeric;
  if v_ref is null then
    v_event := 'baseline';
  else
    v_z := (p_score - v_ref)::float8 / v_sigma::float8;
    v_mom := coalesce(v_base.mom, 0);
    if v_z > 0.5 then v_mom := v_mom + 1; elsif v_z < 0 then v_mom := 0; end if;
    if v_z > 0 then v_momf := 1 + 0.15 * least(greatest(v_mom - 1, 0), 4); end if;
    if p_score >= 95 and v_ref >= 90 then v_streak := v_prev + 1; end if;
  end if;
  if not v_found then
    insert into public.subject_baselines(user_id, subject, ema) values (p_uid, v_subject, greatest(p_score, 50));
  end if;

  mv := private.grade_move(p_score, v_ref, v_sigma, v_momf, v_weight, v_streak);
  v_raw := (mv->>'raw')::float8;
  v_head := private.capped_move(v_raw, 1, 200);

  insert into public.grade_entries(user_id, subject, kind, title, score, baseline, move_pct, raw_move, assignment_id, streak_bonus, sigma, mom_factor, hi_streak, learned)
    values (p_uid, v_subject, p_kind, nullif(trim(p_title),''), p_score, v_ref, round(((exp(v_head) - 1) * 100)::numeric, 2),
            round((v_raw * 100)::numeric, 2), p_assignment, round(((mv->>'streak')::float8 * 100)::numeric, 2), v_sigma, v_momf, v_streak, v_learn)
    returning id into v_entry;

  for p in select * from public.players where user_id = p_uid order by id for update loop
    select * into l from public.leagues where id = p.league_id;
    -- this league's usual: average of its last x marks
    ul := case when l.rule_baseline_n = 10 then u else private.usual_at(p_uid, v_subject, l.rule_baseline_n, v_entry) end;
    if (ul->>'ref') is null then v_rawl := v_raw;
    else v_rawl := (private.grade_move(p_score, (ul->>'ref')::numeric, (ul->>'sigma')::numeric, v_momf, v_weight, v_streak)->>'raw')::float8; end if;

    select count(*), coalesce(sum(ln(1 + greatest(move_pct, 0)::float8 / 100)), 0) into v_n, v_up from public.price_events
      where player_id = p.id and event in ('filing','baseline') and counted and created_at > now() - interval '24 hours';
    v_note := null; v_counted := true;
    if v_n >= l.rule_filings_day then
      v_r := 0; v_counted := false; v_note := 'over_daily_filings';
    else
      v_c := ln(1 + l.rule_move_cap::float8 / 100);
      v_r := private.capped_move(v_rawl, l.rule_grade_scale, l.rule_move_cap);
      if abs(v_rawl * l.rule_grade_scale::float8) > v_c then v_note := 'move_cap'; end if;
      v_room := greatest(0, ln(1 + l.rule_daily_cap::float8 / 100) - v_up);
      if v_r > 0 and v_r > v_room then v_r := v_room; v_note := 'daily_cap'; end if;
    end if;
    if v_note is not null then v_any_capped := true; end if;

    v_fair := coalesce(p.fair, p.price);
    v_nfair := least(1000000, greatest(5, round((v_fair * exp(v_r)::numeric), 2)));
    v_fmove := round((v_nfair - v_fair) / v_fair * 100, 2);
    if v_r <> 0 then
      v_dev := greatest(-0.4, least(0.4, p.dev + 0.25 * v_r));
      v_new := least(1000000, greatest(5, round((v_nfair * exp(v_dev + coalesce(p.mkt, 0))::numeric), 2)));
      update public.players set fair = v_nfair, price = v_new, dev = v_dev, dev_prev = p.dev,
        active_until = now() + interval '48 hours', cash = cash + 20 where id = p.id;
    else
      v_new := p.price;
      update public.players set cash = cash + 20 where id = p.id;
    end if;
    insert into public.payouts(player_id, stock_id, reason, amount) values (p.id, p.id, 'honesty', 20);
    insert into public.price_events(player_id, league_id, event, subject, kind, old_price, new_price, move_pct, assignment, grade_entry_id, counted)
      values (p.id, p.league_id, v_event, v_subject, p_kind, p.price, v_new, v_fmove, nullif(trim(p_title),''), v_entry, v_counted);
    v_results := v_results || jsonb_build_object('league_id', p.league_id, 'old_price', p.price, 'new_price', v_new, 'fair', v_nfair,
      'move_pct', v_fmove, 'dividends_paid', 0, 'limited', v_note, 'usual', ul->'ref', 'usual_marks', l.rule_baseline_n);
  end loop;

  perform private.refresh_usual(p_uid, v_subject);
  if v_learn and v_ref is not null then update public.subject_baselines set mom = v_mom where user_id = p_uid and subject = v_subject; end if;

  return jsonb_build_object('event', v_event, 'subject', v_subject, 'move_pct', round(((exp(v_head) - 1) * 100)::numeric, 2),
    'raw_move', round((v_raw * 100)::numeric, 2), 'z', mv->'z', 'baseline', v_ref, 'honesty_bonus', 20, 'leagues', v_results,
    'capped', v_any_capped, 'streak', v_streak, 'streak_bonus', round(((mv->>'streak')::float8 * 100)::numeric, 2), 'entry_id', v_entry);
end $function$;

-- ---------- corrections (typo fixes, passed votes) ----------
create or replace function private.regrade(p_entry bigint, p_score numeric, p_subject text, p_kind text, p_title text)
returns numeric language plpgsql security definer set search_path = '' as $function$
declare e public.grade_entries%rowtype; l public.leagues%rowtype;
  v_subject text; v_kind text; w_new numeric; v_raw float8 := 0; v_rawl float8; v_ref numeric := null; v_sigma numeric := null; u jsonb; ul jsonb;
  v_momf numeric := 1; v_streak int := 0; v_prev int; mv jsonb; v_head float8;
  v_old numeric; v_target numeric; v_counted boolean; v_factor numeric; p record; v_new numeric; v_fair numeric; v_nfair numeric;
begin
  select * into e from public.grade_entries where id = p_entry for update;
  if not found then return null; end if;
  v_subject := coalesce(p_subject, e.subject); v_kind := coalesce(p_kind, e.kind);
  w_new := private.kind_weight(v_kind);
  perform 1 from public.accounts where user_id = e.user_id for update;
  select hi_streak into v_prev from public.grade_entries where user_id = e.user_id and (created_at, id) < (e.created_at, e.id)
    order by created_at desc, id desc limit 1;
  v_prev := coalesce(v_prev, 0);

  if p_score is not null then
    u := private.usual_at(e.user_id, v_subject, 10, e.id);
    v_ref := (u->>'ref')::numeric; v_sigma := (u->>'sigma')::numeric;
    if v_ref is not null and p_score > v_ref and v_subject = e.subject then v_momf := coalesce(e.mom_factor, 1); end if;
    if p_score >= 95 and v_ref is not null and v_ref >= 90 then v_streak := v_prev + 1; end if;
    mv := private.grade_move(p_score, v_ref, v_sigma, v_momf, w_new, v_streak);
    v_raw := (mv->>'raw')::float8;
  end if;

  for p in select * from public.players where user_id = e.user_id order by id for update loop
    select * into l from public.leagues where id = p.league_id;
    select exp(sum(ln(1 + move_pct / 100))), bool_and(counted) into v_old, v_counted
      from public.price_events where player_id = p.id and grade_entry_id = e.id;
    if v_old is null then v_old := 1 + coalesce(e.move_pct, 0) / 100; v_counted := true; end if;
    if p_score is null or not coalesce(v_counted, true) then v_target := 1;
    else
      ul := case when l.rule_baseline_n = 10 then u else private.usual_at(e.user_id, v_subject, l.rule_baseline_n, e.id) end;
      if (ul->>'ref') is null then v_rawl := v_raw;
      else v_rawl := (private.grade_move(p_score, (ul->>'ref')::numeric, (ul->>'sigma')::numeric, v_momf, w_new, v_streak)->>'raw')::float8; end if;
      v_target := exp(private.capped_move(v_rawl, l.rule_grade_scale, l.rule_move_cap))::numeric;
    end if;
    v_factor := v_target / v_old;
    if abs(v_factor - 1) > 0.00001 then
      v_fair := coalesce(p.fair, p.price);
      v_nfair := least(1000000, greatest(5, round(v_fair * v_factor, 2)));
      v_new := least(1000000, greatest(5, round(p.price * v_factor, 2)));
      if v_nfair <> v_fair or v_new <> p.price then
        update public.players set fair = v_nfair, price = v_new where id = p.id;
        insert into public.price_events(player_id, league_id, event, subject, kind, old_price, new_price, move_pct, assignment, grade_entry_id)
          values (p.id, p.league_id, 'correction', v_subject, v_kind, p.price, v_new,
                  round((v_nfair - v_fair) / v_fair * 100, 2), coalesce(p_title, e.title), case when p_score is null then null else e.id end);
      end if;
    end if;
  end loop;

  if p_score is null then
    delete from public.grade_entries where id = e.id;
    perform private.refresh_usual(e.user_id, e.subject);
    return 0;
  end if;
  v_head := private.capped_move(v_raw, 1, 200);
  update public.grade_entries set score = p_score, subject = v_subject, kind = v_kind, title = coalesce(p_title, e.title),
    baseline = v_ref, move_pct = round(((exp(v_head) - 1) * 100)::numeric, 2), raw_move = round((v_raw * 100)::numeric, 2),
    streak_bonus = round(((mv->>'streak')::float8 * 100)::numeric, 2), sigma = v_sigma, mom_factor = v_momf, hi_streak = v_streak
   where id = e.id;
  perform private.refresh_usual(e.user_id, e.subject);
  if v_subject <> e.subject then perform private.refresh_usual(e.user_id, v_subject); end if;
  return round(((exp(v_head) - 1) * 100)::numeric, 2);
end $function$;

-- ---------- trading pressure ----------
create or replace function public.trade(p_stock uuid, p_side text, p_shares integer)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare v_uid uuid := auth.uid(); v_me public.players%rowtype; v_stock public.players%rowtype; l public.leagues%rowtype;
        v_hold public.holdings%rowtype; v_total numeric; v_league uuid; v_recent int; v_free int;
        v_mkt0 float8; v_mkt float8; v_after numeric; v_fill numeric;
begin
  if v_uid is null then raise exception 'Please log in first.'; end if;
  if p_side not in ('buy','sell') then raise exception 'Side must be buy or sell.'; end if;
  if p_shares is null or p_shares < 1 or p_shares > 1000 then raise exception 'Trade 1 to 1000 shares at a time.'; end if;
  select league_id into v_league from public.players where id = p_stock;
  if v_league is null then raise exception 'That stock doesn''t exist.'; end if;
  select * into l from public.leagues where id = v_league;
  perform 1 from public.players where id = p_stock or (user_id = v_uid and league_id = v_league) order by id for update;
  select * into v_me from public.players where user_id = v_uid and league_id = v_league;
  if not found then raise exception 'That stock is not in your league.'; end if;
  select * into v_stock from public.players where id = p_stock;
  -- each share pushes the price 0.05% (max 5% a trade); the order fills at the average of the before and after price
  v_mkt0 := coalesce(v_stock.mkt, 0);
  v_mkt := greatest(-0.25, least(0.25, v_mkt0 + least(0.05, 0.0005 * p_shares) * case when p_side = 'buy' then 1 else -1 end));
  v_after := least(1000000, greatest(5, round(v_stock.price * exp(v_mkt - v_mkt0)::numeric, 2)));
  v_fill := round((v_stock.price + v_after) / 2, 2);
  v_total := round(v_fill * p_shares, 2);
  select * into v_hold from public.holdings where owner_id = v_me.id and stock_id = p_stock;
  if p_side = 'buy' then
    if v_me.cash < v_total then raise exception 'Not enough cash: that costs P$%.', to_char(v_total,'FM999,999,990.00'); end if;
    if coalesce(v_hold.shares,0) + p_shares > l.rule_position_cap then
      raise exception 'This league''s limit is % shares of any one player.', l.rule_position_cap; end if;
    update public.players set cash = cash - v_total where id = v_me.id;
    insert into public.holdings(owner_id, stock_id, shares, cost) values (v_me.id, p_stock, p_shares, v_total)
      on conflict (owner_id, stock_id) do update
      set shares = public.holdings.shares + excluded.shares, cost = public.holdings.cost + excluded.cost;
  else
    if coalesce(v_hold.shares,0) < p_shares then
      raise exception 'You only own % shares. PeerShares has no short selling.', coalesce(v_hold.shares,0); end if;
    if l.rule_hold_hours > 0 then
      select coalesce(sum(shares), 0) into v_recent from public.trades
        where player_id = v_me.id and stock_id = p_stock and side = 'buy' and created_at > now() - make_interval(secs => l.rule_hold_hours * 3600);
      v_free := greatest(0, v_hold.shares - v_recent);
      if p_shares > v_free then
        raise exception 'In this league, shares have to be held for % hours before you can sell them. You can sell % now.', l.rule_hold_hours::float, v_free; end if;
    end if;
    update public.players set cash = cash + v_total where id = v_me.id;
    update public.holdings set cost = round(cost * (shares - p_shares)::numeric / shares, 2), shares = shares - p_shares
     where owner_id = v_me.id and stock_id = p_stock;
    delete from public.holdings where owner_id = v_me.id and stock_id = p_stock and shares = 0;
  end if;
  update public.players set mkt = v_mkt, price = v_after where id = p_stock;
  if v_after <> v_stock.price then
    insert into public.price_events(player_id, league_id, event, old_price, new_price, move_pct, counted)
      values (p_stock, v_league, 'trade', v_stock.price, v_after, round((v_after - v_stock.price) / v_stock.price * 100, 2), false);
  end if;
  insert into public.trades(league_id, player_id, stock_id, side, shares, price, total)
    values (v_league, v_me.id, p_stock, p_side, p_shares, v_fill, v_total);
  return jsonb_build_object('side', p_side, 'shares', p_shares, 'price', v_fill, 'total', v_total, 'old_price', v_stock.price, 'new_price', v_after);
end $function$;

-- ---------- hourly noise and fade ----------
create or replace function private.market_noise()
returns integer language plpgsql security definer set search_path = '' as $function$
declare p record; v_h int; v_on boolean; v_eps float8; v_mkt float8; v_new numeric; v_n int := 0;
begin
  v_h := extract(hour from now() at time zone 'America/Edmonton');
  for p in select pl.id, pl.league_id, pl.price, pl.fair, pl.dev, pl.mkt, lg.rule_noise_pct, lg.rule_noise_hours
             from public.players pl join public.leagues lg on lg.id = pl.league_id
            order by pl.id for update of pl skip locked loop
    v_on := p.rule_noise_hours > 0 and p.rule_noise_pct > 0 and v_h >= 7 and v_h < 22 and v_h % p.rule_noise_hours = 0;
    v_eps := case when v_on then (random() * 2 - 1) * p.rule_noise_pct::float8 / 100 else 0 end;
    v_mkt := greatest(-0.25, least(0.25, coalesce(p.mkt, 0) * 0.9 + v_eps));
    if not v_on and abs(v_mkt) < 0.0005 then v_mkt := 0; end if;
    continue when v_mkt = coalesce(p.mkt, 0);
    v_new := least(1000000, greatest(5, round(coalesce(p.fair, p.price) * exp(coalesce(p.dev, 0) + v_mkt)::numeric, 2)));
    update public.players set mkt = v_mkt, price = v_new where id = p.id;
    if v_on and v_new <> p.price then
      insert into public.price_events(player_id, league_id, event, old_price, new_price, move_pct, counted)
        values (p.id, p.league_id, 'noise', p.price, v_new, round((v_new - p.price) / p.price * 100, 2), false);
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $function$;

-- keep the market tick and admin price edits consistent with the new offset
do $mig$
declare d text; o text;
begin
  d := pg_get_functiondef('private.market_tick()'::regprocedure); o := d;
  d := replace(d, 'coalesce(p.fair, p.price) * exp(v_x)::numeric', 'coalesce(p.fair, p.price) * exp(v_x + coalesce(p.mkt, 0))::numeric');
  if d = o then raise exception 'market_tick patch failed'; end if;
  execute d;
  d := pg_get_functiondef('public.set_subjects(text[],numeric[])'::regprocedure); o := d;
  d := replace(d, 'insert into public.subject_baselines(user_id, subject, ema, entries)
    select v_uid, x, greatest(50, round((v_avgs->>x)::numeric, 2)), 1 from',
    'insert into public.subject_baselines(user_id, subject, ema, entries, start_avg)
    select v_uid, x, greatest(50, round((v_avgs->>x)::numeric, 2)), 1, greatest(50, round((v_avgs->>x)::numeric, 2)) from');
  if d = o then raise exception 'set_subjects patch failed'; end if;
  execute d;
  d := pg_get_functiondef('public.admin_set_player(uuid,numeric,numeric)'::regprocedure); o := d;
  d := replace(d, 'dev_prev = case when v_price <> v.price then 0 else dev_prev end where id = p_player;',
                  'dev_prev = case when v_price <> v.price then 0 else dev_prev end, mkt = case when v_price <> v.price then 0 else mkt end where id = p_player;');
  if d = o then raise exception 'admin_set_player patch failed'; end if;
  execute d;
end $mig$;

-- ---------- commissioner settings ----------
create or replace function public.set_market_rules(p_league uuid, p_baseline_n integer, p_noise_pct numeric, p_noise_hours integer)
returns jsonb language plpgsql security definer set search_path = '' as $function$
declare l public.leagues%rowtype; v_changes text[] := '{}';
  every text[] := array['off','every hour','every 2 hours','','every 4 hours','','every 6 hours'];
begin
  select * into l from public.leagues where id = p_league and created_by = auth.uid() for update;
  if not found then raise exception 'Only the league''s commissioner can change the house rules.'; end if;
  if p_baseline_n is null or p_baseline_n not between 5 and 50 then raise exception 'The usual must average your last 5 to 50 marks.'; end if;
  if p_noise_pct is null or p_noise_pct not between 0 and 10 then raise exception 'Market noise must be 0%% to 10%%.'; end if;
  if p_noise_hours is null or p_noise_hours not in (0,1,2,4,6) then raise exception 'Market noise runs off, or every 1, 2, 4 or 6 hours.'; end if;
  p_noise_pct := round(p_noise_pct, 1);
  if p_baseline_n <> l.rule_baseline_n then v_changes := v_changes || format('usual: average of last %s → %s marks', l.rule_baseline_n, p_baseline_n); end if;
  if p_noise_pct <> l.rule_noise_pct or p_noise_hours <> l.rule_noise_hours then
    v_changes := v_changes || format('market noise: %s → %s',
      case when l.rule_noise_hours = 0 or l.rule_noise_pct = 0 then 'off' else format('up to %s%% %s', l.rule_noise_pct::float, every[l.rule_noise_hours + 1]) end,
      case when p_noise_hours = 0 or p_noise_pct = 0 then 'off' else format('up to %s%% %s', p_noise_pct::float, every[p_noise_hours + 1]) end);
  end if;
  if cardinality(v_changes) = 0 then return jsonb_build_object('changed', false); end if;
  update public.leagues set rule_baseline_n = p_baseline_n, rule_noise_pct = p_noise_pct, rule_noise_hours = p_noise_hours where id = p_league;
  insert into public.league_log(league_id, user_id, summary) values (p_league, auth.uid(), array_to_string(v_changes, '; '));
  return jsonb_build_object('changed', true, 'summary', array_to_string(v_changes, '; '));
end $function$;
revoke all on function public.set_market_rules(uuid, integer, numeric, integer) from public, anon;
grant execute on function public.set_market_rules(uuid, integer, numeric, integer) to authenticated;

-- past filings that never moved a price anywhere don't count toward the usual (same rule as baseline_guard)
update public.grade_entries g set learned = false
 where g.learned and exists (select 1 from public.price_events pe where pe.grade_entry_id = g.id)
   and not exists (select 1 from public.price_events pe where pe.grade_entry_id = g.id and pe.counted);

-- hourly noise and fade, at :05 past each hour
do $cron$ begin
  if exists (select 1 from cron.job where jobname = 'peershares-market-noise') then perform cron.unschedule('peershares-market-noise'); end if;
  perform cron.schedule('peershares-market-noise', '5 * * * *', 'select private.market_noise()');
end $cron$;

-- every shown usual now uses the new rule (average of the last 10 marks)
do $mig$ declare r record; begin
  for r in select user_id, subject from public.subject_baselines loop perform private.refresh_usual(r.user_id, r.subject); end loop;
end $mig$;
