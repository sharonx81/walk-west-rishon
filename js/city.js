// The city: walls, roofs, ground, sea, pitches, street furniture. Data comes from data/*.json (OpenStreetMap).
import { T, U, mat, rnd, clamp, scene } from './core.js';
import { Kit, inst, cells } from './geo.js';
export const CORE = 900, FLOOR = 3.05;
export const B = [];                     // buildings: {p:[x,z..],h,type,x,z,house}
const TYPE = ['apt', 'house', 'pub', 'mall', 'ind', 'hut', 'roof'];
const WALL = [0xf0e9da, 0xf5f1e6, 0xebdfc9, 0xf7f4ee, 0xe6d8bf, 0xf1e7d9, 0xeedfcd, 0xe6ddcd, 0xf5eddc, 0xefe6dc];
const IND = [0xb9bfc4, 0xd4d3cd, 0x9fa9b2, 0xe2ded4, 0xa9a294];

// ---------- facades, drawn in the shader so every wall is sharp at any distance
const wallMat = mat({ side: T.DoubleSide, vertexColors: true }, {
  key: 'wall', surf: 1, vh: 'attribute vec4 aW;attribute vec3 aB;varying vec4 vW;flat varying vec3 vB;flat varying vec3 vWN;', vert: 'vW=aW;vB=aB;vWN=normal;',
  fh: `varying vec4 vW;flat varying vec3 vB;flat varying vec3 vWN;vec3 gEmi;
  float bx(float a,float b,float x,float f){return smoothstep(a-f,a+f,x)*(1.-smoothstep(b-f,b+f,x));}
  void wall(inout vec3 c){
   float u=vW.x,v=vW.y,len=vW.z,H=vW.w,seed=vB.x,ty=floor(vB.y+.5);float fu=max(fwidth(u),.003)*.7,fv=max(fwidth(v),.003)*.7;gEmi=vec3(0.);
   float far=smoothstep(.3,1.3,max(fu,fv));
   vec3 N=vWN,Tg=vec3(N.z,0.,-N.x);vec3 V=vFP-cameraPosition;float dist=length(V);vec3 vd=V/dist;float inn=step(0.,dot(N,vd));
   vec3 vt=vec3(dot(vd,Tg),vd.y,max(-dot(vd,N),.12));
   vec2 off=vec2(seed*37.,floor(vWN.x*3.)*.37);
   vec3 nn=texture2D(uN,vec2(u*.03+seed,v*.03)).rgb,st=texture2D(uN,vec2(u*.13+seed*3.,v*.011+seed)).rgb;
   float s2=h11(vec2(seed,7.)),s3=h11(vec2(seed,11.)),s4=h11(vec2(seed,19.));
   float fh=ty>2.5&&ty<3.5?4.4:ty>3.5&&ty<4.5?3.8:3.05;float fl=floor(v/fh),y=v-fl*fh;float topOk=step((fl+1.)*fh,H+.35);
   float bw=ty<.5?3.3:ty<1.5?3.6:ty<2.5?3.:ty<3.5?5.:2.6;float n=max(1.,floor(len/bw+.5)),bay=len/n,cx=floor(u/bay),x=(fract(u/bay)-.5)*bay;
   // cladding: thin stone on part of the blocks and on most ground floors, fine render elsewhere
   bool apt=ty<.5;float col1=h11(vec2(cx+seed*13.,29.));bool stone=apt&&(s2<.3||(fl<.5&&s2<.85)||(s4>.55&&col1>.72));
   vec3 al;vec2 bp;
   if(stone){vec2 p=vec2(u,v)/2.4;al=tx(p+off,3);bp=bump(p+off,3)*.55;if(s2>=.3)c=mix(c,vec3(.60,.50,.38),.72);}
   else if(ty>2.5&&ty<4.5){vec2 p=vec2(u,v)/3.6;al=tx(p+off,4);bp=bump(p+off,4)*.5;}
   else{vec2 p=vec2(u,v)/2.6;al=mix(tx(p+off,1),tx(p*.31+off.yx,0),.45);bp=(bump(p*1.7+off,0)*.55+bump(p+off,1)*.35);if(apt&&s3>.5&&col1>.66&&s4<=.55)c*=mix(vec3(.80,.62,.48),vec3(.70,.72,.74),step(.5,s2));}
   c*=mix(vec3(1.),al,stone?.8:.5);c*=.96+.08*nn.r;
   c*=1.-.10*smoothstep(.55,.9,st.g)*smoothstep(.2,1.,v/H);c*=1.-.22*exp(-max(v,0.)*2.4)*(.5+nn.g);
   gWN=N+(Tg*bp.x+vec3(0.,1.,0.)*bp.y)*.9*(1.-far);if(inn>.5)gWN=-gWN;
   if(apt&&s3>.42){float b=bx(-.13,.13,abs(y-fh*.5)-fh*.5,fv);c=mix(c,c*vec3(.90,.87,.84),b*.8);c*=1.-.25*bx(.13,.17,fh*.5-abs(y-fh*.5),fv)*(1.-far);}
   if(len<1.5||v<0.||inn>.5)return;
   float kh=h11(vec2(cx+seed*17.,3.)),ch=h11(vec2(cx+seed*31.,fl+1.)),hw=.68,a=.95,t=2.3,on=1.;
   float bo=mod(vB.z,8.),bs=floor(vB.z/8.);bool door=vB.z>.5&&fl>.5&&cx>=bo&&mod(cx-bo,bs)<.5&&fl*3.05<H-2.;
   if(ty<1.5){if(door){hw=1.3;a=.1;t=2.35;}else if(kh<.14)on=0.;else if(kh<.34){hw=.34;a=1.45;}else if(kh>.68){hw=1.08;}}
   else if(ty<2.5){hw=1.1;a=.95;t=2.4;}
   else if(ty<3.5){hw=bay*.47;a=fl<.5?.25:1.2;t=fl<.5?3.1:3.3;on=fl<.5?1.:step(.45,s3);}
   else if(ty<4.5){hw=bay*.5-.05;a=1.;t=2.9;}
   else on=step(.5,kh);
   bool lobby=apt&&fl<.5&&H>9.;if(lobby){a=.08;t=2.6;hw=min(bay*.42,1.45);on=step(.35,kh);}
   hw=min(hw,bay*.5-.12);on*=topOk;
   float D=ty<2.5?.17:.09;vec2 sh=vt.xy/vt.z*D;float x2=x+sh.x,y2=y+sh.y;
   float hole=bx(-hw,hw,x,fu)*bx(a,t,y,fv)*on,seen=bx(-hw,hw,x2,fu)*bx(a,t,y2,fv);
   hole=mix(hole,on*(2.*hw/bay)*((t-a)/fh),far);seen=mix(seen,1.,far);
   // the opening's own sides
   vec3 side=c*mix(.62,.9,step(y2,a));
   // behind the glass: a small room, seen in true perspective
   vec3 q=vec3(x2,y2,0.);float rw=bay*.5-.06,rh=ty>2.5&&ty<3.5?4.2:2.75,rd=2.6+2.*ch;
   float tz=rd/vt.z,tx1=(sign(vt.x)*rw-q.x)/(abs(vt.x)<1e-3?1e-3:vt.x),ty1=((vt.y>0.?rh:.02)-q.y)/(abs(vt.y)<1e-3?1e-3:vt.y);tx1=max(tx1,0.);ty1=max(ty1,0.);float tm=min(tz,min(tx1,ty1));vec3 hit=q+vt*tm;
   vec3 rc=mix(vec3(.62,.57,.5),mix(vec3(.66,.6,.47),vec3(.42,.5,.55),h11(vec2(cx*5.+seed,fl))),.6);
   float dep=clamp(hit.z/rd,0.,1.);vec3 room=rc*(tm==ty1?(vt.y>0.?.95:.34):tm==tx1?.62:.78);
   if(tm==tz){float fx=h11(vec2(cx*3.+seed,fl*7.));vec2 w=vec2(hit.x+(fx-.5)*1.6,hit.y);room=mix(room,room*vec3(.35,.28,.22),bx(-.75,.75,w.x,.02)*step(w.y,.85+fx*.7));room=mix(room,vec3(.3,.42,.5)*(.5+fx),bx(-.35,.35,w.x-1.,.02)*bx(1.35,1.95,w.y,.02));}
   room=mix(room,vec3(.3,.29,.27),far);float day=(lobby?.45:1.)*(1.-uNight)*(.42-.27*dep)*mix(1.,.55,far);
   float lit=step(h11(vec2(cx*7.+seed*5.,fl*3.+2.)),ty>1.5&&ty<2.5?.1:ty>2.5&&ty<3.5?.8:ty>3.5?.25:.5)*uNight;
   vec3 warm=mix(vec3(1.,.72,.40),vec3(.85,.92,1.),step(.8,ch));vec3 inside_=room*(day*.55+lit*warm*(1.5-.6*dep));
   float cq=h11(vec2(cx*11.+seed,fl*13.));float cur=cq<.5?bx(hw*(.25+cq),hw,abs(x2),.02):cq>.86?1.:0.;cur*=ty<2.5?1.:0.;vec3 cc=mix(vec3(.72,.68,.6),vec3(.5,.52,.5),step(.93,cq))*(.82+.18*sin(x2*46.+sin(y2*2.)*1.5));inside_=mix(inside_,cc*((1.-uNight)*.34+lit*warm*.75),cur*.88*(1.-far*.4));
   vec3 r=reflect(vd,N);r.y=abs(r.y)+.02;float fz=.07+.7*pow(1.-abs(dot(vd,N)),3.6);if(ty>2.5&&ty<4.5)fz+=.14;
   vec3 sky=pow(skyAt(normalize(r)),vec3(2.2));float city=smoothstep(.02,.34,r.y+.1*texture2D(uN,vec2(atan(r.x,r.z)*1.3,.3)).r);sky=mix(vec3(dot(sky,vec3(.33)))*vec3(.55,.52,.48),sky,city);float sg=pow(max(dot(r,uSunD),0.),900.)*step(.0,uSunD.y)*(1.-uCloud);
   vec3 em=inside_+sky*fz*(1.-lit*.7)*(1.-cur*.35)+sg*vec3(5.,3.9,2.5)*step(.6,h11(vec2(cx,fl*3.+seed)))*(1.-far*.8);vec3 df=vec3(0.);
   // aluminium frame, set back in the opening
   float fr=1.-bx(-hw+.055,hw-.055,x2,fu)*bx(a+.055,t-.055,y2,fv);fr=max(fr,bx(-.032,.032,x2,fu)*step(.5,hw));if(ty>2.5&&ty<3.5)fr=max(fr,bx(-.03,.03,abs(x2)-hw*.5,fu));if(ty<1.5&&hw<.5)fr=max(fr,bx(-.03,.03,y2-(a+t)*.5,fv));
   vec3 fc=s4<.5?vec3(.74,.74,.72):s4<.75?vec3(.16,.13,.11):vec3(.36,.37,.38);fr*=1.-far;em*=1.-fr;df=mix(df,fc,fr);
   // roller shutter
   if(ty<1.5&&!lobby){float qh=h11(vec2(cx*3.+seed,fl*5.));qh=qh<.42?.10:qh<.8?qh*.55:.985;float yb=t-(t-a)*qh;float sm=smoothstep(yb-fv,yb+fv,y+sh.y*.45);sm=mix(sm,qh,far);vec3 sc=mix(vec3(.80,.78,.73),vec3(.55,.48,.40),step(.68,s2));float sl=fract(y/.05);sc*=mix(.86,.72+.28*smoothstep(.0,.35,sl)*(1.-smoothstep(.85,1.,sl)),1.-smoothstep(.008,.03,fv));em*=1.-sm;df=mix(df,sc,sm);}
   float shade=1.-.42*smoothstep(t-.02,t-.3,-0.+y2)*0.;df*=shade;
   vec3 op=mix(side,df,seen);c=mix(c,op,hole);gEmi+=em*hole*seen;gWN=mix(gWN,N,hole);
   // sill and lintel shadow
   float sill=bx(-hw-.1,hw+.1,x,fu)*bx(a-.09,a,y,fv)*on*(1.-far)*(door||lobby?0.:1.);c=mix(c,vec3(.70,.67,.61),sill);c*=1.-.3*on*bx(-hw-.06,hw+.06,x,.05)*bx(a-.2,a-.09,y,.05)*(1.-far)*(door||lobby?0.:1.);
   c*=1.-.2*on*step(.5,1.-hole)*bx(-hw,hw,x,.05)*smoothstep(a-1.1,a-.1,y)*step(y,a-.09)*nn.g*st.r*(1.-far);
   if(ty>2.5&&ty<3.5&&fl<.5){float b=bx(3.35,4.1,y,fv);float hc=h11(vec2(cx+seed,21.));vec3 sg2=.5+.5*cos(6.283*(hc+vec3(0.,.33,.67)));c=mix(c,sg2*.55,b*.85*step(.3,hc));gEmi+=b*sg2*uNight*.6*step(.3,hc);}
   if(ty>2.5&&ty<4.5){float p=bx(-.015,.015,abs(x)-bay*.5+.02,fu)+bx(-.015,.015,fract(v/1.1)*1.1-.55,fv);c*=1.-.25*min(p,1.)*(1.-hole)*(1.-smoothstep(.05,.3,max(fu,fv)));}
   c*=1.-uWet*.18;
  }`,
  color: 'wall(diffuseColor.rgb);', emi: 'totalEmissiveRadiance+=gEmi;' });
export const roofMat = mat({ side: T.DoubleSide, vertexColors: true }, { key: 'roof', surf: 1, fh: `varying vec3 vWN;vec3 rCol(vec3 c){vec2 p=vFP.xz;vec3 a=texture2D(uN,p*.021).rgb,b=texture2D(uN,p*.13).rgb;float k=dot(c,vec3(1.));vec3 q=k>1.35?tx(p/2.8,0):k>.9?tx(p/3.4,7):tx(p/2.6,12);c*=mix(vec3(1.),q,.75);c*=.8+.4*a.r;c=mix(c,vec3(.20,.19,.18),smoothstep(.52,.8,a.g)*.45);c=mix(c,c*.72,smoothstep(.62,.7,b.g)*.5);vec2 bq=k>1.35?bump(p/2.8,0):bump(p/3.4,7);gWN=vec3(bq.x*.6,1.,-bq.y*.6);return c*(1.-uWet*.3);}`, vh: 'varying vec3 vWN;', vert: 'vWN=normal;', color: 'diffuseColor.rgb=rCol(diffuseColor.rgb);if(abs(vWN.y)<.5)gWN=vec3(0.);' });
const tileMat = mat({ vertexColors: true, side: T.DoubleSide }, { key: 'tile', surf: 1, vh: 'attribute vec2 uv2x;varying vec2 vT;varying vec3 vWN;', vert: 'vT=uv2x;vWN=normal;', fh: `varying vec2 vT;varying vec3 vWN;`, color: `{vec2 p=vec2(vT.x,vT.y)/2.7;vec3 q=texture2D(uN,vFP.xz*.05).rgb;vec3 t=tx(p,14);t=mix(vec3(dot(t,vec3(.333))),t,.35);diffuseColor.rgb*=pow(t,vec3(1.15))*(.82+.36*q.r);vec2 b=bump(p,14);vec3 N=normalize(vWN);vec3 U_=normalize(vec3(N.z,0.,-N.x)+1e-4),W_=cross(N,U_);gWN=N+U_*b.x*1.1+W_*b.y*1.1;}` });

class Buf { constructor(...n) { this.n = n; this.a = n.map(() => []); } geo(names) { // make every triangle face the way its normal points
    const [P, N] = this.a; for (let i = 0; i < P.length; i += 9) { const ux = P[i + 3] - P[i], uy = P[i + 4] - P[i + 1], uz = P[i + 5] - P[i + 2], vx = P[i + 6] - P[i], vy = P[i + 7] - P[i + 1], vz = P[i + 8] - P[i + 2]; if ((uy * vz - uz * vy) * N[i] + (uz * vx - ux * vz) * N[i + 1] + (ux * vy - uy * vx) * N[i + 2] < 0) this.a.forEach((a, k) => { const n = this.n[k], o = i / 9 * 3 * n; for (let q = 0; q < n; q++) { const t = a[o + n + q]; a[o + n + q] = a[o + 2 * n + q]; a[o + 2 * n + q] = t; } }); }
    const g = new T.BufferGeometry(); names.forEach((k, i) => g.setAttribute(k, new T.Float32BufferAttribute(this.a[i], this.n[i]))); g.computeBoundingSphere(); return g; } }
const col = new T.Color();
export const obst = [];                  // extra things to stand on or bump into: {x,z,hx,hz,ry,h}

export function buildBuildings(rows) {
  const chunks = new Map(), roofBits = { stair: [], ac: [], solar: [] }, balc = [[], []], tall = { h: 0 }, extra = [[], [], [], []];
  const chunk = (x, z, d) => { const s = d ? 320 : 900, k = (d ? 'c' : 'w') + Math.floor(x / s) + ',' + Math.floor(z / s); chunks.has(k) || chunks.set(k, { w: new Buf(3, 3, 3, 4, 3), r: new Buf(3, 3, 3), t: new Buf(3, 3, 3, 2), d }); return chunks.get(k); };
  const ao = [[], []];
  rows.forEach((r, bi) => {
    const [ty, H10, det, , ...d] = r, p = []; let X = 0, Z = 0, cx = 0, cz = 0; for (let i = 0; i < d.length; i += 2) { X += d[i]; Z += d[i + 1]; p.push(X / 10, Z / 10); }
    const n = p.length / 2; for (let i = 0; i < n; i++) { cx += p[i * 2] / n; cz += p[i * 2 + 1] / n; }
    const type = TYPE[ty], h = H10 / 10, seed = rnd(bi, 1), b = { p, h, type, x: cx, z: cz, det, i: bi }; B.push(b);
    const C = chunk(cx, cz, det), top = type == 'apt' || type == 'pub' || type == 'mall' || type == 'ind' ? h + .95 : h;
    if (type == 'roof') { roofPoly(C.r, p, h < 4 ? 3.4 : h, col.set(0xc9c4b8), n); return; }
    col.set(type == 'ind' || type == 'mall' ? IND[seed * IND.length | 0] : WALL[seed * WALL.length | 0]); if (type == 'mall') col.lerp(new T.Color(0xe8e2d6), .5); if (type == 'apt' && seed > .965) col.set(0xd9a679);
    const wc = [col.r, col.g, col.b]; let best = 0, bl = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = p[i * 2], az = p[i * 2 + 1], bx = p[j * 2], bz = p[j * 2 + 1], dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < .05) continue; if (L > bl) { bl = L; best = i; }
      const nx = -dz / L, nz = dx / L, W = C.w.a;
      const hasB = det && type == 'apt' && L > 5.5 && h > 8, nb = Math.max(1, Math.round(L / 3.3)), boff = Math.min(nb - 1, 1 + (rnd(bi, i) * 2 | 0)), bstep = L > 16 ? 3 : 2, bcode = hasB ? boff + 8 * bstep : 0;
      for (const [q, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { W[0].push(q ? bx : ax, y ? top : 0, q ? bz : az); W[1].push(nx, 0, nz); W[2].push(...wc); W[3].push(q * L, y ? top : 0, L, h); W[4].push(seed, ty, bcode); }
      if (det) { // contact shade on the ground, balconies
        const o = 2.6; for (const [q, e] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { ao[0].push((q ? bx : ax) + nx * o * e, .02, (q ? bz : az) + nz * o * e); ao[1].push(e ? 0 : .42); }
        if (hasB) { const bay = L / nb, st = seed > .5 ? 1 : 0; for (let k = boff; k < nb; k += bstep) { const u = (k + .5) * bay, X = ax + dx / L * u, Z = az + dz / L * u, ry = Math.atan2(nx, nz), sx = Math.min(bay * 1.08, 4) / 3; for (let f = 1; f * FLOOR < h - 2; f++) { balc[st].push({ x: X + nx * .02, y: f * FLOOR, z: Z + nz * .02, ry, sx, c: st ? 0xffffff : col.clone().multiplyScalar(.98 + .06 * rnd(k)).getHex() }); const q = rnd(bi * 7 + i, k * 31 + f); if (q < .62) extra[q < .24 ? 0 : q < .42 ? 1 : q < .5 ? 2 : 3].push({ x: X + nx * .05, y: f * FLOOR + .08, z: Z + nz * .05, ry, s: 1, sx: q > .24 && q < .42 && q * 1000 % 2 < 1 ? -1 : 1, sy: 1, sz: 1 }); } } }
      }
    }
    // roofs
    const e = best, f = (e + 1) % n, ux = p[f * 2] - p[e * 2], uz = p[f * 2 + 1] - p[e * 2 + 1], ul = Math.hypot(ux, uz) || 1, ax = ux / ul, az = uz / ul; b.ax = ax; b.az = az;
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9, area = 0; for (let i = 0; i < n; i++) { const x = p[i * 2], z = p[i * 2 + 1], u = x * ax + z * az, v = -x * az + z * ax, j = (i + 1) % n; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); area += x * p[j * 2 + 1] - p[j * 2] * z; }
    area = Math.abs(area / 2); b.area = area; const fit = area / ((u1 - u0) * (v1 - v0));
    if (type == 'house' && fit > .74 && seed < .8) { hip(C.t, ax, az, u0 - .5, u1 + .5, v0 - .5, v1 + .5, h, seed); b.hip = [u0, u1, v0, v1]; }
    else {
      col.set([0xb9b6ae, 0xd6d3ca, 0xa7a49c, 0xc9c2b2][seed * 23 % 4 | 0]); if (type == 'mall' || type == 'ind') col.set(0xd0cfca);
      roofPoly(C.r, p, h, col, n); if (det && top > h) cap(C.r, p, n, h, top, wc);
      if (type != 'hut') scatter(b, roofBits, det, seed, u0, u1, v0, v1, ax, az);
    }
    if (det && h > tall.h && Math.abs(cx) < 850 && Math.abs(cz) < 850) { tall.h = h; tall.b = b; }
  });
  const G = new T.Group();
  for (const c of chunks.values()) {
    const add = (g, m) => { if (!g.attributes.position.count) return; const q = new T.Mesh(g, m); q.castShadow = q.receiveShadow = true; q.matrixAutoUpdate = false; G.add(q); };
    add(c.w.geo(['position', 'normal', 'color', 'aW', 'aB']), wallMat); add(c.r.geo(['position', 'normal', 'color']), roofMat); add(c.t.geo(['position', 'normal', 'color', 'uv2x']), tileMat);
  }
  scene.add(G);
  // balconies: solid parapet / glass-and-rail
  const s = new Kit().box(3, .16, 1.5, 0xffffff, 0, 0, .75).box(3, .95, .1, 0xffffff, 0, .5, 1.45).box(.1, .95, 1.4, 0xffffff, -1.45, .5, .75).box(.1, .95, 1.4, 0xffffff, 1.45, .5, .75).done();
  const g = new Kit().box(3, .16, 1.5, 0xe8e4da, 0, 0, .75).box(3, .82, .03, 0xb9c8c6, 0, .52, 1.45).box(.03, .82, 1.4, 0xb9c8c6, -1.47, .52, .75).box(.03, .82, 1.4, 0xb9c8c6, 1.47, .52, .75).box(3, .05, .06, 0x8c8c88, 0, .96, 1.45).done();
  const bm = mat({ vertexColors: true }, { key: 'balc', color: 'diffuseColor.rgb*=.92+.14*texture2D(uN,vFP.xy*.2+vFP.zz*.13).r;' });
  const bal = new T.Group(); bal.add(cells(s, bm, balc[0], 320), cells(g, bm, balc[1], 320)); scene.add(bal);
  buildBalconyLife(extra, bal);
  // roof clutter: stair rooms, air conditioners, solar boilers
  const pm = mat({ vertexColors: true }, { key: 'kit' });
  scene.add(cells(new Kit().box(1, 1, 1, 0xffffff, 0, .5, 0).box(1.06, .06, 1.06, 0xbdb8ad, 0, 1.02, 0).box(.28, .74, .02, 0x6d6a62, .1, .38, .505).done(), pm, roofBits.stair, 900));
  const ac = new Kit().box(.9, .75, .4, 0xe4e4e0, 0, .5, 0).cyl(.27, .27, .03, 12, 0x565a5c, -.12, .5, .21, Math.PI / 2).box(.9, .12, .36, 0x777777, 0, .06, 0).done();
  const sol = new Kit().box(1.9, .07, 1.05, 0x1f2b3a, 0, .62, .1, .62).box(1.96, .05, 1.1, 0xb7bbbd, 0, .58, .1, .62).cyl(.29, .29, 1.25, 14, 0xf3f3ef, 0, 1.25, -.55, 0, 0, Math.PI / 2).box(.06, 1.2, .06, 0x888888, -.7, .6, -.55).box(.06, 1.2, .06, 0x888888, .7, .6, -.55).done();
  const bits = new T.Group(); bits.add(cells(ac, pm, roofBits.ac, 320), cells(sol, pm, roofBits.solar, 320)); scene.add(bits);
  // contact shade
  const ag = new T.BufferGeometry(); ag.setAttribute('position', new T.Float32BufferAttribute(ao[0], 3)); ag.setAttribute('aA', new T.Float32BufferAttribute(ao[1], 1));
  const am = new T.Mesh(ag, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'attribute float aA;varying float v;varying float d;void main(){v=aA;vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float v;varying float d;void main(){gl_FragColor=vec4(.03,.03,.05,v*v*2.2*(1.-smoothstep(500.,1500.,d)));}' })); am.renderOrder = 1; scene.add(am);
  makeGrid(); return { balconies: bal, bits, tallest: tall.b };
}
/** What people keep on balconies: plants, chairs, a folded clothes rack, an awning. */
function buildBalconyLife(L, G) {
  const m = mat({ vertexColors: true, side: T.DoubleSide }, { key: 'kit' }), P = new Kit(); for (let i = 0; i < 4; i++) { const x = -1.15 + i * .3; P.cyl(.11, .085, .2, 8, [0xb0603c, 0xd9d2c4, 0xb0603c, 0x6b5a4c][i], x, .1, 1.2); for (let q = 0; q < 9; q++) { const a = q * 2.4 + i, r = .07 + rnd(q, i) * .13; P.add(new T.PlaneGeometry(.09, .26).translate(0, .12, 0), [0x55793a, 0x6d9145, 0x47692f][q % 3], x + Math.cos(a) * r * .4, .2 + rnd(i, q) * .08, 1.2 + Math.sin(a) * r * .4, Math.cos(a) * .6, a, Math.sin(a) * .6); } }
  const C = new Kit(); for (const x of [-.55, .45]) { C.box(.46, .04, .46, 0xe9e7df, x, .42, .75).box(.46, .5, .04, 0xe9e7df, x, .68, .53, -.15); for (const a of [-.2, .2]) for (const b of [.55, .95]) C.box(.035, .42, .035, 0xd8d6ce, x + a, .21, b); } C.cyl(.3, .3, .03, 14, 0xcfc9ba, -.05, .62, .85).cyl(.03, .03, .6, 6, 0x8c8c86, -.05, .31, .85);
  const W = new Kit(); const cl = [0xd9e2ea, 0xc8433a, 0xf0ece0, 0x3f6d9c, 0x4a4f55, 0xe5c04f, 0xf4f4f0]; for (const y of [.72, .92]) W.box(2.5, .012, .012, 0x999999, 0, y + .2, 1.62 - (y - .7) * .4); for (let i = 0; i < 7; i++) W.box(.27, .34 + rnd(i, 1) * .26, .012, cl[i], -1.1 + i * .36, .66 + rnd(i, 2) * .06, 1.6);
  const A = new Kit(); A.add(new T.PlaneGeometry(3, 1.25), 0xc9b48b, 0, 2.42, .62, -1.25); for (let i = 0; i < 5; i++) A.add(new T.PlaneGeometry(.3, 1.25), 0xf2ede0, -1.2 + i * .6, 2.426, .624, -1.25);
  [P, C, W, A].forEach((k, i) => G.add(cells(k.done(), m, L[i], 320, i > 1)));
}
function up(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0; }
function roofPoly(R, p, h, c, n) { const v = []; for (let i = 0; i < n; i++) v.push(new T.Vector2(p[i * 2], p[i * 2 + 1])); for (const t of T.ShapeUtils.triangulateShape(v, [])) { const q = t.map(i => [v[i].x, v[i].y]); if (!up(...q)) q.reverse(); for (const [x, z] of q) { R.a[0].push(x, h, z); R.a[1].push(0, 1, 0); R.a[2].push(c.r, c.g, c.b); } } }
function cap(R, p, n, h, top, wc) { // parapet: top strip and inner face, 25 cm thick
  const w = .25, I = []; for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n; const e = (i, j) => { const dx = p[j * 2] - p[i * 2], dz = p[j * 2 + 1] - p[i * 2 + 1], L = Math.hypot(dx, dz) || 1; return [dz / L, -dx / L]; }, [x0, z0] = e(a, i), [x1, z1] = e(i, b), k = w / Math.max(.35, (1 + x0 * x1 + z0 * z1)); I.push([p[i * 2] + (x0 + x1) * k, p[i * 2 + 1] + (z0 + z1) * k]); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, A = [p[i * 2], top, p[i * 2 + 1]], Bq = [p[j * 2], top, p[j * 2 + 1]], C = [I[j][0], top, I[j][1]], D = [I[i][0], top, I[i][1]], E = [C[0], h, C[2]], F = [D[0], h, D[2]]; const dx = Bq[0] - A[0], dz = Bq[2] - A[2], L = Math.hypot(dx, dz) || 1;
    for (const v of [A, D, C, A, C, Bq]) { R.a[0].push(...v); R.a[1].push(0, 1, 0); R.a[2].push(...wc); } for (const v of [D, F, E, D, E, C]) { R.a[0].push(...v); R.a[1].push(dz / L, 0, -dx / L); R.a[2].push(...wc); } }
}
function hip(R, ax, az, u0, u1, v0, v1, h, seed) {
  let U0 = u0, U1 = u1, V0 = v0, V1 = v1; const sw = U1 - U0 < V1 - V0; const P = (u, v, y) => sw ? [v * ax - u * az, y, v * az + u * ax] : [u * ax - v * az, y, u * az + v * ax]; if (sw) [U0, U1, V0, V1] = [v0, v1, u0, u1];
  const hw = (V1 - V0) / 2, rh = Math.min(hw * .55, 3.2), m = (V0 + V1) / 2, a = P(U0, V0, h), b = P(U1, V0, h), c = P(U1, V1, h), d = P(U0, V1, h), e = P(U0 + hw, m, h + rh), f = P(U1 - hw, m, h + rh); col.set([0xd98a62, 0xdf9a70, 0xcf7a58, 0xdc9676][seed * 37 % 4 | 0]); const s = Math.hypot(hw, rh), L = U1 - U0;
  const tri = (q, uv) => { const n = new T.Vector3().subVectors(new T.Vector3(...q[1]), new T.Vector3(...q[0])).cross(new T.Vector3().subVectors(new T.Vector3(...q[2]), new T.Vector3(...q[0]))).normalize(); if (n.y < 0) n.negate(); q.forEach((v, i) => { R.a[0].push(...v); R.a[1].push(n.x, n.y, n.z); R.a[2].push(col.r, col.g, col.b); R.a[3].push(...uv[i]); }); };
  tri([a, b, f], [[0, 0], [L, 0], [L - hw, s]]); tri([a, f, e], [[0, 0], [L - hw, s], [hw, s]]); tri([c, d, e], [[0, 0], [L, 0], [L - hw, s]]); tri([c, e, f], [[0, 0], [L - hw, s], [hw, s]]); tri([b, c, f], [[0, 0], [2 * hw, 0], [hw, s]]); tri([d, a, e], [[0, 0], [2 * hw, 0], [hw, s]]);
}
function scatter(b, o, det, seed, u0, u1, v0, v1, ax, az) {
  const at = (s, m) => { for (let k = 0; k < 9; k++) { const u = u0 + (u1 - u0) * (.12 + .76 * rnd(b.i + s, k)), v = v0 + (v1 - v0) * (.12 + .76 * rnd(b.i + s * 3, k + 5)), x = u * ax - v * az, z = u * az + v * ax; if (inside(b.p, x, z) && edge(b.p, x, z) > m) return [x, z]; } };
  const ry = Math.atan2(-az, ax), q = b.type == 'apt' && b.h > 7 && at(1, 2.2); if (q) { const w = 3 + seed * 1.6; o.stair.push({ x: q[0], y: b.h, z: q[1], ry, sx: w, sy: 2.5, sz: w * .8, c: 0xe2dccf }); }
  if (!det) return; const n = b.type == 'apt' ? Math.min(16, 3 + b.area / 34) : b.type == 'house' ? 1 : b.type == 'pub' ? 3 : Math.min(22, b.area / 110);
  for (let i = 0; i < n; i++) { const a = at(20 + i, 1); if (!a) continue; if ((b.type == 'apt' || b.type == 'house') && i % 2 == 0) o.solar.push({ x: a[0], y: b.h, z: a[1], ry: 0 }); else o.ac.push({ x: a[0], y: b.h, z: a[1], ry, s: b.type == 'mall' || b.type == 'ind' ? 2.2 : 1.15 }); }
}

// ---------- collision
export const inside = (p, x, z) => { let c = false; for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) { const a = p[i * 2 + 1], b = p[j * 2 + 1]; if (a > z != b > z && x < (p[j * 2] - p[i * 2]) * (z - a) / (b - a) + p[i * 2]) c = !c; } return c; };
const near = [0, 0, 0, 0];
export function edge(p, x, z) { let m = 1e9; for (let i = 0, n = p.length / 2, j = n - 1; i < n; j = i++) { const ax = p[j * 2], az = p[j * 2 + 1], dx = p[i * 2] - ax, dz = p[i * 2 + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)), qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(x - qx, z - qz); if (d < m) { m = d; near[0] = qx; near[1] = qz; const L = Math.hypot(dx, dz) || 1; near[2] = -dz / L; near[3] = dx / L; } } return m; }
const grid = new Map(), S = 24;
const put = (x0, x1, z0, z1, o) => { for (let i = Math.floor(x0 / S); i <= Math.floor(x1 / S); i++) for (let j = Math.floor(z0 / S); j <= Math.floor(z1 / S); j++) { const k = i * 4096 + j; grid.has(k) || grid.set(k, []); grid.get(k).push(o); } };
function makeGrid() { for (const b of B) { if (b.type == 'roof') continue; let a = 1e9, c = -1e9, d = 1e9, e = -1e9; for (let i = 0; i < b.p.length; i += 2) { a = Math.min(a, b.p[i]); c = Math.max(c, b.p[i]); d = Math.min(d, b.p[i + 1]); e = Math.max(e, b.p[i + 1]); } put(a, c, d, e, b); } }
export function addObst(x, z, hx, hz, ry, h, y0 = 0) { const c = Math.cos(ry), s = Math.sin(ry), p = []; for (const [a, b] of [[-hx, -hz], [-hx, hz], [hx, hz], [hx, -hz]]) p.push(x + a * c + b * s, z - a * s + b * c); const r = Math.hypot(hx, hz), o = { p, h, x, z, soft: 1, y0 }; put(x - r, x + r, z - r, z + r, o); return o; }
const top = (b, x, z) => { if (!b.hip) return b.h; const u = x * b.ax + z * b.az, v = -x * b.az + z * b.ax, [a, c, d, e] = b.hip; return b.h + Math.min(3.2, Math.max(0, .3 + .55 * Math.min(u - a, c - u, v - d, e - v))); };
export const around = (x, z) => grid.get(Math.floor(x / S) * 4096 + Math.floor(z / S)) || [];
/** Highest surface under y (plus a step) */
export function groundAt(x, z, y, step = .5) { let g = 0; for (const b of around(x, z)) if (inside(b.p, x, z)) { const t = top(b, x, z); if (t <= y + step && t > g) g = t; } return g; }
/** Push a circle out of walls. Returns the wall normal when touching one. */
export function collide(p, r, step = .5) { let hit = null; for (let k = 0; k < 2; k++) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { if ((i && Math.floor((p.x + i * r) / S) == Math.floor(p.x / S)) || (j && Math.floor((p.z + j * r) / S) == Math.floor(p.z / S))) continue; for (const b of around(p.x + i * r, p.z + j * r)) { if (top(b, p.x, p.z) <= p.y + step || (b.y0 && p.y + r * 2 < b.y0)) continue; const inn = inside(b.p, p.x, p.z), d = edge(b.p, p.x, p.z); if (inn || d < r) { const [qx, qz, nx, nz] = near; let ox = p.x - qx, oz = p.z - qz; const l = Math.hypot(ox, oz); if (inn || l < 1e-4) { ox = nx; oz = nz; } else { ox /= l; oz /= l; } p.x = qx + ox * r; p.z = qz + oz * r; hit = { x: ox, z: oz, b }; } } } return hit; }

// ---------- ground: flat layers painted in order, so nothing flickers
const NB = (l, k) => `{vec2 b_=bump(${l},${k});gWN=vec3(b_.x*BS,1.,-b_.y*BS);}`;
const G = {
  grass: `vec3 a=texture2D(uN,p*.012).rgb,b=texture2D(uN,p*.11).rgb;vec3 t=mix(tx(p/2.3,9),tx(p.yx/3.7+.3,9),b.r);t=mix(vec3(dot(t,vec3(.333))),t,.55);c=mix(vec3(.082,.135,.028),vec3(.175,.215,.055),a.r*.7+b.g*.35);c*=pow(t,vec3(1.25));vec3 d=vec3(.30,.215,.125)*tx(p/2.6,15);c=mix(c,d,smoothstep(.70,.84,a.g+.12*(t.g-1.))*.7);${NB('p/2.3', 9)}`,
  yard: `vec3 a=texture2D(uN,p*.015).rgb,b=texture2D(uN,p*.09).rgb;vec3 g=vec3(.115,.155,.045)*tx(p/2.3,9),d=vec3(.36,.29,.195)*tx(p/2.6,15);c=mix(d,g,smoothstep(.40,.54,a.r*.6+b.r*.4+.06*(d.g-.29)));${NB('p/2.6', 15)}`,
  urban: `vec3 a=texture2D(uN,p*.004).rgb,b=texture2D(uN,p*.03).rgb;c=mix(vec3(.31,.27,.215),vec3(.15,.175,.075),smoothstep(.42,.6,a.g*.5+b.r*.5));`,
  sand: `vec3 a=texture2D(uN,p*.0022).rgb,b=texture2D(uN,p*.02).rgb;c=mix(vec3(.56,.43,.27),vec3(.66,.53,.36),a.r)*tx(p/3.,11);c=mix(c,vec3(.23,.26,.12),smoothstep(.5,.72,b.g*.6+a.g*.4)*.75);${NB('p/3.', 11)}`,
  school: `vec3 a=texture2D(uN,p*.02).rgb;c=mix(vec3(.44,.40,.34),vec3(.34,.32,.29),a.r)*mix(vec3(1.),tx(p/3.2,7),.6);${NB('p/3.2', 7)}`,
  asphalt: `vec3 a=texture2D(uN,p*.018).rgb,b=texture2D(uN,p*.16).rgb;c=mix(vec3(.125,.124,.125),vec3(.185,.18,.172),a.r*.7+b.g*.3)*pow(mix(tx(p/2.6,5),tx(p.yx/4.1,5),.4),vec3(1.5));c=mix(c,c*.5,smoothstep(.62,.66,a.g)*.55);c*=1.-.25*smoothstep(.66,.8,b.r);${NB('p/2.6', 5)}wetK=1.;`,
  parking: `vec3 a=texture2D(uN,p*.02).rgb,b=texture2D(uN,p*.3).rgb;c=mix(vec3(.15,.149,.15),vec3(.21,.205,.195),a.r)*pow(tx(p/2.6,5),vec3(1.4));c*=1.-.3*smoothstep(.7,.85,b.r);${NB('p/2.6', 5)}wetK=1.;`,
  walk: `vec3 a=texture2D(uN,p*.03).rgb,g=texture2D(uN,p*.8).rgb;c=mix(vec3(.42,.375,.32),vec3(.51,.47,.41),a.r);vec2 q=p/vec2(.4,.2);q.x+=.5*mod(floor(q.y),2.);vec2 e=abs(fract(q)-.5);float j=max(smoothstep(.45,.49,e.x),smoothstep(.41,.47,e.y));float nf=1.-smoothstep(.03,.12,f);c*=1.-.42*j*nf;c*=.88+.24*h11(floor(q))*(1.-smoothstep(.08,.3,f));c*=mix(vec3(1.),tx(p/1.7,7),.55);c*=1.-.25*smoothstep(.6,.85,g.g);c*=.94+.12*smoothstep(.3,.7,texture2D(uN,p*.07).g);${NB('p/1.7', 7)}gWN.xz+=sign(fract(q)-.5)*vec2(smoothstep(.4,.49,e.x),smoothstep(.34,.47,e.y))*.5*nf;wetK=.7;`,
  foot: `vec3 a=texture2D(uN,p*.03).rgb;c=mix(vec3(.46,.40,.32),vec3(.54,.48,.395),a.r);vec2 q=p/.3;vec2 e=abs(fract(q)-.5);float nf=1.-smoothstep(.03,.12,f);c*=1.-.32*max(smoothstep(.45,.49,e.x),smoothstep(.45,.49,e.y))*nf;c*=.92+.16*h11(floor(q)+7.)*nf;c*=mix(vec3(1.),tx(p/1.9,7),.6);${NB('p/1.9', 7)}wetK=.6;`,
  plaza: `vec3 a=texture2D(uN,p*.03).rgb;c=mix(vec3(.5,.44,.36),vec3(.58,.53,.46),a.r)*mix(vec3(1.),tx(p/3.,8),.8);vec2 q=p/1.2;c=mix(c,vec3(.36,.25,.19)*tx(p/3.,8),step(3.,mod(floor(q.x)+floor(q.y),4.))*.5);${NB('p/3.', 8)}wetK=.8;`,
  play: `vec3 a=texture2D(uN,p*.05).rgb;c=mix(vec3(.07,.21,.30),vec3(.46,.15,.085),smoothstep(.49,.505,a.r));c*=pow(tx(p/.9,12),vec3(.45));${NB('p/.9', 12)}`,
  cycle: `c=vec3(.36,.135,.09)*pow(tx(p/2.,5),vec3(1.4));${NB('p/2.', 5)}wetK=.8;`,
  curb: `c=vec3(.60,.58,.54)*mix(vec3(1.),tx(p/1.4,7),.5);{float k=fract((p.x+p.y)*.7);c*=1.-.35*smoothstep(.02,.0,min(k,1.-k))*(1.-smoothstep(.03,.12,f));}`,
  wroad: `c=vec3(.175,.175,.178)*(.85+.3*texture2D(uN,p*.05).r);wetK=.8;`,
};
const layer = {};
export function groundMat(k) {
  return mat({ depthTest: false, depthWrite: false }, { key: 'g' + k, surf: 1, fh: 'float wetK=0.;vec3 gRef;', color: `{vec2 p=vFP.xz;float BS=.85*(1.-smoothstep(25.,120.,distance(vFP,cameraPosition)))*(1.-uWet*.6);vec3 c=vec3(.3);float f=max(fwidth(p.x),fwidth(p.y)),far=smoothstep(.08,.5,f);${G[k]}
    float pud=smoothstep(.5,.62,texture2D(uN,p*.05).r)*uWet*wetK;c*=1.-uWet*.38;vec3 vd=normalize(vFP-cameraPosition);float fr=pow(1.-abs(vd.y),4.);vec3 r=vec3(vd.x,abs(vd.y),vd.z);gRef=pow(skyAt(normalize(r)),vec3(2.2))*(uWet*wetK*.25+pud*.75)*(.12+.88*fr);c*=1.-pud*.5;diffuseColor.rgb=c;}`, emi: 'totalEmissiveRadiance+=gRef;' });
}
export function flat(V, I, m, order, y = 0) {
  const n = V.length / 2, P = new Float32Array(n * 3), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { P[i * 3] = V[i * 2]; P[i * 3 + 1] = y; P[i * 3 + 2] = V[i * 2 + 1]; N[i * 3 + 1] = 1; }
  for (let i = 0; i < I.length; i += 3) if (!up([V[I[i] * 2], V[I[i] * 2 + 1]], [V[I[i + 1] * 2], V[I[i + 1] * 2 + 1]], [V[I[i + 2] * 2], V[I[i + 2] * 2 + 1]])) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setIndex(I); const q = new T.Mesh(g, m); q.renderOrder = order; q.receiveShadow = true; q.matrixAutoUpdate = false; scene.add(q); return q;
}
const seaMat = new T.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, vertexShader: 'varying vec3 vFP;void main(){vFP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
  fragmentShader: '#include <common>\nvarying vec3 vFP;' + T.ShaderChunk.fog_pars_fragment.replace('varying vec3 vFP;', '') + `
  void main(){vec2 p=vFP.xz;vec3 v=vFP-cameraPosition;float l=length(v);v/=l;float f=l/(l+900.);
   vec3 a=texture2D(uN,p*.006+uTime*vec2(.004,.002)).rgb,b=texture2D(uN,p*.027-uTime*vec2(.006,-.004)).rgb,c=texture2D(uN,p*.11+uTime*.012).rgb;
   vec2 n=((a.rg-.5)*.5+(b.gr-.5)*.45+(c.rb-.5)*.3*(1.-f))*.32*(1.-f*.55);vec3 N=normalize(vec3(n.x,1.,n.y));
   vec3 r=reflect(v,N);r.y=abs(r.y);float fr=.03+.97*pow(1.-max(dot(-v,N),0.),5.);fr*=.62;
   vec3 deep=mix(vec3(.02,.17,.32),vec3(.04,.33,.43),a.r*.6)*(1.-uNight*.86)*(1.-uCloud*.25);
   vec3 o=mix(deep,skyAt(r),fr);o+=uGlow*pow(max(dot(r,uSunD),0.),220.)*1.4*(1.-uCloud)*(1.-uNight);
   o+=vec3(.5)*smoothstep(.74,.8,b.r*.6+c.g*.4)*.35*(1.-uNight);
   float fg=1.-exp(-l*uFogD-l*l*uFogD*uFogD*.35);gl_FragColor=vec4(mix(o,haze(v),fg),1.);}` });
export function buildGround(rows) {
  const s = 15000; flat([-s, -s, s, -s, s, s, -s, s], [0, 1, 2, 0, 2, 3], groundMat('urban'), -90);
  const O = { urban: -89, sand: -88, wpark: -87, sea: -86, lake: -85, wroad: -84, yard: -80, school: -79, park: -78, parking: -77, plaza: -76, foot: -75, play: -74, cycle: -73, walk: -72, asphalt: -71, curb: -70 };
  for (const [k, V, I] of rows) { const v = V.map(x => x / 10); layer[k] = { v, i: I }; flat(v, I.slice(), k == 'sea' || k == 'lake' ? seaMat : groundMat(k == 'park' || k == 'wpark' ? 'grass' : k), O[k]); }
  return layer;
}
// ---------- road paint
const paint = mat({ depthTest: false, depthWrite: false, color: 0xd9d8d2 }, { key: 'paint', color: 'diffuseColor.rgb*=.72+.45*texture2D(uN,vFP.xz*.5).g;diffuseColor.rgb*=1.-uWet*.3;' });
export function buildPaint(roads, cross, bays) {
  const V = [], I = [], quad = (x, z, dx, dz, l, w) => { const i = V.length / 2, a = dx * l / 2, b = dz * l / 2, c = -dz * w / 2, d = dx * w / 2; V.push(x - a - c, z - b - d, x + a - c, z + b - d, x + a + c, z + b + d, x - a + c, z - b + d); I.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  for (const r of roads) if (r.c <= 5) { let acc = 2; for (let i = 0; i < r.p.length - 1; i++) { const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L; while (acc < L) { const x = ax + dx * acc, z = az + dz * acc; if (Math.abs(x) < CORE && Math.abs(z) < CORE) quad(x, z, dx, dz, r.c <= 3 ? 3 : 2, .13); acc += r.c <= 3 ? 7 : 5; } acc -= L; } }
  for (const [x, z, a, w] of cross) { const dx = Math.cos(a), dz = Math.sin(a); for (let k = -w / 2 + .5; k < w / 2 - .1; k += 1) quad(x - dz * k, z + dx * k, dx, dz, 3, .5); }
  for (const [x, z, a] of bays || []) quad(x, z, Math.cos(a), Math.sin(a), 4.8, .1);
  flat(V, I, paint, -68);
}
// ---------- sports pitches
function pitchTex(kind) {
  const c = document.createElement('canvas'), big = kind == 'athletics'; c.width = big ? 2048 : 768; c.height = c.width / 2; const g = c.getContext('2d'), W = c.width, H = c.height;
  const line = (f, w = W / 170) => { g.strokeStyle = 'rgba(245,245,238,.92)'; g.lineWidth = w; g.beginPath(); f(); g.stroke(); };
  const field = (x, y, w, h, soc) => { for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#4d7a35' : '#568539'; g.fillRect(x + w * i / 12, y, w / 12 + 1, h); } line(() => { g.rect(x + w * .02, y + h * .03, w * .96, h * .94); g.moveTo(x + w / 2, y + h * .03); g.lineTo(x + w / 2, y + h * .97); g.moveTo(x + w / 2 + h * .14, y + h / 2); g.arc(x + w / 2, y + h / 2, h * .14, 0, 7); g.rect(x + w * .02, y + h * .22, w * .15, h * .56); g.rect(x + w * .83, y + h * .22, w * .15, h * .56); }, W / (big ? 600 : 170)); };
  if (big) { g.fillStyle = '#5d7d3c'; g.fillRect(0, 0, W, H); const R = (m, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(m, m, W - 2 * m, H - 2 * m, H / 2 - m); g.fill(); }; R(4, '#a5452f'); for (let i = 1; i < 8; i++) line(() => g.roundRect(4 + i * 18, 4 + i * 18, W - 8 - i * 36, H - 8 - i * 36, H / 2 - 4 - i * 18), 2); R(152, '#5d8a3b'); g.save(); g.beginPath(); g.roundRect(152, 152, W - 304, H - 304, H / 2 - 152); g.clip(); field(420, 200, W - 840, H - 400); g.restore(); line(() => { for (let i = 0; i < 2; i++) { g.moveTo(600 + i * 8, H - 152); g.lineTo(600 + i * 8, H - 6); } }, 4); }
  else if (/basket|handball|volley|multi/.test(kind)) { g.fillStyle = '#2f6b8c'; g.fillRect(0, 0, W, H); g.fillStyle = '#b4553a'; g.fillRect(W * .06, H * .08, W * .88, H * .84); line(() => { g.rect(W * .06, H * .08, W * .88, H * .84); g.moveTo(W / 2, H * .08); g.lineTo(W / 2, H * .92); g.moveTo(W / 2 + H * .13, H / 2); g.arc(W / 2, H / 2, H * .13, 0, 7); g.rect(W * .06, H * .35, W * .2, H * .3); g.rect(W * .74, H * .35, W * .2, H * .3); g.moveTo(W * .06, H * .16); g.arc(W * .12, H / 2, H * .36, -1.35, 1.35); g.moveTo(W * .94, H * .84); g.arc(W * .88, H / 2, H * .36, 1.79, 4.49); }); }
  else if (/hockey|skat/.test(kind)) { g.fillStyle = kind[0] == 's' ? '#8f8f8b' : '#5f86a0'; g.fillRect(0, 0, W, H); if (/hockey/.test(kind)) line(() => { g.roundRect(8, 8, W - 16, H - 16, 80); g.moveTo(W / 2, 8); g.lineTo(W / 2, H - 8); g.moveTo(W / 2 + 60, H / 2); g.arc(W / 2, H / 2, 60, 0, 7); }); }
  else if (/tennis/.test(kind)) { g.fillStyle = '#3c6e58'; g.fillRect(0, 0, W, H); g.fillStyle = '#3f74a3'; g.fillRect(W * .14, H * .14, W * .72, H * .72); line(() => { g.rect(W * .14, H * .14, W * .72, H * .72); g.rect(W * .14, H * .24, W * .72, H * .52); g.rect(W * .32, H * .24, W * .36, H * .52); g.moveTo(W / 2, H * .14); g.lineTo(W / 2, H * .86); g.moveTo(W * .32, H / 2); g.lineTo(W * .68, H / 2); }); }
  else field(0, 0, W, H);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
export const places = {};
export function buildPitches(rows) {
  const tex = {}, K = new Kit(), pm = mat({ vertexColors: true, side: T.DoubleSide }, { key: 'kit' }), courts = [];
  for (const p of rows) {
    if (p.s == 'running' || p.s == 'track' || p.a < 120) continue; const r = p.r, P = i => [r[(i % 4) * 2], r[(i % 4) * 2 + 1]], l0 = Math.hypot(r[2] - r[0], r[3] - r[1]), l1 = Math.hypot(r[4] - r[2], r[5] - r[3]), s = l0 >= l1 ? 0 : 1, a = P(s), b = P(s + 1), c = P(s + 2), d = P(s + 3), L = Math.max(l0, l1), W = Math.min(l0, l1);
    const kind = p.s == 'pitch' ? (p.a > 900 ? 'soccer' : 'basketball') : p.s; tex[kind] ||= mat({ map: pitchTex(kind), depthTest: false, depthWrite: false }, { key: 'pitch', color: 'diffuseColor.rgb*=(.85+.3*texture2D(uN,vFP.xz*.6).b)*(1.-uWet*.25);' });
    const m = flat([...a, ...b, ...c, ...d], [0, 1, 2, 0, 2, 3], tex[kind], -66); m.geometry.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    const cx = (a[0] + c[0]) / 2, cz = (a[1] + c[1]) / 2, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, vx = -uz, vz = ux, ry = Math.atan2(-uz, ux), at = (u, v) => [cx + ux * u + vx * v, cz + uz * u + vz * v]; courts.push({ kind, x: cx, z: cz, L, W });
    const bx = (w, h, dd, col, u, y, v, rx = 0) => { const [x, z] = at(u, v); const q = new T.BoxGeometry(w, h, dd); rx && q.rotateX(rx); K.add(q, col, x, y, z, 0, ry); };
    if (kind == 'athletics') {
      places.stadium = { x: cx, z: cz, L, W, ry, ux, uz };
      for (let i = 0; i < 9; i++) bx(L * .52, .45 + i * .42, .85, i % 2 ? 0xd8d2c4 : 0xcfc8b8, 0, (.45 + i * .42) / 2, -(W / 2 + 4 + i * .85)); for (let i = 0; i < 9; i++) for (let q = -26; q <= 26; q++) if (rnd(i, q) > .08) bx(.62, .32, .4, rnd(q >> 3, 2) > .5 ? 0x2b67a8 : 0xe9b93c, q * L * .52 / 54, .62 + i * .42, -(W / 2 + 4.1 + i * .85));
      bx(L * .54, .22, 11, 0xf1efe8, 0, 8.4, -(W / 2 + 8), .09); for (let q = -3; q <= 3; q++) bx(.35, 8.6, .35, 0x8c9296, q * L * .085, 4.3, -(W / 2 + 12.6)); bx(L * .5, 3.2, 4, 0xd9d0c0, 0, 1.6, -(W / 2 + 14)); const [ox, oz] = at(0, -(W / 2 + 9)); for (let i = 0; i < 9; i++) { const [sx, sz] = at(0, -(W / 2 + 4 + i * .85)); addObst(sx, sz, L * .26, .43, ry, .45 + i * .42); }
      for (const [u, v] of [[-.42, -.62], [.42, -.62], [-.42, .62], [.42, .62]]) { bx(.5, 24, .5, 0x9aa0a4, u * L, 12, v * W); bx(4.4, 2.4, .4, 0x50565a, u * L, 24.6, v * W); for (let q = 0; q < 8; q++) bx(.8, .8, .1, 0xffffff, u * L - 1.65 + (q % 4) * 1.1, 24 + (q >> 2) * 1.1, v * W - Math.sign(v) * .28); }
      for (const s of [-1, 1]) goal(bx, s * L * .285, 7.3, 2.44, s);
    } else if (kind == 'soccer') { for (const s of [-1, 1]) goal(bx, s * L * .47, Math.min(5, W * .3), 2.1, s); fence(bx, L, W, 4); }
    else if (/basket|handball/.test(kind)) { for (const s of [-1, 1]) { bx(.14, 3.4, .14, 0x4c5256, s * L * .46, 1.7, 0); bx(.06, 1.05, 1.8, 0xf2f2ee, s * L * .415, 3.3, 0); bx(1.1, .1, .1, 0x4c5256, s * L * .44, 3.2, 0); const [x, z] = at(s * L * .4, 0); K.add(new T.TorusGeometry(.23, .02, 5, 16).rotateX(Math.PI / 2), 0xe0592a, x, 3.05, z); } }
    else if (/tennis/.test(kind)) { bx(.04, .95, W * .8, 0xe8e8e8, 0, .5, 0); fence(bx, L, W, 3.2); }
    else if (/hockey/.test(kind)) { for (const s of [-1, 1]) { bx(L, 1.1, .1, 0xf4f4f0, 0, .55, s * W / 2); bx(.1, 1.1, W, 0xf4f4f0, s * L / 2, .55, 0); goal(bx, s * L * .43, 1.8, 1.2, s); } }
    else if (/skat/.test(kind) && W > 14) { places.skate = { x: cx, z: cz }; for (let i = 0; i < 9; i++) { const u = (rnd(i, 1) - .5) * L * .8, v = (rnd(i, 2) - .5) * W * .7, h = .6 + rnd(i, 3) * 1.1; const g = new T.CylinderGeometry(h * 1.9, h * 1.9, 3.5, 3, 1).rotateZ(Math.PI / 2); g.scale(1, .55, 1); const [x, z] = at(u, v); K.add(g, 0xa9a8a3, x, .1, z, 0, rnd(i, 4) * 3); } }
  }
  const m = new T.Mesh(K.done(), pm); m.castShadow = m.receiveShadow = true; scene.add(m); places.courts = courts;
}
const goal = (bx, u, w, h, s) => { for (const v of [-w / 2, w / 2]) bx(.1, h, .1, 0xffffff, u, h / 2, v); bx(.1, .1, w + .1, 0xffffff, u, h, 0); bx(.02, h, w, 0xb9c0c2, u + s * .9, h / 2 - .1, 0); };
const fence = (bx, L, W, h) => { for (let u = -L / 2; u <= L / 2 + .1; u += L / Math.round(L / 4)) for (const s of [-1, 1]) bx(.07, h, .07, 0x5b7a5e, u, h / 2, s * W / 2); for (let v = -W / 2; v <= W / 2 + .1; v += W / Math.round(W / 4)) for (const s of [-1, 1]) bx(.07, h, .07, 0x5b7a5e, s * L / 2, h / 2, v); for (const y of [.1, h / 2, h]) for (const s of [-1, 1]) { bx(L, .05, .05, 0x5b7a5e, 0, y, s * W / 2); bx(.05, .05, W, 0x5b7a5e, s * L / 2, y, 0); } };
// ---------- street furniture
export const lampGlow = { value: 0 };
export function buildProps(P, layer) {
  const pm = mat({ vertexColors: true }, { key: 'kit' }), lampM = mat({ vertexColors: true }, { key: 'lamp', vh: 'attribute float aBody;varying float vL;', vert: 'vL=aBody;', fh: 'varying float vL;', emi: 'totalEmissiveRadiance+=vL*uNight*vec3(4.,2.9,1.6);' });
  const lamp = new Kit().cyl(.05, .09, 6.2, 7, 0x6d7478, 0, 3.1, 0).box(.07, .07, 1.3, 0x6d7478, 0, 6.15, .6).box(.24, .09, .6, 0x5c6266, 0, 6.17, 1.2).box(.18, .03, .5, 0xffffff, 0, 6.11, 1.2, 0, 0, 0, 1).done();
  const L = P.lamps.map(([x, z, a]) => ({ x, z, ry: Math.atan2(Math.cos(a), Math.sin(a)) })); scene.add(cells(lamp, lampM, L, 320));
  const pool = new T.InstancedMesh(new T.PlaneGeometry(24, 24).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec2 v;varying float d;void main(){v=uv-.5;vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 v;varying float d;uniform float uNight;void main(){float a=max(0.,1.-length(v)*2.);gl_FragColor=vec4(vec3(1.,.66,.32)*a*a*1.1*uNight*(1.-smoothstep(900.,2600.,d)),1.);}' }), L.length);
  const m = new T.Matrix4(); L.forEach((o, i) => pool.setMatrixAt(i, m.makeTranslation(o.x + Math.sin(o.ry) * 1.2, .03, o.z + Math.cos(o.ry) * 1.2))); pool.renderOrder = 2; pool.frustumCulled = false; scene.add(pool);
  const f = (l, r = 0) => (l || []).map(([x, z]) => ({ x, z, ry: rnd(x, z) * 6.28 * r }));
  scene.add(inst(new Kit().box(1.7, .06, .16, 0x8a5a34, 0, .45, -.18).box(1.7, .06, .16, 0x8a5a34, 0, .45, 0).box(1.7, .06, .16, 0x8a5a34, 0, .45, .18).box(1.7, .14, .05, 0x8a5a34, 0, .68, -.3).box(1.7, .14, .05, 0x8a5a34, 0, .88, -.33).box(.06, .9, .06, 0x33383b, -.7, .45, -.29).box(.06, .9, .06, 0x33383b, .7, .45, -.29).box(.06, .45, .4, 0x33383b, -.7, .22, 0).box(.06, .45, .4, 0x33383b, .7, .22, 0).done(), pm, f(P.bench, 1)));
  scene.add(inst(new Kit().cyl(.24, .2, .8, 12, 0x3d6b4a, 0, .45, 0).cyl(.26, .26, .08, 12, 0x2b4a34, 0, .87, 0).done(), pm, f(P.waste_basket)));
  scene.add(inst(new Kit().box(1.3, 1.25, 1, 0x2d6fb0, 0, .72, 0).box(1.36, .1, 1.06, 0x235887, 0, 1.38, 0).box(.3, .16, .02, 0xffffff, 0, 1, .51).done(), pm, f(P.recycling, 1)));
  scene.add(inst(new Kit().box(3.6, .1, 1.5, 0x3f474c, 0, 2.5, 0).box(3.5, 1.9, .04, 0x9db7bd, 0, 1.35, -.68).box(.07, 2.5, .07, 0x3f474c, -1.7, 1.25, -.68).box(.07, 2.5, .07, 0x3f474c, 1.7, 1.25, -.68).box(2.4, .08, .4, 0x9a6a3e, 0, .48, -.42).box(.06, 1.9, 1.2, 0xe7dccb, 1.72, 1.3, 0).box(.5, .5, .04, 0xf4d13a, -2.3, 2.5, 0).box(.06, 2.7, .06, 0x777777, -2.3, 1.35, 0).done(), pm, f(P.bus_stop, 0)));
  scene.add(inst(new Kit().cyl(.06, .08, 3.2, 8, 0x3a3f42, 0, 1.6, 0).box(.3, .85, .24, 0x1d2022, 0, 3.4, 0).sph(.09, 0xd22b20, 0, 3.67, .12, 8).sph(.09, 0xd99a1c, 0, 3.4, .12, 8).sph(.09, 0x2aa84a, 0, 3.13, .12, 8).done(), pm, f(P.traffic_signals, 1)));
  // playground kits with a shade sail over each
  const pl = layer.play, c = []; if (pl) { const seen = []; for (let i = 0; i < pl.i.length; i += 3) { const x = (pl.v[pl.i[i] * 2] + pl.v[pl.i[i + 1] * 2] + pl.v[pl.i[i + 2] * 2]) / 3, z = (pl.v[pl.i[i] * 2 + 1] + pl.v[pl.i[i + 1] * 2 + 1] + pl.v[pl.i[i + 2] * 2 + 1]) / 3; if (seen.every(q => Math.hypot(q[0] - x, q[1] - z) > 11)) { seen.push([x, z]); c.push({ x, z, ry: rnd(x, z) * 6 }); } } }
  const sail = new T.BufferGeometry(); sail.setAttribute('position', new T.Float32BufferAttribute([-5, 4.6, -4, 5, 3.6, -4, 0, 3.7, 0, 5, 3.6, -4, 5, 4.7, 4, 0, 3.7, 0, 5, 4.7, 4, -5, 3.6, 4, 0, 3.7, 0, -5, 3.6, 4, -5, 4.6, -4, 0, 3.7, 0], 3)); sail.computeVertexNormals();
  const kit = new Kit().box(1.6, .12, 1.6, 0xd99b2b, 0, 1.4, 0); for (const [x, z] of [[-.75, -.75], [.75, -.75], [-.75, .75], [.75, .75]]) kit.cyl(.06, .06, 2.7, 6, 0x2f6ea5, x, 1.35, z); for (const [x, z] of [[-5, -4], [5, -4], [5, 4], [-5, 4]]) kit.cyl(.08, .08, 4.7, 6, 0xd8d8d4, x, 2.35, z);
  kit.add(new T.ConeGeometry(1.35, .8, 4).rotateY(.785), 0xc9402e, 0, 3.05, 0).box(.6, .05, 2.6, 0xe34b3b, 0, .75, 1.95, .56).box(.05, .2, 2.6, 0xf2c13a, -.32, .85, 1.95, .56).box(.05, .2, 2.6, 0xf2c13a, .32, .85, 1.95, .56).box(2.6, .08, .08, 0x3a9b57, 3, 2.1, -1.5); for (const x of [1.8, 4.2]) kit.box(.08, 2.2, .08, 0x3a9b57, x, 1.05, -1.5); for (const x of [2.4, 3.5]) kit.box(.5, .05, .22, 0x222222, x, .5, -1.5).box(.02, 1.6, .02, 0x999999, x - .22, 1.3, -1.5).box(.02, 1.6, .02, 0x999999, x + .22, 1.3, -1.5);
  scene.add(inst(kit.done(), pm, c)); const sm = mat({ side: T.DoubleSide }, { key: 'sail' }); scene.add(inst(sail, sm, c.map((o, i) => ({ ...o, c: [0xe8d9b0, 0x3f8fc4, 0xe07b39, 0x6aa84f][i % 4] })))); places.playgrounds = c;
}
/** Name boards on well-known buildings */
export function buildSigns(names) {
  const want = { 'סינמה סיטי ראשון לציון': ['CINEMA CITY', '#d8232a', 7], 'G סיטי': ['G CITY', '#1b1b1b', 5], 'קניון הבאר': ['קניון הבאר', '#1c5fa8', 4], 'קניון קרדו': ['קרדו', '#8a3b1e', 3.4], 'מרכז קהילה נאות שקמה': ['מרכז קהילה נאות שקמה', '#2d6b3f', 2.6] };
  for (const [n, x, z] of names) {
    places[n] = { x, z }; const w = want[n]; if (!w) continue; const b = B.find(b => b.det && Math.hypot(b.x - x, b.z - z) < 40 && inside(b.p, x, z)) || B.filter(b => b.det).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0];
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const g = c.getContext('2d'); g.fillStyle = w[1]; g.fillRect(0, 0, 1024, 160); g.fillStyle = '#fff'; g.font = '800 108px "Assistant",Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(w[0], 512, 86, 960); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    const e = []; for (let i = 0, k = b.p.length / 2; i < k; i++) { const j = (i + 1) % k; e.push([Math.hypot(b.p[j * 2] - b.p[i * 2], b.p[j * 2 + 1] - b.p[i * 2 + 1]), i, j]); } e.sort((a, b) => b[0] - a[0]);
    for (const [L, i, j] of e.slice(0, 2)) { const wd = Math.min(L * .8, w[2] * 6.4), dx = (b.p[j * 2] - b.p[i * 2]) / L, dz = (b.p[j * 2 + 1] - b.p[i * 2 + 1]) / L, m = new T.Mesh(new T.BoxGeometry(wd, wd / 6.4, .3), mat({ map: t }, { key: 'sign', emi: 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*1.1;' })); m.position.set((b.p[i * 2] + b.p[j * 2]) / 2 - dz * .2, b.h - wd / 12.8 - .3, (b.p[i * 2 + 1] + b.p[j * 2 + 1]) / 2 + dx * .2); m.rotation.y = Math.atan2(-dz, dx); m.castShadow = true; scene.add(m); }
  }
}
