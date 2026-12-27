# Builds the human characters from the CC0 MakeHuman base mesh: body, clothes, hair, soft bone weights.
# usage: build_people.py outdir
import base64,json,sys,numpy as np,fast_simplification as fs
from PIL import Image
from scipy.spatial import cKDTree
R='raw/annyx/anny/data/mpfb2/';Z=np.load('raw/mhx/makehuman/data/targets.npz')
V=[];UV=[];G={};g=''
for l in open(R+'3dobjs/base.obj'):
    if l[:2]=='v ':V.append([float(x) for x in l.split()[1:4]])
    elif l[:3]=='vt ':UV.append([float(x) for x in l.split()[1:3]])
    elif l[:2]=='g ':g=l.split()[1]
    elif l[:2]=='f ':G.setdefault(g,[]).append([[int(a)-1 for a in q.split('/')[:2]] for q in l.split()[1:]])
V=np.array(V);UV=np.array(UV);VT=np.zeros((len(V),2))
for f in G['body']:
    for a,b in f:VT[a]=UV[b]
rig=json.load(open(R+'rigs/standard/rig.mixamo.json'))['bones'];WJ=json.load(open(R+'rigs/standard/weights.mixamo.json'))['weights']
B=['Hips','LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot','Spine','Head','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand']
PAR=[-1,0,1,2,0,4,5,0,7,7,9,10,7,12,13]
def bone(n):
    n=n.split(':')[1]
    for s in('Left','Right'):
        if n.startswith(s+'Hand'):return B.index(s+'Hand')
        if n==s+'ToeBase':return B.index(s+'Foot')
        if n==s+'Shoulder':return 7
    return 7 if n.startswith('Spine') else 8 if n=='Neck' else B.index(n)
W=np.zeros((len(V),15))
for n,l in WJ.items():
    if ':' in n:
        for i,w in l:W[int(i),bone(n)]+=w
W/=np.maximum(W.sum(1,keepdims=True),1e-6)
def mask(n):
    im=np.asarray(Image.open(R+f'textures/mpfb_{n}.jpg').convert('L'),float)/255;h,w=im.shape
    return im[np.clip(((1-VT[:,1])*h).astype(int),0,h-1),np.clip((VT[:,0]*w).astype(int),0,w-1)]
LIPS=mask('lips')
def tris(k):
    o=[]
    for f in G[k]:
        q=[a for a,_ in f];o.append(q[:3]);
        if len(q)==4:o.append([q[0],q[2],q[3]])
    return np.array(o)
def normals(P,F):
    n=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);N=np.zeros_like(P)
    for i in range(3):np.add.at(N,F[:,i],n)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
def subdiv(P,F,A):
    E={};P=list(P);A=list(A);o=[]
    def m(a,b):
        k=(min(a,b),max(a,b))
        if k not in E:E[k]=len(P);P.append((P[a]+P[b])/2);A.append((A[a]+A[b])/2)
        return E[k]
    for a,b,c in F:
        x,y,z=m(a,b),m(b,c),m(c,a);o+=[[a,x,z],[x,b,y],[z,y,c],[x,y,z]]
    return np.array(P),np.array(o),np.array(A)
def smooth(P,F,n,k=.5):
    E=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);E=np.vstack([E,E[:,::-1]]);c=np.bincount(E[:,0],minlength=len(P))
    for _ in range(n):
        S=np.zeros_like(P);np.add.at(S,E[:,0],P[E[:,1]]);P=P+k*(S/np.maximum(c,1)[:,None]-P)
    return P
def clip(P,F,A,d): # keep the part where d>=0, cutting triangles cleanly
    P=list(P);A=list(A);d=list(d);E={};o=[]
    def cut(a,b):
        k=(min(a,b),max(a,b))
        if k not in E:t=d[a]/(d[a]-d[b]);E[k]=len(P);P.append(P[a]+(P[b]-P[a])*t);A.append(A[a]+(A[b]-A[a])*t);d.append(0)
        return E[k]
    for f in F:
        q=[]
        for i in range(3):
            a,b=f[i],f[(i+1)%3]
            if d[a]>=0:q.append(a)
            if (d[a]>=0)!=(d[b]>=0):q.append(cut(a,b))
        for i in range(1,len(q)-1):o.append([q[0],q[i],q[i+1]])
    return np.array(P),np.array(o),np.array(A)
def make(sex,mix,sty,out,target=None):
    P=V.copy();T=[(f'macrodetails/universal-{sex}-young-averagemuscle-averageweight',1.),(f'macrodetails/height/{sex}-young-averagemuscle-averageweight-maxheight',.25)]+[(f'macrodetails/{r}-{sex}-young',w) for r,w in mix.items()]+sty.get('t',[])
    for n,w in T:
        k='targets/'+n
        if k+'.index.npy' not in Z or not len(Z[k+'.index.npy']):print('no',k);continue
        P[Z[k+'.index.npy'].astype(int)]+=w*Z[k+'.vector.npy']*(.001 if Z[k+'.vector.npy'].dtype.kind=='i' else 1.)
    P*=.1;hh=np.ptp(P[np.unique(tris('body'))][:,1]);P*=sty.get('h',1.68)/hh;J={}
    for n in B:
        b=rig['mixamorig:'+n]['head'];J[n]=P[b['vertex_indices']].mean(0) if 'vertex_indices' in b else P[np.unique(tris(b['cube_name']))].mean(0) if 'cube_name' in b else P[b['vertex_index']]
    body=tris('body');fl=P[np.unique(body)][:,1].min();P[:,1]-=fl
    for n in J:J[n][1]-=fl
    # arms down: bend the shoulder, soften the elbow
    for s,sg in(('Left',1),('Right',-1)):
        d=J[s+'ForeArm']-J[s+'Arm'];a=np.arctan2(d[0]*sg,-d[1]);r=-(a-.13)*sg
        up=W[:,[B.index(s+x) for x in('Arm','ForeArm','Hand')]].sum(1)
        def rz(p,o,t):
            c,q=np.cos(t),np.sin(t);x=p[:,0]-o[0];y=p[:,1]-o[1];return np.stack([o[0]+x*c-y*q,o[1]+x*q+y*c,p[:,2]],1)
        P=rz(P,J[s+'Arm'],r*up)
        for x in('ForeArm','Hand'):J[s+x]=rz(J[s+x][None],J[s+'Arm'],np.array([r]))[0]
        lo=W[:,[B.index(s+x) for x in('ForeArm','Hand')]].sum(1)
        d=J[s+'Hand']-J[s+'ForeArm'];a2=np.arctan2(d[0]*sg,-d[1]);P=rz(P,J[s+'ForeArm'],-(a2-.07)*sg*lo);J[s+'Hand']=rz(J[s+'Hand'][None],J[s+'ForeArm'],np.array([-(a2-.07)*sg]))[0]
    for s,sg in(('Left',1),('Right',-1)):
        up=W[:,[B.index(s+x) for x in('UpLeg','Leg','Foot')]].sum(1);t=-.055*sg
        P=rz(P,J[s+'UpLeg'],t*up)
        for x in('Leg','Foot'):J[s+x]=rz(J[s+x][None],J[s+'UpLeg'],np.array([t]))[0]
    waist=J['Hips'][1]+.055;parts=[];N=normals(P,body);arm=np.maximum(W[:,[9,10,11]].sum(1),W[:,[12,13,14]].sum(1))
    def seg(a,b,p):
        d=b-a;return ((p-a)@d)/(d@d)
    sl=np.where(P[:,0]>0,seg(J['LeftArm'],J['LeftForeArm'],P),seg(J['RightArm'],J['RightForeArm'],P))
    sleeve=sty.get('sleeve',.62);legend=sty.get('leg',.075)
    H=P[np.unique(tris('helper-hair'))];top=P[np.unique(body)][:,1].max();Hc=J['Head']+[0,.09,.0]
    # skin (only what shows)
    sk=np.array(sty['skin'],float);col=np.tile(sk,(len(P),1));
    red=np.exp(-((P[:,0]**2+((P[:,1]-(J['Head'][1]+.055))/1.)**2)/.0016))
    ring=np.exp(-((np.abs(P[:,0])-.045)**2+(P[:,1]-(J['Head'][1]+.05))**2)/.0005)*(P[:,2]>J['Head'][2]+.05);col*=1-ring[:,None]*np.array([.0,.07,.08])
    hd=W[:,8]>.6;L=(LIPS>.45)&hd;col[L]=sk*np.array(sty.get('lip',[.88,.74,.70]))
    f=P[body].mean(1);fa=arm[body].mean(1);fs_=sl[body].mean(1);fy=f[:,1]
    neck=J['Head'][1]-.035
    hide=((fy>waist-.05)&(fy<neck-.075)&((fa<.5)|(fs_<sleeve-.12)))|((fy>legend+.05)&(fy<=waist+.02)&(fa<.5))|((fy<.075)&(fa<.5))
    parts.append((body[~hide],P,N,col,W,np.zeros(len(P))))
    # clothes from the smooth suit surface
    t=tris('helper-tights');tn=normals(P,t);c=P[t].mean(1);ta=arm[t].mean(1);ts=sl[t].mean(1)
    hipz=(J['LeftUpLeg']+J['RightUpLeg'])/2
    def cloth(sel,off,color,k,loose,keep,sub=1):
        F=t[sel];Q=P.copy();u=np.unique(F);Q=smooth(Q,F,loose);n=normals(Q,F);Q[u]+=n[u]*off(P[u])[:,None];m=np.full(len(u),-1);r=np.full(len(P),-1);r[u]=np.arange(len(u));F2=r[F];A=np.concatenate([W[u]],1);q,F2,A=subdiv(Q[u],F2,A) if sub else (Q[u],F2,A)
        # clean hems
        for fn in keep:q,F2,A=clip(q,F2,A,fn(q,A));
        # small folds
        q=q+normals(q,F2)*((np.sin(q[:,1]*70+q[:,0]*38+np.sin(q[:,2]*45)*2)*.0016+np.sin(q[:,1]*130-q[:,0]*60)*.0007)*(1 if k!=2 else 1.3))[:,None]
        parts.append((F2,q,normals(q,F2),np.tile(np.array(color,float),(len(q),1)),A,np.full(len(q),k)))
    fem=sex=='female';hem=waist-(.10 if not fem else .06)
    cloth((c[:,1]>hem-.05)&(c[:,1]<neck+.04)&((ta<.5)|(ts<sleeve+.2)),lambda p:.010+.012*np.clip((waist+.22-p[:,1])/.2,0,1)+(.012*(np.where(p[:,0]>0,seg(J['LeftArm'],J['LeftForeArm'],p),seg(J['RightArm'],J['RightForeArm'],p))>.15)*(np.abs(p[:,0])>.13)),sty['shirt'],1,3,[lambda q,A:np.where(A[:,9:].sum(1)<.5,q[:,1]-hem,1.),lambda q,A:neck-.012+.0-(q[:,2]-J['Head'][2])*.42-q[:,1]+.5*np.maximum(0,np.abs(q[:,0])-.09),lambda q,A:np.where(A[:,9:].sum(1)>.5,sleeve-np.where(q[:,0]>0,seg(J['LeftArm'],J['LeftForeArm'],q),seg(J['RightArm'],J['RightForeArm'],q)),1.)])
    cloth((c[:,1]<waist+.05)&(c[:,1]>legend-.04)&(ta<.5),lambda p:.007+.018*np.clip((.55-p[:,1])/.5,0,1),sty['pants'],2,3,[lambda q,A:q[:,1]-legend])
    # shoes
    sh=body[(P[body].mean(1)[:,1]<.115)&(fa<.5)];u=np.unique(sh);Q=smooth(P.copy(),sh,22,.6);n=normals(Q,sh);Q[u]+=n[u]*.017;Q[u,1]=np.maximum(Q[u,1],.004);r=np.full(len(P),-1);r[u]=np.arange(len(u));cc=np.tile(np.array(sty['shoe'],float),(len(u),1));cc[Q[u,1]<.028]=np.array(sty.get('sole',[.93,.92,.89]));parts.append((r[sh],Q[u],normals(Q[u],r[sh]),cc,W[u],np.full(len(u),3)))
    # hair: scalp shell and, when long, the falling part
    hc=np.array(sty['hair'],float);hb=J['Head'];rel=P-hb;scalp=(rel[:,1]>(.088 if fem else .096)+.046*np.clip((rel[:,2]-.01)/.07,-1.6,1)-(.055 if fem else .012)*np.clip((np.abs(P[:,0])-.048)/.018,0,1)*(rel[:,2]<.055))&hd
    if not fem:scalp&=~((np.abs(P[:,0])>.066)&(rel[:,1]<.088)&(rel[:,2]>-.01))
    sf=body[scalp[body].all(1)];u=np.unique(sf);Q=smooth(P.copy(),sf,4);n=normals(Q,sf);vol=.014 if not fem else .019;Q[u]+=n[u]*vol;r=np.full(len(P),-1);r[u]=np.arange(len(u));q,F2,A=subdiv(Q[u],r[sf],W[u]);an=np.arctan2(q[:,0],q[:,2]-hb[2]+.02);q=q+normals(q,F2)*(np.sin(an*34+q[:,1]*40)*.0022+np.sin(an*13)*.002)[:,None]
    parts.append((F2,q,normals(q,F2),np.tile(hc,(len(q),1))*(.86+.22*np.sin(an*47+q[:,1]*25))[:,None],A,np.full(len(q),4)))
    if fem:
        # long wavy hair: a curtain round the back of the head, from crown to shoulder blades
        nu,nv=44,26;a=np.linspace(-2.1,2.1,nu);v=np.linspace(0,1,nv);A2,V2=np.meshgrid(a,v);y0=hb[1]+.175;ln=.42-.13*(np.abs(A2)/2.1)**3+.012*np.sin(A2*17)+.008*np.sin(A2*31);Y=y0-V2*ln
        rad=.083+.030*np.clip(V2*3,0,1)+.012*np.clip(V2-.35,0,1)-.05*np.clip(V2-.8,0,1);rad=rad*np.clip(.35+V2*3.2,0,1)
        wv=np.sin(V2*17+A2*3)*.006*np.clip(V2*2,0,1)+np.sin(A2*21+V2*5)*.0042
        X=np.sin(A2)*(rad+wv)*.98;Zc=hb[2]-.005-.02*np.clip(V2*2,0,1)-np.cos(A2)*(rad+wv)*1.04
        for lay,(sc,dy) in enumerate(((1,0),(.86,.012))):
            q=np.stack([X*sc,Y+dy,hb[2]+(Zc-hb[2])*sc],-1).reshape(-1,3);F2=[]
            for j in range(nv-1):
                for i in range(nu-1):
                    k=j*nu+i;F2+=[[k,k+nu,k+1],[k+1,k+nu,k+nu+1]]
            F2=np.array(F2);n=normals(q,F2);
            if (n*(q-hb)).sum()<0:F2=F2[:,::-1];n=-n
            w=np.zeros((len(q),15));t_=np.clip((V2.ravel()-.45)/.4,0,1)*.6;w[:,8]=1-t_;w[:,7]=t_;parts.append((F2,q,n,np.tile(hc,(len(q),1))*(.8+.34*np.sin(A2.ravel()*29+V2.ravel()*6)*np.sin(A2.ravel()*11))[:,None],w,np.full(len(q),4)))
    # eyes, brows, lashes
    for k in('helper-l-eye','helper-r-eye'):
        F=tris(k);u=np.unique(F);r=np.full(len(P),-1);r[u]=np.arange(len(u));q=P[u];ce=q.mean(0);q,F2,_=subdiv(q,r[F],np.zeros((len(u),1)));q,F2,_=subdiv(q,F2,np.zeros((len(q),1)));d=q-ce;rr=np.linalg.norm(d,axis=1);rm=np.median(rr);q=ce+d/rr[:,None]*rm;ang=np.arccos(np.clip(((q-ce)/rm)[:,2],-1,1));cc=np.tile([.88,.86,.83],(len(q),1));cc[ang<.44]=sty.get('eye',[.19,.10,.045]);cc[ang<.2]=[.01,.01,.012];w=np.zeros((len(q),15));w[:,8]=1;parts.append((F2,q,normals(q,F2),cc,w,np.full(len(q),5)));
        el=1 if ce[0]>0 else -1
        top_=ce+[0,rm*.5,rm*.86]
        n=12;xs=np.linspace(-1,1,n);br=[]
        for i,x in enumerate(xs):
            y=ce[1]+rm*(1.62+.26*np.cos((x*el-.25)*1.7));px=ce[0]+x*rm*1.28;th=(.0042 if fem else .0062)*(1-.55*max(0,x*el));br+=[[px,y+th/2],[px,y-th/2]]
        br=np.array(br);hv=np.where(hd&(P[:,2]>hb[2]+.04))[0];tr=cKDTree(P[hv][:,:2]);dd,ii=tr.query(br,k=6);ww=1/(dd+1e-4);zz=(P[hv][ii][:,:,2]*ww).sum(1)/ww.sum(1);q=np.column_stack([br,zz+.0032]);F2=[]
        for i in range(n-1):F2+=[[2*i,2*i+1,2*i+2],[2*i+2,2*i+1,2*i+3]]
        F2=np.array(F2);nn=np.tile([0,.1,.99],(len(q),1));w=np.zeros((len(q),15));w[:,8]=1;parts.append((F2,q,nn,np.tile(hc*.55,(len(q),1)),w,np.full(len(q),4)))
    for k in('helper-l-eyelashes-1','helper-r-eyelashes-1'):
        F=tris(k);u=np.unique(F);r=np.full(len(P),-1);r[u]=np.arange(len(u));w=np.zeros((len(u),15));w[:,8]=1;q=P[u];parts.append((r[F],q,normals(q,r[F]),np.tile([.03,.02,.02],(len(u),1)),w,np.full(len(u),4)))
    O=dict(p=[],n=[],c=[],w=[],k=[],i=[]);o=0;tot=sum(len(x[0]) for x in parts)
    for F,Q,n,c,w,k in parts:
        u=np.unique(F);r=np.full(len(Q),-1);r[u]=np.arange(len(u));F=r[F];Q,c,w,k,n=Q[u],np.clip(c[u],0,1),w[u],k[u],n[u]
        if target and len(F)>60:
            q,F3=fs.simplify(Q.astype(np.float32),F.astype(np.int32),target_reduction=max(0,1-target/tot));ii=cKDTree(Q).query(q)[1];Q,F,c,w,k=q,F3,c[ii],w[ii],k[ii];n=n[ii]
        O['p'].append(Q);O['n'].append(n);O['c'].append(c);O['w'].append(w);O['k'].append(k);O['i'].append(F+o);o+=len(Q)
    P2,N2,C2,W2,K2,I2=[np.concatenate(O[x]) for x in 'pncwki'];W2/=np.maximum(W2.sum(1,keepdims=True),1e-6)
    si=np.argsort(-W2,1)[:,:4];sw=np.take_along_axis(W2,si,1);sw/=np.maximum(sw.sum(1,keepdims=True),1e-6);n=len(P2)
    # binary: header json, then int16 pos (0.1 mm*?), int8 normal, u8 colour(srgb), u8 kind, u8 skin index, u8 weight, u16 index
    s=2.2/32767;buf=[(P2/s).round().astype('<i2'),(N2*127).round().astype('i1'),(C2*255).round().astype('u1'),K2.astype('u1'),si.astype('u1'),(sw*255).round().astype('u1')]
    hdr=json.dumps(dict(n=n,m=len(I2),s=s,bones=[[PAR[i]]+[round(float(x),4) for x in J[b]] for i,b in enumerate(B)],h=round(float(top),3))).encode();hdr+=b' '*(-(len(hdr)+4)%4)
    d=len(hdr).to_bytes(4,'little')+hdr+b''.join(x.tobytes() for x in buf);d+=b'\0'*(-len(d)%2)+I2.astype('<u2').tobytes();open(out,'w').write(json.dumps(base64.b64encode(d).decode()));print(out,n,len(I2),len(d)//1024,'KB h',round(float(top),2))
o=sys.argv[1];C={'caucasian':.6,'african':.2,'asian':.2}
a=dict(skin=[.80,.60,.47],hair=[.20,.125,.075],shirt=[.93,.93,.92],pants=[.20,.27,.40],shoe=[.95,.95,.94],lip=[.90,.70,.67])
b=dict(skin=[.72,.52,.40],hair=[.10,.075,.06],shirt=[1,1,1],pants=[.17,.19,.24],shoe=[.20,.20,.22],sleeve=.75,h=1.78)
c=dict(h=1.66,skin=[.86,.67,.55],hair=[.32,.2,.11],shirt=[1,1,1],pants=[.42,.36,.29],shoe=[.85,.85,.85])
make('female',C,a,o+'/woman.json')
make('female',C,c,o+'/ped0.json',3600);make('male',C,b,o+'/ped1.json',3400);make('male',C,{**b,'pants':[.45,.42,.36],'skin':[.55,.38,.28],'leg':.47,'shoe':[.9,.9,.9]},o+'/ped2.json',3400)
