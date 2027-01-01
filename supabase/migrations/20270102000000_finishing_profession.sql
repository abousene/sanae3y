-- مهنة «التشطيبات والديكور» وتخصصاتها
insert into public.professions (slug, name_ar, icon, sort_order) values ('finishing', 'التشطيبات والديكور', '🏠', 0);

insert into public.profession_subcategories (profession_id, slug, name_ar, sort_order)
select p.id, p.slug || '-' || s.ord, s.name_ar, s.ord
from public.professions p,
  unnest(array['تشطيب شقق كامل','ديكورات داخلية','تجديد وترميم','تصميم ديكور']) with ordinality s(name_ar, ord)
where p.slug = 'finishing';
