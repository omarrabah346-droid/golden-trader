import math,random
random.seed(11)
def bez(p0,p1,p2,p3,n=40):
    pts=[]
    for i in range(n+1):
        t=i/n;u=1-t
        x=u**3*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t**3*p3[0]
        y=u**3*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t**3*p3[1]
        pts.append((x,y))
    return pts
def normals(pts):
    out=[]
    for i,(x,y) in enumerate(pts):
        a=pts[max(0,i-1)];b=pts[min(len(pts)-1,i+1)]
        dx,dy=b[0]-a[0],b[1]-a[1];l=math.hypot(dx,dy) or 1
        out.append((-dy/l,dx/l))
    return out
def ribbon(c,wfun,tag,grad,opac=1):
    pts=bez(*c);nr=normals(pts);n=len(pts)
    L=[(x+nx*wfun(i/(n-1)),y+ny*wfun(i/(n-1))) for (x,y),(nx,ny),i in zip(pts,nr,range(n))]
    R=[(x-nx*wfun(i/(n-1)),y-ny*wfun(i/(n-1))) for (x,y),(nx,ny),i in zip(pts,nr,range(n))]
    poly=L+R[::-1]
    d="M"+" L".join(f"{x:.1f} {y:.1f}" for x,y in poly)+"z"
    s=f'<path d="{d}" fill="url(#{grad})" opacity="{opac}"/>'
    # fan lines
    for k in range(-10,11):
        f=k/10
        pl=[(x+nx*wfun(i/(n-1))*f,y+ny*wfun(i/(n-1))*f) for (x,y),(nx,ny),i in zip(pts,nr,range(n))]
        dd="M"+" L".join(f"{x:.1f} {y:.1f}" for x,y in pl)
        o=.12+.5*(1-abs(f))**1.3
        s+=f'<path d="{dd}" fill="none" stroke="url(#ln)" stroke-width="{.7+(1-abs(f))*.9:.2f}" stroke-opacity="{o:.2f}"/>'
    # bright rim edges
    for edge in (L,R):
        dd="M"+" L".join(f"{x:.1f} {y:.1f}" for x,y in edge)
        s+=f'<path d="{dd}" fill="none" stroke="#fff0bd" stroke-width="1.5" stroke-opacity=".8"/>'
    return s,poly
def w1(t): return 8+70*math.sin(math.pi*min(1,max(0,t)))**1.2+10
def w2(t): return 8+58*math.sin(math.pi*t)**1.1+8
def w3(t): return 5+34*math.sin(math.pi*t)+6
W,H=1920,1080
defs='''<defs>
<linearGradient id="metal" gradientUnits="objectBoundingBox" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0c0905"/><stop offset=".28" stop-color="#1c1509"/><stop offset=".43" stop-color="#7a5810"/><stop offset=".49" stop-color="#f3d676"/><stop offset=".55" stop-color="#8a6512"/><stop offset=".72" stop-color="#1a1308"/><stop offset="1" stop-color="#090703"/></linearGradient>
<linearGradient id="metal2" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#090703"/><stop offset=".3" stop-color="#1a1308"/><stop offset=".46" stop-color="#7a5810"/><stop offset=".52" stop-color="#f3d676"/><stop offset=".58" stop-color="#8a6512"/><stop offset=".75" stop-color="#16100a"/><stop offset="1" stop-color="#0a0804"/></linearGradient>
<linearGradient id="dark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#14110c"/><stop offset=".5" stop-color="#0a0907"/><stop offset="1" stop-color="#16120c"/></linearGradient>
<linearGradient id="ln" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e9bf4f" stop-opacity="0"/><stop offset=".3" stop-color="#ffe9a0"/><stop offset=".7" stop-color="#e9bf4f"/><stop offset="1" stop-color="#e9bf4f" stop-opacity="0"/></linearGradient>
<radialGradient id="gA" cx=".1" cy=".15" r=".65"><stop offset="0" stop-color="#e9bf4f" stop-opacity=".14"/><stop offset="1" stop-color="#e9bf4f" stop-opacity="0"/></radialGradient>
<radialGradient id="gB" cx=".92" cy=".92" r=".6"><stop offset="0" stop-color="#e9bf4f" stop-opacity=".13"/><stop offset="1" stop-color="#e9bf4f" stop-opacity="0"/></radialGradient>
<radialGradient id="spot" cx=".5" cy=".05" r=".7"><stop offset="0" stop-color="#fff0bd" stop-opacity=".10"/><stop offset="1" stop-color="#fff0bd" stop-opacity="0"/></radialGradient>
<filter id="blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter>
<filter id="blur2"><feGaussianBlur stdDeviation="2.2"/></filter>
<filter id="glw"><feGaussianBlur stdDeviation="3"/></filter>
</defs>'''
out=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice">',defs,
 f'<rect width="{W}" height="{H}" fill="#050403"/>',f'<rect width="{W}" height="{H}" fill="url(#gA)"/>',f'<rect width="{W}" height="{H}" fill="url(#gB)"/>',f'<rect width="{W}" height="{H}" fill="url(#spot)"/>']
# faint grid
g="".join(f'<path d="M0 {y}H{W}"/>' for y in range(100,H,100))+"".join(f'<path d="M{x} 0V{H}"/>' for x in range(150,W,150))
out.append(f'<g stroke="#e9bf4f" stroke-opacity=".05" fill="none">{g}</g>')
# dark matte folds (depth layers)
for c,wf,op in (((-150,520),(300,380),(700,-120),(1350,-80)),w1,1),:
    pass
# layers: back dark sheets
back=[((-200,700),(380,300),(900,420),(1500,-160),w1),((300,1200),(900,800),(1400,900),(2100,520),w2)]
for c0,c1,c2,c3,wf in back:
    pts=bez(c0,c1,c2,c3);nr=normals(pts);n=len(pts)
    poly=[(x+nx*wf(i/(n-1))*1.9,y+ny*wf(i/(n-1))*1.9) for (x,y),(nx,ny),i in zip(pts,nr,range(n))]+[(x-nx*wf(i/(n-1))*1.9,y-ny*wf(i/(n-1))*1.9) for (x,y),(nx,ny),i in list(zip(pts,nr,range(n)))[::-1]]
    d="M"+" L".join(f"{x:.1f} {y:.1f}" for x,y in poly)+"z"
    out.append(f'<path d="{d}" fill="url(#dark)" stroke="#e9bf4f" stroke-opacity=".18" stroke-width="1.2"/>')
# glow underlay for ribbons
r1,p1=ribbon(((-160,640),(420,260),(980,430),(1560,-120)),w1,"r1","metal")
r2,p2=ribbon(((420,1180),(960,760),(1500,980),(2100,470)),w2,"r2","metal2")
r3,p3=ribbon(((-120,1000),(300,820),(760,980),(1180,760)),w3,"r3","metal")
r4,p4=ribbon(((1200,-60),(1500,260),(1760,120),(2060,360)),w3,"r4","metal2")
for p in (p1,p2):
    d="M"+" L".join(f"{x:.1f} {y:.1f}" for x,y in p)+"z"
    out.append(f'<path d="{d}" fill="#e9bf4f" opacity=".16" filter="url(#blur)"/>')
out+= [r1,r2,r3,r4]
# candlesticks lower-right
cs=""
x0=1420
for k in range(22):
    h=60+random.random()*150;y=930-k*11-random.random()*50
    up=random.random()>.3
    cs+=f'<path d="M{x0+k*22} {y-h*.25:.0f}V{y+h:.0f}" stroke="#e9bf4f" stroke-opacity=".35"/><rect x="{x0+k*22-6}" y="{y:.0f}" width="12" height="{h*.62:.0f}" rx="1.5" fill="#e9bf4f" fill-opacity="{.16 if up else .07}" stroke="#e9bf4f" stroke-opacity=".4"/>'
out.append(f'<g fill="none" stroke-width="1.3">{cs}</g>')
# sparkles
sp=""
for i in range(46):
    x=random.random()*W;y=random.random()*H;r=random.random()*2.2+.6
    sp+=f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r:.1f}" fill="#ffe9a0" fill-opacity="{random.random()*.5+.15:.2f}"/>'
out.append(f'<g filter="url(#glw)">{sp}</g>')
out.append(f'<rect width="{W}" height="{H}" fill="url(#vig)"/>' if False else '')
out.append('</svg>')
open("/tmp/gen/bg.svg","w").write("".join(out))
print(len("".join(out)))
