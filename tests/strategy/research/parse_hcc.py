import struct,sys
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
            t=struct.unpack_from('<q',b,off)[0]; op,h,l,c=struct.unpack_from('<4d',b,off+8); sp=struct.unpack_from('<i',b,off+48)[0]
            out.append((t,op,h,l,c,sp)); off+=60
        else: off+=1
    return out
rows=[]
for fn in sys.argv[2:]: rows+=parse(fn)
rows=sorted({r[0]:r for r in rows}.values())
with open(sys.argv[1],'w') as f:
    for r in rows: f.write("%d,%.3f,%.3f,%.3f,%.3f,%d\n"%r)
print(len(rows))
