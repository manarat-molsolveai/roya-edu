(function(){
const D=window.ROYA_DATA,S=D.settings,$=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))||[]}catch(e){return[]}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const grade=s=>D.grades.find(g=>g.slug===s),subj=s=>D.subjects.find(g=>g.slug===s),cat=s=>D.categories.find(c=>c.slug===s);
const sellable=p=>p.status==="published"&&p.price!=null;
const money=n=>n.toLocaleString("ar-SA")+" "+S.currency;
const normal=t=>String(t||"").toLowerCase().replace(/[\u064B-\u0652\u0640]/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه");
const visible=p=>p.status!=="draft"&&p.status!=="archived";
const NAV=[["#/","الرئيسية"],["#/teacher-files","ملفات المعلمين"],["#/presentations","العروض التقديمية"],["#/bundles","الباقات"],["#/new","جديدنا"],["#/best-sellers","الأكثر مبيعاً"]];
function layout(inner,route){
 const cart=ls.get("cart").length,wl=ls.get("wish").length;
 return `<header class="top"><div class="wrap bar">
 <button class="ib burger" id="bg" aria-label="القائمة">☰</button>
 <a class="logo" href="#/"><img src="logo.svg" alt=""><span><b>ROYA EDU</b><small>${esc(S.brandAr)}</small></span></a>
 <nav class="main">${NAV.map(n=>`<a href="${n[0]}" class="${route===n[0]?'on':''}">${n[1]}</a>`).join("")}</nav><span class="sp"></span>
 <a class="ib" href="#/search" aria-label="بحث">🔍</a>
 <a class="ib" href="#/wishlist" aria-label="المفضلة">♡${wl?`<span class="n">${wl}</span>`:""}</a>
 <a class="ib" href="#/cart" aria-label="السلة">🛒${cart?`<span class="n">${cart}</span>`:""}</a>
 <a class="btn sm" href="#/login">دخول</a></div>
 <div class="drawer" id="dr">${NAV.map(n=>`<a href="${n[0]}">${n[1]}</a>`).join("")}</div></header>
 <main>${inner}</main>
 <footer><div class="wrap"><div class="fg">
 <div><h4>ROYA EDU · رؤى التعليمية</h4><p>متجر عربي للملفات التربوية والعروض التقديمية للمعلمين والمعلمات في المرحلة الابتدائية.</p></div>
 <div><h4>الأقسام</h4><a href="#/teacher-files">ملفات المعلمين</a><a href="#/presentations">العروض التقديمية</a><a href="#/bundles">الباقات</a></div>
 <div><h4>المساعدة</h4><a href="#/faq">الأسئلة الشائعة</a><a href="#/contact">التواصل</a><a href="#/about">من نحن</a></div>
 <div><h4>السياسات</h4><a href="#/privacy">الخصوصية</a><a href="#/terms">شروط الاستخدام</a><a href="#/digital-policy">المنتجات الرقمية</a><a href="#/payment-policy">الدفع</a></div></div>
 <div class="cp">© ROYA EDU. جميع الحقوق محفوظة. الدفع الإلكتروني غير مفعّل حالياً.</div></div></footer>`;
}
const empty=(t,d)=>`<div class="empty"><b>${t}</b>${d||""}</div>`;
function pcard(p){
 const g=grade(p.grade),s=subj(p.subject),soon=p.status==="coming_soon";
 return `<a class="card pc" href="#/product/${p.slug}"><div class="cover"><div><b>${esc(p.lesson||p.title)}</b><small>${esc([s&&s.name,g&&g.name].filter(Boolean).join(" · "))}</small></div></div>
 <h3 style="font-size:15px;margin:0">${esc(p.title)}</h3>
 <div>${soon?'<span class="tag soon">قريباً</span>':'<span class="tag ok">متاح</span>'} <span class="tag">${esc(p.fileType)}</span></div>
 <div class="price">${p.price!=null?money(p.price)+(p.oldPrice?`<s>${money(p.oldPrice)}</s>`:""):'<span style="font-weight:500;color:var(--muted);font-size:14px">السعر يُعلن عند النشر</span>'}</div></a>`;
}
const cards=l=>`<div class="grid">${l.join("")}</div>`;
function catCards(list){return cards(list.map(c=>`<a class="card" href="#/teacher-files/${c.slug}"><div class="ic">${c.icon}</div><h3>${esc(c.name)}</h3><p>${countP(p=>p.category===c.slug)?countP(p=>p.category===c.slug)+" منتج":"قريباً"}</p></a>`))}
const countP=f=>D.products.filter(p=>visible(p)&&f(p)).length;
const crumb=a=>`<div class="wrap crumb">${a.map(x=>x[0]?`<a href="${x[0]}">${x[1]}</a>`:x[1]).join(" / ")}</div>`;
const page=(t,body,cr)=>(cr?crumb(cr):"")+`<div class="wrap page"><h1>${t}</h1>${body}</div>`;
const prose=h=>`<div class="prose">${h}</div>`;
const P={};
P.home=()=>{
 const pub=D.products.filter(p=>visible(p)),sold=D.products.filter(p=>p.sold>0);
 return `<section class="hero"><div class="wrap in"><div><h1>رؤى التعليمية... <em>موارد تصنع فرقاً</em> في يومك الدراسي</h1><p>${esc(S.heroText)}</p>
 <div class="btns"><a class="btn" href="#/teacher-files">اكتشف ملفات المعلمين</a><a class="btn alt" href="#/presentations">تصفح العروض التقديمية</a></div></div>
 <div class="hv"><div class="row"><span>📋</span><span>ملفات المعلمين<small>20 قسماً قابلاً للتوسعة</small></span></div><div class="row"><span>🖥️</span><span>عروض تقديمية<small>من الصف الأول إلى السادس</small></span></div><div class="row"><span>📦</span><span>باقات<small>قريباً</small></span></div></div></div></section>
 <div class="wrap"><form class="search" data-search><input type="text" name="q" placeholder="ابحث عن ملف، سجل، عرض تقديمي، مادة أو درس..." aria-label="بحث"><button class="btn">بحث</button></form></div>
 <div class="wrap"><section class="blk"><div class="h2"><h2>ملفات المعلمين والمعلمات</h2><a href="#/teacher-files">عرض جميع الأقسام ←</a></div><p class="sub">ملفات مهنية وإدارية وتعليمية منظمة، تساعد على التوثيق والتخطيط والمتابعة.</p>${catCards(D.categories.filter(c=>c.active).slice(0,8))}</section>
 <section class="blk"><div class="h2"><h2>عروض تعليمية من الصف الأول إلى السادس</h2><a href="#/presentations">كل الصفوف ←</a></div><p class="sub">عروض تقديمية تربوية منظمة حسب الصف والمادة والوحدة والدرس.</p>
 ${cards(D.grades.filter(g=>g.active).map(g=>`<a class="card" href="#/presentations/${g.slug}"><div class="ic">🎓</div><h3>${esc(g.name)}</h3><p>${countP(p=>p.grade===g.slug)?countP(p=>p.grade===g.slug)+" عنصر":"قريباً"}</p></a>`))}</section>
 ${S.sections.bestSellers?`<section class="blk"><div class="h2"><h2>الأكثر مبيعاً</h2></div>${sold.length?cards(sold.map(pcard)):empty("لا توجد بيانات مبيعات بعد","تظهر هنا المنتجات بناءً على مبيعات فعلية فقط.")}</section>`:""}
 ${S.sections.newProducts?`<section class="blk"><div class="h2"><h2>قيد الإعداد</h2><a href="#/new">الكل ←</a></div><p class="sub">دروس منشورة كمقاطع على <a href="${S.tiktok}" target="_blank" rel="noopener" style="color:var(--indigo)">حساب منارة الإبداع</a>، وحزم العرض القابلة للتحميل قيد التجهيز.</p>${pub.length?cards(pub.slice(0,4).map(pcard)):empty("لا منتجات بعد")}</section>`:""}
 ${S.sections.bundles?`<section class="blk"><div class="h2"><h2>الباقات</h2><a href="#/bundles">الكل ←</a></div>${D.bundles.length?"":empty("الباقات قريباً","نجهز باقات تجمع الملفات والعروض بسعر موحد.")}</section>`:""}
 <section class="blk"><div class="h2"><h2>كيف يعمل المتجر؟</h2></div><div class="steps"><div class="step"><i>1</i><h3>اكتشف</h3><p>ابحث عن الملف أو العرض الذي تحتاجه.</p></div><div class="step"><i>2</i><h3>اشترِ</h3><p>أكمل طلبك عبر طريقة الدفع المتاحة عند التفعيل.</p></div><div class="step"><i>3</i><h3>حمّل</h3><p>احصل على مشترياتك من مكتبتك الرقمية.</p></div></div></section></div>`;
};
P.teacher=slug=>{
 if(!slug)return page("ملفات المعلمين والمعلمات",`<p class="sub">20 قسماً رئيسياً. الأقسام الفارغة تُعرض بلا محتوى وهمي.</p>`+catCards(D.categories.filter(c=>c.active)),[["#/","الرئيسية"],[0,"ملفات المعلمين"]]);
 const c=cat(slug);if(!c)return P.nf();const l=D.products.filter(p=>visible(p)&&p.category===slug);
 return page(esc(c.name),l.length?cards(l.map(pcard)):empty("لا توجد منتجات في هذا القسم بعد","نضيف الملفات تباعاً. يمكنك تصفح بقية الأقسام."),[["#/","الرئيسية"],["#/teacher-files","ملفات المعلمين"],[0,esc(c.name)]]);
};
P.pres=(g,s)=>{
 if(!g)return page("العروض التقديمية",`<p class="sub">اختر الصف ثم المادة.</p>`+cards(D.grades.filter(x=>x.active).map(x=>`<a class="card" href="#/presentations/${x.slug}"><div class="ic">🎓</div><h3>${esc(x.name)}</h3></a>`)),[["#/","الرئيسية"],[0,"العروض"]]);
 const G=grade(g);if(!G)return P.nf();
 if(!s)return page(esc(G.name),`<p class="sub">المواد</p>`+cards(D.subjects.filter(x=>x.active).map(x=>`<a class="card" href="#/presentations/${g}/${x.slug}"><h3>${esc(x.name)}</h3><p>${countP(p=>p.grade===g&&p.subject===x.slug)||"قريباً"}</p></a>`)),[["#/","الرئيسية"],["#/presentations","العروض"],[0,esc(G.name)]]);
 const Sb=subj(s);if(!Sb)return P.nf();const l=D.products.filter(p=>visible(p)&&p.grade===g&&p.subject===s);
 return page(`${esc(Sb.name)} · ${esc(G.name)}`,l.length?cards(l.map(pcard)):empty("لا توجد عروض في هذه المادة بعد"),[["#/","الرئيسية"],["#/presentations","العروض"],["#/presentations/"+g,esc(G.name)],[0,esc(Sb.name)]]);
};
P.product=slug=>{
 const p=D.products.find(x=>x.slug===slug&&visible(x));if(!p)return P.nf();
 const g=grade(p.grade),s=subj(p.subject),inW=ls.get("wish").includes(p.slug),can=sellable(p);
 return crumb([["#/","الرئيسية"],["#/presentations","العروض"],[0,esc(p.title)]])+`<div class="wrap page"><div class="pd"><div class="cover"><div><b>${esc(p.lesson||p.title)}</b><small>${esc([s&&s.name,g&&g.name].filter(Boolean).join(" · "))}</small></div></div>
 <div><span class="tag ${can?"ok":"soon"}">${can?"متاح":"قريباً"}</span><h1>${esc(p.title)}</h1><p>${esc(p.description)}</p>
 <div class="price">${can?money(p.price):"السعر يُعلن عند النشر"}</div>
 <div class="meta"><div><small>الصف</small>${esc(g?g.name:"-")}</div><div><small>المادة</small>${esc(s?s.name:"-")}</div><div><small>نوع الملف</small>${esc(p.fileType)}</div><div><small>قابل للتعديل</small>${p.editable?"نعم":"لا"}</div></div>
 <div class="btns">${can?`<button class="btn" data-add="${p.slug}">أضف إلى السلة</button>`:`<button class="btn" disabled>غير متاح للشراء بعد</button>`}<button class="btn alt" data-wish="${p.slug}">${inW?"♥ في المفضلة":"♡ المفضلة"}</button></div>
 ${can?"":`<div class="notice">هذا العرض لم يُنشر للبيع بعد: لا يوجد ملف مرفوع ولا سعر معتمد. تُفعَّل الإضافة إلى السلة تلقائياً عند نشره بسعر.</div>`}</div></div></div>`;
};
P.list=(t,sub,l,e)=>page(t,`<p class="sub">${sub}</p>`+(l.length?cards(l.map(pcard)):empty(e[0],e[1])),[["#/","الرئيسية"],[0,t]]);
P.search=q=>{
 const n=normal(q||"");let r=[];
 if(n){const hay=p=>normal([p.title,p.description,p.lesson,(p.keywords||[]).join(" "),(grade(p.grade)||{}).name,(subj(p.subject)||{}).name,(cat(p.category)||{}).name].join(" "));
  r=D.products.filter(p=>visible(p)&&n.split(/\s+/).every(w=>hay(p).includes(w)));}
 const cm=n?D.categories.filter(c=>normal(c.name).includes(n)):[];
 return page("البحث",`<form class="search" style="margin:0 0 22px" data-search><input type="text" name="q" value="${esc(q||"")}" placeholder="ابحث عن ملف، سجل، عرض تقديمي، مادة أو درس..." aria-label="بحث"><button class="btn">بحث</button></form>`+
 (!n?empty("اكتب كلمة للبحث","جرّب: لغتي، علوم، سجلات، تحضير."):
  (cm.length?`<h3>أقسام مطابقة</h3>`+catCards(cm):"")+
  (r.length?`<h3>المنتجات (${r.length})</h3>`+cards(r.map(pcard)):(cm.length?"":empty("لا نتائج لـ «"+esc(q)+"»","جرّب كلمة أخرى أو تصفح الأقسام."))))
 );
};
P.wish=()=>{const l=ls.get("wish").map(s=>D.products.find(p=>p.slug===s)).filter(Boolean);return page("المفضلة",l.length?cards(l.map(pcard))+`<p class="sub">المفضلة محفوظة على هذا الجهاز فقط حتى يتوفر الحساب.</p>`:empty("المفضلة فارغة","اضغط ♡ في صفحة أي منتج لحفظه هنا."),[["#/","الرئيسية"],[0,"المفضلة"]])};
P.cart=()=>{
 const l=ls.get("cart").map(s=>D.products.find(p=>p.slug===s)).filter(p=>p&&sellable(p));
 if(!l.length)return page("السلة",empty("السلة فارغة","المنتجات المنشورة بسعر فقط يمكن إضافتها."),[["#/","الرئيسية"],[0,"السلة"]]);
 const tot=l.reduce((a,p)=>a+p.price,0);
 return page("السلة",`<table class="t">${l.map(p=>`<tr><td>${esc(p.title)}</td><td>${money(p.price)}</td><td><button class="btn alt sm" data-rm="${p.slug}">إزالة</button></td></tr>`).join("")}<tr><th>الإجمالي</th><th>${money(tot)}</th><th></th></tr></table><p><a class="btn" href="#/checkout">متابعة</a></p>`,[["#/","الرئيسية"],[0,"السلة"]]);
};
P.checkout=()=>page("إتمام الطلب",`<div class="notice"><b>الدفع الإلكتروني غير مفعّل.</b> لا يتم سحب أي مبلغ من هذا الموقع. عند اعتماد طريقة الدفع سيُفعَّل الشراء والتحميل المحمي.</div>`+empty("لا يمكن إتمام شراء الآن","المتجر في مرحلة التجهيز."),[["#/","الرئيسية"],["#/cart","السلة"],[0,"إتمام الطلب"]]);
P.login=()=>page("الحساب",empty("حسابات العملاء قيد التطوير","تسجيل الدخول والمكتبة الرقمية تُضاف في المرحلة التالية، وتحتاج خادماً وقاعدة بيانات."),[["#/","الرئيسية"],[0,"الحساب"]]);
P.about=()=>page("من نحن",prose(`<p>رؤى التعليمية متجر عربي للملفات التربوية والعروض التقديمية للمعلمين والمعلمات في المرحلة الابتدائية. المحتوى مبني على أعمال <a href="${S.tiktok}" target="_blank" rel="noopener" style="color:var(--indigo)">منارة الإبداع</a>.</p>`));
P.contact=()=>page("التواصل",prose(`<p>للتواصل في هذه المرحلة تابعنا على <a href="${S.tiktok}" target="_blank" rel="noopener" style="color:var(--indigo)">تيك توك: @manarat.alibdaa</a>.</p><p>سيُضاف نموذج تواصل وبريد دعم عند اعتمادهما.</p>`));
P.faq=()=>page("الأسئلة الشائعة",[["هل يمكنني الشراء الآن؟","لا. الدفع الإلكتروني غير مفعّل بعد، والمنتجات قيد الإعداد."],["ماذا أستلم بعد الشراء؟","ملفاً رقمياً (مثل PPTX أو PDF) من مكتبتك الرقمية عند تفعيل الحسابات."],["هل الملفات قابلة للتعديل؟","تُوضح صفحة كل منتج ما إذا كان قابلاً للتعديل."],["هل المتجر يرتبط بجهة رسمية؟","لا. هذا متجر مستقل لمحتوى تعليمي."]].map(x=>`<details><summary>${x[0]}</summary><p>${x[1]}</p></details>`).join(""));
const POL={privacy:["سياسة الخصوصية","مسودة: لا يجمع الموقع حالياً أي بيانات على خوادم. المفضلة والسلة تُحفظ في متصفحك فقط. تُستكمل هذه السياسة قبل تفعيل الحسابات."],
 terms:["شروط الاستخدام","مسودة: المحتوى مخصص للاستخدام التعليمي الشخصي للمعلم. تُستكمل الشروط قبل تفعيل البيع."],
 "digital-policy":["سياسة المنتجات الرقمية","مسودة: المنتجات ملفات رقمية تُحمّل من المكتبة بعد الشراء. سياسة الاسترجاع تُحدد قبل تفعيل البيع."],
 "payment-policy":["سياسة الدفع","الدفع الإلكتروني غير مفعّل حالياً. ستُعلن طرق الدفع المعتمدة هنا قبل بدء البيع."]};
P.nf=()=>page("الصفحة غير موجودة",empty("لم نجد هذه الصفحة",`<a class="btn sm" href="#/">العودة للرئيسية</a>`));
function route(){
 const h=location.hash.replace(/^#/,"")||"/",[path,qs]=h.split("?"),seg=path.split("/").filter(Boolean),q=new URLSearchParams(qs||"").get("q");
 let html,key="#/"+seg.join("/");if(!seg.length)key="#/";
 const a=seg[0];
 if(!a)html=P.home();else if(a==="teacher-files")html=P.teacher(seg[1]);
 else if(a==="presentations")html=P.pres(seg[1],seg[2]);
 else if(a==="bundles")html=P.list("الباقات","باقات تجمع الملفات والعروض بسعر موحد.",[],["الباقات قريباً","لم تُنشر باقات بعد."]);
 else if(a==="new")html=P.list("جديدنا","أحدث ما أُضيف.",D.products.filter(visible),["لا منتجات بعد",""]);
 else if(a==="best-sellers")html=P.list("الأكثر مبيعاً","تُعرض بناءً على مبيعات فعلية فقط.",D.products.filter(p=>p.sold>0),["لا توجد بيانات مبيعات بعد","نعرض هذا القسم عند وجود مبيعات حقيقية."]);
 else if(a==="product")html=P.product(seg[1]);else if(a==="search")html=P.search(q);
 else if(a==="wishlist")html=P.wish();else if(a==="cart")html=P.cart();else if(a==="checkout")html=P.checkout();
 else if(["login","register","forgot-password","account"].includes(a))html=P.login();
 else if(POL[a])html=page(POL[a][0],prose(`<p>${POL[a][1]}</p>`));
 else if(["about","contact","faq"].includes(a))html=P[a]();else html=P.nf();
 $("#app").innerHTML=layout(html,key);window.scrollTo(0,0);
 const t=document.querySelector(".page h1");document.title=(t?t.textContent+" | ":"")+"ROYA EDU";
}
document.addEventListener("click",e=>{
 const t=e.target.closest("[data-add],[data-wish],[data-rm],#bg");if(!t)return;
 if(t.id==="bg"){$("#dr").classList.toggle("open");return}
 const k=t.dataset.add?"cart":t.dataset.wish?"wish":"cart",s=t.dataset.add||t.dataset.wish||t.dataset.rm;let l=ls.get(k);
 if(t.dataset.rm)l=l.filter(x=>x!==s);else if(t.dataset.wish)l=l.includes(s)?l.filter(x=>x!==s):l.concat(s);else if(!l.includes(s))l.push(s);
 ls.set(k,l);route();
});
document.addEventListener("submit",e=>{const f=e.target.closest("[data-search]");if(!f)return;e.preventDefault();location.hash="#/search?q="+encodeURIComponent(f.q.value)});
addEventListener("hashchange",route);route();
})();
