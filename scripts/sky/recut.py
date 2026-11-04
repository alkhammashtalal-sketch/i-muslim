# Recut the two Smithsonian retes from the museum's full-size TIFFs (ids.si.edu download, 2048 x 3072), the same way as
# the r3 cuts: alpha from the colour distance to the backdrop, the backdrop's colour taken out of the edge pixels, no
# drawing. Output: square RGBA centred on the rete's centre, the rim's outer edge at radius R with a margin.
import numpy as np, json, hashlib
from PIL import Image
import sys; SRC=sys.argv[1]  # the folder of the Smithsonian's full-size TIFFs
F=json.load(open('fits.json'))
OUT={}
for name,f,box,(d0,d1),despill in [('khalil','NMAH-78-1427-full.tif',(100,640,960,1500),(28,70),False),('maghribi','NMAH-77-12008-full.tif',(290,1960,1180,2840),(26,62),True)]:
    src=f'{SRC}/{f}'
    full=np.asarray(Image.open(src).convert('RGB')).astype(float)
    fit=F[name]; cx=(fit['ri'][0]+fit['ro'][0])/2+box[0]; cy=(fit['ri'][1]+fit['ro'][1])/2+box[1]; R=fit['ro'][2]
    M=12; half=int(np.ceil(R+M)); x0,y0=int(round(cx))-half,int(round(cy))-half
    a=full[y0:y0+2*half, x0:x0+2*half]
    h,w,_=a.shape; yy,xx=np.mgrid[:h,:w]; rr=np.hypot(xx-(cx-x0),yy-(cy-y0))
    ringbg=a[(rr>R+5)&(rr<R+M)] if despill else a[(rr>R+5)&(rr<R+M)]
    bg=np.median(ringbg,0)
    d=np.sqrt(((a-bg)**2).sum(-1))
    al=np.clip((d-d0)/(d1-d0),0,1)
    # only the rete: nothing outside its rim (the other parts of the instrument in the photograph)
    al*=np.clip((R+3.5-rr)/2.0,0,1)
    # the backdrop's colour out of the half-covered pixels (un-premultiply against the backdrop)
    A=np.maximum(al,1e-3)[...,None]
    col=np.clip((a-(1-A)*bg)/A,0,255)
    col=np.where(al[...,None]>0.02,col,a)
    if despill:
        # the velvet's blue reflected on the brass, lightened: blue no higher than the brass's own green
        b=col[...,2]; g=col[...,1]; col[...,2]=np.where(b>g*0.78,g*0.78+(b-g*0.78)*0.35,b)
    rgba=np.dstack([col,al*255]).round().clip(0,255).astype(np.uint8)
    im=Image.fromarray(rgba,'RGBA'); im.save(f'{name}-recut.png')
    im.save(f'{name}-recut.webp',quality=92,method=6,alpha_quality=100)
    OUT[name]=dict(source=f'https://ids.si.edu/ids/download?id={f.split("-full")[0]}.tif',sha256=hashlib.sha256(open(src,'rb').read()).hexdigest(),crop=[x0,y0,2*half,2*half],
                   cx=float(cx-x0),cy=float(cy-y0),rimOuter=float(R),rimInner=float(fit['ri'][2]),
                   ecl=dict(cx=float(fit['co'][0]+box[0]-x0),cy=float(fit['co'][1]+box[1]-y0),r=float(fit['co'][2])),
                   backdrop=[float(v) for v in bg],alphaRamp=[d0,d1])
    import os; print(name, im.size, 'bg', bg, 'webp KB', os.path.getsize(f'{name}-recut.webp')//1024, 'png KB', os.path.getsize(f'{name}-recut.png')//1024)
json.dump(OUT,open('recut.json','w'),indent=1)
