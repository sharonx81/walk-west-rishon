# Moves generated trees to measured tree positions and sizes (Meta/WRI canopy height), run after build_city.py
import json,math,shutil,os
from shapely.geometry import Point,Polygon;from shapely.strtree import STRtree
from scipy.spatial import cKDTree;import numpy as np
D='../data/';src='raw/trees_gen.json'
if not os.path.exists(src):shutil.copy(D+'trees.json',src)
T=json.load(open(src));cut=next(i for i,t in enumerate(T) if t[2]<0);G,rest=T[:cut],T[cut:];R=json.load(open('raw/real_trees.json'))
B=[]
for r in json.load(open(D+'buildings.json')):
    p=[];x=z=0
    for i in range(4,len(r)-1,2):x+=r[i];z+=r[i+1];p.append((x/10,z/10))
    if len(p)>2:B.append(Polygon(p).buffer(.6))
tb=STRtree(B);ro=[]
from shapely.geometry import LineString
W=[15,11,10.5,9.5,8.5,7.5,6,7]
for c,n,e,v in json.load(open(D+'roads.json')):
    if c<8 and len(v)>3:ro.append(LineString([(v[i]/10,v[i+1]/10) for i in range(0,len(v),2)]).buffer(W[c]/2-.2))
tr=STRtree(ro);bad=lambda x,z:any(B[i].contains(Point(x,z)) for i in tb.query(Point(x,z))) or any(ro[i].contains(Point(x,z)) for i in tr.query(Point(x,z)))
pit=[Polygon([(p['r'][i],p['r'][i+1]) for i in range(0,8,2)]).buffer(1) for p in json.load(open(D+'pitches.json'))];badp=lambda x,z:any(p.contains(Point(x,z)) for p in pit)
H=[7,8.6,7.4,5.9,7];gp=np.array([[t[0]/10,t[1]/10] for t in G]);tree=cKDTree(gp);used=set();out=[];mv=add=0
for x,z,h in sorted(R,key=lambda q:-q[2]):
    if bad(x,z) or badp(x,z):continue
    j=next((j for j in tree.query_ball_point([x,z],7) if j not in used),None);
    if j is not None:used.add(j);k=G[j][2];mv+=1
    else:q=(int(x*7)*31+int(z*13))%10;k=0 if q<5 else 3 if q<8 else 2 if q<9 else 4;add+=1
    if k==1 and h<5:k=3
    s=max(.55,min(1.75,h/H[k]*1.04));out.append([round(x*10),round(z*10),k,round(s*100)])
kd=cKDTree(np.array([[o[0]/10,o[1]/10] for o in out]));small=0
for j,t in enumerate(G):
    if j in used:continue
    d=kd.query([t[0]/10,t[1]/10])[0]
    if d<4:continue
    small+=1;out.append([t[0],t[1],t[2],min(t[3],78 if t[2]!=1 else 90)])
json.dump(out+rest,open(D+'trees.json','w'),separators=(',',':'));print('moved',mv,'added',add,'small kept',small,'was',len(G),'now',len(out))

# a parked car never stands on a tree
pr=json.load(open(D+'props.json'));tk=cKDTree(np.array([[o[0]/10,o[1]/10] for o in out]))
for r in pr:
    if r[0]=='stalls':
        n=len(r[1]);r[1]=[s for s in r[1] if tk.query(s[:2])[0]>1.5];print('stalls',n,len(r[1]))
open(D+'props.json','w').write('[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in pr)+'\n]')
