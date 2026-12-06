import pickle
def enc(x):
  out=[];lit=[];i=0;n=len(x);H={}
  def flush():
    while lit:
      p=lit[:128];del lit[:128];out.append(len(p)-1);out.extend(p)
  while i<n:
    # run
    r=1
    while i+r<n and x[i+r]==x[i] and r<67: r+=1
    best=0;bo=0
    if i+3<=n:
      for j in [j for j in H.get(x[i:i+3],[])[-64:] if i-j<=65535][-32:]:
        l=0
        while i+l<n and x[j+l]==x[i+l] and l<67: l+=1
        if l>best: best=l;bo=i-j
    if r>=4 and r>=best: flush();out+= [124+r,x[i]];adv=r
    elif best>=4: flush();out+=[188+best,bo&255,bo>>8];adv=best
    else: lit.append(x[i]);adv=1
    for k in range(i,min(i+adv,n-2)): H.setdefault(x[k:k+3],[]).append(k)
    i+=adv
  flush();return out
