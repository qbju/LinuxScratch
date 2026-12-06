import pickle,collections
def lz(x,start,given,H):
  # encode x[start:] sector-wise; literal sectors only; matches can point anywhere before i; never cross sector end
  out=[]
  n=len(x)
  def add_hash(k):
    if k+3<=n: H.setdefault(x[k:k+3],[]).append(k)
  for k in range(0,start): add_hash(k)
  return out
def enc_chunk(x,dictidx):
  Z=bytes(512);codes=[];H={};out=[]
  for s in range(64):
    b=x[s*512:s*512+512]
    codes.append(0 if b==Z else (2+dictidx[b] if b in dictidx else 1))
  body=[];pos=0
  def addh(k):
    if k+3<=len(x): H.setdefault(x[k:k+3],[]).append(k)
  for s in range(64):
    lo=s*512;hi=lo+512
    if codes[s]!=1:
      for k in range(lo,hi): addh(k)
      continue
    i=lo;lit=[]
    def flush():
      while lit:
        p=lit[:128];del lit[:128];body.append(len(p)-1);body.extend(p)
    while i<hi:
      r=1
      while i+r<hi and x[i+r]==x[i] and r<67: r+=1
      best=0;bo=0
      if i+3<=hi:
        for j in H.get(x[i:i+3],[])[-48:]:
          l=0
          while i+l<hi and x[j+l]==x[i+l] and l<67: l+=1
          if l>best: best=l;bo=i-j
      if r>=4 and r>=best: flush();body+=[124+r,x[i]];adv=r
      elif best>=4: flush();body+=[188+best,bo&255,bo>>8];adv=best
      else: lit.append(x[i]);adv=1
      for k in range(i,i+adv): addh(k)
      i+=adv
    flush()
  return codes+body
