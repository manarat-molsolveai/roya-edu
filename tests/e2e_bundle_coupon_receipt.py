import json,urllib.request,secrets,sys
import os;exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'security_test.py')).read().split('# ---- anon')[0])
rest=lambda p:U+"/rest/v1/"+p
rpc=lambda n,b,tok:rq("POST",U+"/rest/v1/rpc/"+n,b,tok=tok)
ids={}
try:
    p1=mq("insert into products(name_ar,slug,price,status,file_type) values ('اختبار ١','zz-test-p1',10,'published','PDF') returning id")[0]["id"]
    p2=mq("insert into products(name_ar,slug,price,status,file_type) values ('اختبار ٢','zz-test-p2',20,'published','PDF') returning id")[0]["id"]
    b=mq("insert into bundles(slug,name_ar,price,status) values ('zz-test-bundle','باقة اختبار',24,'published') returning id")[0]["id"]
    mq(f"insert into bundle_items values ('{b}','{p1}'),('{b}','{p2}')")
    mq("insert into coupons(code,discount_type,discount_value,per_user_limit) values ('ZZCP20','percent',20,1),('ZZOLD','percent',50,1),('ZZINACT','fixed',5,1)")
    mq("update coupons set ends_at=now()-interval '1 day' where code='ZZOLD'; update coupons set is_active=false where code='ZZINACT'")
    ea,ta,ia,_=signup("bc");eb,tb,ib,_=signup("other");ead,tad,iad,_=signup("adm");mq(f"update profiles set role='admin' where id='{iad}'")
    s,bd=rq("GET",rest("bundles?select=slug,price"));T("anon sees published bundle",any(x["slug"]=="zz-test-bundle" for x in json.loads(bd)))
    s,bd=rq("GET",rest("coupons?select=code"));T("anon cannot list coupons",s>=400 or bd.strip()=="[]")
    s,bd=rq("GET",rest("coupons?select=code"),tok=ta);T("customer cannot list coupons",bd.strip()=="[]",bd)
    s,cid=rpc("ensure_cart",{},ta);cid=json.loads(cid)
    s,bd=rq("POST",rest("cart_items"),{"cart_id":cid,"bundle_id":b},tok=ta);T("customer adds bundle to cart",s in(200,201),f"{s} {bd}")
    s,bd=rpc("preview_cart",{"p_coupon":None},ta);j=json.loads(bd);T("bundle price from server = 24",float(j["total"])==24.0,bd[:120])
    s,bd=rpc("preview_cart",{"p_coupon":"ZZCP20"},ta);j=json.loads(bd);T("20% coupon -> 19.20",abs(float(j["total"])-19.2)<0.01,bd[:160])
    for c,n in(("ZZOLD","expired coupon rejected"),("ZZINACT","inactive coupon rejected"),("NOPE","unknown coupon rejected")):
        s,bd=rpc("preview_cart",{"p_coupon":c},ta);j=json.loads(bd);T(n,j.get("coupon_error") is not None,bd[:120])
    s,bd=rpc("create_order",{"p_coupon":"ZZOLD"},ta);T("create_order refuses expired coupon",s>=400,f"{s} {bd}")
    s,bd=rpc("create_order",{"p_coupon":"ZZCP20","p_note":"اختبار"},ta);oid=json.loads(bd) if s==200 else None;T("order with bundle + coupon created",s==200,f"{s} {bd}")
    o=mq(f"select total,discount,status from orders where id='{oid}'")[0];T("order total 19.20 / discount 4.80",float(o["total"])==19.2 and float(o["discount"])==4.8,str(o))
    # receipts
    path=f"{ia}/receipt.png";png=bytes.fromhex("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000001e221bc330000000049454e44ae426082")
    s,bd=rq("POST",U+"/storage/v1/object/receipts/"+path,tok=ta,raw=png,hdr={"Content-Type":"image/png"});T("customer uploads receipt to own folder",s in(200,201),f"{s} {bd}")
    s,bd=rq("POST",U+"/storage/v1/object/receipts/"+f"{ib}/x.png",tok=ta,raw=png,hdr={"Content-Type":"image/png"});T("customer cannot upload into another user's folder",s>=400,f"{s}")
    s,bd=rq("POST",U+"/storage/v1/object/receipts/"+f"{ia}/x.exe",tok=ta,raw=b"MZ",hdr={"Content-Type":"application/x-msdownload"});T("receipt bucket rejects non-image/PDF",s>=400,f"{s} {bd[:80]}")
    s,bd=rq("GET",U+"/storage/v1/object/authenticated/receipts/"+path,tok=tb);T("other customer cannot read receipt",s>=400,f"{s}")
    s,bd=rq("GET",U+"/storage/v1/object/authenticated/receipts/"+path);T("anon cannot read receipt",s>=400,f"{s}")
    s,bd=rpc("attach_receipt",{"p_order":oid,"p_path":path},tb);T("other customer cannot attach to my order",s>=400,f"{s} {bd}")
    s,bd=rpc("attach_receipt",{"p_order":oid,"p_path":path},ta);T("owner attaches receipt",s in(200,204),f"{s} {bd}")
    s,bd=rq("GET",U+"/storage/v1/object/authenticated/receipts/"+path,tok=tad);T("admin can read receipt",s==200,f"{s}")
    # payment
    ref="ZZ-"+secrets.token_hex(3)
    s,bd=rpc("admin_confirm_payment",{"p_order":oid,"p_provider":"bank_transfer","p_reference":ref,"p_amount":24,"p_currency":"SAR"},tad);T("confirm with pre-coupon amount rejected",s>=400,f"{s} {bd}")
    s,bd=rpc("admin_confirm_payment",{"p_order":oid,"p_provider":"bank_transfer","p_reference":ref,"p_amount":19.2,"p_currency":"SAR"},tad);T("confirm with discounted amount ok",s in(200,204),f"{s} {bd}")
    n=mq(f"select count(*) c from entitlements where user_id='{ia}' and product_id in ('{p1}','{p2}')")[0]["c"];T("bundle grants both products",int(n)==2,f"ent={n}")
    s,bd=rpc("attach_receipt",{"p_order":oid,"p_path":path},ta);T("receipt cannot be attached after payment",s>=400,f"{s} {bd}")
    # coupon reuse
    s,bd=rq("POST",rest("cart_items"),{"cart_id":cid,"product_id":p1},tok=ta);s2,bd2=rpc("create_order",{"p_coupon":None},ta);T("cannot re-buy an owned product",s2>=400 and "already_owned" in bd2,f"{s2} {bd2}")
    mq(f"delete from cart_items where cart_id='{cid}'")
    p3=mq("insert into products(name_ar,slug,price,status,file_type) values ('اختبار ٣','zz-test-p3',30,'published','PDF') returning id")[0]["id"]
    rq("POST",rest("cart_items"),{"cart_id":cid,"product_id":p3},tok=ta)
    s,bd=rpc("create_order",{"p_coupon":"ZZCP20"},ta);T("per-user coupon limit enforced on 2nd use",s>=400,f"{s} {bd}")
    # refund revokes both
    s,bd=rpc("admin_refund_order",{"p_order":oid},tad);n=mq(f"select count(*) c from entitlements where user_id='{ia}' and revoked_at is null and product_id in ('{p1}','{p2}')")[0]["c"];T("refund revokes bundle entitlements",s in(200,204) and int(n)==0,f"{s} active={n}")
finally:
    try:
        rq("DELETE",U+"/storage/v1/object/receipts",{"prefixes":[path]},tok=tad)
    except Exception:pass
    us="select id from auth.users where email like 'zz-test-%'"
    for q in (f"delete from payments where order_id in (select id from orders where user_id in ({us}))",f"delete from coupon_usage where user_id in ({us})",f"delete from orders where user_id in ({us})",f"delete from download_grants where user_id in ({us})",f"delete from download_logs where user_id in ({us})",f"delete from entitlements where user_id in ({us})","delete from cart_items where cart_id in (select id from carts where user_id in (select id from auth.users where email like 'zz-test-%'))","delete from bundle_items where bundle_id in (select id from bundles where slug like 'zz-test%')","delete from bundles where slug like 'zz-test%'","delete from coupons where code like 'ZZ%'","delete from products where slug like 'zz-test%'","delete from auth.users where email like 'zz-test-%'"):
        try:mq(q)
        except Exception as e:print("cleanup err",q[:50])
    left=mq("select (select count(*) from auth.users where email like 'zz-test-%') u,(select count(*) from products where slug like 'zz-test%') p,(select count(*) from coupons where code like 'ZZ%') c,(select count(*) from bundles where slug like 'zz-test%') b,(select count(*) from storage.objects where bucket_id='receipts') r")[0]
    T("test data cleaned up",all(int(v)==0 for v in left.values()),str(left))
    p=sum(1 for r in res if r[1]);print(f"\n{p}/{len(res)} passed")
    json.dump(res,open("e2e_results.json","w"),ensure_ascii=False,indent=1)
