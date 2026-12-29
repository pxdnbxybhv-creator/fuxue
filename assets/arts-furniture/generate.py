"""Original, offline materials for the scholar's four arts."""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image,ImageDraw
r=np.random.default_rng(671496);out=Path(__file__).parent
h,w=512,1024
def n(s):
 a=gaussian_filter(r.normal(size=(h,w)),s,mode='wrap')
 return a/(a.std()+1.e-8)
# Hand-polished red/brown under black lacquer with warm undertone.
a=2.8*n((28,130))+1.0*n((1.4,27))+r.normal(0,.48,(h,w))
lac=np.uint8(np.clip(np.dstack([48+a*1.08,36+a*.88,31+a*.73]),0,255))
Image.fromarray(lac).save(out/'qin-lacquer.jpg',quality=92,subsampling=0,optimize=True)
# Smooth, fine vessels in warm dense kaya-style board timber.
f=3.8*n((17,105))+1.9*n((3,61))+1.0*n((.9,28))+.5*r.normal(size=(h,w))
kaya=np.uint8(np.clip(np.dstack([175+f,147+f*.91,106+f*.77]),0,255))
Image.fromarray(kaya).save(out/'kaya.jpg',quality=91,subsampling=0,optimize=True)
# Baked grid with physically correct proportions, texture mipmaps prevent
# shimmer and broken sub-pixel geometry at normal viewing distances.
W,H=1024,963
board=Image.fromarray(kaya).resize((W,H),Image.Resampling.LANCZOS)
d=ImageDraw.Draw(board);cx,cy=W/2,H/2
gx,gz=W*.414/.472,H*.392/.444
for i in range(19):
 x=round(cx-gx/2+i*gx/18);y=round(cy-gz/2+i*gz/18)
 d.line((x,round(cy-gz/2),x,round(cy+gz/2)),fill=(48,39,29),width=2)
 d.line((round(cx-gx/2),y,round(cx+gx/2),y),fill=(48,39,29),width=2)
for i in [3,9,15]:
 for j in [3,9,15]:
  x=cx-gx/2+i*gx/18;y=cy-gz/2+j*gz/18;dr=4.4
  d.ellipse((x-dr,y-dr,x+dr,y+dr),fill=(44,36,27))
board.save(out/'kaya-grid.jpg',quality=95,subsampling=0,optimize=True)
# Rice paper: mixed long and short fibres, pale ivory and tiny inclusions.
h,w=768,768
a=1.15*n((.52,3.1))+.95*n((2.4,.48))+.72*n((13,12))+.8*r.normal(size=(h,w))
img=Image.fromarray(np.uint8(np.clip(np.dstack([233+a,222+a*.94,198+a*.79]),0,255)))
img.save(out/'xuan.jpg',quality=92,subsampling=0,optimize=True)
# Portrait practice sheet: two columns and three rows of rice-character grid.
img=img.resize((768,1014),Image.Resampling.LANCZOS)
d=ImageDraw.Draw(img);g=(204,174,153);gg=(216,191,170)
size=292;left=(768-2*size)//2;top=(1014-3*size)//2
for k in range(3):
 x=left+k*size;d.line((x,top,x,top+3*size),fill=g,width=1)
for k in range(4):
 y=top+k*size;d.line((left,y,left+2*size,y),fill=g,width=1)
for i in range(2):
 for j in range(3):
  x=left+size*i;y=top+size*j
  for t in range(0,size,16):
   e=min(t+7,size)
   d.line((x+size/2,y+t,x+size/2,y+e),fill=gg,width=1);d.line((x+t,y+size/2,x+e,y+size/2),fill=gg,width=1)
   d.line((x+t,y+t,x+e,y+e),fill=gg,width=1);d.line((x+size-t,y+t,x+size-e,y+e),fill=gg,width=1)
img.save(out/'xuan-grid.jpg',quality=92,subsampling=0,optimize=True)
