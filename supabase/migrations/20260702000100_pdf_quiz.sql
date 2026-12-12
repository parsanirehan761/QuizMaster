create table if not exists public.qm_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  file_name text not null,
  file_size bigint not null check (file_size > 0),
  page_count integer not null check (page_count > 0 and page_count <= 120),
  storage_path text not null unique,
  page_text jsonb not null default '[]'::jsonb,
  ocr_required integer not null default 0 check (ocr_required >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.qm_quizzes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  document_id uuid not null references public.qm_documents (id) on delete cascade,
  title text not null,
  page_start integer not null check (page_start > 0),
  page_end integer not null check (page_end >= page_start),
  difficulty text not null check (difficulty in ('Easy', 'Medium', 'Hard')),
  language text not null check (language in ('English', 'Hindi', 'Gujarati')),
  questions jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.qm_quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.qm_quizzes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  answers jsonb not null,
  correct_count integer not null check (correct_count >= 0),
  total_count integer not null check (total_count > 0 and correct_count <= total_count),
  percentage integer not null check (percentage between 0 and 100),
  created_at timestamptz not null default now()
);

create index if not exists qm_documents_owner_created_idx
  on public.qm_documents (user_id, created_at desc);
create index if not exists qm_quizzes_owner_created_idx
  on public.qm_quizzes (user_id, created_at desc);
create index if not exists qm_quizzes_document_idx
  on public.qm_quizzes (document_id);
create index if not exists qm_attempts_owner_quiz_created_idx
  on public.qm_quiz_attempts (user_id, quiz_id, created_at desc);

alter table public.qm_documents enable row level security;
alter table public.qm_quizzes enable row level security;
alter table public.qm_quiz_attempts enable row level security;

drop policy if exists "Users can read their own PDFs" on public.qm_documents;
create policy "Users can read their own PDFs"
  on public.qm_documents for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users can insert their own PDFs" on public.qm_documents;
create policy "Users can insert their own PDFs"
  on public.qm_documents for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can update their own PDFs" on public.qm_documents;
create policy "Users can update their own PDFs"
  on public.qm_documents for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Users can delete their own PDFs" on public.qm_documents;
create policy "Users can delete their own PDFs"
  on public.qm_documents for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users can read their own generated quizzes" on public.qm_quizzes;
create policy "Users can read their own generated quizzes"
  on public.qm_quizzes for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users can add quizzes to their own PDFs" on public.qm_quizzes;
create policy "Users can add quizzes to their own PDFs"
  on public.qm_quizzes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.qm_documents d
      where d.id = document_id and d.user_id = (select auth.uid())
    )
  );

drop policy if exists "Users can delete their own generated quizzes" on public.qm_quizzes;
create policy "Users can delete their own generated quizzes"
  on public.qm_quizzes for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users can read their own quiz attempts" on public.qm_quiz_attempts;
create policy "Users can read their own quiz attempts"
  on public.qm_quiz_attempts for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Users can add attempts to their own quizzes" on public.qm_quiz_attempts;
create policy "Users can add attempts to their own quizzes"
  on public.qm_quiz_attempts for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.qm_quizzes q
      where q.id = quiz_id and q.user_id = (select auth.uid())
    )
  );

grant select, insert, update, delete on public.qm_documents to authenticated;
grant select, insert, delete on public.qm_quizzes to authenticated;
grant select, insert on public.qm_quiz_attempts to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('qm-private-pdfs', 'qm-private-pdfs', false, 20971520, array['application/pdf'])
on conflict (id) do update set
  public = false,
  file_size_limit = 20971520,
  allowed_mime_types = array['application/pdf'];

drop policy if exists "Users can read their own stored PDFs" on storage.objects;
create policy "Users can read their own stored PDFs"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'qm-private-pdfs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can add their own stored PDFs" on storage.objects;
create policy "Users can add their own stored PDFs"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'qm-private-pdfs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can delete their own stored PDFs" on storage.objects;
create policy "Users can delete their own stored PDFs"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'qm-private-pdfs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
