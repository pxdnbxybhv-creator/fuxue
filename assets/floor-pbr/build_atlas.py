"""Create single-board atlases from Poly Haven's CC0 Old Wooden Floor 01.
Input: Diffuse-8k.jpg, nor_gl-8k.jpg and Rough.jpg (4k). Usage: python build_atlas.py <input-directory>
"""
from PIL import Image,ImageOps
from pathlib import Path
import sys
src=Path(sys.argv[1]);out=Path(__file__).resolve().parent
# In the 560-square survey view: separate board centers with no seams/joints in the selected crop.
rects=[(46,17,322,31),(278,60,464,73),(220,82,414,95),(265,103,447,117),(84,146,229,159),(7,169,274,181),(197,212,541,225),(61,234,333,246)]
for source,name,W,H in [('Diffuse-8k.jpg','grain',256,4096),('nor_gl-8k.jpg','normal',256,4096),('Rough.jpg','rough',192,2048)]:
 with Image.open(src/source) as im:
  im=im.convert('RGB');w,h=im.size;atlas=Image.new('RGB',(8*W,H))
  for i,(a,b,c,d) in enumerate(rects):
   patch=im.crop((round(a*w/560),round(b*h/560),round(c*w/560),round(d*h/560))).transpose(Image.Transpose.ROTATE_90).resize((W,H),Image.Resampling.LANCZOS)
   if name=='normal':
    # Rotating the Cartesian GL texture axes also rotates the XY normal components.
    red,green,blue=patch.split();patch=Image.merge('RGB',(ImageOps.invert(green),red,blue))
   atlas.paste(patch,(i*W,0))
  if name=='rough':atlas=atlas.convert('L')
  target=out/(name+'.webp');atlas.save(target,quality=91 if name!='normal' else 94,method=5);print(target.name,atlas.size,target.stat().st_size)
