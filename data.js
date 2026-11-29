// ROYA EDU data layer. كل المحتوى هنا يُقرأ منه الموقع؛ لا شيء مثبت في الواجهة.
window.ROYA_DATA = {
  settings: {
    brand: "ROYA EDU", brandAr: "رؤى التعليمية", tagline: "Resources · Presentations · Professional Teacher Files",
    heroTitle: "رؤى التعليمية... موارد تصنع فرقاً في يومك الدراسي",
    heroText: "ملفات تربوية احترافية وعروض تعليمية مصممة لتساعدك على تنظيم عملك وتطوير تجربتك التعليمية.",
    currency: "ر.س",
    paymentEnabled: false,
    tiktok: "https://www.tiktok.com/@manarat.alibdaa",
    sections: { bestSellers: true, newProducts: true, bundles: true }
  },
  categories: [
    ["performance-files","ملفات الأداء الوظيفي","clipboard"],["professional-portfolios","ملفات الإنجاز المهني","folder"],
    ["teacher-records","سجلات المعلمين","book"],["lesson-planning","ملفات التحضير","pencil"],
    ["remedial-plans","الخطط العلاجية","heal"],["enrichment-plans","الخطط الإثرائية","sprout"],
    ["assessment-files","ملفات الاختبارات","check"],["student-results","تحليل نتائج الطلاب","chart"],
    ["student-tracking","متابعة الطلاب","users"],["homework-tracking","متابعة الواجبات","list"],
    ["attendance-files","الحضور والغياب","calendar"],["classroom-management","إدارة الصف","school"],
    ["parent-communication","التواصل مع أولياء الأمور","chat"],["student-guidance","الإرشاد الطلابي","compass"],
    ["school-activities","النشاط المدرسي","masks"],["school-committees","اللجان المدرسية","handshake"],
    ["excellence-files","ملفات التميز","award"],["teaching-learning","ملفات التعليم والتعلم","grad"],
    ["evidence-files","ملفات الشواهد والتوثيق","clip"],["miscellaneous-files","ملفات متنوعة","grid"]
  ].map((c,i)=>({id:i+1,slug:c[0],name:c[1],icon:c[2],order:i+1,active:true,description:"",parent:null})),
  grades: [
    ["grade-1","الصف الأول الابتدائي"],["grade-2","الصف الثاني الابتدائي"],["grade-3","الصف الثالث الابتدائي"],
    ["grade-4","الصف الرابع الابتدائي"],["grade-5","الصف الخامس الابتدائي"],["grade-6","الصف السادس الابتدائي"]
  ].map((g,i)=>({id:i+1,slug:g[0],name:g[1],order:i+1,active:true})),
  subjects: [
    ["quran","القرآن الكريم"],["islamic","الدراسات الإسلامية"],["arabic","اللغة العربية"],["math","الرياضيات"],
    ["science","العلوم"],["social","الدراسات الاجتماعية"],["english","اللغة الإنجليزية"],["other","مواد أخرى"]
  ].map((s,i)=>({id:i+1,slug:s[0],name:s[1],order:i+1,active:true})),
  // المنتجات: فقط ما هو حقيقي من محتوى منارة الإبداع. بلا أسعار ولا ملفات حتى يحددها صاحب المتجر.
  // status: published | coming_soon | draft | archived. المنتج لا يُباع إلا إذا كان published وله سعر.
  products: [
    {slug:"lughti-grade3-shukran-ya-jari",title:"درس «شكرًا يا جاري» – لغتي للصف الثالث",type:"presentation",grade:"grade-3",subject:"arabic",unit:null,lesson:"شكرًا يا جاري",
     description:"درس مصوّر بأسلوب القصة المرسومة لمادة لغتي، الصف الثالث الابتدائي. المحتوى منشور حالياً كمقطع على حساب منارة الإبداع، وحزمة العرض التقديمي القابلة للتحميل قيد الإعداد.",
     fileType:"PPTX",editable:true,price:null,oldPrice:null,status:"coming_soon",publishedAt:null,keywords:["لغتي","الصف الثالث","قصة"],category:null},
    {slug:"lughti-grade3-min-maalem-biladi",title:"درس «من معالم بلادي» – لغتي للصف الثالث",type:"presentation",grade:"grade-3",subject:"arabic",unit:null,lesson:"من معالم بلادي",
     description:"درس مصوّر لمادة لغتي، الصف الثالث الابتدائي. الحزمة القابلة للتحميل قيد الإعداد.",
     fileType:"PPTX",editable:true,price:null,oldPrice:null,status:"coming_soon",publishedAt:null,keywords:["لغتي","الصف الثالث","معالم"],category:null},
    {slug:"lughti-grade3-al-eethar",title:"درس «الإيثار» – لغتي للصف الثالث",type:"presentation",grade:"grade-3",subject:"arabic",unit:null,lesson:"الإيثار",
     description:"درس مصوّر لمادة لغتي، الصف الثالث الابتدائي. الحزمة القابلة للتحميل قيد الإعداد.",
     fileType:"PPTX",editable:true,price:null,oldPrice:null,status:"coming_soon",publishedAt:null,keywords:["لغتي","الصف الثالث","الإيثار"],category:null},
    {slug:"lughti-grade3-mobile-phone",title:"درس «الهاتف المحمول» – لغتي للصف الثالث",type:"presentation",grade:"grade-3",subject:"arabic",unit:null,lesson:"الهاتف المحمول",
     description:"درس مصوّر لمادة لغتي، الصف الثالث الابتدائي. الحزمة القابلة للتحميل قيد الإعداد.",
     fileType:"PPTX",editable:true,price:null,oldPrice:null,status:"coming_soon",publishedAt:null,keywords:["لغتي","الصف الثالث","الهاتف"],category:null},
    {slug:"science-grade5-food-chain",title:"درس السلسلة الغذائية – العلوم للصف الخامس",type:"presentation",grade:"grade-5",subject:"science",unit:null,lesson:"السلسلة الغذائية",
     description:"مقطع تعليمي منشور على حساب منارة الإبداع. العرض التقديمي القابل للتحميل قيد الإعداد.",
     fileType:"PPTX",editable:true,price:null,oldPrice:null,status:"coming_soon",publishedAt:null,keywords:["علوم","الصف الخامس","السلسلة الغذائية"],category:null}
  ],
  bundles: []
};
