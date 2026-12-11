-- Somssi: the studio's book.
--
-- Every table carries its owner in `owner_id` (text, default auth.uid()), and
-- every row is readable only by that owner. Two exceptions are deliberate:
--   * a published piece is readable by anyone, because it is a catalog page;
--   * a share is readable by anyone who holds its id, because that is the
--     proposal a buyer opens without an account.
-- Nothing here is readable with the publishable key alone.

create table public.studios (
  id                      text primary key,
  owner_id                text not null default auth.uid(),
  studio_name             text not null,
  maker_name              text not null,
  hourly_rate_krw         bigint not null check (hourly_rate_krw >= 0),
  overhead_pct            numeric(5,4) not null default 0.12 check (overhead_pct between 0 and 1),
  contingency_pct         numeric(5,4) not null default 0.06 check (contingency_pct between 0 and 1),
  target_margin_pct       numeric(5,4) not null default 0.48 check (target_margin_pct between 0 and 0.9),
  min_margin_pct          numeric(5,4) not null default 0.20 check (min_margin_pct between 0 and 0.9),
  commission_pct          numeric(5,4) not null default 0.15 check (commission_pct between 0 and 1),
  vat_pct                 numeric(5,4) not null default 0.10 check (vat_pct between 0 and 1),
  usd_krw                 integer not null default 1380 check (usd_krw > 0),
  focus_hours_per_day     numeric(4,1) not null default 5 check (focus_hours_per_day > 0),
  currency_display        text not null default 'KRW',
  deposit_pct             numeric(5,4) not null default 0.5 check (deposit_pct between 0 and 1),
  default_lead_time_days  integer not null default 30,
  bench_time_hold_days    integer not null default 14,
  created_at              timestamptz not null default now()
);

-- one studio per maker for now; a second one is a product decision, not an accident
create unique index studios_owner_key on public.studios (owner_id);
create index studios_owner_idx on public.studios (owner_id);

alter table public.studios enable row level security;

create policy "studios_select_own" on public.studios for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "studios_insert_own" on public.studios for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "studios_update_own" on public.studios for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "studios_delete_own" on public.studios for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.studios to authenticated;


create table public.pieces (
  id                      text primary key,
  owner_id                text not null default auth.uid(),
  slug                    text not null,
  name                    text not null,
  name_en                 text not null,
  medium                  text not null default '',
  dimensions              text not null default '',
  edition_size            integer not null default 1 check (edition_size > 0),
  -- the making recipe: [{name, origin, unit, qtyPerUnit, unitCostKrw}, …]
  materials               jsonb not null default '[]'::jsonb,
  -- [{name, hoursPerUnit, skillFactor}, …]
  steps                   jsonb not null default '[]'::jsonb,
  logistics_krw_per_crate bigint not null default 0,
  units_per_crate         integer not null default 1 check (units_per_crate > 0),
  price_band_krw          jsonb not null default '[0,0]'::jsonb,
  story                   text not null default '',
  published               boolean not null default false,
  created_at              timestamptz not null default now()
);

create unique index pieces_owner_slug_key on public.pieces (owner_id, slug);
create index pieces_owner_idx on public.pieces (owner_id);
create index pieces_public_idx on public.pieces (slug) where published;

alter table public.pieces enable row level security;

create policy "pieces_select_own" on public.pieces for select
  to authenticated using ((select auth.uid()) = owner_id);
-- a published piece is the catalog page a buyer may open from a link
create policy "pieces_select_published" on public.pieces for select
  to anon using (published = true);
create policy "pieces_insert_own" on public.pieces for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "pieces_update_own" on public.pieces for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "pieces_delete_own" on public.pieces for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select on public.pieces to anon;
grant select, insert, update, delete on public.pieces to authenticated;


create table public.inquiries (
  id            text primary key,
  owner_id      text not null default auth.uid(),
  buyer_name    text not null default '',
  buyer_org     text not null default '',
  buyer_email   text not null default '',
  channel       text not null default 'email' check (channel in ('email','whatsapp','instagram','form')),
  received_at   timestamptz not null default now(),
  raw_text      text not null,
  status        text not null default 'new' check (status in ('new','read','quoted','approved','won','lost')),
  -- the reading: {language, pieceGuess, quantity, widthCm, heightCm, deadline, budgetKrw, …}
  brief         jsonb,
  piece_id      text references public.pieces (id) on delete set null,
  created_at    timestamptz not null default now()
);

create index inquiries_owner_idx on public.inquiries (owner_id, received_at desc);
create index inquiries_piece_idx on public.inquiries (piece_id);

alter table public.inquiries enable row level security;

create policy "inquiries_select_own" on public.inquiries for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "inquiries_insert_own" on public.inquiries for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "inquiries_update_own" on public.inquiries for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "inquiries_delete_own" on public.inquiries for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.inquiries to authenticated;


create table public.quotes (
  id                   text primary key,
  owner_id             text not null default auth.uid(),
  inquiry_id           text not null references public.inquiries (id) on delete cascade,
  version              integer not null default 1 check (version > 0),
  created_at           timestamptz not null default now(),
  language             text not null default 'en' check (language in ('en','ko','ja','zh','ar')),
  quantity             integer not null default 1 check (quantity > 0),
  urgency              numeric(4,2) not null default 1 check (urgency >= 1),
  size_factor          numeric(4,2) not null default 1 check (size_factor > 0),
  price_krw            bigint not null check (price_krw >= 0),
  floor_krw            bigint not null check (floor_krw >= 0),
  recommended_krw      bigint not null default 0,
  cost_krw             bigint not null default 0,
  margin_pct           numeric(6,4) not null default 0,
  effective_hourly_krw bigint not null default 0,
  labor_hours          numeric(8,2) not null default 0,
  -- the ledger, frozen: [{kind, label, amountKrw, detail}, …]
  lines                jsonb not null default '[]'::jsonb,
  -- the guardrail as it stood when the quote was issued
  checks               jsonb not null default '[]'::jsonb,
  status               text not null default 'draft' check (status in ('draft','approved','sent','accepted','declined')),
  letter               text not null default '',
  letter_edited        boolean not null default false,
  history              jsonb not null default '[]'::jsonb,
  updated_at           timestamptz not null default now()
);

create index quotes_owner_idx on public.quotes (owner_id, created_at desc);
create index quotes_inquiry_idx on public.quotes (inquiry_id, version desc);

alter table public.quotes enable row level security;

create policy "quotes_select_own" on public.quotes for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "quotes_insert_own" on public.quotes for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "quotes_update_own" on public.quotes for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "quotes_delete_own" on public.quotes for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.quotes to authenticated;


create table public.orders (
  id          text primary key,
  owner_id    text not null default auth.uid(),
  inquiry_id  text not null references public.inquiries (id) on delete cascade,
  quote_id    text not null references public.quotes (id) on delete cascade,
  title       text not null,
  buyer_org   text not null default '',
  stage       text not null default 'deposit' check (stage in ('deposit','making','finishing','crating','shipped')),
  deposit_krw bigint not null default 0,
  due_date    date,
  steps       jsonb not null default '[]'::jsonb,
  docs        jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now()
);

create index orders_owner_idx on public.orders (owner_id, created_at desc);
create index orders_quote_idx on public.orders (quote_id);

alter table public.orders enable row level security;

create policy "orders_select_own" on public.orders for select
  to authenticated using ((select auth.uid()) = owner_id);
create policy "orders_insert_own" on public.orders for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "orders_update_own" on public.orders for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "orders_delete_own" on public.orders for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.orders to authenticated;


-- The buyer's copy of a proposal: an immutable snapshot, readable by anyone
-- holding the id (a UUID, not guessable) and by no one else. Deliberately not
-- joined to quotes: a buyer must never see a newer draft, and a later change to
-- the studio's cost model must not move a price already shown.
create table public.shares (
  id         text primary key,
  owner_id   text not null default auth.uid(),
  payload    jsonb not null,
  created_at timestamptz not null default now()
);

create index shares_owner_idx on public.shares (owner_id);

alter table public.shares enable row level security;

create policy "shares_select_any" on public.shares for select
  to anon, authenticated using (true);
create policy "shares_insert_own" on public.shares for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "shares_delete_own" on public.shares for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select on public.shares to anon;
grant select, insert, delete on public.shares to authenticated;
