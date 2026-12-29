"""Generate original tiled surface swatches. Offline tool only; no web dependencies."""
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter,map_coordinates
from PIL import Image,ImageDraw,ImageFont
out=Path(__file__).resolve().parent
rng=np.random.default_rng(581245)
h,w=512,1024
yy,xx=np.mgrid[:h,:w]; y=yy/h; x=xx/w
def cloud(sy,sx):
 f=gaussian_filter(rng.normal(size=(h,w)),(sy,sx),mode='wrap')
 return (f-f.mean())/(f.std()+1e-10)
# Aged huanghuali: irregular, longitudinal figure, fine open vessels and
# almost invisible hand-polishing marks. Ring widths are stochastic rather
# than a periodic sine pattern; only broad wavy fibres recur at a tile seam.
side=cloud(22,126); longfigure=cloud(19,141); midfigure=cloud(5,81)
warp=.022*side+.012*np.sin(2*np.pi*x+.8*np.sin(2*np.pi*y))
yyw=(y+warp)*h
# Scattered growth-ring intensities with local variation and wandering.
profile=np.zeros(h)
centres=[]
k=0
while k<h:
 k+=rng.uniform(3.8,19.5)
 if k>=h: break
 centres.append(k)
for k in centres:
 width=rng.uniform(.55,2.9)
 distance=np.minimum(abs(np.arange(h)-k),h-abs(np.arange(h)-k))
 profile+=rng.uniform(-2.5,-.35)*np.exp(-.5*(distance/width)**2)
 profile+=rng.uniform(.15,1.15)*np.exp(-.5*((distance-rng.uniform(1,4))/(width*1.5))**2)
ring=map_coordinates(profile,[yyw],order=1,mode='grid-wrap')
# Tangential, elongated fibre clusters, with very fine darker vessel tracks.
fibres=cloud(.8,39); wisps=cloud(1.4,17)
fine=cloud(.6,7)
pores=np.maximum(0,-(.61*wisps+.39*fine)-.94)
poregrowth=np.clip(.70+.27*midfigure,.29,1.45)
dust=cloud(30,54)
tone=(3.8*longfigure+2.6*midfigure+2.7*side+1.8*fibres+
      1.0*wisps+ring*poregrowth-3.1*pores+.50*rng.normal(size=(h,w)))
# sRGB base measured in dry, medium brown wood; warm bias without red stain.
rgb=np.dstack([np.clip(c+tone*m+(0.42*ch*dust),0,255) for c,m,ch in [(104,1.0,1),(80,.90,.7),(64,.76,.4)]]).astype('uint8')
Image.fromarray(rgb).save(out/'pearwood.jpg',quality=92,subsampling=0,optimize=True)
# Shallow, primarily open pores on a restored, hand-rubbed surface.
hei=-.23*ring-.23*fibres+.68*pores+.14*fine
dx=(np.roll(hei,-1,axis=1)-np.roll(hei,1,axis=1))*.12
dy=(np.roll(hei,-1,axis=0)-np.roll(hei,1,axis=0))*.16
norm=np.dstack([-dx,-dy,np.ones_like(hei)]);norm/=np.linalg.norm(norm,axis=2)[:,:,None]
Image.fromarray(np.uint8((norm*.5+.5)*255)).save(out/'pearwood-normal.jpg',quality=88,subsampling=0,optimize=True)
# Matte pores, burnished high fibres, and scarcely visible accumulated wear.
r=np.uint8(np.clip(185+7*dust+4.1*longfigure+5.5*pores+3*fibres,145,213))
Image.fromarray(r,'L').save(out/'pearwood-rough.jpg',quality=87,optimize=True)
# Woven rush seat: alternating over/under twill, split canes, fine lengthwise fibres.
hw=384; Y,X=np.mgrid[:hw,:hw]; g=24
u=X/g;v=Y/g; ud=(u%1)-.5;vd=(v%1)-.5
over=((np.floor(u)+np.floor(v))%2)==0
warp=(abs(ud)<.44);weft=(abs(vd)<.44)
vertical=warp&(~weft|over); horizontal=weft&(~warp|~over)
cross=np.where(vertical,ud,vd); fibre=np.where(vertical,X,Y)
bulge=np.maximum(0,1-(cross/.45)**2);relief=np.where(vertical|horizontal,bulge,0)
shade=np.where(vertical,14,-4)+19*bulge-34*(~(vertical|horizontal))+2.5*np.sin(2*np.pi*fibre/4)+rng.normal(0,2,(hw,hw))
rgb=np.dstack([np.clip(c+shade*m,0,255) for c,m in [(133,1),(115,.85),(86,.6)]]).astype('uint8')
Image.fromarray(rgb).save(out/'woven.jpg',quality=89,subsampling=0,optimize=True)
# Neutral woven writing felt: fine randomly matted, tangled wool fibres.
size=256
grain=rng.normal(size=(size,size))
fib=gaussian_filter(grain,(.45,1.4),mode='wrap')
cross=gaussian_filter(rng.normal(size=(size,size)),(1.05,.38),mode='wrap')
mottle=gaussian_filter(rng.normal(size=(size,size)),3,mode='wrap')
def nrm(f): return f/(f.std()+1e-9)
felt=np.uint8(np.clip(225+nrm(fib)*4+nrm(cross)*2.3+nrm(mottle)*2.1+grain*1.7,0,255))
Image.fromarray(felt,'L').save(out/'felt.jpg',quality=88,optimize=True)
# Original seven-character couplet, winter study, right column first.
font='/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc'
for name,verse in [('couplet-r','雪映松窗茶欲暖'),('couplet-l','風翻竹簡墨初清')]:
 W,H=130,988
 paper=rng.normal(0,1.1,(H,W));paper+=.7*np.sin(np.arange(H)[:,None]*1.3)
 pixels=np.dstack([np.clip(c+paper*m,0,255) for c,m in [(64,1),(48,.78),(37,.6)]]).astype('uint8')
 im=Image.fromarray(pixels);d=ImageDraw.Draw(im);font1=ImageFont.truetype(font,95,index=2)
 d.rectangle((6,6,W-7,H-7),outline=(144,111,69),width=2);d.rectangle((9,9,W-10,H-10),outline=(104,78,51),width=1)
 for i,ch in enumerate(verse):
  d.text((W//2,91+129*i),ch,fill=(202,178,127),anchor='mm',font=font1,stroke_width=0)
 d.rectangle((78,925,96,943),fill=(136,52,39),outline=(177,79,54),width=2)
 im.save(out/(name+'.jpg'),quality=91,subsampling=0,optimize=True)
