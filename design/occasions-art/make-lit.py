#!/usr/bin/env python3
"""The welcome's crescent (Ramadan) and sun (the two Eids) lit: the painting's own gold, brightened, with its light round it.
   python3 make-lit.py <welcome-flower.webp> <out dir>
Reads the painting's pixels alone (its two drawings: the crescent about (383, 508), the sun about (933, 515), of 1320 x 2857), and writes
wl-moon.webp and wl-sun.webp with a transparent ground, at the painting's own scale. Nothing is drawn that is not in the painting."""
import sys, numpy as np
from PIL import Image, ImageFilter
src,out=sys.argv[1:3]
A=np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
def blur(m,s): return np.asarray(Image.fromarray((m*255).clip(0,255).astype(np.uint8),'L').filter(ImageFilter.GaussianBlur(s))).astype(np.float32)/255
def lit(name,box,centre,reach,halo,lift):
    x0,y0,x1,y1=box; s=A[y0:y1,x0:x1]; h,w=s.shape[:2]
    Y,X=np.mgrid[y0:y1,x0:x1]; d=np.hypot(X-centre[0],Y-centre[1])
    # the gold: its red over its blue, soft at the edge
    g=np.clip((s[...,0]-s[...,2]-14)/52,0,1)*np.clip((s[...,0]-54)/50,0,1); g[d>reach]=0
    g=np.maximum(g,0)
    # its light: the shape's own, blurred near and far
    L=sum(k*blur(g,r) for r,k in halo); L=np.clip(L,0,1)
    # nothing at the picture's border: the light is let down to nothing over its last 40 px
    e=np.minimum.reduce([X-x0,x1-1-X,Y-y0,y1-1-Y]).astype(np.float32); L*=np.clip(e/60,0,1)**1.5
    glow=np.array([255,206,120],np.float32); pale=np.array([255,234,180],np.float32)
    gold=s*(1-lift)+pale*lift*(.55+.45*(s.mean(-1,keepdims=True)/s[g>.6].mean()))
    gold=np.clip(gold,0,255)
    a=1-(1-L)*(1-g); C=(gold*g[...,None]+glow*(L*(1-g))[...,None])/np.maximum(a,1e-3)[...,None]
    im=np.dstack([np.clip(C,0,255),a*255]).round().astype(np.uint8)
    Image.fromarray(im,'RGBA').save(f'{out}/{name}.webp',quality=82,alpha_quality=88,method=6,exact=False); print(name,(x0,y0,w,h))
lit('wl-moon',(384-190,508-190,384+190,508+190),(384,508),88,[(5,.55),(16,.62),(40,.95),(80,.7)],.62)
lit('wl-sun',(933-230,515-230,933+230,515+230),(933,515),116,[(4,.35),(14,.45),(38,.75),(84,.75)],.55)
