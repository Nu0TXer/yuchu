/* Shared camera, lighting and CPU rasterizer. glTF uses +Y up, +Z toward the gate.
 * A perspective vertex stores reciprocal camera depth. Clip before division so
 * crossing the near plane never folds a wall into the opposite half of the sky. */
const ModelViewer=(()=>{
  'use strict'
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const clamp=(a,l,h)=>Math.min(h,Math.max(l,a))
  const rgb=t=>t.match(/../g).map(v=>parseInt(v,16))
  const NEAR=.05, EMPTY=-1000
  const themes=[
    {name:'清晨',a:-1.21,e:.395,top:'f9f3df',bot:'a6cad9',sky:'8abbd6',horizon:'fbe5c1',sun:[1.09,.979,.82],shade:[.62,.735,.814],tint:[9,10,17],haze:.95},
    {name:'晴日',a:-.735,e:.948,top:'f1f6f1',bot:'b8d3dc',sky:'84c1e5',horizon:'edf5f2',sun:[1.017,.986,.93],shade:[.705,.778,.829],tint:[7,9,11],haze:.54},
    {name:'日落',a:1.135,e:.279,top:'ffdfb3',bot:'a0aeb9',sky:'8c9fbc',horizon:'ffc791',sun:[1.18,.825,.54],shade:[.54,.49,.616],tint:[25,13,22],haze:1.18},
    {name:'入夜',a:-.28,e:.78,top:'244264',bot:'091c34',sky:'0b1c39',horizon:'335672',sun:[.335,.46,.645],shade:[.15,.22,.335],tint:[5,9,18],haze:.42}
  ]
  const scenes=typeof CampusViews!=='undefined'?CampusViews:require('../views.json')
  const tags=scenes.slice(1,7).map((v,i)=>[i+1,...v.tag])
  function basis(a,e){
    const s=Math.sin(a),c=Math.cos(a),u=Math.sin(e),v=Math.cos(e)
    return [[c,0,-s],[s*u,-v,c*u],[s*v,u,c*v]]
  }
  // rect = [left,top,width,height] in device pixels, the area between controls.
  function cam(o,w,h,small=false,clean=false,rect=null){
    const [l,u,W,H]=rect||[0,0,w,h]
    const d=o.projection==='perspective'?o.d:0,b=basis(o.a,o.e),t=[o.x,o.y,o.z]
    if(o.foot&&d){
      // The HUD is an overlay, never a shift in the direction of travel.
      // Limit distortion on wide screens and retain a useful horizontal
      // field of view (about 58 degrees) when holding a phone upright.
      const k=Math.min(Math.sqrt(w*h),w*1.22)/o.w
      return {foot:true,b,cx:w/2,cy:h/2,k,d,t,eye:t.map((v,i)=>v+d*b[2][i])}
    }
    const k=Math.min(W/o.w,H/o.h)*(clean?1:small?.975:.968)
    return {b,cx:l+W/2,cy:u+H/2,k,d,t,eye:t.map((v,i)=>v+d*b[2][i])}
  }
  function pt(c,p){
    const z=dot(c.b[2],p),depth=dot(c.b[2],c.eye)-z,k=c.d?c.k*c.d/depth:c.k
    if(c.d&&depth<NEAR)return [NaN,NaN,depth]
    return [c.cx+k*(dot(c.b[0],p)-dot(c.b[0],c.t)),c.cy+k*(dot(c.b[1],p)-dot(c.b[1],c.t)),c.d?1/depth:z]
  }
  function model(buffer){
    const ds=new DataView(buffer),len=ds.getUint32(12,true)
    if(ds.getUint32(0,true)!==0x46546c67||ds.getUint32(4,true)!==2||ds.getUint32(8,true)!==buffer.byteLength)throw Error('GLB header')
    const data=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,len))),off=28+len
    const parts=data.meshes.flatMap(m=>m.primitives.map(p=>({p,name:m.name||'',material:data.materials?.[p.material]?.name||''})))
    const size=parts.reduce((n,{p})=>n+data.accessors[p.attributes.POSITION].count,0)
    const p=new Float32Array(3*size),nm=new Float32Array(size),col=new Uint8ClampedArray(size),part=new Uint16Array(size/3),light=new Uint8Array(size/3)
    const toSRGB=x=>x<.003131?x*12.92:1.055*Math.pow(x,1/2.4)-.055
    const srgb=Uint8Array.from({length:256},(_,i)=>Math.round(255*toSRGB(i/255)))
    const surface=new Uint8Array(size/3)
    let cnt=0,span=0,campusSize=size
    const platform=data.meshes.find(m=>/street island|chamfered base/i.test(m.name))||data.meshes[0]
    const {min:low,max:high}=data.accessors[platform.primitives[0].attributes.POSITION]
    const island=[(high[0]+low[0])/2,(high[2]+low[2])/2,(high[0]-low[0])/2,(high[2]-low[2])/2]
    parts.forEach(({p:prim,name,material},idx)=>{
      if(name.startsWith('District - '))campusSize=Math.min(campusSize,cnt)
      else if(cnt>campusSize)throw Error('District must be the last batch')
      let f=prim.attributes
      const read=(k,C)=>{
        const a=data.accessors[k],v=data.bufferViews[a.bufferView]
        return new C(buffer,off+(v.byteOffset||0)+(a.byteOffset||0),a.count*(C===Float32Array?3:4))
      }
      if(prim.indices!==undefined||data.accessors[f.POSITION].componentType!==5126||data.accessors[f.COLOR_0].componentType!==5121||!data.accessors[f.COLOR_0].normalized)throw Error('Expected packed RGBA8 triangle lists')
      let v=read(f.POSITION,Float32Array),colors=read(f.COLOR_0,Uint8Array)
      p.set(v,cnt*3)
      const glass=/window|glazing|窗玻璃/i.test(name+' '+material)
      const metal=/metal|bronze|silver/i.test(name+' '+material)
      const sign=/lettering|inscription/i.test(name),gate=/Gate - Yuhuai lettering/i.test(name)
      const lamp=/lamp|lights and furniture|灯具/i.test(name+' '+material)
      for(let i=0;i<v.length;i+=9){
        let j=i/3+cnt
        const x=v[i+3]-v[i],y=v[i+4]-v[i+1],z=v[i+5]-v[i+2]
        const x1=v[i+6]-v[i],y1=v[i+7]-v[i+1],z1=v[i+8]-v[i+2]
        let a=y*z1-y1*z,b=z*x1-z1*x,c=x*y1-x1*y,div=Math.sqrt(a*a+b*b+c*c)||1
        nm[j]=a/div;nm[j+1]=b/div;nm[j+2]=c/div;part[j/3]=idx
        for(let k=0;k<3;k++)col[j+k]=srgb[colors[4*(i/3)+k]]
        const redSign=sign&&col[j]>col[j+1]*1.28&&col[j]>80
        surface[j/3]=redSign?(gate&&v[i+1]>5.9?4:3):glass?1:metal?2:0
        // A whole pane receives one constant lamp colour, including its second
        // triangle. Only dedicated glazing and lamp surfaces can emit at night.
        if(glass&&Math.abs(nm[j+1])<.15){
          const px=Math.round((Math.min(v[i],v[i+3],v[i+6])+Math.max(v[i],v[i+3],v[i+6]))*.75)
          const py=Math.round((Math.min(v[i+1],v[i+4],v[i+7])+Math.max(v[i+1],v[i+4],v[i+7]))*.5)
          const pz=Math.round((Math.min(v[i+2],v[i+5],v[i+8])+Math.max(v[i+2],v[i+5],v[i+8]))*.75)
          const hash=Math.abs(Math.imul(px,73856093)^Math.imul(py,19349663)^Math.imul(pz,83492791))
          if(hash%13<7)light[j/3]=128+hash%116
        }
        if(lamp&&col[j]>230&&col[j+1]>194&&col[j+2]<188)light[j/3]=255
      }
      for(let i=0;i<v.length;i+=3)span=Math.max(span,v[i]*v[i]+(v[i+1]-6)**2+v[i+2]*v[i+2])
      cnt+=v.length/3
    })
    return {p,nm,col,part,light,surface,island,size,campusSize,visibleSize:size,
      get showDistrict(){return this.visibleSize===size},
      set showDistrict(on){
        const limit=on?size:campusSize
        if(this.visibleSize!==limit){this.visibleSize=limit;this.cache=null}
      },names:parts.map(i=>i.name),diameter:2.03*Math.sqrt(span)+3,bounds:new Float32Array(p.length)}
  }
  // A view-only streetscape outside the model footprint. It supplies parallax
  // and a horizon at pedestrian height. No survey or walking area is implied.
  // Only the four open margins of the board are used. Both renderers share
  // the same triangles, daylight, window lights and a separate shadow map.
  function outskirts(g){
    if(g.outskirts)return g.outskirts
    const [cx,cz,rx,rz]=g.island
    const p=[],nm=[],col=[],light=[],palette=new Map()
    let seed=1645,span=0
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
    const pick=a=>a[Math.floor(rand()*a.length)]
    function tri(a,b,c,colour,lit=0){
      const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2]
      const x=c[0]-a[0],y=c[1]-a[1],z=c[2]-a[2]
      const i=v*z-w*y,j=w*x-u*z,k=u*y-v*x,d=Math.hypot(i,j,k)
      nm.push(i/d,j/d,k/d);p.push(...a,...b,...c)
      if(!palette.has(colour))palette.set(colour,rgb(colour))
      col.push(...palette.get(colour));light.push(lit)
    }
    function quad(a,b,c,d,paint,lit){
      tri(a,b,c,paint,lit);tri(c,d,a,paint,lit)
    }
    for(const [nx,nz] of [[0,-1],[1,0],[0,1],[-1,0]]){
      const span=nz?rx:rz,edge=nz?rz:rx
      // Local u runs along each edge. v always points away from campus.
      function point(u,v,h){
        return [cx+nx*(edge+v)-nz*u,1.56+h,cz+nz*(edge+v)+nx*u]
      }
      function band(a,b,h,colour){
        quad(point(-span-a,a,h),point(span+a,a,h),
          point(span+b,b,h),point(-span-b,b,h),colour)
      }
      function facade(a,b,v,h,t,paint,lit){
        quad(point(a,v,h),point(b,v,h),point(b,v,t),point(a,v,t),paint,lit)
      }
      function box(u,v,h,w,d,y,paint){
        const l=u-w/2,r=u+w/2,f=v-d/2,b=v+d/2,t=h+y
        const ul=point(l,f,t),ur=point(r,f,t),bl=point(l,b,t),br=point(r,b,t)
        facade(l,r,f,h,t,paint);facade(l,r,b,h,t,paint)
        quad(point(l,f,h),ul,bl,point(l,b,h),paint)
        quad(point(r,f,h),ur,br,point(r,b,h),paint)
        quad(ul,ur,br,bl,paint)
      }
      // A mitred loop avoids a break when looking diagonally past a corner.
      band(-2,1.77,0,'a1b965')
      band(1.77,1.94,0,'c9c6b8')
      facade(-span-1.94,span+1.94,1.94,-.09,0,'bab9af')
      band(1.94,10.3,-.09,'7c8b91')
      band(2.33,2.41,-.08,'e8e7d5')
      band(9.83,9.91,-.08,'e8e7d5')
      band(10.3,10.53,0,'cdc9be')
      facade(-span-10.3,span+10.3,10.3,-.09,0,'bab9af')
      band(10.53,105,0,'c6bfaf')
      for(let x=-span-5;x<span+5;x+=4.5)
        quad(point(x,6.1,-.08),point(x+2,6.1,-.08),point(x+2,6.21,-.08),point(x,6.21,-.08),'e4d8b5')
      // Irregular low-poly crowns, with the tree base on the raised verge.
      function tree(u,v,h){
        box(u,v,0,.19,.19,h*.7,'756353')
        const colour=pick(['618955','527d53','698756','4b8061','48745c'])
        const cap=point(u,v,h),base=point(u,v,.48*h),a=[],b=[]
        for(let n=0;n<6;n++){
          const t=n*Math.PI/3,r=h*(.24+rand()*.1)
          const x=r*Math.cos(t),z=r*Math.sin(t)
          a.push(point(u+x,v+z,h*(.61+rand()*.09)))
          b.push(point(u+.65*x-.28*z,v+.65*z+.28*x,h*(.84+rand()*.09)))
        }
        for(let i=0;i<6;i++){
          const j=(i+1)%6
          tri(base,a[j],a[i],colour);quad(a[i],a[j],b[j],b[i],colour)
          tri(cap,b[i],b[j],colour)
        }
      }
      for(let u=-span+2;u<span;u+=6+rand()*2){
        tree(u,1,3.6+rand()*1.5)
        if(rand()<.48)box(u+1.6,1,0,2.9,.8,.36,'699052')
      }
      for(let u=-span-8;u<span+9;u+=4.5+rand()*1.6)tree(u,11.7,4.3+rand()*2.4)
      for(let u=-span;u<span;u+=23){
        box(u,11,0,.12,.12,4.8,'76878a')
        box(u,10.42,4.72,.12,1.28,.13,'879a99')
        facade(u-.17,u+.17,9.76,4.62,4.8,'fff1ca',255)
      }
      // Keep cars along the far curb so they do not obscure the street.
      for(const [i,u] of [-span*.72,-span*.61,-span*.15,span*.44,span*.53].entries()){
        const v=9.05,paint=['8f5347','d1d2c9','49626e','d9d7c7','747b7d'][i]
        box(u,v,.045,2.85,1.15,.48,paint)
        for(const side of [-1,1]){
          const a=point(u-1,v+side*.52,.52),b=point(u+1.14,v+side*.52,.52)
          const c=point(u+.83,v+side*.46,.89),d=point(u-.62,v+side*.46,.89)
          quad(a,b,c,d,'435865')
          quad(a,d,point(u-.62,v,.89),point(u-1,v,.52),'526475')
          quad(b,c,point(u+.83,v,.89),point(u+1.14,v,.52),'526475')
        }
        box(u+.105,v,.89,1.45,.93,.07,paint)
        for(const x of [-.91,.91]){
          const wheel=(a,r,z)=>point(u+x+r*Math.cos(a),v+z,.11+r*Math.sin(a))
          for(let n=0;n<10;n++){
            const a=n*Math.PI/5,b=a+Math.PI/5
            quad(wheel(a,.2,-.59),wheel(b,.2,-.59),wheel(b,.2,.59),wheel(a,.2,.59),'353b44')
            tri(wheel(a,.2,-.59),wheel(b,.2,-.59),wheel(0,0,-.59),'353b44')
            tri(wheel(a,.1,-.6),wheel(b,.1,-.6),wheel(0,0,-.6),'939b9f')
          }
        }
        quad(point(u+.04,v-.53,.52),point(u+.12,v-.53,.52),point(u+.12,v-.47,.89),point(u+.04,v-.47,.89),paint)
        facade(u-1.42,u-1.19,v-.58,.34,.47,'e4dec7')
        facade(u+1.27,u+1.42,v-.58,.3,.47,'b9523a')
      }
      // Staggered terraces, a few open shop bays and a second skyline.
      let left=-span-15
      while(left<span+13){
        const bays=4+Math.floor(rand()*4),w=2.3*bays,f=16+rand()*6
        const floors=4+Math.floor(rand()*5),h=2.04*floors,centre=left+w/2
        const wall=pick(['d5d0bd','cbccc5','e3dcc9','ccb2a1','ccc4b6','d5caba'])
        box(centre,f+4,0,w,8,h,wall)
        box(centre,f+4,h,w+.3,8.3,.22,'e7e4d5')
        box(centre+w*(rand()-.5)*.5,f+3,h+.22,3.2,2.5,1.26,'c4c3b9')
        for(let j=0;j<floors;j++){
          const y=2.04*j
          for(let i=0;i<bays;i++){
            const u=left+i*2.3+.32
            const lit=rand()<.36?140+Math.floor(rand()*84):0
            facade(u,u+1.65,f-.025,y+(j?.58:.05),y+1.68,pick(['6c8189','576c74','8a9a9e','748c92']),lit)
            facade(u+.86,u+.94,f-.04,y+.56,y+1.68,'d4d1be')
          }
          box(centre,f-.08,y+1.89,w,.28,.135,'e2e0d1')
        }
        if(rand()<.6)box(centre,f-.57,1.78,w+.1,1.15,.15,pick(['997560','648381','798b98']))
        left+=w+.45+rand()*2.6
      }
      for(let u=-span-29;u<span+38;u+=16+rand()*6){
        const f=49+rand()*29,h=18+Math.floor(rand()*20)
        box(u,f+6,0,15,12,h,pick(['b6c2c3','c8cec6','c9c5bd']))
        for(let y=4;y<h-1;y+=2.2)facade(u-6.7,u+6.7,f-.08,y,y+1,'889da7')
        box(u+1.76,f-.26,0,1.75,.58,h+.65,'ced0c7')
      }
    }
    for(let i=0;i<p.length;i+=3)span=Math.max(span,p[i]**2+(p[i+1]-6)**2+p[i+2]**2)
    const size=p.length/3
    return g.outskirts={distant:true,island:g.island,p:new Float32Array(p),nm:new Float32Array(nm),
      col:new Uint8ClampedArray(col),light:new Uint8Array(light),surface:new Uint8Array(size/3),
      diameter:2.03*Math.sqrt(span)+3,size,visibleSize:size,bounds:new Float32Array(p.length)}
  }
  // Sutherland–Hodgman clipping in camera space, used only for the few triangles
  // intersecting the eye plane. Projected z is affine in screen coordinates.
  function clip(v,j,c,f,scan,id){
    let out=[],a=j+6
    for(let b=j;b<j+9;b+=3){
      const az=v[a+2],bz=v[b+2]
      if((az>=NEAR)!==(bz>=NEAR)){
        const t=(NEAR-az)/(bz-az)
        out.push(c.cx+f*(v[a]+(v[b]-v[a])*t)/NEAR,c.cy+f*(v[a+1]+(v[b+1]-v[a+1])*t)/NEAR,1/NEAR)
      }
      if(bz>=NEAR)out.push(c.cx+f*v[b]/bz,c.cy+f*v[b+1]/bz,1/bz)
      a=b
    }
    for(let i=3;i+5<out.length;i+=3)scan(out[0],out[1],out[2],out[i],out[i+1],out[i+2],out[i+3],out[i+4],out[i+5],id)
  }
  // Walking puts most geometry behind or beside the eye. Bounds of contiguous
  // batches keep the original draw order, including coplanar street markings.
  // An intersecting batch still goes through the exact near-plane clipper.
  function walkRanges(g,c,w,h){
    const stride=48*9,end=g.visibleSize*3
    if(!g.walkBoxes){
      const p=g.p,boxes=g.walkBoxes=new Float32Array(Math.ceil(p.length/stride)*6)
      for(let i=0,b=0;i<p.length;i+=stride,b+=6){
        const stop=Math.min(i+stride,p.length)
        for(let axis=0;axis<3;axis++){
          let lo=Infinity,hi=-Infinity
          for(let j=i+axis;j<stop;j+=3){lo=Math.min(lo,p[j]);hi=Math.max(hi,p[j])}
          boxes[b+axis]=(hi+lo)*.5
          boxes[b+axis+3]=(hi-lo)*.5
        }
      }
    }
    const [X,Y,Z]=c.b,[ex,ey,ez]=c.eye,f=c.k*c.d
    const side=(dir,r,sign)=>dir.map((q,k)=>sign*q-Z[k]*r)
    const planes=[Z.map(x=>-x),side(X,c.cx/f,1),side(X,(w-c.cx)/f,-1),
      side(Y,c.cy/f,1),side(Y,(h-c.cy)/f,-1)]
    const ranges=[],a=g.walkBoxes
    batch:for(let s=0,i=0;s<end;s+=stride,i+=6){
      const x=a[i]-ex,y=a[i+1]-ey,z=a[i+2]-ez
      for(let j=0;j<planes.length;j++){
        const n=planes[j]
        if(x*n[0]+y*n[1]+z*n[2]+a[i+3]*Math.abs(n[0])+a[i+4]*Math.abs(n[1])+a[i+5]*Math.abs(n[2])<-.001)continue batch
      }
      const e=Math.min(end,s+stride)
      if(ranges[ranges.length-1]===s)ranges[ranges.length-1]=e
      else ranges.push(s,e)
    }
    return ranges
  }
  function depthPass(g,c,w,h,idxs,buf,fast=false){
    const v=g.bounds,X=c.b[0],Y=c.b[1],Z=c.b[2],k=c.d?1:c.k
    const xx=X[0]*k,zz=X[2]*k,yx=Y[0]*k,yy=Y[1]*k,yz=Y[2]*k,zx=Z[0],zy=Z[1],zZ=Z[2]
    const cx=(c.d?0:c.cx)-dot(c.t,X)*k,cy=(c.d?0:c.cy)-dot(c.t,Y)*k,cz=c.d?dot(c.eye,Z):0
    const p=g.p,f=c.k*c.d,end=3*g.visibleSize
    const ranges=c.foot?walkRanges(g,c,w,h):[0,end]
    for(let s=0;s<ranges.length;s+=2)for(let i=ranges[s];i<ranges[s+1];i+=3){
      let x=p[i],y=p[i+1],z=p[i+2],depth=zx*x+zy*y+zZ*z
      v[i]=cx+x*xx+z*zz;v[i+1]=cy+x*yx+y*yy+z*yz;v[i+2]=c.d?cz-depth:depth
    }
    const zbuf=buf||new Float32Array(w*h);zbuf.fill(EMPTY)
    function scan(x0,y0,z0,x1,y1,z1,x2,y2,z2,id){
      if(y0>y1){let x=x1,y=y1,z=z1;x1=x0;y1=y0;z1=z0;x0=x;y0=y;z0=z}
      if(y1>y2){let x=x1,y=y1,z=z1;x1=x2;y1=y2;z1=z2;x2=x;y2=y;z2=z}
      if(y0>y1){let x=x1,y=y1,z=z1;x1=x0;y1=y0;z1=z0;x0=x;y0=y;z0=z}
      const lo=Math.max(0,Math.ceil(y0)),hi=Math.min(h,Math.ceil(y2))
      if(lo>=hi||Math.max(x0,x1,x2)<0||Math.min(x0,x1,x2)>=w)return
      const dy=y2-y0,dx=x2-x0,dz=z2-z0,s=dx/dy,t=dz/dy
      const det=x1-x0-(y1-y0)*s
      if(Math.abs(det)<1e-7||(fast&&Math.abs(det)*dy<.22))return
      const step=((z1-z0)-(y1-y0)*t)/det
      const a=y0===y1?0:(x1-x0)/(y1-y0),b=y1===y2?0:(x2-x1)/(y2-y1)
      for(let y=lo;y<hi;y++){
        const l=x0+(y-y0)*s,r=y<y1?x0+(y-y0)*a:x1+(y-y1)*b
        const left=Math.max(Math.ceil(Math.min(l,r)),0),right=Math.min(w,Math.ceil(Math.max(l,r)))
        let z=z0+t*(y-y0)+(left-l)*step
        for(let i=left+w*y,end=right+w*y;i<end;i++,z+=step)if(z>zbuf[i]){zbuf[i]=z;if(idxs)idxs[i]=id}
      }
    }
    for(let s=0;s<ranges.length;s+=2)for(let j=ranges[s];j<ranges[s+1];j+=9){
      let x0=v[j],y0=v[j+1],z0=v[j+2],x1=v[j+3],y1=v[j+4],z1=v[j+5],x2=v[j+6],y2=v[j+7],z2=v[j+8]
      if(c.d){
        if(Math.min(z0,z1,z2)<NEAR){
          if(Math.max(z0,z1,z2)>=NEAR)clip(v,j,c,f,scan,j/9)
          continue
        }
        z0=1/z0;z1=1/z1;z2=1/z2
        x0=c.cx+f*x0*z0;y0=c.cy+f*y0*z0
        x1=c.cx+f*x1*z1;y1=c.cy+f*y1*z1
        x2=c.cx+f*x2*z2;y2=c.cy+f*y2*z2
      }
      scan(x0,y0,z0,x1,y1,z1,x2,y2,z2,j/9)
    }
    return zbuf
  }
  function shadow(g,t,small){
    const ns=small?1280:3072
    if(g.cache&&g.cache.t===t&&g.cache.ns===ns)return g.cache
    const light={b:basis(t.a,t.e),cx:ns/2,cy:ns/2,t:[0,6,0],k:ns/g.diameter,d:0}
    return g.cache={t,light,ns,map:depthPass(g,light,ns,ns,null,g.cache?.ns===ns?g.cache.map:null)}
  }
  function render(g,o,w,h,mode,small=false,fast=false,clean=false,rect=null){
    const t=themes[mode],camV=cam(o,w,h,small,clean,rect),C=camV.b,T=camV.t,D=camV.d
    const {map,light,ns}=shadow(g,t,small),L=light.b,eye=C[2],sun=L[2]
    if(!g.frame||g.frame.w!==w||g.frame.h!==h)g.frame={w,h,ids:new Uint32Array(w*h),z:new Float32Array(w*h),pixels:new Uint8ClampedArray(w*h*4)}
    const backdrop=camV.foot&&!g.distant
    if(backdrop){
      // Reuse the framebuffer; depthPass resets depth before the GLB pass.
      const town=outskirts(g)
      town.frame=g.frame
      render(town,o,w,h,mode,true,fast,clean,rect)
      town.frame=null
    }
    const {ids,z,pixels}=g.frame
    depthPass(g,camV,w,h,ids,z,fast)
    let lut=g.lut||(g.lut=new Float32Array(g.size*2)),N=g.nm,co=g.col
    const bias=g.bias||(g.bias=new Float32Array(g.size/3)),pos=camV.eye
    const half=eye.map((n,i)=>n+sun[i]),l=Math.hypot(...half)||1
    const hx=half[0]/l,hy=half[1]/l,hz=half[2]/l
    // Skip costly lamp, reflection and daylight evaluation for hidden faces.
    let visible=null
    if(camV.foot){
      visible=g.walkVisible||(g.walkVisible=new Uint8Array(g.size/3))
      visible.fill(0)
      for(let i=0;i<z.length;i++)if(z[i]!==EMPTY)visible[ids[i]]=1
    }
    {
      for(let i=0;i<co.length;i+=3){
        if(visible&&!visible[i/3])continue
        let x=N[i],y=N[i+1],d=N[i+2]
        if((D?x*(pos[0]-g.p[i*3])+y*(pos[1]-g.p[i*3+1])+d*(pos[2]-g.p[i*3+2]):x*eye[0]+y*eye[1]+d*eye[2])<0){x=-x;y=-y;d=-d}
        const fill=.81+.166*y-.046*x+.022*d
        const lambert=Math.max(0,x*sun[0]+y*sun[1]+d*sun[2])
        const direct=Math.pow(lambert,.637)*.98
        bias[i/3]=Math.min(g.distant?2:.53,(g.distant?1.35:.99)/light.k/Math.max(.085,lambert))
        const glow=mode===3?g.light[i/3]:0
        const material=g.surface[i/3],gloss=material>0&&material<3
        const fresnel=gloss?(1-Math.min(1,Math.abs(x*eye[0]+y*eye[1]+d*eye[2])))**2:0
        const highlight=gloss?Math.max(0,x*hx+y*hy+d*hz)**16:0
        const reflection=material===1?7+fresnel*19:material===2?4+fresnel*14:0
        for(let n=0;n<3;n++){
          const extra=!glow?0:glow===255?[255,225,148][n]:[255,207,137][n]*(.32+glow/390)
          const paint=co[i+n]*(material===4?[1.355,1.48,1.16][n]:material===3&&!n?1.18:1)
          lut[i*2+n]=glow?extra:(paint*fill+reflection)*t.shade[n]+t.tint[n]
          lut[i*2+3+n]=glow?0:paint*direct*(t.sun[n]-.81*t.shade[n])+t.sun[n]*highlight*(material===2?31:9)
        }
      }
    }
    const w0=camV.cx,h0=camV.cy,ik=1/camV.k
    const make=(i,m,center)=>{
      const x=dot(C[0],L[i])*ik*m,y=dot(C[1],L[i])*ik*m,k=dot(C[2],L[i])*m
      const fixed=center+m*(dot(pos,L[i])-(i<2?dot(light.t,L[i]):0))
      return [x,y,k,fixed-w0*x-h0*y-dot(T,eye)*k,fixed,-w0*x-h0*y-D*k]
    }
    const U=make(0,light.k,ns/2),V=make(1,light.k,ns/2),B=make(2,1,0)
    const top=rgb(D?t.sky:t.top),bot=rgb(D?t.horizon:t.bot),radius=clamp(Math.round(camV.k*.18),1,7)
    // Outside the diorama, a mathematical pavement continues up to the slab edge.
    // This is a background only, it never moves or removes a building.
    const limit=g.island[1]+g.island[3],forecourt=D&&pos[1]<8&&pos[2]>limit-.02,ground=[213,199,177].map((v,i)=>v*t.sun[i]*.92+t.tint[i])
    // A muted ground fading to the horizon outside the walkable model.
    // This paints empty pixels only, without covering curbs or steps.
    const verge=camV.foot?[162,174,158].map((v,i)=>v*t.sun[i]*.89+t.tint[i]):null
    const [ix,iz,rx,rz]=g.island,showShadow=!D&&eye[1]>.16
    const near=radius*w,occlusion=fast?0:.04
    let seed=2027
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
    for(let y=0,index=0;y<h;y++){
      const u=U[D?5:3]+y*U[1],v=V[D?5:3]+y*V[1],b=B[D?5:3]+y*B[1]
      let a=D?clamp(.8*ik*(y-h0)/D+.82+eye[1]*.39,0,1):y/h
      let sky0=top[0]*(1-a)+bot[0]*a,sky1=top[1]*(1-a)+bot[1]*a,sky2=top[2]*(1-a)+bot[2]*a
      const sy=D?(y-h0)*ik/D:0,vy=sy*C[1][1]-eye[1]
      if(verge&&vy<0){
        const f=-vy/(.034-vy)
        sky0+=(verge[0]-sky0)*f;sky1+=(verge[1]-sky1)*f;sky2+=(verge[2]-sky2)*f
      }
      const groundZ=forecourt&&vy<0?(1.602-pos[1])/vy:0
      // Project a soft contact shadow from the actual rounded footprint.
      const dy=(y-h0)*ik,qy=showShadow?(-.45-T[1]-dy*C[1][1])/eye[1]:0
      const sx0=T[0]-ix+eye[0]*qy+dy*C[1][0]+.95*sun[0]/sun[1]
      const sz0=T[2]-iz+eye[2]*qy+dy*C[1][2]+.95*sun[2]/sun[1]
      for(let x=0;x<w;x++,index++){
        let depth=z[index],d=index*4
        pixels[d+3]=255
        if(groundZ>0&&groundZ*depth<1){
          const sx=(x-w0)*ik/D
          const pz=pos[2]+groundZ*(sx*C[0][2]+sy*C[1][2]-eye[2])
          if(pz>=limit-.02){
            const px=pos[0]+groundZ*(sx*C[0][0]+sy*C[1][0]-eye[0])
            const u=px/1.68,v=(pz-limit)/1.68
            const tile=.988+.009*Math.cos(Math.floor(u)*16+Math.floor(v)*21)
            const joint=Math.min(Math.abs(u-Math.round(u)),Math.abs(v-Math.round(v)))
            const f=tile-.081*clamp(1-joint*80,0,1)
            pixels[d]=ground[0]*f;pixels[d+1]=ground[1]*f;pixels[d+2]=ground[2]*f;continue
          }
        }
        if(depth===EMPTY){
          if(backdrop)continue
          let streak=fast?0:(rand()-.5)*1.7
          let contact=0
          if(showShadow){
            const dx=(x-w0)*ik
            const vx=Math.max(0,Math.abs(sx0+dx*C[0][0])-rx+3.8)
            const vz=Math.max(0,Math.abs(sz0+dx*C[0][2])-rz+3.8)
            const r=vx*vx+vz*vz
            if(r<500)contact=.29*Math.exp(-r*.036)+.069*Math.exp(-r*.008)
          }
          pixels[d]=sky0*(1-contact)+streak
          pixels[d+1]=sky1*(1-contact*.83)+streak
          pixels[d+2]=sky2*(1-contact*.72)+streak
          continue
        }
        const ds=D?1/depth:0,q=D?ds/D:1
        let X=D?U[4]+(u+x*U[0])*q:u+x*U[0]+depth*U[2]
        let Y=D?V[4]+(v+x*V[0])*q:v+x*V[0]+depth*V[2]
        let Z=(D?B[4]+(b+x*B[0])*q:b+x*B[0]+depth*B[2])+bias[ids[index]]
        let id=(X|0)+(Y|0)*ns
        let sh=0
        if(fast)sh=map[id]<Z?1:0
        else{
          let xf=X-(X|0),yf=Y-(Y|0)
          sh=((map[id]<Z?1-xf:0)+(map[id+1]<Z?xf:0))*(1-yf)+((map[id+ns]<Z?1-xf:0)+(map[id+ns+1]<Z?xf:0))*yf
        }
        let ao=1
        if(!fast&&x>radius&&x<w-radius){
          const cutoff=D?depth+.56*depth*depth:depth+.56
          ao-=occlusion*((z[index+radius]>cutoff?1:0)+(z[index-radius]>cutoff?1:0)+(z[index+near]>cutoff?1:0)+(z[index-near]>cutoff?1:0))
        }
        const f=ids[index]*6
        const fog=g.distant?clamp((ds-6)*.006*t.haze,0,.48):
          clamp((D?ds-Math.max(6,D-54):6-depth)*.00175*t.haze,0,.14)
        let gain=ao*(1-fog)
        pixels[d]=(lut[f]+sh*lut[f+3])*gain+fog*top[0]
        pixels[d+1]=(lut[f+1]+sh*lut[f+4])*gain+fog*top[1]
        pixels[d+2]=(lut[f+2]+sh*lut[f+5])*gain+fog*top[2]
      }
    }
    return {pixels,camV}
  }
  return {model,render,pt,cam,scenes,themes,tags,shadow,basis,rgb,dot,NEAR,outskirts}
})()
if(typeof module!=='undefined')module.exports=ModelViewer
