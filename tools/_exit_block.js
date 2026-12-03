/* ===== v2.5.3：駅の出口（改札コンコースから地上へ下りる階段・駅前広場）=====
   ご意見箱の要望：改札を出た先にある「出口の階段」を実際に歩いて地上へ降りたり、
   地上から階段を登って改札階・ホームへ戻ったりできるようにする。
   地上駅（コンコース高さ 約7.4m）・高架駅（同 13〜17m）・地下駅（同 マイナス7m前後）で
   高さがまったく違うため、段数と折り返し回数は駅ごとに自動で決める。
   歩行は階段の中心線をたどる1本の道（exitPath）として扱い、足元の高さを補間するので、
   途中で落ちたり壁に引っかかったりしない。 */
const EXIT_RISER=0.185, EXIT_TREAD=0.30;
function exitPathGeom(st){
  if(st&&st.__exG)return st.__exG;
  const C=concourseGeom(st),B=(st.concY!=null?st.concY:CONC_Y);
  const doorS=C.sc+20.4,wallO=C.o1;
  const rise=Math.abs(B);
  const nF=Math.max(2,2*Math.ceil(rise/8.4));           /* 2段または4段の折り返し */
  const fr=rise/nF,run=fr*(EXIT_TREAD/EXIT_RISER);
  const colA=doorS-0.85,colB=doorS+0.85;
  const oTop=wallO-2.0,oFar=oTop-run;
  const raw=[],flights=[],landings=[];
  const add=(s,o,y)=>raw.push([s,o,y]);
  add(doorS,wallO+0.95,B);                              /* コンコース側の入口 */
  add(doorS,wallO-0.15,B);                              /* 扉の位置 */
  add(colA,wallO-0.9,B);                                /* 上の踊り場 */
  add(colA,oTop,B);
  let y=B;
  for(let f=0;f<nF;f++){
    const col=(f%2===0)?colA:colB;
    const oA=(f%2===0)?oTop:oFar,oB=(f%2===0)?oFar:oTop;
    flights.push({col,oA,oB,yA:y,yB:y-fr});
    add(col,oB,y-fr);
    y-=fr;
    if(f<nF-1){
      const atFar=(f%2===0),cy=atFar?oFar:oTop;
      landings.push({o:cy,y:y,atFar});
      for(let k=1;k<=12;k++){
        const th=(atFar?Math.PI:0)+Math.PI*k/12;
        add(doorS+0.85*Math.cos(th),cy+0.85*Math.sin(th),y);
      }
    }
  }
  add(doorS+1.85,oTop,0);                               /* 地上の出口扉 */
  add(doorS+2.8,oTop,0);                                /* 駅前広場へ */
  /* 0.25mおきに均して、道に沿った距離（u）で位置と高さを引けるようにする */
  const ss=[],oo=[],yy=[],cum=[0];
  let ps=raw[0][0],po=raw[0][1],py=raw[0][2];
  ss.push(ps);oo.push(po);yy.push(py);
  for(let i=1;i<raw.length;i++){
    const s2=raw[i][0],o2=raw[i][1],y2=raw[i][2];
    const d=Math.hypot(s2-ps,o2-po),n=Math.max(1,Math.ceil(d/0.25));
    for(let k=1;k<=n;k++){
      const tt=k/n;
      ss.push(ps+(s2-ps)*tt);oo.push(po+(o2-po)*tt);yy.push(py+(y2-py)*tt);
      cum.push(cum[cum.length-1]+d/n);
    }
    ps=s2;po=o2;py=y2;
  }
  const G={ss,oo,yy,cum,total:cum[cum.length-1],B,C,doorS,wallO,oTop,oFar,colA,colB,nF,fr,run,rise,flights,landings,
    top:{s:doorS,o:wallO+0.95},
    doorBottom:{s:doorS+1.85,o:oTop},
    plaza:{s0:doorS+2.05,s1:doorS+9.2,o0:wallO-0.9,o1:wallO-10.2}};
  st.__exG=G;return G;
}
function exitPathAt(G,u){
  u=clamp(u,0,G.total);
  let lo=0,hi=G.cum.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(G.cum[mid]<=u)lo=mid;else hi=mid;}
  const seg=(G.cum[hi]-G.cum[lo])||1,t=(u-G.cum[lo])/seg;
  const s=G.ss[lo]+(G.ss[hi]-G.ss[lo])*t,o=G.oo[lo]+(G.oo[hi]-G.oo[lo])*t,y=G.yy[lo]+(G.yy[hi]-G.yy[lo])*t;
  let ts=G.ss[hi]-G.ss[lo],to=G.oo[hi]-G.oo[lo];
  const m=Math.hypot(ts,to)||1;ts/=m;to/=m;
  return {s,o,y,ts,to};
}
function exitSignTex(st){
  if(st.__exSign)return st.__exSign;
  st.__exSign=canvasTex(512,192,(x,w,h)=>{
    x.fillStyle='#f7f6f1';x.fillRect(0,0,w,h);
    x.fillStyle='#12365e';x.fillRect(0,0,w,62);x.fillStyle='#14935f';x.fillRect(0,58,w,4);
    x.fillStyle='#ffffff';x.font='700 38px '+FONT;x.textAlign='left';x.textBaseline='middle';
    x.fillText(st.name+'駅',18,32);
    x.textAlign='right';x.fillStyle='#cfe2ff';x.font='700 21px '+FONT;x.fillText('出口 / Exit',w-16,32);
    x.textAlign='left';x.fillStyle='#17202b';x.font='700 25px '+FONT;x.fillText('駅前広場 / Station Square',18,105);
    x.fillStyle='#14935f';x.font='700 21px '+FONT;x.fillText('改札・ホームへは階段を上がってください',18,152);
  });
  return st.__exSign;
}
function buildStationExit(c,st){
  const G=exitPathGeom(st),B=G.B,doorS=G.doorS,wallO=G.wallO;
  const mWall=cmat(c,lam(0xe6e2d8)),mFloor=cmat(c,lam(0xbdb7a8)),mStep=cmat(c,lam(0xc9ccc9)),
    mDark=cmat(c,lam(0x39414d)),mCeil=cmat(c,new THREE.MeshBasicMaterial({color:0xe8ecf1})),
    mPave=cmat(c,lam(0xa8a49a)),mFence=cmat(c,lam(0x93a58c)),mSign=cmat(c,new THREE.MeshBasicMaterial({map:exitSignTex(st)}));
  const put=(w,h,d,mat,s,o,y,ry)=>{const m=new THREE.Mesh(boxGeo(w,h,d),mat);m.position.copy(offsG(s,o,y));m.rotation.y=ry!=null?ry:-P(s)[2];addTo(c,m);return m;};
  const pl=(w,h,mat,s,o,y,ry)=>{const m=new THREE.Mesh(UNIT_PLANE,mat);m.scale.set(w,h,1);m.position.copy(offsG(s,o,y));m.rotation.y=ry;addTo(c,m);return m;};
  const S0=doorS-1.8,S1=doorS+1.8,Owall=wallO-0.35,Ofar=G.oFar-1.05;
  const yBot=Math.min(0,B)-0.7,yTop=B+3.2,doorO=G.oTop;
  const lenO=Math.abs(Owall-Ofar);
  /* 階段塔の側壁・奥壁・屋根（w=奥行き方向o、d=線路方向s） */
  put(lenO,yTop-yBot,0.26,mWall,S0,(Owall+Ofar)/2,(yBot+yTop)/2);                             /* -s側の壁 */
  put(0.26,yTop-yBot,S1-S0+0.26,mWall,doorS,Ofar,(yBot+yTop)/2);                              /* 奥の壁 */
  put(lenO+0.4,0.3,S1-S0+0.5,mCeil,doorS,(Owall+Ofar)/2,yTop);                                /* 屋根 */
  /* +s側の壁（地上の出口の開口をあける） */
  {const seg=(a,b)=>{if(Math.abs(b-a)<0.06)return;put(Math.abs(b-a),yTop-yBot,0.26,mWall,S1,(a+b)/2,(yBot+yTop)/2);};
    seg(Ofar,doorO-0.9);seg(doorO+0.9,Owall);
    put(1.8,yTop-2.3,0.26,mWall,S1,doorO,(2.3+yTop)/2);}                                       /* 開口の上の壁 */
  /* 上の踊り場（コンコースの床から階段塔へ） */
  put(2.0,0.3,3.4,mFloor,doorS,wallO-1.05,B-0.15);
  /* 各踊り場（折り返し）の床 */
  for(const L of G.landings)put(1.95,0.3,1.95,mFloor,doorS,L.o+(L.atFar?-0.5:0.5),L.y-0.15);
  /* 階段（踏面・蹴込み・手すり） */
  for(const f of G.flights){
    const dirS=Math.sign(f.oB-f.oA)||1,len=Math.abs(f.oB-f.oA);
    const n=Math.max(3,Math.round(Math.abs(f.yA-f.yB)/EXIT_RISER)),rise=(f.yA-f.yB)/n,tread=len/n;
    for(let i=0;i<n;i++){
      const o=f.oA+dirS*((i+0.5)*tread),yTopStep=f.yA-rise*(i+1);
      put(tread+0.03,0.2,1.5,mStep,f.col,o,yTopStep-0.1);
    }
    const tilt=(dirS>0?-1:1)*Math.atan2(Math.abs(f.yA-f.yB),len);
    const g2=new THREE.Group();g2.position.copy(offsG(f.col,(f.oA+f.oB)/2,(f.yA+f.yB)/2-0.2));g2.rotation.y=-P(f.col)[2];
    const slab=new THREE.Mesh(boxGeo(len,0.22,1.52),mStep);slab.rotation.z=tilt;g2.add(slab);addTo(c,g2);
    for(const sgn of [-1,1]){
      const g3=new THREE.Group();g3.position.copy(offsG(f.col+sgn*0.78,(f.oA+f.oB)/2,(f.yA+f.yB)/2+0.95));g3.rotation.y=-P(f.col)[2];
      const rail=new THREE.Mesh(boxGeo(len,0.06,0.06),mDark);rail.rotation.z=tilt;g3.add(rail);addTo(c,g3);
      for(let i=0;i<=Math.floor(len/1.6);i++){
        const oo2=f.oA+dirS*Math.min(len,i*1.6),yy2=f.yA-rise*(Math.min(len,i*1.6)/tread);
        const p2=new THREE.Mesh(boxGeo(0.05,0.95,0.05),mDark);p2.position.copy(offsG(f.col+sgn*0.78,oo2,yy2+0.48));addTo(c,p2);
      }
    }
  }
  /* 地上の出口扉の枠と看板 */
  {pl(1.9,0.55,mSign,S1+0.16,doorO,3.0,faceSide(S1,1));                                         /* 壁面の出口看板 */
    put(0.12,2.4,0.12,mDark,S1+0.02,doorO-0.95,1.2);put(0.12,2.4,0.12,mDark,S1+0.02,doorO+0.95,1.2);
    put(1.9,0.14,0.2,mDark,S1+0.02,doorO,2.42);}
  /* 駅前広場（地上） */
  {const PL=G.plaza,pcs=(PL.s0+PL.s1)/2,pco=(PL.o0+PL.o1)/2,pw=PL.s1-PL.s0,pd=PL.o0-PL.o1;
    put(pd,0.24,pw,mPave,pcs,pco,0.02);                                                         /* 敷石 */
    put(pd,1.05,0.22,mFence,PL.s1,pco,0.52);                                                    /* +s側の柵 */
    put(0.22,1.05,pd,mFence,pcs,PL.o1,0.52);                                                    /* 奥の柵 */
    put(0.22,1.05,pd,mFence,pcs,PL.o0,0.52);                                                    /* 駅側の柵 */
    /* 駅名と出口の案内板 */
    const sgS=PL.s1-1.7,sgO=PL.o0-1.5;
    put(0.12,2.4,0.12,mDark,sgS-0.9,sgO,1.2);put(0.12,2.4,0.12,mDark,sgS+0.9,sgO,1.2);
    pl(3.0,1.12,mSign,sgS,sgO,2.0,faceSide(sgS,-1));
    /* 街灯・ベンチ */
    put(0.14,3.6,0.14,mDark,PL.s0+0.8,PL.o1+1.0,1.8);
    put(0.7,0.16,0.34,mDark,PL.s0+0.55,PL.o1+1.0,3.62);
    put(1.8,0.42,0.5,cmat(c,lam(0x8a6a45)),pcs-1.2,PL.o1+1.2,0.45);
    put(0.1,0.42,0.5,mDark,pcs-0.35,PL.o1+1.2,0.62);
  }
}
