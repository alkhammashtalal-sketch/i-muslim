#!/usr/bin/env python3
"""The welcome's crescent (Ramadan) and sun (the two Eids) lit: the painting's own gold, brightened, with its light round it; and the
two Eids' stars as they hang on the painting's lapis.
   python3 make-lit.py <welcome-flower.webp> <the art folder: fitr1.webp, adha1.webp> <out dir>
Reads the painting's pixels alone (its two drawings: the crescent about (383, 508), the sun about (933, 515), of 1320 x 2857), and writes
wl-moon.webp and wl-sun.webp with a transparent ground, at the painting's own scale. Nothing is drawn that is not in the painting.
The stars (wl-fitr.webp, wl-adha.webp) are fitr1.webp and adha1.webp with their colours alone moved, no line of them: the copper of the
chain and the rim to the gold of the cloud they hang from (hue 29 to 40), and the Adha's blue raised, which on the painting's own lapis
could hardly be seen (1.3 to 1)."""
import sys, numpy as np
from PIL import Image, ImageFilter
src,art,out=sys.argv[1:4]
A=np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
def blur(m,s): return np.asarray(Image.fromarray((m*255).clip(0,255).astype(np.uint8),'L').filter(ImageFilter.GaussianBlur(s))).astype(np.float32)/255
def lit(name,box,centre,reach,halo,lift,pale=(255,234,180),glow=(255,206,120)):
    x0,y0,x1,y1=box; s=A[y0:y1,x0:x1]; h,w=s.shape[:2]
    Y,X=np.mgrid[y0:y1,x0:x1]; d=np.hypot(X-centre[0],Y-centre[1])
    # the gold: its red over its blue, soft at the edge
    g=np.clip((s[...,0]-s[...,2]-14)/52,0,1)*np.clip((s[...,0]-54)/50,0,1); g[d>reach]=0
    g=np.maximum(g,0)
    # its light: the shape's own, blurred near and far
    L=sum(k*blur(g,r) for r,k in halo); L=np.clip(L,0,1)
    # nothing at the picture's border: the light is let down to nothing over its last 40 px
    e=np.minimum.reduce([X-x0,x1-1-X,Y-y0,y1-1-Y]).astype(np.float32); L*=np.clip(e/60,0,1)**1.5
    glow=np.array(glow,np.float32); pale=np.array(pale,np.float32)
    gold=s*(1-lift)+pale*lift*(.55+.45*(s.mean(-1,keepdims=True)/s[g>.6].mean()))
    gold=np.clip(gold,0,255)
    a=1-(1-L)*(1-g); C=(gold*g[...,None]+glow*(L*(1-g))[...,None])/np.maximum(a,1e-3)[...,None]
    im=np.dstack([np.clip(C,0,255),a*255]).round().astype(np.uint8)
    Image.fromarray(im,'RGBA').save(f'{out}/{name}.webp',quality=82,alpha_quality=88,method=6,exact=False); print(name,(x0,y0,w,h))
lit('wl-moon',(384-190,508-190,384+190,508+190),(384,508),88,[(5,.55),(16,.62),(40,.95),(80,.7)],.62)
lit('wl-sun',(933-230,515-230,933+230,515+230),(933,515),116,[(14,.25),(38,1.3),(84,1.5)],.60,pale=(255,206,112))

def star(name,file,lapis):
    im=np.asarray(Image.open(f'{art}/{file}.webp').convert('RGBA')).astype(np.float32); c=im[...,:3]/255
    mx=c.max(-1); mn=c.min(-1); d=np.maximum(mx-mn,1e-4); R,G,B=c[...,0],c[...,1],c[...,2]
    h=np.where(mx==R,((G-B)/d)%6,np.where(mx==G,(B-R)/d+2,(R-G)/d+4))*60; sat=d/np.maximum(mx,1e-4)
    # the copper: hue 14 to 48, by its weight; the flowers' reds (under 14), their full yellow (the middle one) and the leaves stand
    w=np.clip((h-12)/6,0,1)*np.clip((52-h)/8,0,1)*np.clip((sat-.16)/.14,0,1)*np.clip((.72-sat)/.14,0,1)
    h2=h+11*w*np.clip((44-h)/12,0,1); s2=np.clip(sat*(1+.22*w),0,1); v2=np.clip(mx*(1+.06*w),0,1)
    k=lambda n:(n+h2/60)%6; f=lambda n:v2-v2*s2*np.clip(np.minimum(k(n),4-k(n)),0,1); q=np.dstack([f(5),f(3),f(1)])
    if lapis:
        # the blue by its own light: from its shade to its brightest facet, no brighter than the painting's sky lets a jewel be
        b=np.clip((h-172)/14,0,1)*np.clip((262-h)/14,0,1)*np.clip((sat-.12)/.16,0,1); L=q@np.array([.3,.59,.11],np.float32)
        t=[.10,.20,.27,.36,.50]; to=np.array([(16,38,92),(28,68,140),(44,96,176),(66,126,200),(104,160,218)],np.float32)/255
        m=np.dstack([np.interp(L,t,to[:,i]) for i in range(3)]); q=q*(1-b[...,None])+m*b[...,None]
    o=np.dstack([np.clip(q*255,0,255),im[...,3]]).round().astype(np.uint8); Image.fromarray(o,'RGBA').save(f'{out}/{name}.webp',quality=86,alpha_quality=90,method=6); print(name,o.shape[1::-1])
star('wl-fitr','fitr1',False); star('wl-adha','adha1',True)
