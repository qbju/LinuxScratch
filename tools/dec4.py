import json,pickle
from PIL import Image
m=json.load(open('/workspace/work/v4meta.json'));T=m['tab']
C={(0,0,0):0,(255,0,0):4,(0,0,255):1,(0,255,0):2,(255,255,255):7,(0,255,255):3,(255,255,0):6,(255,0,255):5}
ims={}
def byte(boff):
  g=boff//3;i=g//21600
  if i not in ims: ims[i]=Image.open(f'/workspace/work/v4assets/data_{i}.png').convert('RGB').load()
  p=g%21600*8;v=0
  for k in range(8): b=p+k;v=v*8+C[ims[i][b%480,b//480]]
  return [v>>16,(v>>8)&255,v&255][boff%3]
class R:
  def __init__(s,ent):
    s.raw=[byte(m['hdoff'][ent-1]+i) for i in range(m['hdlen'][ent-1])];s.li=1;s.acc=0;s.nb=0
  def sym(s,ctx):
    while s.nb<11:
      s.acc=s.acc*256+(s.raw[s.li-1] if s.li<=len(s.raw) else 0);s.li+=1;s.nb+=8
    v=T[ctx*2048+s.acc//2**(s.nb-11)]
    s.nb-=v%16;s.acc%=2**s.nb;return v//16
def lzdec(r,buf,limit):
  while len(buf)<limit:
    la=r.sym(1)
    if la<128:
      for _ in range(la+1): buf.append(r.sym(2))
    elif la<192: lb=r.sym(3);buf+=[lb]*(la-124)
    else:
      lb=r.sym(4);lc=r.sym(5);ld=len(buf)-(lb+lc*256)
      for k in range(la-188): buf.append(buf[ld+k])
D=[];lzdec(R(len(m['hdoff'])),D,m['dictlen'])
def chunk(ent):
  r=R(ent);codes=[r.sym(0) for _ in range(64)];buf=[]
  for s in range(64):
    code=codes[s]
    if code==0: buf+=[0]*512
    elif code==1: lzdec(r,buf,(s+1)*512)
    else: buf+=D[(code-2)*512:(code-1)*512]
  return bytes(buf)
if __name__=='__main__':
  c=pickle.load(open('/workspace/work/hdchunks.pkl','rb'))
  d=json.load(open('/workspace/work/orig_dump.json'))
  hdmap=[int(float(x)) for x in d['hdmap']]
  bad=sum(chunk(hdmap[k])!=c[k] for k in c)
  print('chunks',len(c),'bad',bad)
