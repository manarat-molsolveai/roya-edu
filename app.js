(function(){
const CFG=window.ROYA_CONFIG;
const sb=supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=(n,c)=>Number(n).toLocaleString("ar-SA")+" "+(c||"ر.س");
const ST={user:null,profile:null,cats:[],grades:[],subjects:[],cartN:0,wish:new Set()};
const ERR={auth_required:"سجّل الدخول أولاً",cart_empty:"السلة فارغة",rate_limited:"محاولات كثيرة، حاول لاحقاً",not_entitled:"لا تملك صلاحية تحميل هذا الملف",file_unavailable:"الملف غير متوفر حالياً",limit_reached:"وصلت إلى الحد الأقصى للتحميل",account_suspended:"الحساب موقوف","Invalid login credentials":"البريد أو كلمة المرور غير صحيحة","User already registered":"هذا البريد مسجّل مسبقاً","Email not confirmed":"لم يتم تأكيد البريد بعد"};
const GEN={"coupon_invalid":"كود الخصم غير صحيح","coupon_expired":"كود الخصم منتهي","coupon_user_limit":"استخدمت هذا الكود من قبل","coupon_exhausted":"انتهت مرات استخدام الكود","coupon_min_purchase":"الطلب أقل من الحد الأدنى للكود","order_not_pending":"الطلب لم يعد بانتظار الدفع","file_missing":"لم يُرفع الملف","invalid_mime_type":"نوع الملف غير مسموح (صورة أو PDF فقط)","exceeded the maximum allowed size":"الملف أكبر من 5 ميغابايت","duplicate key":"هذه القيمة مستخدمة مسبقاً","violates row-level security":"ليست لديك صلاحية لهذا الإجراء","permission denied":"ليست لديك صلاحية لهذا الإجراء","forbidden":"ليست لديك صلاحية لهذا الإجراء","amount_mismatch":"المبلغ لا يطابق قيمة الطلب","violates check constraint":"قيمة غير صالحة في أحد الحقول","published product needs a price":"لا يمكن نشر منتج بدون سعر","Failed to fetch":"تعذّر الاتصال بالخادم، تحقق من الإنترنت","JWT":"انتهت الجلسة، سجّل الدخول من جديد","Password should be":"كلمة المرور قصيرة (8 أحرف على الأقل)","rate limit":"محاولات كثيرة، حاول بعد قليل"};
const em=e=>{const m=(e&&e.message)||String(e);for(const k in ERR)if(m.includes(k))return ERR[k];for(const k in GEN)if(m.includes(k))return GEN[k];if(m.startsWith("already_owned"))return "تملك بعض هذه الملفات بالفعل: "+m.split(":")[1];return m};
const I={home:'<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',cart:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12.4a1 1 0 0 0 1 .8h8.8a1 1 0 0 0 1-.8L20 7H6"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',heart:'<path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.800-8 11-8 11z"/>',search:'<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',menu:'<path d="M3 6h18M3 12h18M3 18h18"/>'};
const ic=n=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]||""}</svg>`;
const pubUrl=p=>p?sb.storage.from("public-assets").getPublicUrl(p).data.publicUrl:null;
const nrm=t=>String(t||"");
function toast(m,bad){let t=$("#toast");if(!t){t=document.createElement("div");t.id="toast";t.setAttribute("role","status");document.body.appendChild(t)}t.textContent=m;t.className="toast show"+(bad?" bad":"");clearTimeout(t._h);t._h=setTimeout(()=>t.className="toast",4000)}
const isAdmin=()=>ST.profile&&ST.profile.role==="admin";

async function loadBase(){
 const [c,g,s]=await Promise.all([sb.from("categories").select("*").eq("is_active",true).order("sort_order"),sb.from("grades").select("*").eq("is_active",true).order("sort_order"),sb.from("subjects").select("*").eq("is_active",true).order("sort_order")]);
 ST.cats=c.data||[];ST.grades=g.data||[];ST.subjects=s.data||[];
}
async function loadUser(){
 const {data}=await sb.auth.getSession();ST.user=data.session?data.session.user:null;ST.profile=null;ST.cartN=0;ST.wish=new Set();
 if(ST.user){
  const [p,ci,w]=await Promise.all([sb.from("profiles").select("*").eq("id",ST.user.id).maybeSingle(),sb.from("cart_items").select("id",{count:"exact",head:true}),sb.from("wishlist_items").select("product_id")]);
  ST.profile=p.data;ST.cartN=ci.count||0;ST.wish=new Set((w.data||[]).map(x=>x.product_id));
 }
}
const NAV=[["#/","الرئيسية"],["#/browse","تصفح حسب الصف"],["#/bundles","الباقات"],["#/catalog","المتجر"],["#/catalog?type=presentation","العروض التقديمية"],["#/catalog?cat=teacher-files","ملفات المعلمين"]];
function layout(inner,sec){
 const u=ST.user;
 return `<a class="skip" href="#main">تخطي إلى المحتوى</a><header class="top"><div class="wrap bar"><a class="logo" href="#/"><img src="logo.svg" alt=""><span><b>ROYA EDU</b><small>رؤى التعليمية</small></span></a>
 <nav class="main" aria-label="القائمة الرئيسية">${NAV.map(n=>`<a href="${n[0]}">${n[1]}</a>`).join("")}${isAdmin()?'<a href="#/admin">لوحة الإدارة</a>':""}</nav><div class="sp"></div>
 <a class="ib" href="#/catalog" aria-label="بحث">${ic("search")}</a>
 <a class="ib" href="#/wishlist" aria-label="المفضلة">${ic("heart")}${ST.wish.size?`<span class="n">${ST.wish.size}</span>`:""}</a>
 <a class="ib" href="#/cart" aria-label="السلة">${ic("cart")}${ST.cartN?`<span class="n">${ST.cartN}</span>`:""}</a>
 <a class="ib" href="${u?"#/account":"#/login"}" aria-label="حسابي">${ic("user")}</a>
 <button class="ib burger" aria-label="القائمة" onclick="document.querySelector('.drawer').classList.toggle('open')">${ic("menu")}</button></div></header>
 <div class="drawer">${NAV.map(n=>`<a href="${n[0]}">${n[1]}</a>`).join("")}${u?'<a href="#/account">حسابي</a><a href="#/library">مكتبتي</a>':'<a href="#/login">دخول</a><a href="#/register">حساب جديد</a>'}${isAdmin()?'<a href="#/admin">لوحة الإدارة</a>':""}</div>
 <main id="main">${inner}</main><footer><div class="wrap fg"><div><b>ROYA EDU | رؤى التعليمية</b><p>ملفات تربوية وعروض تعليمية للمعلمين والمعلمات.</p></div><div><a href="#/page/terms">الشروط</a> · <a href="#/page/privacy">الخصوصية</a> · <a href="#/page/contact">تواصل معنا</a></div></div><div class="cp">© ROYA EDU</div></footer>`;
}
const gradient=(s)=>{let h=0;for(const ch of String(s))h=(h*31+ch.charCodeAt(0))%360;return `background:linear-gradient(135deg,hsl(${h},55%,45%),hsl(${(h+50)%360},55%,40%))`};
function pcard(p){
 const g=ST.grades.find(x=>x.id===p.grade_id),s=ST.subjects.find(x=>x.id===p.subject_id);
 const cover=pubUrl(p.cover_path);
 const sale=p.status==="published"&&p.price!=null;
 return `<a class="card pc" href="#/product/${esc(p.slug)}"><div class="cover" style="${cover?`background:url('${esc(cover)}') center/cover`:gradient(p.slug)}">${cover?"":`<b>${esc(p.name_ar)}</b>`}</div><h3>${esc(p.name_ar)}</h3><div class="meta">${g?esc(g.name_ar):""}${g&&s?" · ":""}${s?esc(s.name_ar):""}</div>
 ${sale?`<div class="price">${p.sale_price!=null?`<s>${money(p.price,p.currency)}</s> `:""}${money(p.sale_price??p.price,p.currency)}</div>`:`<span class="tag soon">قريباً</span>`}</a>`;
}
async function Home(){
 const {data}=await sb.rpc("search_products",{p_limit:8});
 const cats=ST.cats.filter(c=>!c.parent_id&&c.is_active).slice(0,8);
 return layout(`<section class="hero"><div class="wrap in"><h1>ملفات تعليمية <em>احترافية</em> للمعلم المبدع</h1><p>عروض تقديمية وملفات تربوية جاهزة للاستخدام، من إعداد منارات.</p><div class="btns"><a class="btn" href="#/catalog">تصفح المتجر</a></div></div></section>
 <section class="blk wrap"><div class="h2"><h2>التصنيفات</h2></div><div class="grid">${cats.map(c=>`<a class="card" href="#/catalog?cat=${esc(c.slug)}"><h3>${esc(c.name_ar)}</h3><p class="sub">${esc(c.description||"")}</p></a>`).join("")}</div></section>
 <section class="blk wrap"><div class="h2"><h2>أحدث المنتجات</h2></div>${(data&&data.length)?`<div class="grid">${data.map(pcard).join("")}</div>`:'<div class="empty"><b>لا توجد منتجات بعد</b>نعمل على إضافة أول الملفات.</div>'}
 <div class="notice">الدفع الإلكتروني غير مفعّل حالياً. الطلبات تُسجَّل ويتم تأكيد الدفع يدوياً من الإدارة.</div></section>`);
}
async function Catalog(q){
 const {data,error}=await sb.rpc("search_products",{p_q:q.q||null,p_grade:q.grade||null,p_subject:q.subject||null,p_category:q.cat||null,p_sort:q.sort||"newest",p_limit:48});
 let list=data||[];if(q.type)list=list.filter(p=>p.product_type===q.type);
 const opt=(arr,k,v)=>arr.map(x=>`<option value="${esc(x.slug)}" ${v===x.slug?"selected":""}>${esc(x.name_ar)}</option>`).join("");
 return layout(`<div class="page wrap"><h1>المتجر</h1><form class="filters" id="ff" role="search"><input type="text" name="q" placeholder="ابحث عن ملف…" value="${esc(q.q||"")}" aria-label="بحث">
 <select name="cat" aria-label="التصنيف"><option value="">كل التصنيفات</option>${opt(ST.cats,"cat",q.cat)}</select>
 <select name="grade" aria-label="الصف"><option value="">كل الصفوف</option>${opt(ST.grades,"grade",q.grade)}</select>
 <select name="subject" aria-label="المادة"><option value="">كل المواد</option>${opt(ST.subjects,"subject",q.subject)}</select>
 <select name="sort" aria-label="الترتيب"><option value="newest">الأحدث</option><option value="best" ${q.sort==="best"?"selected":""}>الأكثر مبيعاً</option><option value="price_asc" ${q.sort==="price_asc"?"selected":""}>الأرخص</option><option value="price_desc" ${q.sort==="price_desc"?"selected":""}>الأغلى</option></select><button class="btn sm">بحث</button></form>
 ${error?`<div class="notice">${esc(em(error))}</div>`:""}${list.length?`<div class="grid">${list.map(pcard).join("")}</div>`:'<div class="empty"><b>لا توجد نتائج</b>جرّب تغيير البحث أو التصفية.</div>'}</div>`);
}
function bindCatalog(){const f=$("#ff");if(f)f.onsubmit=e=>{e.preventDefault();const p=new URLSearchParams();new FormData(f).forEach((v,k)=>{if(v)p.set(k,v)});location.hash="#/catalog?"+p}}
async function Product(slug){
 const {data:p}=await sb.from("products").select("*").eq("slug",slug).maybeSingle();
 if(!p)return layout('<div class="page wrap"><div class="empty"><b>المنتج غير موجود</b><a href="#/catalog">العودة للمتجر</a></div></div>');
 const g=ST.grades.find(x=>x.id===p.grade_id),s=ST.subjects.find(x=>x.id===p.subject_id),c=ST.cats.find(x=>x.id===p.category_id);
 let owned=false;if(ST.user){const {data:e}=await sb.from("entitlements").select("id").eq("product_id",p.id).is("revoked_at",null).maybeSingle();owned=!!e}
 const sale=p.status==="published"&&p.price!=null;
 document.title=(p.seo_title||p.name_ar)+" | ROYA EDU";
 const cover=pubUrl(p.cover_path);
 let act;
 if(owned)act=`<a class="btn" href="#/library">في مكتبتك، حمّل الآن</a>`;
 else if(sale)act=`<button class="btn" id="addc">أضف إلى السلة</button>`;
 else act='<span class="tag soon">قريباً، لم يُحدَّد السعر بعد</span>';
 const ld={"@context":"https://schema.org","@type":"Product",name:p.name_ar,description:p.short_description||""};
 if(sale)ld.offers={"@type":"Offer",price:p.sale_price??p.price,priceCurrency:p.currency};
 return layout(`<div class="page wrap"><div class="crumb"><a href="#/">الرئيسية</a> / <a href="#/catalog">المتجر</a> / ${esc(p.name_ar)}</div>
 <div class="pd"><div class="cover big" style="${cover?`background:url('${esc(cover)}') center/cover`:gradient(p.slug)}">${cover?"":`<b>${esc(p.name_ar)}</b>`}</div><div><h1>${esc(p.name_ar)}</h1><p>${esc(p.short_description||"")}</p>
 <div class="meta">${[c&&c.name_ar,g&&g.name_ar,s&&s.name_ar,p.file_type].filter(Boolean).map(esc).join(" · ")}</div>
 ${sale?`<div class="price big">${p.sale_price!=null?`<s>${money(p.price,p.currency)}</s> `:""}${money(p.sale_price??p.price,p.currency)}</div>`:""}
 <div class="btns">${act}<button class="btn sm ghost" id="wl">${ST.wish.has(p.id)?"إزالة من المفضلة":"أضف للمفضلة"}</button></div>
 <div class="prose">${esc(p.description||"")}</div>${p.license_info?`<details><summary>الترخيص</summary><p>${esc(p.license_info)}</p></details>`:""}</div></div>
 <script type="application/ld+json">${JSON.stringify(ld).replace(/</g,"\\u003c")}</script></div>`,"p");
}
function bindProduct(slug){
 const a=$("#addc"),w=$("#wl");
 sb.from("products").select("id").eq("slug",slug).maybeSingle().then(({data:p})=>{if(!p)return;
  if(a)a.onclick=async()=>{if(!ST.user){location.hash="#/login?next="+encodeURIComponent("#/product/"+slug);return}
   const {data:cid,error:e1}=await sb.rpc("ensure_cart");if(e1)return toast(em(e1),1);
   const {error}=await sb.from("cart_items").insert({cart_id:cid,product_id:p.id});
   if(error&&!/duplicate/.test(error.message))return toast(em(error),1);await loadUser();toast("أُضيف إلى السلة");route()};
  if(w)w.onclick=async()=>{if(!ST.user){location.hash="#/login";return}
   if(ST.wish.has(p.id))await sb.from("wishlist_items").delete().eq("product_id",p.id);else await sb.from("wishlist_items").insert({user_id:ST.user.id,product_id:p.id});
   await loadUser();route()};});
}
async function Bundles(){
 const {data}=await sb.from("bundles").select("*, bundle_items(product_id)").eq("status","published").order("created_at",{ascending:false});
 return layout(`<div class="page wrap"><h1>الباقات</h1>${(data&&data.length)?`<div class="grid">${data.map(b=>`<div class="card"><h3>${esc(b.name_ar)}</h3><p class="sub">${esc(b.description||"")}</p><div class="meta">${b.bundle_items.length} ملفات</div>${b.price!=null?`<div class="price">${money(b.price,b.currency)}</div><button class="btn sm" data-bun="${b.id}">أضف إلى السلة</button>`:'<span class="tag soon">قريباً</span>'}</div>`).join("")}</div>`:'<div class="empty"><b>لا توجد باقات بعد</b></div>'}</div>`);
}
function bindBundles(){document.querySelectorAll("[data-bun]").forEach(b=>b.onclick=async()=>{if(!ST.user){location.hash="#/login";return}
 const {data:cid,error:e1}=await sb.rpc("ensure_cart");if(e1)return toast(em(e1),1);const {error}=await sb.from("cart_items").insert({cart_id:cid,bundle_id:b.dataset.bun});
 if(error&&!/duplicate/.test(error.message))return toast(em(error),1);await loadUser();toast("أُضيفت إلى السلة");route()})}
async function Browse(q){
 const [ls,ps]=await Promise.all([sb.from("lessons").select("*").eq("is_active",true).order("sort_order"),sb.from("products").select("id,slug,name_ar,lesson_id,status,price")]);
 const L=ls.data||[],P=ps.data||[];const G=ST.grades.filter(g=>!q.grade||g.slug===q.grade);
 const blocks=G.map(g=>{const subs=ST.subjects.map(sj=>{const lessons=L.filter(l=>l.grade_id===g.id&&l.subject_id===sj.id);if(!lessons.length)return "";
  return `<h3>${esc(sj.name_ar)}</h3><ul class="lst">${lessons.map(l=>{const p=P.find(x=>x.lesson_id===l.id);return `<li>${esc(l.name_ar)} ${p?`<a href="#/product/${esc(p.slug)}">عرض المنتج${p.status==="coming_soon"?" (قريباً)":""}</a>`:'<span class="sub">بلا منتج بعد</span>'}</li>`}).join("")}</ul>`}).join("");
  return subs?`<section class="blk"><div class="h2"><h2>${esc(g.name_ar)}</h2></div>${subs}</section>`:""}).join("");
 return layout(`<div class="page wrap"><h1>تصفح حسب الصف والمادة</h1><div class="btns">${ST.grades.map(g=>`<a class="btn sm ${q.grade===g.slug?"":"ghost"}" href="#/browse?grade=${esc(g.slug)}">${esc(g.name_ar)}</a>`).join("")}<a class="btn sm ghost" href="#/browse">الكل</a></div>${blocks||'<div class="empty"><b>لا توجد دروس في هذا الصف بعد</b></div>'}</div>`);
}
async function Cart(){
 if(!ST.user)return layout('<div class="page wrap"><div class="empty"><b>سجّل الدخول لعرض السلة</b><a class="btn" href="#/login?next=%23%2Fcart">دخول</a></div></div>');
 const {data:calc,error}=await sb.rpc("preview_cart",{p_coupon:null});
 const items=(calc&&calc.items)||[];
 return layout(`<div class="page wrap"><h1>السلة</h1>${error?`<div class="notice">${esc(em(error))}</div>`:""}${items.length?`<table class="t"><thead><tr><th>المنتج</th><th>السعر</th><th></th></tr></thead><tbody>${items.map(i=>`<tr><td>${esc(i.name)}</td><td>${money(i.price)}</td><td><button class="btn sm ghost" data-rm="${esc(i.id)}" data-kind="${esc(i.kind)}">حذف</button></td></tr>`).join("")}</tbody></table>
 <p><b>الإجمالي: ${money(calc.total)}</b></p><a class="btn" href="#/checkout">متابعة الطلب</a>`:'<div class="empty"><b>السلة فارغة</b><a href="#/catalog">تصفح المتجر</a></div>'}</div>`);
}
function bindCart(){document.querySelectorAll("[data-rm]").forEach(b=>b.onclick=async()=>{await sb.from("cart_items").delete().eq(b.dataset.kind==="bundle"?"bundle_id":"product_id",b.dataset.rm);await loadUser();route()})}
async function Checkout(){
 if(!ST.user)return layout('<div class="page wrap"><div class="empty"><b>سجّل الدخول أولاً</b><a class="btn" href="#/login?next=%23%2Fcheckout">دخول</a></div></div>');
 const {data:calc}=await sb.rpc("preview_cart",{p_coupon:null});const items=(calc&&calc.items)||[];
 if(!items.length)return layout('<div class="page wrap"><div class="empty"><b>السلة فارغة</b></div></div>');
 return layout(`<div class="page wrap"><h1>إتمام الطلب</h1><div class="notice"><b>الدفع الإلكتروني غير مفعّل.</b> سيُسجَّل طلبك بحالة «بانتظار الدفع»، وبعد تحويل المبلغ وتأكيد الإدارة يدوياً تظهر الملفات في مكتبتك.</div>
 <table class="t"><tbody>${items.map(i=>`<tr><td>${esc(i.name)}</td><td>${money(i.price)}</td></tr>`).join("")}</tbody></table>
 <form id="co" class="form"><label>كود الخصم (اختياري)<input type="text" name="coupon" autocomplete="off"></label><label>ملاحظات<textarea name="note" maxlength="500"></textarea></label><p>المبلغ الحالي: <b id="tot">${money(calc.total)}</b></p><button class="btn" id="cob">تسجيل الطلب</button></form></div>`);
}
function bindCheckout(){const f=$("#co");if(!f)return;
 f.coupon.onchange=async()=>{const {data}=await sb.rpc("preview_cart",{p_coupon:f.coupon.value.trim()||null});if(data){$("#tot").textContent=data.coupon_error?("خطأ في الكود: "+data.coupon_error):money(data.total)}};
 f.onsubmit=async e=>{e.preventDefault();const b=$("#cob");b.disabled=true;const {data,error}=await sb.rpc("create_order",{p_coupon:f.coupon.value.trim()||null,p_note:f.note.value||null});
  if(error){b.disabled=false;return toast(em(error),1)}await loadUser();location.hash="#/order/"+data}}
async function Order(id){
 const {data:o}=await sb.from("orders").select("*, order_items(*)").eq("id",id).maybeSingle();
 if(!o)return layout('<div class="page wrap"><div class="empty"><b>الطلب غير موجود</b></div></div>');
 return layout(`<div class="page wrap"><h1>طلب ${esc(o.order_number)}</h1><p>الحالة: <b>${stAr(o.status)}</b></p><table class="t"><tbody>${o.order_items.map(i=>`<tr><td>${esc(i.name_snapshot)}</td><td>${money(i.unit_price)}</td></tr>`).join("")}</tbody></table><p><b>الإجمالي: ${money(o.total)}</b></p>
 ${o.status==="pending"?`<div class="notice">بانتظار تأكيد الدفع من الإدارة. لا يوجد دفع إلكتروني حالياً؛ حوّل المبلغ حسب تعليمات الإدارة ثم ارفع صورة الإيصال هنا.</div>${o.receipt_path?`<p>تم رفع الإيصال، بانتظار مراجعة الإدارة.</p>`:""}<form id="rcf" class="form" data-oid="${o.id}"><label>إيصال التحويل (صورة أو PDF، حتى 5 ميغابايت)<input type="file" name="r" accept="image/png,image/jpeg,image/webp,application/pdf" required></label><button class="btn sm">${o.receipt_path?"استبدال الإيصال":"رفع الإيصال"}</button></form>`:""}${o.status==="paid"?'<a class="btn" href="#/library">اذهب إلى مكتبتي</a>':""}</div>`);
}
function bindOrder(){const f=$("#rcf");if(!f)return;f.onsubmit=async e=>{e.preventDefault();const file=f.r.files[0];if(!file)return;if(file.size>5*1024*1024)return toast("الملف أكبر من 5 ميغابايت",1);
 const ext=(file.name.split(".").pop()||"bin").toLowerCase().replace(/[^a-z0-9]/g,"");const path=`${ST.user.id}/${f.dataset.oid}-${Date.now()}.${ext}`;
 const u=await sb.storage.from("receipts").upload(path,file,{contentType:file.type});if(u.error)return toast(em(u.error),1);
 const {error}=await sb.rpc("attach_receipt",{p_order:f.dataset.oid,p_path:path});if(error)return toast(em(error),1);toast("تم رفع الإيصال");route()}}
const stAr=s=>({pending:"بانتظار الدفع",paid:"مدفوع",cancelled:"ملغي",refunded:"مسترجع",draft:"مسودة",published:"منشور",coming_soon:"قريباً",archived:"مؤرشف"}[s]||s);
async function Auth(kind,q){
 const t={login:"تسجيل الدخول",register:"حساب جديد",reset:"استعادة كلمة المرور"}[kind];
 return layout(`<div class="page wrap narrow"><h1>${t}</h1><form id="af" class="form">${kind==="register"?'<label>الاسم<input type="text" name="name" required autocomplete="name"></label>':""}<label>البريد الإلكتروني<input type="text" inputmode="email" name="email" required autocomplete="email" dir="ltr"></label>${kind!=="reset"?`<label>كلمة المرور<input type="password" name="pw" required minlength="8" autocomplete="${kind==="login"?"current-password":"new-password"}" dir="ltr"></label>`:""}<button class="btn">${t}</button>
 <p>${kind==="login"?'<a href="#/register">إنشاء حساب</a> · <a href="#/reset">نسيت كلمة المرور؟</a>':'<a href="#/login">لدي حساب</a>'}</p></form></div>`);
}
function bindAuth(kind,q){const f=$("#af");if(!f)return;f.onsubmit=async e=>{e.preventDefault();const em_=f.email.value.trim();let r;
 if(kind==="login"){r=await sb.auth.signInWithPassword({email:em_,password:f.pw.value})}
 else if(kind==="register"){r=await sb.auth.signUp({email:em_,password:f.pw.value,options:{data:{full_name:f.name.value}}})}
 else{r=await sb.auth.resetPasswordForEmail(em_,{redirectTo:location.origin+location.pathname});if(!r.error)return toast("إن كان البريد مسجلاً سيصلك رابط الاستعادة")}
 if(r.error)return toast(em(r.error),1);
 if(kind==="register"&&!r.data.session)return toast("تم إنشاء الحساب. تحقق من بريدك لتأكيده.");
 await loadUser();location.hash=q.next?decodeURIComponent(q.next):"#/account"}}
async function Account(){
 if(!ST.user)return layout('<div class="page wrap"><div class="empty"><b>سجّل الدخول</b><a class="btn" href="#/login">دخول</a></div></div>');
 const {data:os}=await sb.from("orders").select("*").order("created_at",{ascending:false});
 return layout(`<div class="page wrap"><h1>حسابي</h1><form id="pf" class="form"><label>الاسم<input type="text" name="name" value="${esc(ST.profile&&ST.profile.full_name||"")}"></label><label>الجوال<input type="tel" name="phone" value="${esc(ST.profile&&ST.profile.phone||"")}" dir="ltr"></label><p dir="ltr" style="text-align:right">${esc(ST.user.email)}</p><button class="btn sm">حفظ</button> <a class="btn sm ghost" href="#/library">مكتبتي</a> <button type="button" class="btn sm ghost" id="out">خروج</button></form>
 <h2>طلباتي</h2>${os&&os.length?`<table class="t"><tbody>${os.map(o=>`<tr><td><a href="#/order/${o.id}">${esc(o.order_number)}</a></td><td>${stAr(o.status)}</td><td>${money(o.total)}</td></tr>`).join("")}</tbody></table>`:'<div class="empty">لا توجد طلبات.</div>'}</div>`);
}
function bindAccount(){const f=$("#pf");if(!f)return;f.onsubmit=async e=>{e.preventDefault();const {error}=await sb.from("profiles").update({full_name:f.name.value,phone:f.phone.value}).eq("id",ST.user.id);toast(error?em(error):"تم الحفظ",!!error)};
 $("#out").onclick=async()=>{await sb.auth.signOut();await loadUser();location.hash="#/"}}
async function Library(){
 if(!ST.user)return layout('<div class="page wrap"><div class="empty"><b>سجّل الدخول</b><a class="btn" href="#/login?next=%23%2Flibrary">دخول</a></div></div>');
 const {data}=await sb.from("entitlements").select("product_id, products(name_ar,slug,file_type)").is("revoked_at",null);
 return layout(`<div class="page wrap"><h1>مكتبتي</h1>${data&&data.length?`<table class="t"><tbody>${data.map(e=>`<tr><td><a href="#/product/${esc(e.products.slug)}">${esc(e.products.name_ar)}</a></td><td>${esc(e.products.file_type||"")}</td><td><button class="btn sm" data-dl="${e.product_id}">تحميل</button></td></tr>`).join("")}</tbody></table>`:'<div class="empty"><b>مكتبتك فارغة</b>الملفات التي تشتريها تظهر هنا بعد تأكيد الدفع.</div>'}</div>`);
}
function bindLibrary(){document.querySelectorAll("[data-dl]").forEach(b=>b.onclick=async()=>{b.disabled=true;
 const {data:path,error}=await sb.rpc("request_download",{p_product:b.dataset.dl});if(error){b.disabled=false;return toast(em(error),1)}
 const {data,error:e2}=await sb.storage.from("product-files").createSignedUrl(path,60,{download:true});b.disabled=false;
 if(e2)return toast(em(e2),1);location.href=data.signedUrl})}
async function Wishlist(){
 if(!ST.user)return layout('<div class="page wrap"><div class="empty"><b>سجّل الدخول</b><a class="btn" href="#/login">دخول</a></div></div>');
 const {data}=await sb.from("wishlist_items").select("products(*)");const ps=(data||[]).map(x=>x.products).filter(Boolean);
 return layout(`<div class="page wrap"><h1>المفضلة</h1>${ps.length?`<div class="grid">${ps.map(pcard).join("")}</div>`:'<div class="empty">لا توجد عناصر.</div>'}</div>`);
}
async function Page(k){
 const T={terms:["الشروط والأحكام","المنتجات رقمية وللاستخدام الشخصي والتعليمي، ولا يجوز إعادة بيعها أو مشاركتها. بعد تأكيد الدفع لا يمكن استرجاع الملفات الرقمية إلا بقرار من الإدارة."],privacy:["الخصوصية","نحفظ بريدك واسمك وطلباتك فقط لتشغيل حسابك. لا نبيع بياناتك."],contact:["تواصل معنا","للاستفسار وترتيب الدفع تواصل مع إدارة المتجر عبر قنوات منارات المعتمدة."]}[k]||["غير موجود",""];
 return layout(`<div class="page wrap prose"><h1>${T[0]}</h1><p>${T[1]}</p></div>`);
}
// ---------- admin ----------
const SL={revenue:"الإيرادات (ر.س)",orders_total:"إجمالي الطلبات",orders_pending:"بانتظار الدفع",orders_paid:"مدفوعة",customers:"العملاء",products_published:"منتجات منشورة",products_total:"إجمالي المنتجات",downloads:"التحميلات",recent_orders:"آخر الطلبات",best_products:"الأكثر مبيعاً",category_perf:"أداء التصنيفات"};
function statsView(d){const rows=Object.entries(d||{}).filter(([k,v])=>typeof v!=="object"||v===null);const comp=Object.entries(d||{}).filter(([k,v])=>v&&typeof v==="object");
 return `<div class="grid">${rows.map(([k,v])=>`<div class="card"><div class="sub">${esc(SL[k]||k)}</div><h3>${esc(v??0)}</h3></div>`).join("")}</div>`+comp.map(([k,v])=>`<h3>${esc(SL[k]||k)}</h3><table class="t"><tbody>${(Array.isArray(v)?v:Object.entries(v).map(([a,b])=>({[a]:b}))).map(r=>`<tr>${Object.values(r).map(x=>`<td>${esc(typeof x==="object"?JSON.stringify(x):x)}</td>`).join("")}</tr>`).join("")||"<tr><td>لا بيانات بعد</td></tr>"}</tbody></table>`).join("")}
async function Admin(sec){
 if(!isAdmin())return layout('<div class="page wrap"><div class="empty"><b>هذه الصفحة للإدارة فقط</b></div></div>');
 const tabs=[["","الملخص"],["products","المنتجات"],["orders","الطلبات"],["customers","العملاء"],["categories","التصنيفات"],["grades","الصفوف"],["subjects","المواد"],["units","الوحدات"],["lessons","الدروس"],["bundles","الباقات"],["coupons","الكوبونات"],["settings","الإعدادات"]];
 const nav=`<div class="btns">${tabs.map(t=>`<a class="btn sm ${sec===t[0]?"":"ghost"}" href="#/admin${t[0]?"/"+t[0]:""}">${t[1]}</a>`).join("")}</div>`;
 let body="";
 if(sec===""){const {data,error}=await sb.rpc("admin_stats");body=error?esc(em(error)):statsView(data)}
 else if(sec==="products"){const {data}=await sb.from("products").select("*").order("created_at",{ascending:false});
  body=`<h2>المنتجات</h2><table class="t"><tbody>${(data||[]).map(p=>`<tr><td>${esc(p.name_ar)}</td><td>${stAr(p.status)}</td><td>${p.price==null?"بلا سعر":money(p.price)}</td><td><a class="btn sm ghost" href="#/admin/product/${p.id}">تعديل</a></td></tr>`).join("")}</tbody></table><a class="btn sm" href="#/admin/product/new">+ منتج جديد</a>`}
 else if(sec==="orders"){const {data}=await sb.from("orders").select("*, order_items(name_snapshot)").order("created_at",{ascending:false}).limit(100);
  body=`<h2>الطلبات</h2><table class="t"><tbody>${(data||[]).map(o=>`<tr><td>${esc(o.order_number)}</td><td>${stAr(o.status)}</td><td>${money(o.total)}</td><td>${o.order_items.map(i=>esc(i.name_snapshot)).join("، ")}${o.receipt_path?` <button class="btn sm ghost" data-rcp="${esc(o.receipt_path)}">عرض الإيصال</button>`:""}</td><td>${o.status==="pending"?`<details><summary class="btn sm">تأكيد الدفع</summary><form class="form payf" data-pay="${o.id}" data-amt="${o.total}"><label>طريقة الدفع<input type="text" name="prov" value="bank_transfer" dir="ltr" required></label><label>مرجع التحويل (رقم العملية)<input type="text" name="ref" dir="ltr" required></label><p>المبلغ المؤكَّد: <b>${money(o.total)}</b></p><button class="btn sm">تأكيد استلام المبلغ</button></form></details> <button class="btn sm ghost" data-cancel="${o.id}">إلغاء</button>`:o.status==="paid"?`<button class="btn sm ghost" data-refund="${o.id}">استرجاع</button>`:""}</td></tr>`).join("")}</tbody></table>`}
 else if(sec==="customers"){const {data}=await sb.rpc("admin_customers");body=`<h2>العملاء</h2><table class="t"><tbody>${(data||[]).map(c=>`<tr><td dir="ltr">${esc(c.email)}</td><td>${esc(c.full_name||"")}</td><td>${esc(c.role)}</td><td>${c.orders} طلب</td></tr>`).join("")}</tbody></table>`}
 else if(CRUD[sec]){body=await crudList(sec)}
 else if(sec==="settings"){body=await settingsView()}
 return layout(`<div class="page wrap"><h1>لوحة الإدارة</h1>${nav}${body}</div>`);
}
function bindAdmin(sec){
 document.querySelectorAll("form[data-pay]").forEach(f=>f.onsubmit=async e=>{e.preventDefault();const {error}=await sb.rpc("admin_confirm_payment",{p_order:f.dataset.pay,p_provider:f.prov.value.trim(),p_reference:f.ref.value.trim(),p_amount:Number(f.dataset.amt),p_currency:"SAR"});toast(error?em(error):"تم تأكيد الدفع",!!error);route()});
 document.querySelectorAll("[data-rcp]").forEach(b=>b.onclick=async()=>{const {data,error}=await sb.storage.from("receipts").createSignedUrl(b.dataset.rcp,120);if(error)return toast(em(error),1);window.open(data.signedUrl,"_blank","noopener")});
 document.querySelectorAll("[data-cancel]").forEach(b=>b.onclick=async()=>{if(!confirm("إلغاء الطلب؟"))return;const {error}=await sb.rpc("admin_cancel_order",{p_order:b.dataset.cancel});toast(error?em(error):"أُلغي",!!error);route()});
 document.querySelectorAll("[data-refund]").forEach(b=>b.onclick=async()=>{if(!confirm("استرجاع الطلب وإلغاء صلاحية التحميل؟"))return;const {error}=await sb.rpc("admin_refund_order",{p_order:b.dataset.refund});toast(error?em(error):"تم",!!error);route()});
 bindCrud(sec);bindSettings();
}

const SLUG={name:"slug",label:"المعرّف (إنجليزي)",t:"slug"};
const CRUD={
 categories:{table:"categories",title:"التصنيفات",label:"name_ar",f:[{name:"name_ar",label:"الاسم",t:"text",req:1},SLUG,{name:"name_en",label:"الاسم بالإنجليزية",t:"text"},{name:"description",label:"الوصف",t:"area"},{name:"parent_id",label:"التصنيف الأب",t:"sel",src:"categories"},{name:"sort_order",label:"الترتيب",t:"int"},{name:"is_active",label:"فعّال",t:"bool"}]},
 grades:{table:"grades",title:"الصفوف",label:"name_ar",f:[{name:"name_ar",label:"الاسم",t:"text",req:1},SLUG,{name:"description",label:"الوصف",t:"area"},{name:"sort_order",label:"الترتيب",t:"int"},{name:"is_active",label:"فعّال",t:"bool"}]},
 subjects:{table:"subjects",title:"المواد",label:"name_ar",f:[{name:"name_ar",label:"الاسم",t:"text",req:1},SLUG,{name:"description",label:"الوصف",t:"area"},{name:"sort_order",label:"الترتيب",t:"int"},{name:"is_active",label:"فعّال",t:"bool"}]},
 units:{table:"units",title:"الوحدات",label:"name_ar",f:[{name:"name_ar",label:"الاسم",t:"text",req:1},SLUG,{name:"grade_id",label:"الصف",t:"sel",src:"grades",req:1},{name:"subject_id",label:"المادة",t:"sel",src:"subjects",req:1},{name:"sort_order",label:"الترتيب",t:"int"},{name:"is_active",label:"فعّال",t:"bool"}]},
 lessons:{table:"lessons",title:"الدروس",label:"name_ar",f:[{name:"name_ar",label:"الاسم",t:"text",req:1},SLUG,{name:"grade_id",label:"الصف",t:"sel",src:"grades",req:1},{name:"subject_id",label:"المادة",t:"sel",src:"subjects",req:1},{name:"unit_id",label:"الوحدة",t:"sel",src:"units"},{name:"sort_order",label:"الترتيب",t:"int"},{name:"is_active",label:"فعّال",t:"bool"}]},
 bundles:{table:"bundles",title:"الباقات",label:"name_ar",items:1,f:[{name:"name_ar",label:"الاسم",t:"text",req:1},SLUG,{name:"description",label:"الوصف",t:"area"},{name:"price",label:"السعر (ر.س)",t:"num"},{name:"discount_note",label:"ملاحظة الخصم",t:"text"},{name:"status",label:"الحالة",t:"enum",opts:["draft","published","archived"]}]},
 coupons:{table:"coupons",title:"الكوبونات",label:"code",f:[{name:"code",label:"الكود (أحرف كبيرة)",t:"code",req:1},{name:"discount_type",label:"النوع",t:"enum",opts:["percent","fixed"]},{name:"discount_value",label:"القيمة",t:"num",req:1},{name:"max_uses",label:"أقصى استخدام",t:"int"},{name:"per_user_limit",label:"حد لكل مستخدم",t:"int"},{name:"min_purchase",label:"حد أدنى للشراء",t:"num"},{name:"is_active",label:"فعّال",t:"bool"}]}
};
const srcCache={};
async function srcOpts(t){const {data}=await sb.from(t).select("id,name_ar").order("name_ar");return data||[]}
async function crudList(sec){
 const C=CRUD[sec];const q=new URLSearchParams((location.hash.split("?")[1])||"");const eid=q.get("id");
 const {data}=await sb.from(C.table).select("*").order("created_at",{ascending:false});
 let row=eid&&eid!=="new"?(data||[]).find(x=>x.id===eid):null;
 const srcs={};for(const f of C.f)if(f.t==="sel")srcs[f.src]=srcs[f.src]||await srcOpts(f.src);
 let prods=[],sel=new Set();
 if(C.items){const r=await sb.from("products").select("id,name_ar").order("name_ar");prods=r.data||[];if(row){const bi=await sb.from("bundle_items").select("product_id").eq("bundle_id",row.id);sel=new Set((bi.data||[]).map(x=>x.product_id))}}
 let form="";
 if(eid){const v=row||{};
  form=`<form id="crf" class="form" data-sec="${sec}" data-id="${row?row.id:""}"><h3>${row?"تعديل":"إضافة"}</h3>`+C.f.map(f=>{const val=v[f.name];
   if(f.t==="bool")return `<label><span><input type="checkbox" name="${f.name}" ${(row?val:true)?"checked":""}> ${f.label}</span></label>`;
   if(f.t==="area")return `<label>${f.label}<textarea name="${f.name}">${esc(val||"")}</textarea></label>`;
   if(f.t==="sel")return `<label>${f.label}<select name="${f.name}" ${f.req?"required":""}><option value="">—</option>${srcs[f.src].filter(o=>!(row&&f.src===C.table&&o.id===row.id)).map(o=>`<option value="${o.id}" ${val===o.id?"selected":""}>${esc(o.name_ar)}</option>`).join("")}</select></label>`;
   if(f.t==="enum")return `<label>${f.label}<select name="${f.name}">${f.opts.map(o=>`<option ${val===o?"selected":""}>${o}</option>`).join("")}</select></label>`;
   const dir=["slug","code","num","int"].includes(f.t)?' dir="ltr"':"";
   return `<label>${f.label}<input type="text" name="${f.name}" value="${esc(val??"")}" ${f.req?"required":""}${dir}${f.t==="slug"?' pattern="[a-z0-9]+(-[a-z0-9]+)*"':""}></label>`}).join("")
  +(C.items?`<fieldset><legend>منتجات الباقة</legend>${prods.map(p=>`<label><span><input type="checkbox" name="bi" value="${p.id}" ${sel.has(p.id)?"checked":""}> ${esc(p.name_ar)}</span></label>`).join("")||"لا توجد منتجات"}</fieldset>`:"")
  +`<div class="btns"><button class="btn">حفظ</button><a class="btn ghost" href="#/admin/${sec}">إلغاء</a></div></form>`}
 return `<h2>${C.title}</h2><table class="t"><tbody>${(data||[]).map(r=>`<tr><td>${esc(r[C.label])}</td><td>${r.status?stAr(r.status):(r.is_active===false?"موقوف":"")}</td><td><a class="btn sm ghost" href="#/admin/${sec}?id=${r.id}">تعديل</a> <button class="btn sm ghost" data-crdel="${r.id}">حذف</button></td></tr>`).join("")||'<tr><td>لا يوجد شيء بعد</td></tr>'}</tbody></table><p><a class="btn sm" href="#/admin/${sec}?id=new">+ إضافة</a></p>${form}`;
}
function bindCrud(sec){
 const C=CRUD[sec];if(!C)return;
 document.querySelectorAll("[data-crdel]").forEach(b=>b.onclick=async()=>{if(!confirm("حذف هذا العنصر؟"))return;const {error}=await sb.from(C.table).delete().eq("id",b.dataset.crdel);toast(error?em(error):"تم الحذف",!!error);await loadBase();route()});
 const f=$("#crf");if(!f)return;
 f.onsubmit=async e=>{e.preventDefault();const row={};
  for(const x of C.f){const el=f.elements[x.name];if(!el)continue;let v=x.t==="bool"?el.checked:el.value;
   if(x.t==="int"||x.t==="num")v=v===""?null:Number(v);else if(v==="")v=null;if(x.t==="code"&&v)v=v.toUpperCase();row[x.name]=v}
  if(sec==="coupons"&&row.per_user_limit==null)row.per_user_limit=1;
  const id=f.dataset.id;let r=id?await sb.from(C.table).update(row).eq("id",id).select("id").single():await sb.from(C.table).insert(row).select("id").single();
  if(r.error)return toast(em(r.error),1);
  if(C.items){const bid=r.data.id;await sb.from("bundle_items").delete().eq("bundle_id",bid);const ps=[...f.querySelectorAll('[name=bi]:checked')].map(x=>({bundle_id:bid,product_id:x.value}));if(ps.length){const ir=await sb.from("bundle_items").insert(ps);if(ir.error)return toast(em(ir.error),1)}}
  toast("تم الحفظ");await loadBase();location.hash="#/admin/"+sec}
}
async function settingsView(){
 const {data}=await sb.from("site_settings").select("*").order("key");
 return `<h2>إعدادات الموقع</h2>${(data||[]).map(r=>`<form class="form" data-skey="${esc(r.key)}"><label><b dir="ltr">${esc(r.key)}</b><textarea dir="ltr" rows="4">${esc(JSON.stringify(r.value,null,1))}</textarea></label><button class="btn sm">حفظ</button></form>`).join("")}<div class="notice">الدفع الإلكتروني لا يُفعَّل من هنا؛ يتطلب مسار دفع قانونياً وربطاً برمجياً.</div>`}
function bindSettings(){document.querySelectorAll("[data-skey]").forEach(f=>f.onsubmit=async e=>{e.preventDefault();let v;try{v=JSON.parse(f.querySelector("textarea").value)}catch(x){return toast("JSON غير صالح",1)}
 const {error}=await sb.from("site_settings").update({value:v,updated_at:new Date().toISOString()}).eq("key",f.dataset.skey);toast(error?em(error):"تم الحفظ",!!error)})}
async function AdminProduct(id){
 if(!isAdmin())return layout('<div class="page wrap"><div class="empty"><b>للإدارة فقط</b></div></div>');
 let p={status:"draft",product_type:"file",currency:"SAR"},file=null;
 if(id!=="new"){const r=await sb.from("products").select("*").eq("id",id).maybeSingle();if(r.data)p=r.data;const f=await sb.from("product_files").select("*").eq("product_id",id).eq("is_primary",true).maybeSingle();file=f.data}
 const opt=(arr,v)=>'<option value="">—</option>'+arr.map(x=>`<option value="${x.id}" ${v===x.id?"selected":""}>${esc(x.name_ar)}</option>`).join("");
 return layout(`<div class="page wrap"><h1>${id==="new"?"منتج جديد":"تعديل المنتج"}</h1><form id="pf2" class="form">
 <label>الاسم<input type="text" name="name_ar" required value="${esc(p.name_ar||"")}"></label><label>المعرّف (إنجليزي)<input type="text" name="slug" required dir="ltr" value="${esc(p.slug||"")}"></label>
 <label>وصف مختصر<input type="text" name="short_description" value="${esc(p.short_description||"")}"></label><label>الوصف<textarea name="description">${esc(p.description||"")}</textarea></label>
 <label>التصنيف<select name="category_id">${opt(ST.cats,p.category_id)}</select></label><label>الصف<select name="grade_id">${opt(ST.grades,p.grade_id)}</select></label><label>المادة<select name="subject_id">${opt(ST.subjects,p.subject_id)}</select></label>
 <label>النوع<select name="product_type"><option value="file" ${p.product_type==="file"?"selected":""}>ملف</option><option value="presentation" ${p.product_type==="presentation"?"selected":""}>عرض تقديمي</option></select></label>
 <label>السعر (ر.س، اتركه فارغاً إن لم يحدد)<input type="text" inputmode="decimal" name="price" dir="ltr" value="${p.price??""}"></label><label>سعر التخفيض<input type="text" inputmode="decimal" name="sale_price" dir="ltr" value="${p.sale_price??""}"></label>
 <label>الحالة<select name="status">${["draft","coming_soon","published","archived"].map(s=>`<option value="${s}" ${p.status===s?"selected":""}>${stAr(s)}</option>`).join("")}</select></label>
 <label>نوع الملف (مثل PDF)<input type="text" name="file_type" value="${esc(p.file_type||"")}"></label>
 <label>صورة الغلاف (png/jpg/webp)<input type="file" name="cover" accept="image/png,image/jpeg,image/webp"></label>
 <label>الملف الأصلي (خاص، لا يظهر للعامة) ${file?`<small>الحالي: ${esc(file.file_name)}</small>`:""}<input type="file" name="orig"></label>
 <button class="btn">حفظ</button> <a class="btn ghost" href="#/admin/products">رجوع</a></form></div>`);
}
function bindAdminProduct(id){const f=$("#pf2");if(!f)return;f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector("button.btn");b.disabled=true;
 const num=v=>v===""||v==null?null:Number(v);
 const row={name_ar:f.name_ar.value,slug:f.slug.value,short_description:f.short_description.value||null,description:f.description.value||null,category_id:f.category_id.value||null,grade_id:f.grade_id.value||null,subject_id:f.subject_id.value||null,product_type:f.product_type.value,price:num(f.price.value),sale_price:num(f.sale_price.value),status:f.status.value,file_type:f.file_type.value||null};
 const cov=f.cover.files[0],orig=f.orig.files[0];
 let pid=id;
 let r=id==="new"?await sb.from("products").insert(row).select("id").single():await sb.from("products").update(row).eq("id",id).select("id").single();
 if(r.error){b.disabled=false;return toast(em(r.error),1)}pid=r.data.id;
 if(cov){const path=`covers/${pid}-${Date.now()}.${(cov.name.split(".").pop()||"png").toLowerCase()}`;const u=await sb.storage.from("public-assets").upload(path,cov,{upsert:true});if(u.error){b.disabled=false;return toast(em(u.error),1)}await sb.from("products").update({cover_path:path}).eq("id",pid)}
 if(orig){const path=`${pid}/${Date.now()}-${orig.name.replace(/[^A-Za-z0-9._-]/g,"_")}`;const u=await sb.storage.from("product-files").upload(path,orig);if(u.error){b.disabled=false;return toast(em(u.error),1)}
  await sb.from("product_files").delete().eq("product_id",pid).eq("is_primary",true);
  const pf=await sb.from("product_files").insert({product_id:pid,storage_path:path,file_name:orig.name,mime_type:orig.type||null,size_bytes:orig.size,is_primary:true});if(pf.error){b.disabled=false;return toast(em(pf.error),1)}
  await sb.from("products").update({file_size_bytes:orig.size}).eq("id",pid)}
 toast("تم الحفظ");location.hash="#/admin/products"}}
// ---------- router ----------
async function route(){
 const h=location.hash||"#/";const [pathRaw,qs]=h.slice(1).split("?");const q=Object.fromEntries(new URLSearchParams(qs||""));const seg=pathRaw.split("/").filter(Boolean);
 const app=$("#app");app.innerHTML=layout('<div class="page wrap"><div class="empty">جارٍ التحميل…</div></div>');document.title="ROYA EDU | رؤى التعليمية";
 let html,bind=()=>{};
 try{
  const k=seg[0]||"";
  if(k==="")html=await Home();
  else if(k==="catalog"){html=await Catalog(q);bind=bindCatalog}
  else if(k==="product"){html=await Product(seg[1]);bind=()=>bindProduct(seg[1])}
  else if(k==="bundles"){html=await Bundles();bind=bindBundles}
  else if(k==="browse")html=await Browse(q);
  else if(k==="cart"){html=await Cart();bind=bindCart}
  else if(k==="checkout"){html=await Checkout();bind=bindCheckout}
  else if(k==="order"){html=await Order(seg[1]);bind=bindOrder}
  else if(["login","register","reset"].includes(k)){html=await Auth(k,q);bind=()=>bindAuth(k,q)}
  else if(k==="account"){html=await Account();bind=bindAccount}
  else if(k==="library"){html=await Library();bind=bindLibrary}
  else if(k==="wishlist")html=await Wishlist();
  else if(k==="page")html=await Page(seg[1]);
  else if(k==="admin"&&seg[1]==="product"){html=await AdminProduct(seg[2]);bind=()=>bindAdminProduct(seg[2])}
  else if(k==="admin"){html=await Admin(seg[1]||"");bind=()=>bindAdmin(seg[1]||"")}
  else html=layout('<div class="page wrap"><div class="empty"><b>الصفحة غير موجودة</b><a href="#/">الرئيسية</a></div></div>');
 }catch(e){console.error(e);html=layout(`<div class="page wrap"><div class="notice">تعذّر تحميل الصفحة: ${esc(em(e))}</div></div>`)}
 app.innerHTML=html;bind();window.scrollTo(0,0);
}
window.addEventListener("hashchange",route);
sb.auth.onAuthStateChange((ev)=>{if(ev==="PASSWORD_RECOVERY"){const p=prompt("كلمة المرور الجديدة (8 أحرف على الأقل):");if(p&&p.length>=8)sb.auth.updateUser({password:p}).then(r=>toast(r.error?em(r.error):"تم تغيير كلمة المرور",!!r.error))}});
(async()=>{await loadBase();await loadUser();route()})();
})();
