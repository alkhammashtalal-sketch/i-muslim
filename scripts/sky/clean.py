# Keep only the rete's own body: pixels connected to it (dust on the backdrop dropped).
import numpy as np, json, os
from PIL import Image
J=json.load(open('recut.json'))
for name in ['khalil','maghribi']:
    a=np.asarray(Image.open(f'{name}-graded.png')).copy()
    m=a[...,3]>40
    j=J[name]; h,w=m.shape; yy,xx=np.mgrid[:h,:w]; rr=np.hypot(xx-j['cx'],yy-j['cy'])
    seed=m&(np.abs(rr-(j['rimOuter']-8))<3)
    reach=seed.copy()
    for it in range(3000):
        g=reach.copy(); g[1:]|=reach[:-1]; g[:-1]|=reach[1:]; g[:,1:]|=reach[:,:-1]; g[:,:-1]|=reach[:,1:]
        g&=m
        if (g==reach).all(): break
        reach=g
    # the soft edge next to the body is kept (within 2 px of it)
    near=reach.copy()
    for k in range(2):
        g=near.copy(); g[1:]|=near[:-1]; g[:-1]|=near[1:]; g[:,1:]|=near[:,:-1]; g[:,:-1]|=near[:,1:]; near=g
    drop=(a[...,3]>0)&~near
    print(name,'iterations',it,'dropped px',int(drop.sum()))
    a[...,3][drop]=0
    im=Image.fromarray(a); im.save(f'rete-{name}.png'); im.save(f'rete-{name}.webp',quality=92,method=6,alpha_quality=100)
    print(' webp KB',os.path.getsize(f'rete-{name}.webp')//1024)
