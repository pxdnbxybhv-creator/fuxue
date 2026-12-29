"""Original low-bandwidth ceramic and fish-scale material swatches."""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter,distance_transform_edt
from PIL import Image, ImageDraw
out=Path(__file__).parent
rng=np.random.default_rng(410532)
H,W=512,768
def n(sy,sx):
 a=gaussian_filter(rng.normal(size=(H,W)),(sy,sx),mode='wrap')
 return (a-a.mean())/(a.std()+1e-9)
y,x=np.mgrid[0:H,0:W];b=n(20,28);fine=n(.6,1.08);mottle=n(5,9);grit=np.maximum(0,-n(.55,.55)-1.85)
wheel=1.55*np.sin(y*.20 + .7*b)+.75*np.sin(y*.47 + .7*mottle)
# Fine, irregular kiln craze. Voronoi labels supply a quiet hairline pattern.
seeds=np.zeros((H,W),dtype=bool)
for _ in range(520): seeds[rng.integers(H),rng.integers(W)]=True
_,idx=distance_transform_edt(~seeds,return_indices=True)
labels=idx[0]*W+idx[1]
crack=((labels!=np.roll(labels,1,0))|(labels!=np.roll(labels,1,1))).astype(float)
crack=gaussian_filter(crack,.52,mode='wrap')
tone=4.5*b+2.35*mottle+1.4*fine+wheel-3.7*crack-2.5*grit
base=np.uint8(np.clip(np.dstack([111+tone*.89,133+tone,119+tone*.96]),0,255))
Image.fromarray(base).save(out/'celadon.webp','WEBP',quality=90,method=5)
height=-.55*crack-.31*grit+.14*fine
dx=(np.roll(height,-1,1)-np.roll(height,1,1))*.12
dy=(np.roll(height,-1,0)-np.roll(height,1,0))*.12
nm=np.dstack([-dx,-dy,np.ones_like(dx)]);nm/=np.linalg.norm(nm,axis=2)[...,None]
Image.fromarray(np.uint8((nm*.5+.5)*255)).save(out/'celadon-normal.webp','WEBP',quality=89,method=5)
rough=np.uint8(np.clip(151+4.1*b+6*crack+3.2*grit,120,188))
Image.fromarray(rough,'L').save(out/'celadon-rough.webp','WEBP',quality=85,method=5)
# Tiny overlapping scale arcs, neutral albedo so species are coloured in 3-D.
W,H=512,256
im=Image.new('RGB',(W,H),(240,240,237));d=ImageDraw.Draw(im)
cellX,cellY=16,14
for i in range(-1,35):
 for j in range(-1,20):
  xx=i*cellX;yy=j*cellY+(i&1)*cellY*.5
  c=int(rng.integers(224,240))
  d.arc((xx-8,yy-9,xx+12,yy+9),-80,80,fill=(c,c,c-1),width=1)
  d.arc((xx-7,yy-8,xx+11,yy+8),-74,-20,fill=(249,249,245),width=1)
a=np.asarray(im,dtype=float).copy()
noise=rng.normal(0,.75,(H,W))
a+=noise[...,None]
# Smooth head and tail joints; top-right UV corner remains white for fins/eye.
u=np.linspace(0,1,W)[None,:,None];fade=np.clip((u-.06)/.14,0,1)*np.clip((.83-u)/.16,0,1)
a=241+(a-241)*fade
a[:28,-22:]=250
Image.fromarray(np.uint8(np.clip(a,0,255))).save(out/'fish-scale.webp','WEBP',quality=92,method=5)

# Gentle refracted light pattern for the ceramic under clear water. No
# secondary render pass or reflection texture is needed in the live scene.
H=W=256
y,x=np.mgrid[:H,:W]
X=x/W*2*np.pi;Y=y/H*2*np.pi
a=np.sin(5*X+1.7*np.sin(3*Y))+np.sin(6*Y+1.2*np.sin(3*X))
b=np.sin(3*X-4*Y+np.sin(7*X+2*Y)*.6)
ridges=np.exp(-((a+.42*b)/.17)**2)
g=np.uint8(np.clip(200+22*ridges+2*rng.normal(size=(H,W)),0,255))
Image.fromarray(g,'L').save(out/'caustic.webp','WEBP',quality=89,method=5)
