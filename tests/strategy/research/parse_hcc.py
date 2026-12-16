"""قراءة ملفات تاريخ MT5 (.hcc): سجلات MqlRates بطول 60 بايت (time,o,h,l,c,tick_vol,spread,real_vol).
تصحيح 2026-12-15 بعد التدقيق المستقل: الملف بيه **سجلات ملخص يومية** بتوقيت منتصف الليل حسب ساعة السيرفر
(حجم تيك ضخم، ومداها يغطي اليوم كله). هاي مو شموع دقيقة وتنشال. وأي سجل حجمه أكبر من 20 ألف تيك ينشال كمان."""
import struct,sys
DROPPED={"midnight":0,"tickvol":0}
def parse(fn):
    b=open(fn,'rb').read(); n=len(b); out=[]; off=0
    def ok(o):
        if o+60>n: return False
        t=struct.unpack_from('<q',b,o)[0]
        if not (946684800<=t<=1893456000): return False
        op,h,l,c=struct.unpack_from('<4d',b,o+8)
        return 100<op<20000 and l<=op<=h and l<=c<=h and h-l<op*0.2
    while off<n-60:
        if ok(off):
            t=struct.unpack_from('<q',b,off)[0]; op,h,l,c=struct.unpack_from('<4d',b,off+8); tv=struct.unpack_from('<q',b,off+40)[0]; sp=struct.unpack_from('<i',b,off+48)[0]
            if t%86400==0: DROPPED["midnight"]+=1
            elif tv>20000: DROPPED["tickvol"]+=1
            else: out.append((t,op,h,l,c,sp))
            off+=60
        else: off+=1
    return out
if __name__=="__main__":
    rows=[]
    for fn in sys.argv[2:]: rows+=parse(fn)
    rows=sorted({r[0]:r for r in rows}.values())
    with open(sys.argv[1],'w') as f:
        for r in rows: f.write("%d,%.3f,%.3f,%.3f,%.3f,%d\n"%r)
    print(len(rows),DROPPED)
