# Builds the app's map data from OpenStreetMap (via Overture Maps). Units: metres, x=east, z=south, origin = Neot Shikma.
import pyarrow.parquet as pq, math, json, collections, random, numpy as np
from shapely import wkb, STRtree, make_valid
from shapely.geometry import *
from shapely.ops import transform, unary_union
import mapbox_earcut as ec
la0,lo0=31.978,34.771;kx=111320*math.cos(math.radians(la0));ky=110900
def P(b): return transform(lambda x,y,z=None:((x-lo0)*kx,-(y-la0)*ky),wkb.loads(b))
rd=lambda t:pq.read_table(f'raw/{t}.parquet').to_pylist()
nm=lambda r:(r.get('names')or{}).get('primary')
tags=lambda r:dict(r['source_tags']or[]) if r.get('source_tags') else {}
def polys(g):
    if g.is_empty: return []
    if g.geom_type=='Polygon': return [g]
    if hasattr(g,'geoms'): return [p for q in g.geoms for p in polys(q)]
    return []
random.seed(7)
R=900                      # detailed square around the neighbourhood
core=box(-R,-R,R,R); wide=box(-4900,-3600,2700,3700)
parkU=unary_union([make_valid(P(r['geometry'])).buffer(-3) for r in rd('land_use') if r['class'] in('park','garden')])
def tri(ps,q=10):          # triangulate polygons -> flat ints (decimetres) + indices
    V=[];I=[];n=0
    for p in ps:
        rings=[np.array(p.exterior.coords)[:-1]]+[np.array(h.coords)[:-1] for h in p.interiors]
        v=np.vstack(rings); e=np.cumsum([len(r) for r in rings]).astype(np.uint32)
        t=ec.triangulate_float64(v,e)
        V+= [int(round(c*q)) for xy in v for c in xy]; I+=[int(i)+n for i in t]; n+=len(v)
    return [V,I]
out={}
# ---------- buildings
B=[]
for r in rd('building'):
    if r['is_underground'] : continue
    for p in polys(P(r['geometry'])):
        if p.area<14 or not p.intersects(wide): continue
        p=p.simplify(.25 if core.contains(p.centroid) else 1.0)
        if p.geom_type=='Polygon' and p.is_valid and p.area>12: B.append([p,r])
print('buildings',len(B))
tree=STRtree([b[0].centroid for b in B]); areas=np.array([b[0].area for b in B]); known={i:(b[1]['num_floors'] or round(b[1]['height']/3.1) if (b[1]['num_floors'] or b[1]['height']) else None) for i,b in enumerate(B)}
recs=[];names=[]
SPEC={'סינמה סיטי':(18,'mall'),'G סיטי':(16,'mall'),'קניון הבאר':(11,'mall'),'קניון קרדו':(10,'mall'),'מרכז קהילה נאות שקמה':(11,'pub')}
schools=[(P(r['geometry']),r['class']) for r in rd('land_use') if r['class'] in('school','kindergarten','college')]
ST=STRtree([s[0] for s in schools])
indus=unary_union([make_valid(P(r['geometry'])) for r in rd('land_use') if r['class'] in('industrial','commercial')])
for i,(p,r) in enumerate(B):
    c=p.centroid; a=p.area; cls=r['class']; n=nm(r); est=0; typ='apt'
    near=tree.query(c.buffer(110)); nk=[known[j] for j in near if known[j] and known[j]>2]; med=float(np.median(areas[near]))
    rect=a/max(1,p.minimum_rotated_rectangle.area)
    inschool=[schools[j][1] for j in ST.query(c) if schools[j][0].contains(c)]
    f=known[i]
    rnd=random.Random(int(c.x*7+c.y*13))
    if cls in('roof','carport','greenhouse'): typ='roof'; f=f or 1
    elif inschool or cls in('school','kindergarten','college','university','public','hospital'): typ='pub'; f=f or (1 if a<350 or 'kindergarten' in inschool or cls=='kindergarten' else 3)
    elif parkU.contains(c) and not f: typ='pub'; f=1
    elif cls in('synagogue','religious','mosque','church'): typ='pub'; f=f or 2
    elif cls in('retail','commercial','supermarket') : typ='mall'; f=f or 3
    elif cls in('industrial','warehouse') or indus.contains(c): typ='ind'; f=f or rnd.choice([2,3,3,4,5])
    elif a<60: typ='hut'; f=f or 1
    elif cls in('house','detached','semidetached_house','terrace','allotment_house') or (a<235 and med<240): typ='house'; f=f or 2
    elif a>2600: typ='mall' ; f=f or 3
    else:
        if not f:
            est=1
            if nk and len(nk)>2: f=int(np.median(nk))+rnd.choice([-1,0,0,1])
            else: f= rnd.choice([4,4,5]) if a<330 else rnd.choice([5,6,7,8]) if a<520 else rnd.choice([7,8,8,9]) 
            if rect>.62 and 420<a<900 and a/ (p.length**2/16)>.62 and rnd.random()<.12: f=rnd.choice([12,14,16])
        f=max(2,f)
    h=f*3.05+(1.2 if f>3 and typ=='apt' else .6)
    if typ=='mall': h=f*4.4
    if typ=='ind': h=f*3.8
    if typ=='house': h=f*3.0
    if n in SPEC: h,typ=SPEC[n]
    if r['height']: h=r['height']
    det=core.contains(c)
    q=p.exterior.coords[:-1]
    if Polygon(q).exterior.is_ccw: q=q[::-1]
    v=[]; px=py=0
    for x,y in q:
        X,Y=int(round(x*10)),int(round(y*10)); v+= [X-px,Y-py]; px,py=X,Y
    nameidx=-1
    if n and det: names.append([n,round(c.x),round(c.y)])
    recs.append([['apt','house','pub','mall','ind','hut','roof'].index(typ),int(round(h*10)),1 if det else 0,int(known[i] is None),*v])
print(collections.Counter(r[0] for r in recs),'core',sum(r[2] for r in recs),'core with real floors',sum(r[2] and not r[3] for r in recs))
bunion=unary_union([b[0] for b in B if b[0].intersects(core.buffer(50))])
# ---------- roads
W={'motorway':15,'trunk':11,'primary':10.5,'secondary':9.5,'tertiary':8.5,'residential':7.5,'living_street':6,'unclassified':7,'service':4.5,'pedestrian':4,'footway':2.2,'path':1.8,'steps':2.4,'cycleway':2.6,'track':3}
car={'motorway','trunk','primary','secondary','tertiary','residential','living_street','unclassified','service'}
segs=[]
for r in rd('segment'):
    if r['subtype']!='road' or r['class'] not in W: continue
    if any('is_tunnel' in (f['values']or[]) for f in (r['road_flags']or[])): continue
    g=P(r['geometry'])
    if g.geom_type=='LineString' and g.intersects(wide): segs.append((g,r['class'],nm(r) or '',(r['names']or{}).get('common')))
big=core.buffer(60)
asp=unary_union([g.buffer(W[c]/2,cap_style=1) for g,c,_,_ in segs if c in car and g.intersects(big)]).intersection(big)
asp=asp.buffer(1.2).buffer(-1.2)
minor=unary_union([g.buffer(W[c]/2) for g,c,_,_ in segs if c=='service' and g.intersects(big)])
main=unary_union([g.buffer(W[c]/2) for g,c,_,_ in segs if c in car and c!='service' and g.intersects(big)])
walk=main.buffer(3.4).union(minor.buffer(.6)).difference(asp).intersection(big)
foot=unary_union([g.buffer(W[c]/2) for g,c,_,_ in segs if c not in car and c!='cycleway' and g.intersects(big)]).difference(asp).intersection(big)
cyc=unary_union([g.buffer(1.3) for g,c,_,_ in segs if c=='cycleway' and g.intersects(big)]).difference(asp).intersection(big)

# ---------- land
LU=[(make_valid(P(r['geometry'])),r['class'],nm(r),tags(r).get('sport')) for r in rd('land_use')]
def lu(cl,area=big): return unary_union([g for g,c,_,_ in LU if c in cl and g.geom_type!='Point' and g.intersects(area)]).intersection(area)
park=lu({'park','garden','grass','green','recreation_ground','dog_park','village_green'}).difference(asp)
school=lu({'school','kindergarten','college'}).difference(asp)
play=lu({'playground'}); plaza=lu({'pedestrian'})
parking=unary_union([P(r['geometry']) for r in rd('infrastructure') if r['class']=='parking' and P(r['geometry']).geom_type!='Point']).intersection(big)
# Residents' lots that OpenStreetMap has no area for, worked out from loops of service roads (infer_parking.py): an estimate
INF=[(Polygon(q['ring'],q['holes']).buffer(0),q['confidence']) for q in json.load(open('parking_inferred.json'))]
lots=unary_union([g for g,_ in INF]).intersection(big).difference(bunion.buffer(.8))
parking=unary_union([parking,lots]).buffer(.6).buffer(-.6); walk=walk.difference(lots); foot=foot.difference(unary_union([g for g,c in INF if c=='loop']))
curb=asp.buffer(.22).difference(asp).difference(parking.buffer(.5)).intersection(big)
wpark=lu({'park','garden','cemetery','grass','zoo','golf_course','farmland'},wide).difference(big)
res=unary_union([b[0].buffer(26) for b in B]).buffer(-14).intersection(wide)          # built-up ground
sand=unary_union([make_valid(P(r['geometry'])) for r in rd('land') if r['class'] in('sand','beach','dune') and P(r['geometry']).geom_type!='Point']).intersection(wide)
wat=[P(r['geometry']) for r in rd('water') if r['class']!='sea' and P(r['geometry']).geom_type!='Point']
sea=[g for r in rd('water') if r['class']=='sea' for g in polys(make_valid(wkb.loads(r['geometry']).intersection(box(34.66,31.90,34.76,32.05))))]
sea=[transform(lambda x,y,z=None:((x-lo0)*kx,-(y-la0)*ky),g) for g in sea]
S=lambda g,t=.12,m=.6:[p for p in polys(g.simplify(t)) if p.area>m]
ground={}
ground['urban']=tri(S(res,4,200)); ground['sand']=tri(S(sand.difference(res),3,100)); ground['sea']=tri(S(unary_union(sea),4,100))
ground['lake']=tri(S(unary_union(wat),.5,20)); ground['wpark']=tri(S(wpark,1.5,60))
mainW=unary_union([g.buffer(W[c]/2+.5,cap_style=2) for g,c,_,_ in segs if c in car and c!='service']).intersection(wide).difference(big)
ground['wroad']=tri(S(mainW,1,20))
ground['yard']=tri([Polygon(big.exterior)])
for k,g in dict(park=park,school=school,parking=parking.difference(asp),plaza=plaza,foot=foot,play=play,walk=walk,asphalt=asp,curb=curb,cycle=cyc).items(): ground[k]=tri(S(g))
pit=[]
for g,c,n,s in LU:
    if c in('pitch','track') and g.intersects(core):
        for p in polys(g):
            mr=p.minimum_rotated_rectangle; q=list(mr.exterior.coords)[:4]
            pit.append(dict(n=n or '',s=s or c,r=[round(v,1) for xy in q for v in xy],a=round(p.area),t=tri([p])))
# ---------- named roads for signs / traffic / mini-map
rows=[]
for g,c,n,cm in segs:
    if c in('motorway','trunk') or g.intersects(core.buffer(500)):
        if c in('footway','steps','path') and not g.intersects(core): continue
        en=(dict(cm).get('en') if cm else '') or ''
        pts=[int(round(v*10)) for xy in g.simplify(.3).coords for v in xy]
        rows.append([list(W).index(c),n,en,pts])
stalls=[];socc=[];edge=[]
pk=parking.difference(asp).difference(bunion.buffer(.5)).intersection(core)
for p in polys(pk):
    if p.area<60: continue
    for ring in [p.exterior,*p.interiors]:
        q=list(ring.coords)
        for (ax,ay),(bx,by) in zip(q,q[1:]):
            L=math.hypot(bx-ax,by-ay)
            if L<5: continue
            ux,uy=(bx-ax)/L,(by-ay)/L; d=1.5
            while d<L-1.2:
                mx,my=ax+ux*d,ay+uy*d
                for s in(1,-1):
                    x,y=mx-uy*s*2.5,my+ux*s*2.5
                    if asp.distance(Point(mx,my))<.6 and p.contains(Point(x,y)) and p.contains(Point(x-uy*s*1.9,y+ux*s*1.9)) and all(math.hypot(x-a,y-b)>2.4 for a,b in socc[-400:]):
                        socc.append((x,y)); edge.append((x,y,ux,uy))
                        if random.random()<.6: stalls.append([round(x,1),round(y,1),round(math.atan2(ux*s,-uy*s),2)])
                d+=2.6
# painted bays, and rows of cars across the middle of the big lots
rng=random.Random(11); marks={}; isl=[]
def bay(x,y,ux,uy):   # u: along the row, v: into the bay
    for s in(-1.3,1.3):
        a,b=x+ux*s,y+uy*s
        if parking.contains(Point(a,b)) and not asp.contains(Point(a,b)): marks[(round(a/.8),round(b/.8))]=[round(a,1),round(b,1),round(math.atan2(ux,-uy),2)]
for g in polys(lots.intersection(core).difference(asp).buffer(-10.5)):
    if g.area<30: continue
    q=list(g.minimum_rotated_rectangle.exterior.coords); e=max(((q[i],q[i+1]) for i in range(4)),key=lambda e:math.dist(*e)); L=math.dist(*e); ux,uy=(e[1][0]-e[0][0])/L,(e[1][1]-e[0][1])/L; vx,vy=-uy,ux; c=g.centroid; w=g.area/L
    for row in range(-3,4):
        for half in(-1,1):
            for k in range(-int(L/2.6),int(L/2.6)+1):
                o=row*16.5+half*2.5; x,y=c.x+ux*k*2.6+vx*o,c.y+uy*k*2.6+vy*o
                if not g.buffer(1.5).contains(Point(x,y)): continue
                if k%9==4: isl.append((x-vx*half*1.2,y-vy*half*1.2,half)); continue
                socc.append((x,y)); bay(x,y,ux,uy)
                if rng.random()<.72: stalls.append([round(x,1),round(y,1),round(math.atan2(vy,vx)+(0 if rng.random()<.5 else math.pi),2)])
print('stalls',len(stalls))
# ---------- crossings: nearest road direction
cars=[(g,c) for g,c,_,_ in segs if c in car and c!='service' and g.intersects(big)]; CT=STRtree([g for g,_ in cars])
cross=[];lamps=[];pts={}
for r in rd('infrastructure'):
    g=P(r['geometry']); c=r['class']
    if not g.intersects(core): continue
    if c=='crossing' and g.geom_type=='Point':
        g0,cl=cars[CT.nearest(g)]
        if g0.distance(g)>3: continue
        d=g0.project(g);a=g0.interpolate(max(0,d-2));b=g0.interpolate(d+2);cross.append([round(g.x,1),round(g.y,1),round(math.atan2(b.y-a.y,b.x-a.x),2),W[cl]])
    elif c in('bench','bus_stop','waste_basket','recycling','traffic_signals','drinking_water','street_lamp','fountain','artwork') : 
        q=g.centroid; pts.setdefault(c,[]).append([round(q.x,1),round(q.y,1)])
# ---------- trees and lamps along streets, trees in parks (positions are generated; OSM maps only 23 real ones)
hard=unary_union([asp,minor]).buffer(.7); noT=unary_union([hard,bunion.buffer(2.0),foot,cyc,play,unary_union([Polygon([(p['r'][i],p['r'][i+1]) for i in range(0,8,2)]) for p in pit]).buffer(1),unary_union([Polygon([(p['r'][i],p['r'][i+1]) for i in range(0,8,2)]) for p in pit if p['s']=='athletics']).buffer(19)])
from shapely.prepared import prep
nT=prep(noT);T=[];occ=set()
def addT(x,y,k,s,md=4):
    c=(int(x//md),int(y//md))
    if any((c[0]+i,c[1]+j) in occ for i in(-1,0,1) for j in(-1,0,1)) or nT.contains(Point(x,y)) or not core.buffer(40).contains(Point(x,y)): return
    occ.add(c);T.append([int(round(x*10)),int(round(y*10)),k,int(s*100)])
for r in rd('land'):
    if r['class']=='tree':
        g=P(r['geometry']); 
        if core.contains(g): T.append([int(g.x*10),int(g.y*10),0,110]); occ.add((int(g.x//4),int(g.y//4)))
for g,c,n,_ in segs:
    if c not in car or c=='service' or not g.intersects(core): continue
    rr=random.Random(n or str(g.length)); kind=rr.choice([0,0,1,2,3,0,4]); L=g.length;d=6
    if c in('primary','secondary'): kind=1
    side=1
    while d<L-5:
        a=g.interpolate(d);b=g.interpolate(d+1);dx,dy=b.x-a.x,b.y-a.y
        for s in(1,-1):
            if random.random()<.8: addT(a.x-dy*s*(W[c]/2+1.5),a.y+dx*s*(W[c]/2+1.5),kind if random.random()<.85 else random.choice([0,2,3]),random.uniform(.75,1.15),3)
        d+=9 if kind!=1 else 8
    d=14
    while d<L:
        a=g.interpolate(d);b=g.interpolate(min(L,d+1));dx,dy=b.x-a.x,b.y-a.y
        if dx or dy:
            x,y=a.x-dy*side*(W[c]/2+.7),a.y+dx*side*(W[c]/2+.7)
            if core.contains(Point(x,y)) and not asp.contains(Point(x,y)): lamps.append([round(x,1),round(y,1),round(math.atan2(dy*side,-dx*side)+0,2)])
        side=-side;d+=27
for p in polys(park):
    for _ in range(int(p.area/62)):
        x0,y0,x1,y1=p.bounds;x,y=random.uniform(x0,x1),random.uniform(y0,y1)
        if p.contains(Point(x,y)): addT(x,y,random.choice([0,0,0,2,3,1,4]),random.uniform(.8,1.5),4.5)
for x,y,h in isl:
    if h>0: addT(x,y,rng.choice([0,0,3,2]),rng.uniform(.6,.85),4)
yard=core.difference(unary_union([asp,walk,park,parking])); py=prep(yard)
for _ in range(16000):
    x,y=random.uniform(-R,R),random.uniform(-R,R)
    if py.contains(Point(x,y)) and random.random()<.55: addT(x,y,random.choice([0,2,3,3,4,1]),random.uniform(.5,.95),4)
# far trees: parks and green belts outside the core
WT=[]
for p in polys(wpark):
    for _ in range(min(500,int(p.area/160))):
        x0,y0,x1,y1=p.bounds;x,y=random.uniform(x0,x1),random.uniform(y0,y1)
        if p.contains(Point(x,y)): WT.append([int(x*10),int(y*10),0,int(random.uniform(80,150))])
wr=[g for g,c,_,_ in segs if c in('primary','secondary','tertiary','residential') and not g.intersects(core)]
for g in wr:
    d=8
    while d<g.length:
        a=g.interpolate(d);b=g.interpolate(min(g.length,d+1));dx,dy=b.x-a.x,b.y-a.y;s=random.choice([1,-1]);WT.append([int((a.x-dy*s*7)*10),int((a.y+dx*s*7)*10),0,int(random.uniform(70,110))]);d+=16
print('trees',len(T),'far',len(WT),'lamps',len(lamps),'cross',len(cross),'roads',len(rows),'pitches',len(pit))
def dump(n,rows):
    s='[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in rows)+'\n]'; open(f'../data/{n}.json','w').write(s); print(n,len(s)//1024,'KB')
for q in edge: bay(*q)
print('bay lines',len(marks),'islands',len(isl))
dump('buildings',recs); dump('ground',[[k,*v] for k,v in ground.items()]); dump('roads',rows); dump('pitches',pit); dump('trees',T+[[0,0,-1,0]]+WT)
dump('props',[['cross',cross],['stalls',stalls],['bays',list(marks.values())],['lamps',lamps],*[[k,v] for k,v in pts.items()],['names',names]])
