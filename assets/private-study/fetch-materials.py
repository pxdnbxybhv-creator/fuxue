"""Fetch the official CC0 Poly Haven maps (no credentials). Rebuild compressed PBR textures."""
import json,io,subprocess,hashlib
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageOps
import numpy as np
out=Path(__file__).parent
def fetch(url):
 return subprocess.check_output(['curl','-fLsS','--retry','2','--connect-timeout','15','--max-time','90',url])
def files(asset):
 return json.loads(fetch('https://api.polyhaven.com/files/'+asset))
jobs=[]
for asset,name in [('fine_grained_wood','wood'),('rough_linen','linen')]:
 d=files(asset)
 for kind,suffix,size in [('Diffuse','diff','4k' if name=='wood' else '2k'),('nor_gl','norm','2k'),('arm','arm','2k')]:
  entry=d[kind][size]['jpg'];jobs.append((asset,name,suffix,entry))
def one(job):
 asset,name,suffix,entry=job
 raw=fetch(entry['url'])
 assert hashlib.md5(raw).hexdigest()==entry['md5'],entry['url']
 im=Image.open(io.BytesIO(raw)).convert('RGB')
 if suffix=='diff':quality=92
 elif suffix=='norm':quality=94
 else:quality=91
 dest=out/(name+'-'+suffix+'.webp')
 im.save(dest,'WEBP',quality=quality,method=5)
 if name=='linen' and suffix=='diff':
  # Recolour the same scanned woven threads to an undyed natural flax shade.
  a=np.asarray(im.convert('L'),dtype='float32');norm=(a-np.mean(a))/(np.std(a)+1e-5)
  new=np.uint8(np.clip(np.dstack([190+norm*8.2,175+norm*7.7,151+norm*6.9]),0,255))
  Image.fromarray(new).save(out/'linen-natural.webp','WEBP',quality=92,method=5)
 return {'asset':asset,'map':suffix,'source':entry['url'],'md5':entry['md5'],'output':dest.name,'bytes':dest.stat().st_size}
with ThreadPoolExecutor(max_workers=4) as ex:results=list(ex.map(one,jobs))
(out/'material-sources.json').write_text(json.dumps(results,indent=2))
print(json.dumps(results,indent=2))
