import json,sys,urllib.request,os
UA={'User-Agent':'Mozilla/5.0'}
def j(u): return json.load(urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60))
for a in sys.argv[2:]:
    f=j('https://api.polyhaven.com/files/'+a)['gltf'][sys.argv[1]]['gltf']
    d=a;os.makedirs(d,exist_ok=True);items=[(os.path.basename(f['url']),f['url'],f['size'])]+[(k,v['url'],v['size']) for k,v in f['include'].items()]
    for n,u,s in items:
        p=os.path.normpath(os.path.join(d,n));assert p.startswith(d)
        os.makedirs(os.path.dirname(p),exist_ok=True)
        if s>120e6: print('skip',n,s);continue
        if not os.path.exists(p): open(p,'wb').write(urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=200).read())
        print(a,n,s//1024,'KB')
