"""Original seamless architectural sampler. python3 generate.py [museum-print.jpg]
Requires Pillow, numpy and scipy. The optional CMA print (see ATTRIBUTION.md)
is cropped and reduced. Tiling maps are deterministic. The original garden
illustration court.webp is a separate, already packaged asset."""
from pathlib import Path
import sys, numpy as np
from PIL import Image, ImageEnhance,ImageOps
from scipy.ndimage import gaussian_filter, map_coordinates
R=Path(__file__).resolve().parent
N=768; rng=np.random.default_rng(832)
y,x=np.mgrid[:N,:N]; X=x/N; Y=y/N
def f(sy,sx=None):
    v=gaussian_filter(rng.standard_normal((N,N)), (sy,sx if sx is not None else sy), mode="wrap")
    return (v-v.mean())/(v.std()+1e-6)
def img(a,name,quality=81):
    Image.fromarray(np.clip(a,0,255).astype("uint8")).save(R/name,quality=quality,method=5)
def color(base,l,weights):
    return np.array(base)[None,None,:]+l[:,:,None]*np.array(weights)[None,None,:]
# Quarter-sawn elm; longitudinal fibres, pores, varying annual rings,
# intermittent medullary rays and two subtle elliptical end-grain curls.
warp=.027*f(62,30)+.011*np.sin(2*np.pi*Y)+.005*f(110,5)
phase=X+warp
for kx,ky in [(0.28,0.41),(.78,.83)]:
    dx=(X-kx+.5)%1-.5;dy=(Y-ky+.5)%1-.5
    phase+=.028*np.exp(-((dx/.071)**2+(dy/.14)**2))*np.sin(dx*54)
arr=phase*(2*np.pi*17)+.65*f(95,9)
ring=np.exp(-6*(np.sin(arr*.5)**2))
pores=np.maximum(0,f(10,.44)-.9)**1.4
fine=f(4,.65); ray=np.maximum(0,f(.42,6.9)-1.8)*2.3
lum=3.3*f(78,6.5)+3.0*f(40,2.5)+2.1*f(11,1.3)+.8*fine-11.5*ring-5.1*pores+ray+1.3*np.sin(arr)
img(color([111,84,65],lum,[1,.8,.63]),'elm.webp',84)
img(147-30*ring-17*pores+3*fine+4*f(16,1.2),'elm-height.webp',73)
# Fired blue-gray paving: broad kiln clouds, fine clay grains, open pores and
# faint inclusions; no baked specular highlights, so the light can move.
g=f(1.2); clouds=4.3*f(44)+2.5*f(16)+2.4*f(6)+1.65*g
po=np.maximum(0,-f(.8)-1.5)**1.45
fleck=np.maximum(0,f(.6)-1.82)*7.0
slate=clouds+2.0*f(.6)-po*12+fleck
img(color([119,119,110],slate,[1,.98,.94]),'brick.webp',82)
img(174+g*6-22*po+fleck,'brick-height.webp',72)
# Lime plaster: cloudy lime wash and pale mineral aggregates, no hard repeats.
lime=2.05*f(52)+1.9*f(19)+1.5*f(6)+1.1*f(1.15)+.85*f(.47)
lime-=3.4*np.maximum(0,-f(1.25)-1.8)
img(color([218,211,192],lime,[1,.96,.84]),'lime.webp',76)
# Mulberry paper, fine crossed fibres and irregular translucent formation.
paper=2.8*f(19,5)+2.2*f(4.2,12)+.9*f(7,.48)+1.2*f(.4,7.5)+.6*f(.2)
img(color([231,226,209],paper,[1,.98,.91]),'paper.webp',73)
if len(sys.argv)>1:
    im=Image.open(sys.argv[1]).convert("RGB")
    w,h=im.size
    im=im.crop((int(.060*w),int(.233*h),int(.950*w),int(.866*h)))
    im.thumbnail((865,1710),Image.Resampling.LANCZOS)
    im.save(R/'hanlin.webp',quality=85,method=6)
