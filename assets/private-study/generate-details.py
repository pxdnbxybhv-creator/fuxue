"""Original public-domain-text and book-binding swatches; no font files redistributed."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import numpy as np
from scipy.ndimage import gaussian_filter
out=Path(__file__).parent;r=np.random.default_rng(52631)
# Undyed, naturally light flax from the licensed linen scan.
im=Image.open(out/'linen-diff.webp').convert('L');a=np.array(im,dtype=np.float32);a=(a-a.mean())/(a.std()+1e-5)
natural=np.uint8(np.clip(np.dstack([216+8.2*a,207+7.7*a,189+6.9*a]),0,255));Image.fromarray(natural).save(out/'linen-natural.webp','WEBP',quality=92,method=5)
# Dusty, aged blue-green dye on the same photographed linen, and a slight
# neutral lift of aged wood albedo, preserving all scanner surface detail.
quilt=np.uint8(np.clip(np.dstack([132+8.1*a,146+8.0*a,140+7.4*a]),0,255))
Image.fromarray(quilt).save(out/'linen-quilt.webp','WEBP',quality=92,method=5)
wood=np.asarray(Image.open(out/'wood-diff.webp').convert('RGB'),dtype=np.float32)/255
wood=255*np.power(wood,.80)
wood[:,:,0]*=.99
Image.fromarray(np.uint8(np.clip(wood,0,255))).save(out/'wood-soft.webp','WEBP',quality=92,method=5)
font='/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc'
def paper(w,h):
 noise=r.normal(0,1.0,(h,w));coarse=gaussian_filter(r.normal(size=(h,w)),(14,28));coarse*=2.2/max(coarse.std(),.001)
 x=np.abs(np.linspace(-1,1,w))[None,:];y=np.abs(np.linspace(-1,1,h))[:,None];aged=1.6*(x*x+y*y)
 return Image.fromarray(np.uint8(np.clip(np.dstack([233+noise+coarse-aged,219+.91*noise+.85*coarse-aged,189+.7*noise+.7*coarse-aged]),0,255)))
# An entirely public-domain Tang-period work, not a modern protected edition.
parts=['陋室銘　劉禹錫','山不在高有仙則名','水不在深有龍則靈','斯是陋室惟吾德馨','苔痕上階綠草色入簾青','談笑有鴻儒往來無白丁','可以調素琴閱金經','無絲竹之亂耳無案牘之勞形','南陽諸葛廬西蜀子雲亭','孔子云何陋之有']
for name,cols in [('book-right',parts[:5]),('book-left',parts[5:])]:
 W,H=768,1024;im=paper(W,H);d=ImageDraw.Draw(im)
 d.rectangle((50,59,W-50,H-58),outline=(126,104,77),width=3);d.rectangle((63,72,W-63,H-71),outline=(175,151,114),width=1)
 size=57 if name=='book-right' else 47;f=ImageFont.truetype(font,size,index=2)
 for j,s in enumerate(cols):
  x=W-125-129*j;y=110
  for ch in s:
   d.text((x,y),ch,anchor='mt',font=f,fill=(62,53,42));y+=size+12
  if j<4:d.line((x-65,76,x-65,H-75),fill=(190,174,140),width=1)
 d.text((W/2,H-42),'一' if name=='book-right' else '二',anchor='mm',font=ImageFont.truetype(font,34,index=2),fill=(92,77,57))
 im.save(out/(name+'.webp'),'WEBP',quality=92,method=5)
titles=['唐詩選','古文觀止','論語','道德經','山海經','文心雕龍']
inks=[(72,90,91),(98,90,76),(93,103,87),(75,89,103),(107,79,66),(92,89,83)]
W,H=320,512;atlas=Image.new('RGB',(W*6,H))
f=ImageFont.truetype(font,33,index=2)
for k,(tt,c) in enumerate(zip(titles,inks)):
 a=r.normal(0,1.6,(H,W))+1.5*np.sin(np.arange(W)[None,:]*2.4)+1.1*np.sin(np.arange(H)[:,None]*1.8)
 im=Image.fromarray(np.uint8(np.dstack([np.clip(v+a,0,255) for v in c])));d=ImageDraw.Draw(im)
 d.rectangle((15,16,W-16,H-18),outline=tuple(max(0,v-17) for v in c),width=2)
 d.rectangle((45,39,101,259),fill=(218,203,171),outline=(167,144,109),width=2)
 for j,ch in enumerate(tt):d.text((73,66+j*43),ch,anchor='mm',font=f,fill=(48,42,34))
 for y in [56,160,356,456]:
  d.line((W-19,y,W-6,y),fill=(221,209,179),width=2)
 atlas.paste(im,(k*W,0))
atlas.save(out/'covers.webp','WEBP',quality=92,method=5)
# Thin page edges: distinct sheet layers, not chunky geometric bands.
W,H=512,128;y=np.arange(H)[:,None]
g=np.clip(1.8*r.normal(size=(H,W))+1.2*np.sin(y*1.6) - 5*np.exp(-((y%3.8)-.5)**2/.21),-16,12)
Image.fromarray(np.uint8(np.dstack([209+g,195+g*.85,165+g*.72]))).save(out/'pageedge.webp','WEBP',quality=92,method=5)
