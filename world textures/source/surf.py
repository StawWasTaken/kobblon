# Kobblon world surfaces, drawn by code so they wrap exactly. Usage: surf.py out_dir name...
import sys,numpy as np
sys.path.insert(0,sys.argv[1]);import png
OUT=sys.argv[2];N=1024
Y,X=np.mgrid[0:N,0:N].astype(np.float32);U,V=(X+.5)/N,(Y+.5)/N
def rng(s): return np.random.default_rng(s)
def blur(a,s):
    """wrapping gaussian, s in 1024-pixels (number or (sy,sx))"""
    sy,sx=(s,s) if np.isscalar(s) else s;f=np.fft.rfftfreq(N);g=np.fft.fftfreq(N)[:,None]
    return np.fft.irfft2(np.fft.rfft2(a)*np.exp(-2*np.pi**2*((f*sx)**2+(g*sy)**2)),s=(N,N)).astype(np.float32)
def noise(seed,s):
    a=blur(rng(seed).normal(size=(N,N)),s);return (a-a.mean())/a.std()
def fbm(seed,s,o=4,k=.5): return sum(k**i*noise(seed+i,s/2**i if np.isscalar(s) else (s[0]/2**i,s[1]/2**i)) for i in range(o))/sum(k**(2*i) for i in range(o))**.5
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def samp(a,y,x): return a[np.round(y).astype(int)%N,np.round(x).astype(int)%N]
def warp(a,seed,s,amt): return samp(a,Y+noise(seed,s)*amt,X+noise(seed+50,s)*amt)
def voro(P,sy=1.,wy=0,wx=0):
    """nearest two points (wrapping) -> distance to the edge between them, distance to the middle, index"""
    d1=np.full((N,N),1e9,np.float32);d2=d1.copy();i1=np.zeros((N,N),np.int32);i2=i1.copy();x=(X+wx)/N;y=(Y+wy)/N
    for i,(px,py) in enumerate(P):
        dx=x-px;dx-=np.round(dx);dy=y-py;dy-=np.round(dy);d=dx*dx+(dy*sy)**2
        a=d<d1;b=~a&(d<d2);d2=np.where(a,d1,np.where(b,d,d2));i2=np.where(a,i1,np.where(b,i,i2));d1=np.where(a,d,d1);i1=np.where(a,i,i1)
    w=P[i2]-P[i1];w-=np.round(w);w[...,1]*=sy;L=np.sqrt((w**2).sum(-1))+1e-9;return (d2-d1)/(2*L)*N,np.sqrt(d1)*N,i1
def relax(P,it,sy=1.):
    """spread the points out evenly, still wrapping"""
    P=P.copy()
    for _ in range(it):
        d=P[:,None]-P[None];d-=np.round(d);r2=(d[...,0]**2+(d[...,1]*sy)**2)+1e-6;np.fill_diagonal(r2,1e9);P=(P+(d/r2[...,None]**1.5).sum(1)*.0000025*(60/len(P))**1.5*60)%1
    return P
def light(h,k): # soft light from the top left, in grey levels
    return k*((np.roll(h,-3,1)-np.roll(h,3,1))+(np.roll(h,-3,0)-np.roll(h,3,0)))/6
def tone(c,mean,sd=None):
    """set the average and the contrast; the top end is squeezed gently instead of cut off"""
    c=c-c.mean()
    for _ in range(12):
        q=np.clip(c+mean,18,255);c=c*((sd/q.std()) if sd else 1)+(mean-q.mean())
    return np.clip(c+mean,18,255)
def strokes(seed,n,ln,wd,ang,spread,bend=0.):
    """short tapered strokes laid over each other: returns level per pixel, height per pixel"""
    r=rng(seed);top=np.zeros((N,N),np.float32);lev=np.full((N,N),-1.,np.float32)
    for i in range(n):
        x,y=r.random(2)*N;L=ln*(.65+.7*r.random());w=wd*(.75+.5*r.random());a=np.radians(ang+spread*r.normal());b=bend*r.normal();v=r.random();R=int(L/2+w+3);yy,xx=np.mgrid[-R:R+1,-R:R+1].astype(np.float32)
        t=(xx*np.cos(a)+yy*np.sin(a))/(L/2);q=-xx*np.sin(a)+yy*np.cos(a)-b*t*t*L;ww=w/2*np.sqrt(np.clip(1-((t+.35)/1.35)**2,0,1))*(t<1)*(t>-1);m=np.abs(q)<ww
        iy=(yy[m]+y).astype(int)%N;ix=(xx[m]+x).astype(int)%N;lev[iy,ix]=v+.22*np.clip(q[m]/np.maximum(ww[m],1),-1,1)*-1;top[iy,ix]=(1-np.abs(q[m]/np.maximum(ww[m],1))**2)*.6+.4*i/n
    return lev,top
# every surface returns (colour 0..255, height about 0..1, normal strength, mean, contrast)
def grass():
    a,t=strokes(3,26000,36,8,-80,24,.10);a=np.where(a<0,-.5,a);c=a*88+t*40+light(blur(t,1.4),26);c+=4*np.tanh(fbm(8,50,2));return c,blur(t,1.6),4,192,33
def stons():
    g=256;u,v=(X%g)/g,(Y%g)/g;q=np.maximum(np.abs(u-.5),np.abs(v-.5));rr=.085;h=.30
    d=np.hypot(np.maximum(np.abs(u-.5)-h+rr,0),np.maximum(np.abs(v-.5)-h+rr,0))-rr;edge=ss(.028,-.004,d) # the raised ston
    c=np.full((N,N),244.,np.float32);inn=np.exp(-np.clip(-d,0,1)/.02)*(d<0)
    lx=ss(.02,-.07,u-.5+h)*(d<.03);ly=ss(.02,-.07,.5+h-v)*(d<.03)
    off=np.hypot(np.maximum(np.abs(u-.5+.045)-h+rr,0),np.maximum(np.abs(v-.5-.045)-h+rr,0))-rr # shadow falls to the bottom left, like the one it replaces
    sh=ss(.05,-.012,off)*ss(-.006,.012,d);c-=104*sh;c=np.where(d<.0,252,c);c-=34*ss(-.055,-.02,d)*(d<0)*np.clip((.5-u)+(v-.5)-.18,0,.4)/.4*1.6
    c-=15*np.exp(-(d/.007)**2);return blur(c,1.3),edge,9,232,27
def brick():
    R,C=12,6;wy=noise(21,26)*1.5+noise(22,7)*.9;wx=noise(23,26)*1.5+noise(24,7)*.9;y=(Y+wy)/N*R;r=np.floor(y).astype(int)%R;x=(X+wx)/N*C+.5*(r%2);k=np.floor(x).astype(int)%C;bh,bw=N/R,N/C
    fx,fy=(x%1)*bw,(y%1)*bh;d=np.minimum(np.minimum(fx,bw-fx),np.minimum(fy,bh-fy));m=6.5;cr=9
    dx=np.maximum(m+cr-np.minimum(fx,bw-fx),0);dy=np.maximum(m+cr-np.minimum(fy,bh-fy),0);d=np.minimum(d,m+cr-np.hypot(dx,dy));on=ss(m-1.3,m+1.3,d)
    lv=rng(6).permutation(np.linspace(-1,1,R*C)).reshape(R,C)[r,k];h=ss(m-2,m+9,d)
    c=212+lv*23+10*fbm(30,16,3);pits=noise(33,3.4)>2.15;c=c-46*blur(pits.astype(np.float32),1.1)*1.6;c=c*on+(1-on)*(138+9*noise(35,3));c+=light(blur(h,1.5),170)*on
    return c,h*(1+.05*lv)+.03*noise(36,4)-.18*blur(pits.astype(np.float32),1.5),6.5,204,31
def cobble():
    P=relax(rng(12).random((74,2)),40);e,d,i=voro(P,1,noise(40,34)*5+noise(41,9)*1.6,noise(42,34)*5+noise(43,9)*1.6);e+=noise(44,12)*1.3;on=ss(6,9.5,e);lv=rng(13).permutation(np.linspace(-1,1,len(P)))[i];h=ss(5,34,e)**.6
    c=206+lv*25+9*fbm(46,20,3)+20*(h-.6);c=c*on+(1-on)*(112+8*noise(47,4));c+=light(blur(h,2.2),300)*on;cr=np.abs(noise(48,30));c-=0*cr;return c,h*(1+.08*lv)+.025*noise(49,7),9,188,35
def grain(seed,sx,sy,k,amp=1.):
    """flowing wood lines along x; returns 0..1 rings and the smooth field"""
    f=noise(seed,(sy,sx))*k*amp;return f
def wood():
    r=rng(19);f=V*19+noise(51,(54,230))*.62+noise(52,(24,140))*.24;kn=np.zeros((N,N),np.float32)
    for kx,ky,s in((.20,.17,1.),(.70,.44,1.15),(.34,.76,.9),(.88,.90,.75)):
        dx=U-kx;dx-=np.round(dx);dy=V-ky;dy-=np.round(dy);g=np.exp(-((dx/(.085*s))**2+(dy/(.036*s))**2));f=f+2.1*g*np.sign(dy)*np.minimum(np.abs(dy)/(.010*s),1)*0+1.9*g*s;kn=np.maximum(kn,np.exp(-((dx/(.022*s))**2+(dy/(.0115*s))**2)**1.5))
    t=f%1;ln=ss(0,.62,t)*ss(1,.90,t);fine=noise(55,(1.6,46));c=224-58*(1-ln)**1.1-10*t+9*fine+9*noise(56,(70,200));c=c*(1-kn)+kn*96;h=ln*.7+.05*fine-.5*kn;return c+light(blur(h,1.4),60),h,3.2,206,28
def planks():
    R=8;bh=N/R;y=(Y+noise(61,60)*.9)/bh;r=np.floor(y).astype(int)%R;fy=(y%1)*bh;cut=np.array([.12,.62,.33,.86,.05,.50,.26,.74])[r];cut2=(cut+np.array([.52,.44,.56,.48,.5,.55,.45,.5])[r])%1
    fx=np.minimum(*[np.abs((U-q)-np.round(U-q)) for q in(cut,cut2)])*N;seg=((U-cut)%1<(cut2-cut)%1).astype(int);sh=rng(63).integers(0,N,(R,2))[r,seg]
    d=np.minimum(np.minimum(fy,bh-fy),fx);on=ss(2.6,5.4,d);lv=rng(64).permutation(np.linspace(-1,1,R*2)).reshape(R,2)[r,seg]
    a=V*38+noise(65,(30,170))*1.15;a=samp(a-V*38,Y,X+sh)+V*38;t=a%1;ln=ss(0,.55,t)*ss(1,.9,t);fine=samp(noise(66,(1.7,50)),Y,X+sh);c=212+lv*21-25*(1-ln)+8*fine
    h=ss(2,10,d);c=c*on+(1-on)*84;c+=light(blur(h,1.3),130)*on;nl=np.zeros((N,N),np.float32)
    for yy in(30,98): nl=np.maximum(nl,(np.hypot(fx-22,fy-yy)<6.4).astype(np.float32))
    nl=blur(nl,.8);c=c*(1-nl)+nl*92;c+=70*blur(((np.hypot(fx-20,fy-28)<2.2)|(np.hypot(fx-20,fy-96)<2.2)).astype(np.float32),.8);return c,h*(1+.10*lv)+.06*ln-.25*nl,6,204,31
def plate():
    k=12;g=N/k;h=np.zeros((N,N),np.float32)
    i,j=np.floor(X/g).astype(int),np.floor(Y/g).astype(int);x,y=(X%g)/g-.5,(Y%g)/g-.5;s=np.where((i+j)%2==0,1,-1);p=(x+s*y)/2**.5;q=(-s*x+y)/2**.5
    t=np.clip(np.abs(p)/.43,0,1);w=.15*np.sqrt(1-t**2.4);r=np.abs(q)/np.maximum(w,1e-3);h=np.where((t<1),np.clip(1-r**2.2,0,1),0);h=blur(h,1.5)
    sh=np.roll(np.roll(h,5,0),5,1);c=168+5*noise(71,(2,40))+3*fbm(72,30,3);c-=80*np.clip(sh-h,0,1);c+=70*h;c+=light(h,-150);sc=blur((rng(73).random((N,N))>.9996).astype(np.float32),(1.1,16));c+=260*sc;return c,h+.01*noise(74,3),8,182,34
def metal():
    k=2;g=N/k;u,v=X%g,Y%g;i,j=np.floor(X/g).astype(int),np.floor(Y/g).astype(int);d=np.minimum(np.minimum(u,g-u),np.minimum(v,g-v));mu,mv=np.minimum(u,g-u),np.minimum(v,g-v)
    br=.62*noise(81,(1.4,90))+.38*noise(82,(4,170));lv=np.array([[.7,-.7],[-.3,.3]])[j,i];q=(u+v*.55)/(1.55*g)+np.array([[0,.06],[.10,-.05]])[j,i]
    gl=np.exp(-((q-.36)/.085)**2)+.75*np.exp(-((q-.53)/.03)**2)-.55*np.exp(-((q-.86)/.16)**2);c=196+lv*9+12*br+40*gl
    sc=np.zeros((N,N),np.float32);r=rng(86)
    for _ in range(26):
        x,y=r.random(2)*N;a=r.normal()*.35+.2;L=int(40+110*r.random());t=np.linspace(0,1,L*2);sc[(y+np.sin(a)*t*L+4*t*t).astype(int)%N,(x+np.cos(a)*t*L).astype(int)%N]+=np.sin(np.pi*t)**.6*(1 if r.random()<.5 else -1)
    sc=blur(sc,1.0);c+=sc*95;gr=ss(9,4,d);bev=ss(4,19,d);h=bev.copy();c+=light(blur(bev,1.5),360);c=c*(1-gr)+gr*78
    rx=np.minimum(mu,np.abs(u-g/2)+1e6*(mv>60)+50);rv=np.minimum(np.hypot(mu-46,mv-46),np.minimum(np.hypot(u-g/2,mv-46),np.hypot(mu-46,v-g/2)));rd=np.clip(1-(rv/19)**2,0,1)**.5;on=ss(20,18,rv);sh=np.roll(np.roll(blur(on,3),7,0),5,1);c-=80*sh*(1-on)*(1-gr);c=c*(1-on)+on*(190+50*rd);c+=light(blur(rd,1.2),420)*on
    return c,h+.55*rd+.02*br,7,200,28
def marble():
    f=fbm(91,120,3);c=224+9*fbm(92,70,3);h=np.zeros((N,N),np.float32)
    for s,amp,w,dk,off,n in((93,.17,.014,88,.0,2),(97,.20,.006,62,.27,3),(101,.15,.0035,52,.6,5)):
        q=(U+V)*n*1.+off*n+amp*n*(.8*noise(s,130)+.38*noise(s+1,48)+.14*noise(s+2,16));d=np.abs(q-np.round(q))/n;th=w*(.55+.75*ss(-1,1.4,noise(s+3,80)));v=np.exp(-(d/th)**1.3);br=ss(-1.3,.2,noise(s+5,110));c-=dk*v*br;c-=17*np.exp(-d/(th*5))*br;h-=v*br
    return c,h*.5,1.8,222,27
def slate():
    r=rng(112);P=relax(r.random((64,2)),30,1.9);e,d,i=voro(P,1.9,noise(113,40)*9+noise(114,11)*3+noise(115,4)*1.2,noise(116,40)*12+noise(117,11)*4);lv=r.permutation(np.linspace(-1,1,len(P)))[i];w=np.stack([X/N-P[i][...,0],Y/N-P[i][...,1]],-1);w-=np.round(w)
    ang=r.normal(size=(len(P),2));tilt=(w*(ang[i]*[1.,.6]+[-.2,1.6])).sum(-1)*3.2;st=(tilt*4.2+.55*noise(118,(20,60))+.22*noise(119,(7,18)));fr=st-np.floor(st);ter=np.floor(st)/4.2;on=ss(1.0,4.2,e);h=ss(0,10,e)*.35+tilt*.35+ter*.5+lv*.15
    c=200+lv*22+30*np.clip(tilt,-1,1)+9*noise(120,(3,13))+6*noise(125,9);c-=46*np.exp(-fr/.10);c+=20*np.exp(-(1-fr)/.12);c=c*on+(1-on)*104;c+=light(blur(ss(0,10,e),1.4),120)*on;return c,h,8,196,31
def sand():
    ph=V*9+.24*noise(121,(90,120))+.05*noise(122,(50,60));t=ph%1;prof=np.where(t<.68,ss(0,.68,t),ss(1,.68,t));prof=blur(prof,2.5);gr=noise(124,1.1);c=196+50*(prof-.5)+13*gr;c-=34*np.exp(-((t-.86)/.10)**2);sp=rng(125).random((N,N));dots=blur((sp>.9982).astype(np.float32),1.5);c-=300*dots;c+=250*blur((sp<.0014).astype(np.float32),1.3);return c,prof+.05*gr,4.5,206,27
def pebble():
    r=rng(131);P=relax(r.random((170,2)),26);e,d,i=voro(P,1,noise(132,26)*3,noise(133,26)*3);m=blur((e>5.5).astype(np.float32),6.5);b=ss(.50,.60,m);hh=np.sqrt(np.clip((m-.5)*2,0,1));lv=rng(135).permutation(np.linspace(-1,1,len(P)))[i]
    e2,d2,i2=voro(rng(139).random((900,2)));g=ss(1.5,4,e2);lo=(108+34*rng(138).random(900)[i2])*g+(1-g)*78
    c=214+lv*30+5*noise(136,7);c+=light(blur(hh,3),330);sh=np.roll(np.roll(blur(b,4),8,0),6,1);lo=lo-34*sh;c=c*b+(1-b)*lo;c+=46*b*blur(((np.hypot(w0(X,P[i][...,0])+9,w0(Y,P[i][...,1])+10)<6)).astype(np.float32),2.2);return c,hh+.12*g*(1-b),8,190,36
def w0(a,p): q=a/N-p;return (q-np.round(q))*N
def concrete():
    bl=fbm(141,44,4,.65);c=210+11*np.tanh(bl)+10*noise(144,2.0)+4*noise(145,(3,60));h=.10*noise(146,5);r=rng(147);pit=np.zeros((N,N),np.float32)
    for n,(a,b) in((260,(3,6)),(70,(7,14))):
        for _ in range(n):
            x,y=r.random(2)*N;q=a+(b-a)*r.random();R=int(q*1.6+3);yy,xx=np.mgrid[-R:R+1,-R:R+1].astype(np.float32);an=np.arctan2(yy,xx);p1,p2=r.random(2)*6.28;rr=np.hypot(xx,yy*1.15)/(q*(1+.16*np.sin(2*an+p1)+.10*np.sin(3*an+p2)));m=ss(1.08,.80,rr);iy=(yy+y).astype(int)%N;ix=(xx+x).astype(int)%N;pit[iy,ix]=np.maximum(pit[iy,ix],m)
    c-=88*pit;c+=light(blur(1-pit,1.5),330)*.9
    cr=np.zeros((N,N),np.float32)
    for x,y,a,L in((.12,.30,.35,200),):
        x*=N;y*=N
        for s in range(L):
            a+=r.normal()*.16;x+=np.cos(a);y+=np.sin(a);w=1+1.3*np.sin(np.pi*s/L);yy,xx=np.mgrid[-3:4,-3:4];m=np.hypot(yy,xx)<w;cr[(yy[m]+y).astype(int)%N,(xx[m]+x).astype(int)%N]=1
    cr=blur(cr,.8);cr*=.6;c-=86*cr;return c,h*.25-pit*.55-cr*.6,5,208,25
def half(a,k): return a.reshape(N//k,k,N//k,k,*a.shape[2:]).mean((1,3))
if __name__=='__main__':
    for n in sys.argv[3:]:
        c,h,st,mean,sd=globals()[n]();c=tone(half(c,2),mean,sd);h=half(h.astype(np.float64),4)
        png.write(f'{OUT}/{n}.png',np.repeat(c[...,None],3,2).round().astype(np.uint8))
        dx=(np.roll(h,-1,1)-np.roll(h,1,1));dy=(np.roll(h,-1,0)-np.roll(h,1,0));v=np.stack([-dx*st/2,dy*st/2,np.ones_like(h)],-1);v/=np.linalg.norm(v,axis=-1,keepdims=True);png.write(f'{OUT}/{n}-bump.png',((v*.5+.5)*255).round().astype(np.uint8))
        g=h-np.median(h);g=128+g/max(np.abs(np.percentile(g,[.5,99.5])).max(),1e-6)*110;png.write(f'{OUT}/{n}-height.png',np.repeat(np.clip(g,0,255)[...,None],3,2).round().astype(np.uint8));print(n,round(float(c.mean()),1),round(float(c.std()),1))
