-- Stop huge Chaos-league fortunes from breaking the whole site.
--
-- What went wrong: league_standings rounds every total to numeric(14,2), which tops out just under
-- P$1 trillion. Chaos leagues allow 999,999x leveraged ETFs whose price can reach P$1 trillion, so one
-- player's net worth passed that limit. The view then failed with "numeric field overflow" for anyone
-- who could see that league (its players, and admins, who see every league), and the app's start-up load
-- failed with it ("The market is closed for a moment").
--
-- Fix: same view, same columns and types, but each total is held inside the numeric(14,2) range
-- (about +/- P$1 trillion) before rounding, so it can never overflow. CREATE OR REPLACE keeps the
-- view's permissions exactly as they are.
--
-- Run once in the Supabase SQL editor. Safe to run again.

create or replace view public.league_standings with (security_invoker = false) as
select p.id,
  p.league_id,
  p.cash,
  least(999999999999.99, greatest(-999999999999.99,
    coalesce(sv.v, 0) + coalesce(iv.v, 0) + coalesce(lv.v, 0)))::numeric(14,2) as stock_value,
  least(999999999999.99, greatest(-999999999999.99,
    p.cash + coalesce(sv.v, 0) + coalesce(iv.v, 0) + coalesce(lv.v, 0) + coalesce(bv.v, 0)))::numeric(14,2) as net_worth,
  least(999999999999.99, greatest(-999999999999.99, coalesce(iv.v, 0)))::numeric(14,2) as index_value,
  least(999999999999.99, greatest(-999999999999.99, coalesce(lv.v, 0)))::numeric(14,2) as lev_value,
  least(999999999999.99, greatest(-999999999999.99, coalesce(bv.v, 0)))::numeric(14,2) as bear_value
from public.players p
left join lateral (
  select sum(h.shares::numeric * s.price) as v
  from public.holdings h join public.players s on s.id = h.stock_id
  where h.owner_id = p.id) sv on true
left join lateral (
  select ih.shares::numeric * private.index_level(p.league_id) as v
  from public.index_holdings ih
  where ih.owner_id = p.id and ih.shares > 0) iv on true
left join lateral (
  select sum(lp.shares::numeric * f.price) as v
  from public.lev_positions lp join public.lev_funds f on f.id = lp.fund_id
  where lp.owner_id = p.id and lp.shares > 0) lv on true
left join lateral (
  select sum(private.bear_value(b.stake, b.open_price, s.price, b.fee_per_day, b.opened_at)) as v
  from public.bear_positions b join public.players s on s.id = b.stock_id
  where b.owner_id = p.id and b.status = 'open') bv on true
where p.league_id in (select private.my_leagues()) or public.am_i_admin();
