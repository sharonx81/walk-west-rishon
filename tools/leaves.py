# Composes leafy branch pictures from photographed leaves (Poly Haven, CC0) into one atlas.
from PIL import Image,ImageDraw,ImageFilter
import numpy as np,math,random,os
R='raw/models/';random.seed(4)
def cut(p,box,rot=0):
    im=Image.open(R+p).convert('RGB').crop(box);a=np.asarray(im).astype(float);m=a.max(2);al=np.clip((m-14)/22,0,1);al=Image.fromarray((al*255).astype('uint8')).filter(ImageFilter.MinFilter(3));im.putalpha(al);bb=al.getbbox();im=im.crop(bb);return im.rotate(rot,expand=True,resample=Image.BICUBIC) if rot else im
il='island_tree_02/textures/island_tree_02_leaves_diff_1k.jpg';F=[cut(il,b) for b in [(10,15,148,400),(165,15,345,390),(370,30,490,370),(515,45,655,370),(20,640,190,1000),(220,590,365,1010),(430,610,565,1010)]]
se='searsia_lucida/textures/searsia_lucida_diff_1k.jpg';S=[cut(se,b,r) for b,r in [((50,70,195,215),-135),((220,70,345,175),-50),((280,135,455,245),-75),((180,235,330,405),-135),((365,230,510,390),130),((35,205,175,390),-155),((510,25,600,205),180)]]
ja='jacaranda_tree/textures/jacaranda_tree_leaves_diff_1k.jpg';J=[cut(ja,(160,10,1024,490),90),cut(ja,(250,590,1024,1015),-90),cut(ja,(0,320,430,720),90)]
def tint(im,k,sat=1.,col=(1,1,1)):
    a=np.asarray(im).astype(float);l=a[...,:3].mean(2,keepdims=True);a[...,:3]=np.clip((l+(a[...,:3]-l)*sat)*k*np.array(col),0,255);return Image.fromarray(a.astype('uint8'),'RGBA')
def cell(leaves,n,size,L,spread=.86,stem=(92,78,58),col=(1,1,1),sat=1.,rmin=.05):
    W=size*2;im=Image.new('RGBA',(W,W));d=ImageDraw.Draw(im);tips=[]
    for i in range(9):
        a=i*2.4+random.random()*.6;r=W*.40*random.uniform(.6,1);x,y=W/2,W/2
        for q in range(6):
            t=(q+1)/6;nx=W/2+math.cos(a+math.sin(t*2)*.3)*r*t;ny=W/2+math.sin(a+math.sin(t*2)*.3)*r*t;d.line((x,y,nx,ny),fill=stem+(255,),width=int(W*.009*(1.3-t)));x,y=nx,ny;tips.append((x,y,a,t))
    for i in range(n):
        k=i/n;x,y,a,t=random.choice(tips) if random.random()<.65 else (W/2+math.cos(i*2.4)*W*.4*math.sqrt(random.random())*spread,W/2+math.sin(i*2.4)*W*.4*math.sqrt(random.random())*spread,random.random()*6.28,.7)
        f=random.choice(leaves);l=W*L*random.uniform(.7,1.15);s=l/max(f.size);g=f.resize((max(2,int(f.width*s*random.uniform(.75,1.05))),max(2,int(f.height*s))),Image.LANCZOS)
        g=tint(g,(.42+.72*k)*random.uniform(.85,1.15),sat,col);g=g.rotate(-math.degrees(a)-90+random.uniform(-75,75),expand=True,resample=Image.BICUBIC);px,py=int(x-g.width/2+math.cos(a)*l*.3),int(y-g.height/2+math.sin(a)*l*.3)
        if (px+g.width/2-W/2)**2+(py+g.height/2-W/2)**2<(W*.47-l*.4)**2 or True:
            px=max(4,min(W-g.width-4,px));py=max(4,min(W-g.height-4,py));im.alpha_composite(g,(px,py))
    return im.resize((size,size),Image.LANCZOS)
def cypress(size):
    W=size*2;im=Image.new('RGBA',(W,W));f=J[2]
    for i in range(130):
        k=i/130;y=W*(.86-.72*random.random());x=W/2+random.gauss(0,1)*W*.15;l=W*random.uniform(.2,.34);g=f.resize((int(l*.34),int(l)),Image.LANCZOS);g=tint(g,.4+.6*k,.8,(.78,1,.72)).rotate(random.gauss(0,16),expand=True,resample=Image.BICUBIC);im.alpha_composite(g,(max(0,min(W-g.width,int(x-g.width/2))),max(0,min(W-g.height,int(y-g.height/2)))))
    return im.resize((size,size),Image.LANCZOS)
def palm(size):
    W=size*2;im=Image.new('RGBA',(W,W));d=ImageDraw.Draw(im)
    for i in range(118):
        y=W*(.985-i/118*.95);t=i/118;l=W*.47*math.sin(min(1,(t+.06)*3.2)*1.57)*(1-t**5*.8)
        for s in(-1,1):
            v=random.uniform(.6,1.1);c=(int(118*v),int(132*v),int(74*v),255);x1=W/2+s*l;y1=y-W*.10*(1-.4*t)+random.uniform(-12,12);w=W*.0085;xm=W/2+s*l*.55;ym=y-W*.075;d.polygon([(W/2,y-w*.7),(xm,ym-w),(x1,y1),(xm,ym+w),(W/2,y+w*.7)],fill=c);d.line((W/2,y,xm,ym,x1,y1),fill=(int(90*v),int(104*v),int(56*v),255),width=2)
    d.line((W/2,W,W/2,W*.02),fill=(150,150,96,255),width=int(W*.012));return im.resize((size,size),Image.LANCZOS)
s=512;A=Image.new('RGBA',(s*4,s*2));C=[cell(F,150,s,.21,col=(.86,1.02,.9),sat=.85),cell(F,120,s,.24,col=(.82,1.,.85),sat=.85),cell(S,210,s,.13,col=(.92,1.,.85)),cell(S,180,s,.15,col=(.92,1.,.85)),cell(J,46,s,.42),cell(J,38,s,.46),cypress(s),palm(s)]
for i,c in enumerate(C):A.paste(c,(i%4*s,i//4*s))
# bleed colour into the see-through area, so edges stay green when shrunk
a=np.asarray(A).astype(float);rgb=a[...,:3]*(a[...,3:]/255);al=a[...,3]/255;P=Image.fromarray(np.dstack([rgb,al*255]).astype('uint8'),'RGBA');acc=rgb.copy();w=al.copy()
for r in(2,6,16,40,90):
    B=np.asarray(P.filter(ImageFilter.GaussianBlur(r))).astype(float);bw=B[...,3]/255;m=w<.5;acc[m]=(B[...,:3]/np.maximum(bw,1e-3)[...,None])[m]*(bw[m]>.004)[:,None];w=np.where(m&(bw>.004),1,w)
sol=al>.5;out=np.where(sol[...,None],a[...,:3],np.clip(acc,0,255));print('mean',out[al>.5].mean(0))
I=Image.fromarray(np.dstack([out,a[...,3]]).astype('uint8'),'RGBA');I.save('../tex/leaf.webp',quality=84,exact=True);print(os.path.getsize('../tex/leaf.webp')//1024,'KB')
bg=Image.new('RGBA',I.size,(150,180,215,255));bg.alpha_composite(I);bg.convert('RGB').resize((1400,700)).save('raw/leaf.png')
b=Image.open(R+'searsia_lucida/textures/searsia_lucida_diff_1k.jpg').convert('RGB').crop((660,0,1010,1024)).resize((256,512));b.save('../tex/bark.webp',quality=80)
