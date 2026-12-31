# zip in, csv out : one register reading on each full hour (UTC), in gallons.
# The reading is the middle one of the last ten in the ten minutes before the hour. An hour above a later reading is dropped.
import sys,zipfile,io,statistics
z=zipfile.ZipFile(sys.argv[1]); n=[x for x in z.namelist() if x.endswith("smartmeter.csv") and "MACOSX" not in x][0]
f=io.TextIOWrapper(z.open(n)); next(f); near={}
for l in f:
    p=l.rstrip().split(",")
    try: t,v=int(p[1]),float(p[2])
    except Exception: continue
    h=-(-t//3600)
    if h*3600-t<=600: near.setdefault(h,[]).append((t,v))
hs=sorted(near); seen={h:statistics.median_low([v for _,v in sorted(near[h])[-10:]]) for h in hs}
low=float("inf"); drop=[]
for h in reversed(hs):
    if seen[h]>low+1e-9: drop.append((h,round(seen[h]-low,3))); del seen[h]
    else: low=seen[h]
hs=sorted(seen); span=hs[-1]-hs[0]+1
with open(sys.argv[2],"w") as o:
    for h in hs: o.write(f"{h},{seen[h]*264.172:.3f}\n")
print(sys.argv[1][-9:-4],"hours",len(hs),"of",span,f"{len(hs)/span:.0%}","dropped",len(drop),"largest m3",max([d for _,d in drop],default=0),"gal/day",round((seen[hs[-1]]-seen[hs[0]])*264.172/(span/24)),flush=True)
