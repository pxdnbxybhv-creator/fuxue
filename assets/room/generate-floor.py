"""Original quarter-/rift-sawn old elm flooring materials. No sourced textures."""
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
D=Path(__file__).resolve().parent
W,H=768,1536
rng=np.random.default_rng(72501)
Y,X=np.mgrid[0:H,0:W].astype('float32')
X/=W;Y/=H
def noise(sy,sx):
  a=gaussian_filter(rng.standard_normal((H,W)).astype('float32'),(sy,sx),mode='wrap');return (a-a.mean())/(a.std()+1e-8)
def save(a,name,q=87):
  Image.fromarray(np.asarray(np.clip(a,0,255),np.uint8)).save(D/name,quality=q,method=5)
# Fine, irregular bas-relief growth rings slowly wander with the trunk, broken by
# smaller latewood pores, ray flecks and low-amplitude figure. Warped rather than
# periodic sine stripes; variation is generated in metres by the room shader UVs.
field=X+.010*noise(115,42)+.005*noise(36,13)+.003*np.sin(2*np.pi*Y)
# Linear narrow burl / dormant knots visible in parts of a board.
for xc,yc,wx,wy,force in [(0.32,.23,.043,.065,.021),(.77,.73,.055,.082,.026),(.05,.47,.038,.042,.018)]:
  dx=(X-xc+.5)%1-.5;dy=(Y-yc+.5)%1-.5
  field+=force*np.exp(-(dx/wx)**2-(dy/wy)**2)*np.sin(dx*70+dy*17)
# Fine pores and wavy annual ring shading, staggered across growth cycles.
phase=2*np.pi*(field*22+.07*noise(210,10))
band=np.exp(-7*np.sin(phase*.50)**2)
wide=np.exp(-2.3*np.sin(phase*.5)**2)
pores=np.maximum(0,noise(13,.41)-.9)**1.4
fleck=np.maximum(0,noise(1.1,6.8)-1.9)*1.7
fine=noise(6,.56)
grain=noise(125,12)
fig=noise(85,53)
color=2.9*grain+2.0*fig+2.3*noise(30,5.1)-8.5*band+1.7*wide-5.4*pores+.76*fine+fleck
# Foot-worn quiet wax, no artificial burnish highlights in the colour map.
wear=1.8*noise(28,38)+1.05*noise(72,20)
for k in range(50):
  xc,yc=rng.uniform(size=2)
  dx=(X-xc+.5)%1-.5;dy=(Y-yc+.5)%1-.5
  scratch=np.exp(-(dx/.00065)**2-(dy/rng.uniform(.001,.012))**2)
  wear+=rng.uniform(.5,2.8)*scratch
f=color+wear
base=np.array([117,92,70],dtype='float32')
save(base[None,None,:]+f[:,:,None]*np.array([1.,.91,.81]),'floor.webp',89)
save(145.-17*band-19*pores+3.3*fine+2.2*grain+.6*wear,'floor-height.webp',85)
save(163+11*noise(48,16)+7.5*wide+17*pores-3.5*wear+1.6*fine,'floor-rough.webp',79)
