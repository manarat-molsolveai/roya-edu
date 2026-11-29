-- Migration 04: seed taxonomy and real Manarat content only. No prices, no files, no sales.
insert into public.categories (slug, name_ar, name_en, sort_order, icon) values
 ('performance-files','ملفات الأداء الوظيفي','Performance Files',1,'clipboard'),
 ('professional-portfolios','ملفات الإنجاز المهني','Professional Portfolios',2,'folder'),
 ('teacher-records','سجلات المعلمين','Teacher Records',3,'book'),
 ('lesson-planning','ملفات التحضير','Lesson Planning',4,'pencil'),
 ('remedial-plans','الخطط العلاجية','Remedial Plans',5,'heal'),
 ('enrichment-plans','الخطط الإثرائية','Enrichment Plans',6,'sprout'),
 ('assessment-files','ملفات الاختبارات','Assessment Files',7,'check'),
 ('student-results','تحليل نتائج الطلاب','Student Results',8,'chart'),
 ('student-tracking','متابعة الطلاب','Student Tracking',9,'users'),
 ('homework-tracking','متابعة الواجبات','Homework Tracking',10,'list'),
 ('attendance-files','الحضور والغياب','Attendance Files',11,'calendar'),
 ('classroom-management','إدارة الصف','Classroom Management',12,'school'),
 ('parent-communication','التواصل مع أولياء الأمور','Parent Communication',13,'chat'),
 ('student-guidance','الإرشاد الطلابي','Student Guidance',14,'compass'),
 ('school-activities','النشاط المدرسي','School Activities',15,'masks'),
 ('school-committees','اللجان المدرسية','School Committees',16,'handshake'),
 ('excellence-files','ملفات التميز','Professional Excellence',17,'award'),
 ('teaching-learning','ملفات التعليم والتعلم','Teaching and Learning',18,'grad'),
 ('evidence-files','ملفات الشواهد والتوثيق','Evidence and Documentation',19,'clip'),
 ('miscellaneous-files','ملفات متنوعة','Miscellaneous Teacher Files',20,'grid');
insert into public.grades (slug, name_ar, sort_order) values
 ('grade-1','الصف الأول الابتدائي',1),('grade-2','الصف الثاني الابتدائي',2),('grade-3','الصف الثالث الابتدائي',3),
 ('grade-4','الصف الرابع الابتدائي',4),('grade-5','الصف الخامس الابتدائي',5),('grade-6','الصف السادس الابتدائي',6);
insert into public.subjects (slug, name_ar, sort_order) values
 ('quran','القرآن الكريم',1),('islamic','الدراسات الإسلامية',2),('arabic','اللغة العربية',3),('math','الرياضيات',4),
 ('science','العلوم',5),('social','الدراسات الاجتماعية',6),('english','اللغة الإنجليزية',7),('other','مواد أخرى',8);
insert into public.lessons (grade_id, subject_id, slug, name_ar, sort_order)
select g.id, s.id, v.slug, v.name, v.ord from (values
 ('grade-3','arabic','shukran-ya-jari','شكرًا يا جاري',1),('grade-3','arabic','min-maalem-biladi','من معالم بلادي',2),
 ('grade-3','arabic','al-eethar','الإيثار',3),('grade-3','arabic','mobile-phone','الهاتف المحمول',4),
 ('grade-5','science','food-chain','السلسلة الغذائية',1)) v(g, s, slug, name, ord)
join public.grades g on g.slug = v.g join public.subjects s on s.slug = v.s;
insert into public.products (slug, name_ar, short_description, description, product_type, grade_id, subject_id, lesson_id, file_type, is_editable, keywords, status)
select s.slug || '-' || g.slug || '-' || l.slug, 'درس «' || l.name_ar || '» - ' || case when s.slug = 'arabic' then 'لغتي' else s.name_ar end || ' ' || g.name_ar,
  'عرض تقديمي قيد الإعداد',
  'درس مصوّر منشور حالياً كمقطع على حساب منارة الإبداع. العرض التقديمي القابل للتحميل قيد الإعداد ولم يُنشر للبيع بعد.',
  'presentation', g.id, s.id, l.id, 'PPTX', true, array[s.name_ar, g.name_ar, l.name_ar], 'coming_soon'
from public.lessons l join public.grades g on g.id = l.grade_id join public.subjects s on s.id = l.subject_id;
insert into public.site_settings (key, value) values
 ('brand', '{"name_ar":"رؤى التعليمية","name_en":"ROYA EDU","tagline":"Resources · Presentations · Professional Teacher Files"}'),
 ('hero', '{"title":"رؤى التعليمية... موارد تصنع فرقاً في يومك الدراسي","text":"ملفات تربوية احترافية وعروض تعليمية مصممة لتساعدك على تنظيم عملك وتطوير تجربتك التعليمية."}'),
 ('contact', '{"tiktok":"https://www.tiktok.com/@manarat.alibdaa","email":"","whatsapp":""}'),
 ('payments', '{"mode":"manual","note":"الدفع الإلكتروني غير مفعّل. يتم تأكيد الطلبات يدوياً من الإدارة بعد استلام الدفع."}'),
 ('downloads', '{"default_limit":null,"link_minutes":2}'),
 ('sections', '{"best_sellers":true,"new":true,"bundles":true}'),
 ('policies', '{"privacy":"مسودة سياسة الخصوصية. تُستكمل من الإدارة قبل الإطلاق.","terms":"مسودة شروط الاستخدام. تُستكمل من الإدارة قبل الإطلاق.","digital":"مسودة سياسة المنتجات الرقمية. تُستكمل من الإدارة قبل الإطلاق.","payment":"الدفع الإلكتروني غير مفعّل حالياً."}');
