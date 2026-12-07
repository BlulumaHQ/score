import sys
from PIL import Image
a=Image.open(sys.argv[1]).convert('RGB'); b=Image.open(sys.argv[2]).convert('RGB')
sh=round(125.598/958*a.height); W,H=a.size
out=Image.new('RGB',(W,H+sh)); out.paste(a,(0,0)); out.paste(b.crop((0,H-sh,W,H)),(0,H))
out.save(sys.argv[3],'WEBP',quality=82); print(out.size)
