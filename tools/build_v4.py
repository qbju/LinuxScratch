import pickle,collections,sys,json,re,os,shutil
sys.path.insert(0,'/workspace/work')
from enc import enc; from enc2 import enc_chunk; from huff import *
from PIL import Image
L=11
c=pickle.load(open('/workspace/work/hdchunks.pkl','rb'))
d=json.load(open('/workspace/work/orig_dump.json'))
hdmap=[int(float(x)) for x in d['hdmap']]
Z=bytes(512);cnt=collections.Counter()
for k in c:
  for i in range(0,32768,512):
    b=c[k][i:i+512]
    if b!=Z: cnt[b]+=1
top=[b for b,n in cnt.most_common(254) if n>1]
di={b:i for i,b in enumerate(top)}
order=sorted(c,key=lambda k:hdmap[k])
ents=[(enc_chunk(c[k],di),True) for k in order]
dictbytes=b''.join(top); ents.append((list(enc(dictbytes)),False))
cn=[collections.Counter() for _ in range(6)]
for e,h in ents:
  for cx,v in ctxsplit(e,h): cn[cx][v]+=1
lns=[lengths(cn[i],L) for i in range(6)]
codes=[canon(l) for l in lns]
tab=[]
for l in lns: tab+=table(l,L)
stream=bytearray();off=[];ln=[]
for e,h in ents:
  bw=BW()
  for cx,v in ctxsplit(e,h): bw.put(*codes[cx][v])
  b=bw.done(); off.append(len(stream)); ln.append(len(b)); stream+=b
print('stream',len(stream))
P={0:(0,0,0),4:(255,0,0),1:(0,0,255),2:(0,255,0),7:(255,255,255),3:(0,255,255),6:(255,255,0),5:(255,0,255)}
while len(stream)%3: stream.append(0)
G=len(stream)//3; nimg=(G+21599)//21600
A='/workspace/work/v4assets';os.makedirs(A,exist_ok=True)
for f in os.listdir(A): os.remove(A+'/'+f)
for im_i in range(nimg):
  im=Image.new('P',(480,360),0); im.putpalette(sum((list(P[i]) for i in range(8)),[])); px=im.load()
  for g in range(21600):
    gi=im_i*21600+g
    if gi>=G: break
    v=stream[3*gi]<<16|stream[3*gi+1]<<8|stream[3*gi+2]
    for b in range(8):
      p=g*8+b; px[p%480,p//480]=(v>>(21-3*b))&7
  im.save(f'{A}/data_{im_i}.png',optimize=True,bits=4)
json.dump({'hdoff':off,'hdlen':ln,'nimg':nimg,'dictlen':len(dictbytes),'tab':tab,'L':L},open('/workspace/work/v4meta.json','w'))
print('images',nimg)
