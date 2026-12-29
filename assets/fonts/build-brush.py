"""Subset Ma Shan Zheng (Google Fonts, SIL OFL 1.1) from a local official TTF."""
from pathlib import Path
import sys,re
from fontTools import subset
from fontTools.ttLib import TTFont
d=Path(__file__).resolve().parent;r=d.parents[1];src=Path(sys.argv[1]);font=TTFont(src);old=font['name'];chars=set()
for p in list(r.glob('*.js'))+list(r.glob('*.html')):
 chars.update(c for c in p.read_text() if 0x2e80<=ord(c)<=0x9fff)
chars.update(chr(n) for n in range(32,127));opt=subset.Options();opt.flavor='woff2';opt.layout_features=['*']
sub=subset.Subsetter(options=opt);sub.populate(text=''.join(sorted(chars)));sub.subset(font)
for n in old.names:
 # Rename every identifying name, including localized platform strings, after subsetting.
 if n.nameID in (1,3,4,6,16,17):
  val={1:'Fuxue Ink UI',3:'Fuxue Ink UI Regular 1.0',4:'Fuxue Ink UI Regular',6:'FuxueInkUI-Regular',16:'Fuxue Ink UI',17:'Regular'}[n.nameID]
  n.string=val.encode(n.getEncoding(),errors='replace')
font.flavor='woff2';font.save(d/'fuxue-ink-ui.woff2')
