-- 수학박사 master 3.0 : 학급 학습 기록 (Supabase SQL Editor 에서 한 번 실행)
-- 표는 공개되지 않는 app 스키마에 있고, 브라우저는 아래 public 함수 6개만 부를 수 있어요.
-- 저장하는 것: 학급, 번호, 푼 때, 학년, 성취기준, 맞음/틀림, 실수 종류. 이름·손글씨·목소리·설명 글은 저장하지 않아요.
create extension if not exists pgcrypto with schema extensions;
create schema if not exists app;
revoke all on schema app from public, anon, authenticated;
alter default privileges in schema app revoke execute on functions from public;

create table if not exists app.classes (
  id bigint generated always as identity primary key,
  name text not null check (char_length(name) between 1 and 30),
  code text not null unique, key_hash bytea not null,
  size int not null default 30 check (size between 1 and 60), created_at timestamptz not null default now());
create table if not exists app.students (
  id bigint generated always as identity primary key,
  class_id bigint not null references app.classes on delete cascade,
  no int not null check (no between 1 and 60), pin_hash text, fails int not null default 0, locked_until timestamptz,
  unique (class_id, no));
create table if not exists app.sessions (
  token_hash bytea primary key, student_id bigint not null references app.students on delete cascade,
  created_at timestamptz not null default now());
create index if not exists sessions_student on app.sessions (student_id);
create table if not exists app.attempts (
  student_id bigint not null references app.students on delete cascade, uid uuid not null,
  at timestamptz not null, grade int not null check (grade between 1 and 6), ok boolean not null,
  std text[] not null default '{}', miss text[] not null default '{}', primary key (student_id, uid));
create index if not exists attempts_time on app.attempts (student_id, at desc);
alter table app.classes enable row level security; alter table app.students enable row level security;
alter table app.sessions enable row level security; alter table app.attempts enable row level security;
revoke all on all tables in schema app from public, anon, authenticated;

create or replace function app.h(t text) returns bytea language sql immutable set search_path = '' as $$ select sha256(convert_to(t, 'UTF8')) $$;
create or replace function app.rnd(n int) returns text language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + get_byte(extensions.gen_random_bytes(1), 0) % 31, 1), '') from generate_series(1, n) $$;

-- 학급 만들기: 선생님이 SQL Editor 에서만 실행해요. 선생님 열쇠는 이때 한 번만 보여요.
create or replace function app.new_class(p_name text, p_size int) returns table (학급코드 text, 선생님열쇠 text)
language plpgsql set search_path = '' as $$
declare c text := app.rnd(8); k text := app.rnd(20); i bigint;
begin
  insert into app.classes (name, code, key_hash, size) values (p_name, c, app.h(k), p_size) returning id into i;
  insert into app.students (class_id, no) select i, g from generate_series(1, p_size) g;
  return query select c, k;
end $$;

create or replace function app.join_class(p_code text, p_no int, p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare s app.students; c app.classes; t text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then return '{"error":"pin_format"}'; end if;
  select * into c from app.classes where code = upper(btrim(p_code));
  if not found then return '{"error":"no_class"}'; end if;
  select * into s from app.students where class_id = c.id and no = p_no for update;
  if not found then return '{"error":"no_student"}'; end if;
  if s.locked_until > now() then return '{"error":"locked"}'; end if;
  if s.pin_hash is null then update app.students set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf', 8)), fails = 0, locked_until = null where id = s.id;
  elsif extensions.crypt(p_pin, s.pin_hash) <> s.pin_hash then
    update app.students set fails = case when fails >= 4 then 0 else fails + 1 end, locked_until = case when fails >= 4 then now() + interval '10 minutes' end where id = s.id;
    return '{"error":"bad_pin"}';
  else update app.students set fails = 0, locked_until = null where id = s.id; end if;
  delete from app.sessions where student_id = s.id and token_hash not in (select token_hash from app.sessions where student_id = s.id order by created_at desc limit 4);
  insert into app.sessions (token_hash, student_id) values (app.h(t), s.id);
  return jsonb_build_object('token', t, 'class', c.name, 'no', s.no);
end $$;

create or replace function app.push(p_token text, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare sid bigint; n int; today int;
begin
  select student_id into sid from app.sessions where token_hash = app.h(p_token) and created_at > now() - interval '180 days';
  if not found then return '{"error":"no_session"}'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) > 50 or pg_column_size(p_items) > 60000 then return '{"error":"bad_items"}'; end if;
  perform 1 from app.students where id = sid for update;
  select count(*) into today from app.attempts where student_id = sid and at > now() - interval '1 day';
  if today + jsonb_array_length(p_items) > 600 then return '{"error":"too_many"}'; end if;
  insert into app.attempts (student_id, uid, at, grade, ok, std, miss)
  select sid, x.uid, least(now(), greatest(now() - interval '30 days', to_timestamp(x.t / 1000.0))), x.grade, x.ok,
    array(select left(v, 12) from unnest(x.std) v where v is not null limit 6), array(select left(v, 40) from unnest(x.miss) v where v is not null limit 6)
  from jsonb_to_recordset(p_items) as x(uid uuid, t double precision, grade int, ok boolean, std text[], miss text[])
  where x.uid is not null and x.t is not null and x.grade between 1 and 6 and x.ok is not null
  on conflict do nothing;
  get diagnostics n = row_count; return jsonb_build_object('saved', n);
exception when data_exception then return '{"error":"bad_items"}';
end $$;

create or replace function app.class_of(p_code text, p_key text) returns bigint language sql stable set search_path = '' as $$
  select id from app.classes where code = upper(btrim(p_code)) and key_hash = app.h(upper(btrim(p_key))) $$;

create or replace function app.report(p_code text, p_key text, p_days int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c bigint := app.class_of(p_code, p_key); f timestamptz := now() - make_interval(days => least(greatest(coalesce(p_days, 30), 1), 400));
begin
  if c is null then return '{"error":"bad_key"}'; end if;
  return (with a as (select s.no, x.* from app.attempts x join app.students s on s.id = x.student_id where s.class_id = c and x.at >= f)
    select jsonb_build_object('name', (select name from app.classes where id = c),
      'students', (select jsonb_agg(jsonb_build_object('no', s.no, 'joined', s.pin_hash is not null, 'n', coalesce(t.n, 0), 'ok', coalesce(t.k, 0), 'last', t.l,
          'miss', coalesce((select jsonb_agg(jsonb_build_array(m, q) order by q desc, m) from (select m, count(*) q from a, unnest(a.miss) m where a.no = s.no group by m order by q desc, m limit 3) z), '[]')) order by s.no)
        from app.students s left join (select no, count(*) n, count(*) filter (where ok) k, max(at) l from a group by no) t using (no) where s.class_id = c),
      'std', coalesce((select jsonb_agg(jsonb_build_array(v, n, k) order by v) from (select v, count(*) n, count(*) filter (where a.ok) k from a, unnest(a.std) v group by v) z), '[]'),
      'miss', coalesce((select jsonb_agg(jsonb_build_array(m, n, w) order by n desc, m) from (select m, count(*) n, count(distinct a.no) w from a, unnest(a.miss) m group by m order by n desc, m limit 10) z), '[]')));
end $$;

create or replace function app.reset_pin(p_code text, p_key text, p_no int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c bigint := app.class_of(p_code, p_key); i bigint;
begin
  if c is null then return '{"error":"bad_key"}'; end if;
  update app.students set pin_hash = null, fails = 0, locked_until = null where class_id = c and no = p_no returning id into i;
  delete from app.sessions where student_id = i; return jsonb_build_object('done', i is not null);
end $$;

-- p_no 가 비어 있으면 학급 전체 기록을, 있으면 그 번호의 기록을 지워요.
create or replace function app.clear_records(p_code text, p_key text, p_no int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c bigint := app.class_of(p_code, p_key); n int;
begin
  if c is null then return '{"error":"bad_key"}'; end if;
  delete from app.attempts where student_id in (select id from app.students where class_id = c and (p_no is null or no = p_no));
  get diagnostics n = row_count; return jsonb_build_object('deleted', n);
end $$;

create or replace function app.leave_class(p_token text) returns jsonb language sql security definer set search_path = '' as $$
  with d as (delete from app.sessions where token_hash = app.h(p_token) returning 1) select jsonb_build_object('done', exists (select 1 from d)) $$;

-- 브라우저가 부르는 입구
create or replace function public.md_join(p_code text, p_no int, p_pin text) returns jsonb language sql set search_path = '' as $$ select app.join_class(p_code, p_no, p_pin) $$;
create or replace function public.md_push(p_token text, p_items jsonb) returns jsonb language sql set search_path = '' as $$ select app.push(p_token, p_items) $$;
create or replace function public.md_leave(p_token text) returns jsonb language sql set search_path = '' as $$ select app.leave_class(p_token) $$;
create or replace function public.md_report(p_code text, p_key text, p_days int) returns jsonb language sql set search_path = '' as $$ select app.report(p_code, p_key, p_days) $$;
create or replace function public.md_reset_pin(p_code text, p_key text, p_no int) returns jsonb language sql set search_path = '' as $$ select app.reset_pin(p_code, p_key, p_no) $$;
create or replace function public.md_clear(p_code text, p_key text, p_no int) returns jsonb language sql set search_path = '' as $$ select app.clear_records(p_code, p_key, p_no) $$;

revoke execute on all functions in schema app from public, anon, authenticated;
grant usage on schema app to anon;
grant execute on function app.join_class(text, int, text), app.push(text, jsonb), app.leave_class(text), app.report(text, text, int), app.reset_pin(text, text, int), app.clear_records(text, text, int) to anon;
revoke execute on function public.md_join(text, int, text), public.md_push(text, jsonb), public.md_leave(text), public.md_report(text, text, int), public.md_reset_pin(text, text, int), public.md_clear(text, text, int) from public, authenticated;
grant execute on function public.md_join(text, int, text), public.md_push(text, jsonb), public.md_leave(text), public.md_report(text, text, int), public.md_reset_pin(text, text, int), public.md_clear(text, text, int) to anon;
notify pgrst, 'reload schema';
