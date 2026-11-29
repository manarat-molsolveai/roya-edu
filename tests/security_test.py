import json,urllib.request,secrets,sys,os,time
U="https://rfoqeljcsrknbmgntcbx.supabase.co";K="sb_publishable_fp5EWp-UkQBpwx7M9bqtZg_o-96bj2x"
MT=os.environ['SUPABASE_ACCESS_TOKEN']
res=[]
def rq(method,url,body=None,tok=None,hdr=None,raw=None,key=K):
    h={"apikey":key,"Content-Type":"application/json"}
    if tok:h["Authorization"]="Bearer "+tok
    if hdr:h.update(hdr)
    data=raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    r=urllib.request.Request(url,data=data,method=method,headers=h)
    try:
        with urllib.request.urlopen(r,timeout=40) as f:return f.status,f.read().decode("utf-8","replace")
    except urllib.error.HTTPError as e:return e.code,e.read().decode()
def mq(sql):
    r=urllib.request.Request("https://api.supabase.com/v1/projects/rfoqeljcsrknbmgntcbx/database/query",data=json.dumps({"query":sql}).encode(),method="POST",headers={"Authorization":"Bearer "+MT,"Content-Type":"application/json","User-Agent":"curl/8"})
    return json.loads(urllib.request.urlopen(r,timeout=60).read())
def T(name,ok,detail=""):
    res.append((name,ok,detail));print(("PASS " if ok else "FAIL ")+name,detail[:110])
def signup(tag):
    em=f"zz-test-{tag}-{secrets.token_hex(3)}@test-roya.dev";pw=secrets.token_urlsafe(18)
    uid=mq(f"insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change,email_change_token_new) values ('00000000-0000-0000-0000-000000000000',gen_random_uuid(),'authenticated','authenticated','{em}',extensions.crypt('{pw}',extensions.gen_salt('bf')),now(),'{{\"provider\":\"email\",\"providers\":[\"email\"]}}','{{}}',now(),now(),'','','','') returning id")[0]["id"]
    s,b=rq("POST",U+"/auth/v1/token?grant_type=password",{"email":em,"password":pw})
    j=json.loads(b)
    if "access_token" not in j:return em,None,uid,b
    return em,j["access_token"],uid,b
rest=lambda p:U+"/rest/v1/"+p
# ---- anon
s,b=rq("GET",rest("products?select=slug,price,status"));T("anon can list products",s==200 and len(json.loads(b))>=5,b)
j=json.loads(b);T("anon sees only published/coming_soon",all(x["status"] in("published","coming_soon") for x in j))
for t in["orders","order_items","payments","entitlements","download_grants","download_logs","carts","audit_logs","product_files","coupons"]:
    s,b=rq("GET",rest(t+"?select=*"));T(f"anon cannot read {t}",(s in(401,403)) or (s==200 and b.strip()=="[]"),f"{s} {b}")
s,b=rq("GET",rest("profiles?select=*"));T("anon cannot read profiles",s in(401,403) or b.strip()=="[]",f"{s} {b}")
s,b=rq("POST",rest("products"),{"name_ar":"x","slug":"hack"});T("anon cannot insert product",s>=400,f"{s} {b}")
s,b=rq("POST",U+"/rest/v1/rpc/request_download",{"p_product":"00000000-0000-0000-0000-000000000000"});T("anon cannot request_download",s>=400,f"{s} {b}")
s,b=rq("POST",U+"/rest/v1/rpc/admin_stats",{});T("anon cannot call admin_stats",s>=400,f"{s} {b}")
for so in("newest","best","price_asc"):
    s,b=rq("POST",U+"/rest/v1/rpc/search_products",{"p_sort":so,"p_q":"الغذائية"});T(f"anon search_products sort={so} works",s==200 and len(json.loads(b))>=1,f"{s} {b[:60]}")
# ---- user A and B
ea,ta,ia,raw=signup("a");eb,tb,ib,_=signup("b")
if not ta:
    T("signup returns session (email confirmation off?)",False,raw);print(json.dumps(res));sys.exit(1)
T("signup works",True,ea)
s,b=rq("GET",rest("profiles?select=*"),tok=ta);j=json.loads(b);T("user sees only own profile",len(j)==1 and j[0]["id"]==ia and j[0]["role"]=="customer",b)
s,b=rq("PATCH",rest(f"profiles?id=eq.{ia}"),{"role":"admin"},tok=ta,hdr={"Prefer":"return=representation"})
role=mq(f"select role from profiles where id='{ia}'")[0]["role"];T("user cannot self-promote to admin",role=="customer",f"{s} role={role}")
s,b=rq("POST",rest("products"),{"name_ar":"x","slug":"hack"},tok=ta);T("customer cannot insert product",s>=400,f"{s} {b}")
s,b=rq("POST",U+"/rest/v1/rpc/admin_stats",{},tok=ta);T("customer cannot call admin_stats",s>=400 or "error" in b.lower() or "forbidden" in b.lower(),f"{s} {b}")
s,b=rq("POST",rest("orders"),{"user_id":ia,"subtotal":0,"total":0},tok=ta);T("customer cannot insert order directly",s>=400,f"{s} {b}")
s,b=rq("POST",rest("entitlements"),{"user_id":ia,"product_id":json.loads(rq("GET",rest("products?select=id&limit=1"))[1])[0]["id"]},tok=ta);T("customer cannot grant self entitlement",s>=400,f"{s} {b}")
s,b=rq("POST",U+"/rest/v1/rpc/create_order",{},tok=ta);T("create_order with empty cart rejected",s>=400 and "cart_empty" in b,f"{s} {b}")
s,b=rq("POST",U+"/rest/v1/rpc/admin_confirm_payment",{"p_order":"00000000-0000-0000-0000-000000000000","p_provider":"x","p_reference":"x","p_amount":1},tok=ta);T("customer cannot confirm payment",s>=400,f"{s} {b}")
# ---- purchase flow with admin-created test product
pid=mq("insert into products(name_ar,slug,price,status,product_type,file_type) values ('منتج اختبار','zz-test-product',5.00,'published','file','TXT') returning id")[0]["id"]
# admin upload via throwaway admin
ead,tad,iad,_=signup("admin");mq(f"update profiles set role='admin' where id='{iad}'")
# re-login for fresh JWT not needed (role from table)
path=f"{pid}/test.txt"
s,b=rq("POST",U+"/storage/v1/object/product-files/"+path,tok=tad,raw=b"SECRET-ORIGINAL-FILE",hdr={"Content-Type":"text/plain"});T("admin can upload original to private bucket",s in(200,201),f"{s} {b}")
s,b=rq("POST",U+"/storage/v1/object/product-files/"+f"{pid}/hack.txt",tok=ta,raw=b"x",hdr={"Content-Type":"text/plain"});T("customer cannot upload to private bucket",s>=400,f"{s} {b}")
s,b=rq("POST",U+"/storage/v1/object/public-assets/hack.txt",tok=ta,raw=b"x",hdr={"Content-Type":"text/plain"});T("customer cannot upload to public bucket",s>=400,f"{s} {b}")
mq(f"insert into product_files(product_id,storage_path,file_name,mime_type,size_bytes,is_primary) values ('{pid}','{path}','test.txt','text/plain',20,true)")
s,b=rq("GET",U+"/storage/v1/object/public/product-files/"+path);T("private file not reachable via public URL",s>=400,f"{s}")
s,b=rq("GET",U+"/storage/v1/object/authenticated/product-files/"+path,tok=ta);T("customer cannot read original without purchase",s>=400,f"{s} {b}")
s,b=rq("GET",U+"/storage/v1/object/authenticated/product-files/"+path);T("anon cannot read original",s>=400,f"{s}")
s,b=rq("POST",U+"/rest/v1/rpc/request_download",{"p_product":pid},tok=ta);T("request_download refused before purchase",s>=400 and "not_entitled" in b,f"{s} {b}")
s,b=rq("POST",U+"/storage/v1/object/sign/product-files/"+path,{"expiresIn":60},tok=ta);T("customer cannot sign URL without grant",s>=400,f"{s} {b}")
s,b=rq("POST",U+"/rest/v1/rpc/ensure_cart",{},tok=ta);cart=json.loads(b)
s,b=rq("POST",rest("cart_items"),{"cart_id":cart,"product_id":pid},tok=ta);T("customer adds to own cart",s in(200,201),f"{s} {b}")
s,b=rq("POST",rest("cart_items"),{"cart_id":cart,"product_id":pid},tok=tb);T("user B cannot write into A's cart",s>=400,f"{s} {b}")
s,b=rq("POST",U+"/rest/v1/rpc/create_order",{},tok=ta);oid=json.loads(b) if s==200 else None;T("create_order succeeds (server price)",s==200,f"{s} {b}")
tot=mq(f"select total,status from orders where id='{oid}'")[0];T("order total computed server-side = 5.00",float(tot["total"])==5.0 and tot["status"]=="pending",str(tot))
s,b=rq("GET",rest(f"orders?id=eq.{oid}"),tok=tb);T("user B cannot read A's order",b.strip()=="[]",b)
s,b=rq("POST",U+"/rest/v1/rpc/request_download",{"p_product":pid},tok=ta);T("download refused while order unpaid",s>=400,f"{s} {b}")
s,b=rq("PATCH",rest(f"orders?id=eq.{oid}"),{"status":"paid"},tok=ta,hdr={"Prefer":"return=representation"});st=mq(f"select status from orders where id='{oid}'")[0]["status"];T("customer cannot mark own order paid",st=="pending",f"{s} status={st}")
ref="TEST-"+secrets.token_hex(3)
s,b=rq("POST",U+"/rest/v1/rpc/admin_confirm_payment",{"p_order":oid,"p_provider":"bank_transfer","p_reference":ref,"p_amount":1,"p_currency":"SAR"},tok=tad);T("confirm rejected on wrong amount",s>=400,f"{s} {b}")
s,b=rq("POST",U+"/rest/v1/rpc/admin_confirm_payment",{"p_order":oid,"p_provider":"bank_transfer","p_reference":ref,"p_amount":5,"p_currency":"SAR"},tok=tad);T("admin confirms payment with correct amount",s in(200,204),f"{s} {b}")
s,b=rq("POST",U+"/rest/v1/rpc/admin_confirm_payment",{"p_order":oid,"p_provider":"bank_transfer","p_reference":ref,"p_amount":5,"p_currency":"SAR"},tok=tad);n=mq(f"select count(*) c from entitlements where order_id='{oid}'")[0]["c"];T("repeat confirmation is idempotent (1 entitlement)",int(n)==1,f"{s} ent={n}")
s,b=rq("POST",U+"/rest/v1/rpc/request_download",{"p_product":pid},tok=ta);path2=json.loads(b) if s==200 else None;T("owner gets download grant after payment",s==200 and path2==path,f"{s} {b}")
s,b=rq("POST",U+"/storage/v1/object/sign/product-files/"+path,{"expiresIn":60},tok=ta);ok=s==200
T("owner can sign URL",ok,f"{s} {b[:60]}")
if ok:
    u=json.loads(b)["signedURL"];u=U+"/storage/v1"+u if u.startswith("/object") else U+u
    r=urllib.request.urlopen(u,timeout=30).read();T("signed URL returns the original file",r==b"SECRET-ORIGINAL-FILE")
s,b=rq("POST",U+"/rest/v1/rpc/request_download",{"p_product":pid},tok=tb);T("non-owner B cannot request download",s>=400,f"{s} {b}")
s,b=rq("POST",U+"/storage/v1/object/sign/product-files/"+path,{"expiresIn":60},tok=tb);T("non-owner B cannot sign URL",s>=400,f"{s} {b}")
s,b=rq("POST",U+"/rest/v1/rpc/admin_refund_order",{"p_order":oid},tok=tad);T("admin refund ok",s in(200,204),f"{s} {b}")
s,b=rq("POST",U+"/rest/v1/rpc/request_download",{"p_product":pid},tok=ta);T("download refused after refund",s>=400,f"{s} {b}")
# XSS / injection sanity: slug check constraint
s,b=rq("POST",rest("products"),{"name_ar":"x","slug":"Bad Slug!"},tok=tad);T("slug constraint blocks bad slug",s>=400,f"{s}")
# cleanup
rq("DELETE",U+"/storage/v1/object/product-files",{"prefixes":[path]},tok=tad)
mq(f"delete from payments where order_id='{oid}'; delete from download_grants where user_id in ('{ia}','{ib}','{iad}'); delete from download_logs where user_id='{ia}'; delete from entitlements where product_id='{pid}'; delete from coupon_usage where order_id='{oid}'; delete from order_items where order_id='{oid}'; delete from orders where id='{oid}'; delete from product_files where product_id='{pid}'; delete from products where id='{pid}'")
mq(f"delete from audit_logs where actor_id in ('{ia}','{ib}','{iad}') or true and false")
try: mq(f"delete from auth.users where id in ('{ia}','{ib}','{iad}')")
except Exception as e: print("cleanup users:",e)
left=mq("select (select count(*) from auth.users where email like 'zz-test-%') u,(select count(*) from products where slug like 'zz-test%') p")[0];T("test data cleaned up",left["u"]==0 and left["p"]==0,str(left))
p=sum(1 for r in res if r[1]);print(f"\n{p}/{len(res)} passed")
json.dump(res,open("security_results.json","w"),ensure_ascii=False,indent=1)
