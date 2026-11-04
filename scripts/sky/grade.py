# Grade the recut's brass to the approved r3 cut's colour (per-channel mean and spread of the opaque pixels): colour
# only, the pixels' shapes untouched.
import numpy as np, json, os
from PIL import Image
import sys; R=sys.argv[1]  # the approved r3 layers (relay/w1/0072-review-queue/sky-0072/directions-night/r3/src)
G={}
for name,old in [('khalil','rete-khalil.png'),('maghribi','rete-arabic-1504.png')]:
    o=np.asarray(Image.open(f'{R}/{old}')).astype(float); n=np.asarray(Image.open(f'{name}-recut.png')).astype(float)
    mo=o[...,3]>250; mn=n[...,3]>250
    out=n.copy(); gains=[]
    for c in range(3):
        mu_o,sd_o=o[mo][:,c].mean(),o[mo][:,c].std(); mu_n,sd_n=n[mn][:,c].mean(),n[mn][:,c].std()
        k=sd_o/sd_n; out[...,c]=np.clip((n[...,c]-mu_n)*k+mu_o,0,255); gains.append([round(k,4),round(mu_o-mu_n*k,2)])
    im=Image.fromarray(out.round().astype(np.uint8))
    im.save(f'{name}-graded.png'); im.save(f'rete-{name}.webp',quality=92,method=6,alpha_quality=100)
    G[name]=gains
    b=Image.new('RGBA',im.size,(12,24,60,255)); b.alpha_composite(im); b.convert('RGB').save(f'{name}-graded-on-navy.jpg',quality=90)
    print(name, 'gain/offset per channel', gains, os.path.getsize(f'rete-{name}.webp')//1024,'KB')
json.dump(G,open('grade.json','w'))
