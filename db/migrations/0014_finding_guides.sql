-- 0014 · Finding guides (5 Dec 2026).
-- Notebook notes can now be tagged "Their taste" (colors, textures, patterns, motifs, metals, smells)
-- and "Sizes and fit". Both stay private to the person who wrote them, like every note.
alter table public.concierge_notes drop constraint if exists concierge_notes_tag_check;
alter table public.concierge_notes add constraint concierge_notes_tag_check
  check (tag in ('likes','dislikes','needs','running_low','wishes','stress','taste','fit'));
