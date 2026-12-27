# Infers residential parking lots from OSM service roads. Usage: infer_parking.py <folder with the pull.py parquet files> <out.json>
# metres, x=east, z=south, origin as build_city.py
import pyarrow.parquet as pq, math, json, sys
from shapely import wkb, make_valid, STRtree
from shapely.geometry import box, Polygon
from shapely.ops import transform, unary_union, polygonize
import warnings; warnings.filterwarnings('ignore')
la0,lo0=31.978,34.771;kx=111320*math.cos(math.radians(la0));ky=110900
P=lambda b: transform(lambda x,y,z=None:((x-lo0)*kx,-(y-la0)*ky),wkb.loads(b))
rd=lambda t:pq.read_table(f'{sys.argv[1]}/{t}.parquet').to_pylist()
core=box(-900,-900,900,900)
polys=lambda g:[] if g.is_empty else [g] if g.geom_type=='Polygon' else [p for q in getattr(g,'geoms',[]) for p in polys(q)]
seg=[(P(s['geometry']),s) for s in rd('segment') if s['subtype']=='road']
W={'primary':10.5,'secondary':9.5,'tertiary':8.5,'residential':7.5,'living_street':6,'unclassified':7,'trunk':11,'motorway':15}
svc=[g for g,s in seg if s['class']=='service' and s.get('subclass')!='alley' and g.intersects(core)]
streets=unary_union([g.buffer(W[s['class']]/2+3) for g,s in seg if s['class'] in W and g.intersects(core)])
foot=unary_union([g.buffer(1.1) for g,s in seg if s['class'] in('footway','path','cycleway','steps','pedestrian') and g.intersects(core)])
bld=unary_union([make_valid(P(b['geometry'])).buffer(2.5) for b in rd('building') if b['class'] not in('parking','roof')])
LU={'park','garden','playground','pitch','school','kindergarten','dog_park','track','pedestrian','college','construction','meadow','grass','green'}
no=unary_union([make_valid(P(r['geometry'])) for r in rd('land_use') if r['class'] in LU])
mapped=unary_union([P(r['geometry']) for r in rd('infrastructure') if r['class']=='parking' and P(r['geometry']).geom_type!='Point'])
faces=[f for f in polygonize(unary_union(svc+[g for g,s in seg if s['class'] in W and g.intersects(core)]))]
S=unary_union(svc)
band=S.buffer(2.25+5.2,cap_style=2)
loops=[]
for f in faces:
    if 150<f.area<5000:
        share=f.exterior.intersection(S.buffer(.5)).length/f.exterior.length
        built=f.intersection(bld).area/f.area
        if share>.6 and built<.08: loops.append(f)
hi=unary_union(loops); lo=band.difference(hi)
def out(g): return [p for p in polys(g.difference(bld).difference(streets).difference(no).difference(mapped).intersection(core).buffer(-1).buffer(1).simplify(.3)) if p.area>60]
A=out(hi);B=out(lo)
enc=lambda ps,c:[dict(confidence=c,area=round(p.area),ring=[[round(x,1),round(y,1)] for x,y in p.exterior.coords[:-1]],holes=[[[round(x,1),round(y,1)] for x,y in h.coords[:-1]] for h in p.interiors]) for p in ps]
json.dump(enc(A,'loop')+enc(B,'band'),open(sys.argv[2],'w'),separators=(',',':'))
m=mapped.intersection(core).area
print('loops',len(A),round(sum(p.area for p in A)),'bands',len(B),round(sum(p.area for p in B)),'mapped m2',round(m))
# validation: how many mapped lots have service roads; how much of them the rule recovers
rule=unary_union([hi,band]); mp=[p for p in polys(mapped.intersection(core)) if p.area>150]
hit=[p for p in mp if p.intersects(S)]
print('mapped lots',len(mp),'with service road',len(hit),'mean share recovered',round(sum(p.intersection(rule).area/p.area for p in hit)/len(hit),2))
