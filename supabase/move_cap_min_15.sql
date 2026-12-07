-- Lets commissioners set "Biggest rise from one filing" as low as 15% (was 50%).
-- Applied live as migration move_cap_min_15_and_churchill_15, which also set
-- Sir Winston Churchill League to 15% and logged the change for its players.
alter table public.leagues drop constraint if exists leagues_rule_move_cap_check;
alter table public.leagues add constraint leagues_rule_move_cap_check check (rule_move_cap >= 15 and rule_move_cap <= 400);
-- set_league_rules: 'p_move_cap not between 50 and 400' -> 'p_move_cap not between 15 and 400'
--                   and its error message, '50%% to 400%%' -> '15%% to 400%%'
update public.leagues set rule_move_cap = 15 where id = '1fe67308-516a-43e3-9d03-46bc49abb589';
