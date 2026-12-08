import heapq,collections
def lengths(cnt,L):
  # package-merge, cnt: dict sym->freq
  syms=[s for s in cnt if cnt[s]>0]
  if len(syms)==1: return {syms[0]:1}
  items=sorted((cnt[s],(s,)) for s in syms)
  pk=[]
  cur=list(items)
  for _ in range(L-1):
    merged=[(cur[i][0]+cur[i+1][0],cur[i][1]+cur[i+1][1]) for i in range(0,len(cur)-1,2)]
    cur=sorted(items+merged,key=lambda t:t[0])
  sel=cur[:2*len(syms)-2]
  ln=collections.Counter()
  for w,ss in sel:
    for s in ss: ln[s]+=1
  return dict(ln)
def canon(ln):
  code={};c=0;prev=0
  for l,s in sorted((l,s) for s,l in ln.items()):
    c<<=(l-prev);code[s]=(c,l);c+=1;prev=l
  return code
def table(ln,L):
  t=[0]*(1<<L)
  for s,(c,l) in canon(ln).items():
    base=c<<(L-l)
    for i in range(1<<(L-l)): t[base+i]=s*16+l
  return t
class BW:
  def __init__(s): s.out=bytearray();s.acc=0;s.n=0
  def put(s,c,l):
    s.acc=(s.acc<<l)|c;s.n+=l
    while s.n>=8: s.n-=8;s.out.append((s.acc>>s.n)&255)
    s.acc&=(1<<s.n)-1
  def done(s):
    if s.n: s.out.append((s.acc<<(8-s.n))&255)
    s.acc=0;s.n=0;return bytes(s.out)
def ctxsplit(e,hascodes):
  # yields (ctx,byte): c=0 h=1 l=2 r=3 a=4 b=5
  i=0
  if hascodes:
    for v in e[:64]: yield 0,v
    i=64
  while i<len(e):
    t=e[i];yield 1,t
    if t<128:
      for v in e[i+1:i+2+t]: yield 2,v
      i+=2+t
    elif t<192: yield 3,e[i+1];i+=2
    else: yield 4,e[i+1];yield 5,e[i+2];i+=3
