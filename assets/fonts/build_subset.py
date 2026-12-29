"""Regenerate the licensed UI subset from an installed Noto Serif CJK SC collection."""
from pathlib import Path
import re,sys
from fontTools import subset
from fontTools.ttLib import TTFont
root=Path(__file__).resolve().parents[2]
src=Path(sys.argv[1]) if len(sys.argv)>1 else Path('/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc')
f=TTFont(src,fontNumber=int(sys.argv[2]) if len(sys.argv)>2 else 2)
sample=''.join((root/f).read_text() for f in ('index.html','main.js','studio.js','books.js','qin.js','activities.js','engine.js') if (root/f).exists())+'茶經道德經論語浮生六記陶庵夢憶紅樓夢拂雪印琴棋書畫山水墨秋夕廊亭舟煎茶冬梅'
chars=set(re.findall(r'[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]',sample))|set(chr(x) for x in range(32,127))|set('—–…·×〇「」『』')
o=subset.Options();o.layout_features=['vert','vrt2','kern','liga'];o.flavor='woff2';o.name_IDs=['*']
ss=subset.Subsetter(options=o);ss.populate(text=''.join(sorted(chars)));ss.subset(f)
names={1:'Fuxue Song UI',2:'Regular',3:'FuxueSongUI-Regular',4:'Fuxue Song UI Regular',6:'FuxueSongUI-Regular',16:'Fuxue Song UI',17:'Regular'}
for n in f['name'].names:
 if n.nameID in names:n.string=names[n.nameID].encode(n.getEncoding(),errors='replace')
if 'CFF ' in f:
 c=f['CFF '].cff;c.fontNames=['FuxueSongUI-Regular'];top=c.topDictIndex[0];top.FamilyName='Fuxue Song UI';top.FullName='Fuxue Song UI Regular'
f.flavor='woff2';dst=root/'assets/fonts/fuxue-song-ui.woff2';f.save(dst);print(len(chars),'selected characters,',dst.stat().st_size,'bytes')
