-- A sixth portfolio template: Developer (dark, quiet, portrait card and mono tags).
-- Safe to run more than once.

alter table public.profiles drop constraint if exists profiles_portfolio_template_check;
alter table public.profiles add constraint profiles_portfolio_template_check
  check (portfolio_template in ('classic', 'minimal', 'showcase', 'bento', 'gallery', 'developer'));
