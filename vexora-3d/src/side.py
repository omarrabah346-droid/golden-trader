import math,random
src=open("/tmp/gen/bg.py").read();exec(src[:src.index("W,H=1920,1080")])
random.seed(5)
W,H=300,1000
defs=src[src.index("defs='''")+8:src.index("</defs>'''")+7].replace("<filter id=\"blur\" x=\"-20%\" y=\"-20%\" width=\"140%\" height=\"140%\"><feGaussianBlur stdDeviation=\"14\"/>","<filter id=\"blur\" x=\"-20%\" y=\"-20%\" width=\"140%\" height=\"140%\"><feGaussianBlur stdDeviation=\"7\"/>")
def wa(t): return 5+30*math.sin(math.pi*t)+4
def wb(t): return 5+40*math.sin(math.pi*t)+4
def wc(t): return 4+22*math.sin(math.pi*t)+3
out=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMax slice">',defs,
 f'<rect width="{W}" height="{H}" fill="#060504"/>',
 '<radialGradient id="tg" cx=".5" cy="0" r=".9"><stop offset="0" stop-color="#e9bf4f" stop-opacity=".11"/><stop offset="1" stop-color="#e9bf4f" stop-opacity="0"/></radialGradient>',
 f'<rect width="{W}" height="{H}" fill="url(#tg)"/>',
 '<radialGradient id="bg2" cx=".6" cy="1" r=".8"><stop offset="0" stop-color="#e9bf4f" stop-opacity=".15"/><stop offset="1" stop-color="#e9bf4f" stop-opacity="0"/></radialGradient>',
 f'<rect width="{W}" height="{H}" fill="url(#bg2)"/>']
r1,p1=ribbon(((-60,150),(80,40),(200,70),(360,-30)),wa,"a","metal")
r2,p2=ribbon(((-80,1040),(60,820),(200,900),(360,640)),wb,"b","metal2")
r3,p3=ribbon(((-60,900),(90,760),(180,860),(340,560)),wc,"c","metal")
for p in (p1,p2):
    d="M"+" L".join(f"{x:.1f} {y:.1f}" for x,y in p)+"z";out.append(f'<path d="{d}" fill="#e9bf4f" opacity=".18" filter="url(#blur)"/>')
out+=[r1,r2,r3]
# globe
dots="";cx,cy,R=190,800,92
for lat in range(-9,10):
    la=lat/9*math.pi/2;r=R*math.cos(la);n=max(3,int(r/4.2))
    for j in range(n):
        ang=j/n*2*math.pi
        if math.cos(ang)<-.15: continue
        px=cx+r*math.sin(ang);py=cy+R*math.sin(la)
        if random.random()<.8: dots+=f'<circle cx="{px:.1f}" cy="{py:.1f}" r="1.5"/>'
out.append(f'<circle cx="{cx}" cy="{cy}" r="{R+8}" fill="#e9bf4f" opacity=".07" filter="url(#blur)"/><g fill="#f3d676" fill-opacity=".55">{dots}</g>')
sc=""
for k in range(10):
    h=34+k*9+random.random()*16
    sc+=f'<path d="M{150+k*15} {690-h-8:.0f}V{698}"/><rect x="{146+k*15}" y="{690-h:.0f}" width="8" height="{h*.7:.0f}" rx="1.2"/>'
out.append(f'<g stroke="#f3d676" stroke-opacity=".6" fill="#e9bf4f" fill-opacity=".22" stroke-width="1.2">{sc}</g>')
out.append('</svg>')
open("/tmp/gen/side.svg","w").write("".join(out))
