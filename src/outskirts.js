/* Walking scenery. Local coordinates match the campus GLB, +Z across
 * Tianshan Rd. Positions follow the aligned roof and street surveys in
 * 步行远景复核.md. Offsets, colours and repeated facade details are estimates.
 * There is no generated street ring and no geometry in the walking solver. */
function createStreetEdges(g,rgb){
  'use strict'
  const groups=[],blocks=[],roads=[],palette=new Map()
  // Write into the final GPU/CPU arrays. Leave room for small street edits.
  let capacity=160*1024,faces=0,span=0
  let p=new Float32Array(capacity*9),nm=new Float32Array(capacity*3)
  let col=new Uint8ClampedArray(capacity*3),light=new Uint8Array(capacity),surface=new Uint8Array(capacity)
  function grow(){
    function larger(a){const b=new a.constructor(a.length*2);b.set(a);return b}
    p=larger(p);nm=larger(nm);col=larger(col);light=larger(light);surface=larger(surface)
    capacity*=2
  }
  const radiusSq=v=>v[0]**2+(v[1]-6)**2+v[2]**2
  const ground=1.56,road=1.606,walk=1.694,asphalt='75838b',curb='c7c8bc',cream='e7e3d4'
  let seed=187
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
  const pick=a=>a[Math.floor(rnd()*a.length)]
  function group(name,key){
    const first=faces
    if(groups.length)groups.at(-1).count=first-groups.at(-1).first
    groups.push({name,first,count:0})
    seed=key
  }
  function tri(a,b,c,paint,lit=0,kind=0){
    const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2]
    const x=c[0]-a[0],y=c[1]-a[1],z=c[2]-a[2]
    const i=v*z-w*y,j=w*x-u*z,k=u*y-v*x,d=Math.hypot(i,j,k)
    if(!(d>1e-8))throw Error('Invalid edge triangle: '+groups.at(-1).name)
    if(faces===capacity)grow()
    const offset=faces*9,n=faces*3
    p[offset]=a[0];p[offset+1]=a[1];p[offset+2]=a[2]
    p[offset+3]=b[0];p[offset+4]=b[1];p[offset+5]=b[2]
    p[offset+6]=c[0];p[offset+7]=c[1];p[offset+8]=c[2]
    span=Math.max(span,radiusSq(a),radiusSq(b),radiusSq(c))
    nm[n]=i/d;nm[n+1]=j/d;nm[n+2]=k/d
    let color=palette.get(paint)
    if(!color){color=rgb(paint);palette.set(paint,color)}
    col[n]=color[0];col[n+1]=color[1];col[n+2]=color[2]
    light[faces]=lit;surface[faces]=kind;faces++
  }
  function quad(a,b,c,d,paint,l,k){
    tri(a,b,c,paint,l,k);tri(c,d,a,paint,l,k)
  }
  function patch(a,b,f,r,y,c){
    quad([a,y,f],[a,y,r],[b,y,r],[b,y,f],c)
  }
  function wall(a,b,z,y,t,c,l,k){
    quad([a,y,z],[b,y,z],[b,t,z],[a,t,z],c,l,k)
  }
  function side(x,f,r,y,t,c,l,k){
    quad([x,y,r],[x,y,f],[x,t,f],[x,t,r],c,l,k)
  }
  function block(a,b,f,r,y,t,c,cap=false){
    wall(b,a,f,y,t,c);wall(a,b,r,y,t,c)
    side(a,r,f,y,t,c);side(b,f,r,y,t,c)
    patch(a,b,f,r,t,c)
    if(cap)patch(b,a,f,r,y,c)
  }
  function box(x,z,y,w,d,h,c,cap=false){
    block(x-w/2,x+w/2,z-d/2,z+d/2,y,y+h,c,cap)
  }
  function record(type,x,z,w,d,h,floors){
    blocks.push({type,x,z,w,d,h:+h.toFixed(3),floors})
  }
  function street(name,x1,x2,z1,z2,t=road,c=asphalt){
    patch(x1,x2,z1,z2,t,c)
    roads.push({name,x1,x2,z1,z2,y:t})
  }
  function taper(a,ra,b,rb,c,n=6){
    const ring=(v,r,j)=>[v[0]+r*Math.cos(2*Math.PI*j/n),v[1],v[2]+r*Math.sin(2*Math.PI*j/n)]
    for(let j=0;j<n;j++)quad(ring(a,ra,j),ring(b,rb,j),ring(b,rb,j+1),ring(a,ra,j+1),c)
  }
  function crown(x,y,z,w,h,d,paint,n=6){
    const a=[],b=[],t=rnd()*3
    for(let i=0;i<n;i++){
      const u=t+i*2*Math.PI/n,rad=.78+.34*rnd()
      a.push([x+Math.sin(u)*w*rad,y-h*(.1+rnd()*.32),z+Math.cos(u)*d*rad])
      b.push([x+Math.sin(u+.4)*w*.77,y+h*(.21+rnd()*.43),z+Math.cos(u+.4)*d*.77])
    }
    const bot=[x,y-h,z],top=[x+.12*w,y+h,z-.16*d]
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      tri(bot,a[j],a[i],paint);quad(a[i],a[j],b[j],b[i],paint);tri(b[i],b[j],top,paint)
    }
  }
  const trunks=[],parking=[],lamps=[]
  function tree(x,z,h,y=walk,detail=false){
    // The primary GLB owns all collision geometry inside this rectangle.
    // Keep the full trunk, including a leaning base, outside the walking area.
    const [cx,cz,rx,rz]=g.island
    if(Math.abs(x-cx)<rx-.5&&Math.abs(z-cz)<rz-.5)return
    if(trunks.some(t=>Math.hypot(t.x-x,t.z-z)<1.87))return
    if(blocks.some(t=>Math.abs(t.x-x)<t.w/2+.39&&Math.abs(t.z-z)<t.d/2+.59))return
    trunks.push({x,z})
    const timber=pick(['7e6952','866c59','756354']),leaf=pick(['377656','426f48','528451','466f50','4c885c','728c42','45775e'])
    const lean=(rnd()-.5)*.6,spread=h*(.26+rnd()*.12)
    const b=[x+lean,y+h*.61,z+.13]
    taper([x,y,z],h*.027,b,.074,timber,detail?7:4)
    if(detail){
      taper([x,y,z],h*.046,[x+lean*.12,y+h*.105,z+.021],h*.024,timber)
      taper([x+lean*.11,y+.09,z+.02],h*.0275,[x+lean*.31,y+.83,z+.07],h*.024,'e1ded0')
      for(let j=0;j<3;j++){
        const m=j*2.094+x*.17,a=x+lean+Math.cos(m)*spread*.58,r=z+Math.sin(m)*spread*.61
        taper([x+lean*.56,y+h*.34,z+.07],.072,[a,y+h*.66,r],.042,timber,4)
        crown(a,y+h*(.62+rnd()*.13),r,spread*.69,h*.207,spread*.71,j===2?'538447':leaf,6)
      }
    }
    crown(b[0],y+h*.774,z,spread,h*.256,spread*.9,detail?pick(['699748','588947','7a9b48','448558']):leaf,detail?8:5)
  }
  function hedge(x,z,len,y=walk){
    box(x,z,y,len,.72,.32,'4e753e')
    for(let a=x-len/2+.34;a<x+len/2;a+=.78)crown(a,y+.33,z,.62,.21+rnd()*.21,.465,pick(['639044','829941','759349','4e8839']),4)
  }
  function lamp(x,z,f,y=walk){
    lamps.push({x,z})
    const h=y+5.1,b=x+.19
    taper([x,y,z],.074,[x+.03,h,z],.037,'64777a')
    box(x,z,y,.22,.22,.31,'919b94')
    box(x+.036,z+f*.63,h-.066,.083,1.38,.095,'64777a',true)
    box(x+.036,z+f*1.46,h-.15,.28,.65,.128,'a2afae')
    const v=z+f*1.46
    quad([b-.276,h-.153,v-.27],[b-.038,h-.153,v-.27],[b-.038,h-.153,v+.27],[b-.276,h-.153,v+.27],'fff2c8',255)
  }
  function car(x,z,angle,y=walk){
    const cs=Math.cos(angle),sn=Math.sin(angle)
    const occupied=t=>Math.abs((t.x-x)*cs+(t.z-z)*sn)<1.51&&Math.abs((t.z-z)*cs-(t.x-x)*sn)<.83
    if(trunks.some(occupied)||lamps.some(occupied))return
    parking.push({x,z,angle})
    const body=pick(['d5d8d0','e7e7dd','8b493e','a7b5b5','465661','48657a','687786','dedfd9'])
    const tall=rnd()<.33
    const point=(u,v,h)=>[x+cs*u-sn*v,y+h,z+sn*u+cs*v]
    function ring(w,h,a,b){return [point(a,-w,h),point(b,-w,h),point(b,w,h),point(a,w,h)]}
    function band(a,b,c){
      for(let i=0;i<4;i++)quad(a[i],a[(i+1)%4],b[(i+1)%4],b[i],c)
    }
    const l=ring(.42,.105,-1.09,1.1),m=ring(.491,.395,-1.18,1.17)
    const q=ring(.457,.49,-1.1,1.09),r=ring(.439,.497,-.78,.8)
    const roof=ring(.37,tall?.893:.783,tall?-.68:-.48,.488)
    band(l,m,body);band(m,q,body);quad(...q,body)
    band(r,roof,'344f60');quad(...roof,body)
    for(const s of [-1,1]){
      quad(point(-.08,s*.443,.5),point(-.018,s*.443,.5),point(-.018,s*.375,roof[0][1]-y),point(-.08,s*.375,roof[0][1]-y),body)
      for(const u of [-.738,.728]){
        const a=point(u,s*.492,.173)
        const wheel=(i,t)=>point(u+t*Math.cos(i*.785398),s*.49,.17+t*Math.sin(i*.785398))
        for(let i=0;i<8;i++)tri(a,wheel(i,.172),wheel(i+1,.172),'353c3f')
        quad(...[1,3,5,7].map(i=>point(u+.109*Math.cos(i*.785398),s*.495,.17+.109*Math.sin(i*.785398))),'a2a5a3')
      }
      for(const j of [-1,1])quad(point(1.177*s,.25*j,.31),point(1.177*s,.44*j,.31),point(1.177*s,.44*j,.405),point(1.177*s,.25*j,.405),s>0?'eee6d0':'ae4734')
    }
  }
  group('01 Road continuations',183)
  // The walking pass replaces the plinth, including its rounded corners.
  patch(-229,229,-201,171,ground,'a0ba76')
  patch(-161,161,-193,-93.72,1.589,'b9b69f')
  patch(-161,-53.94,-93.72,42,1.587,'bfb8a9')
  patch(57.96,161,-93.72,42,1.587,'b8b7a2')
  patch(-161,161,69,160,1.585,'bebbab')
  const paint='f2edda',paver='cb9884'
  // Continue each row from the last measured dash in the GLB. The two
  // ends of Tianshan use slightly different widths and offsets.
  for(const [a,b] of [[-161,-54],[58,161]]){
    street('Tianshan',a,b,42,60)
    for(const z of [43.925,45.85,47.775,54.225,56.15,58.075]){
      if(a<0){
        for(let x=-55.88;x>a+1;x-=4)patch(x-.93,x+.93,z-.039,z+.039,1.618,paint)
      }else{
        for(let x=60.24;x<b-1.82;x+=4)patch(x,x+1.82,z-.04,z+.04,1.618,paint)
      }
    }
    patch(a,b,42.16,42.235,1.617,paint)
    for(const z of [49.5,52.5,59.81])patch(a,b,z-.0375,z+.0375,1.617,paint)
    for(const [l,r] of a<0?[[a,b]]:[[a,117.88],[122.2,b]]){
      // Match the pitched shoulders and .12-wide edging strips in sitework.py.
      for(const s of [-1,1]){
        const z=51+1.31*s,u=z-.19*s
        const [p,q]=s<0?[l,r]:[r,l]
        quad([p,road,z],[p,1.812,u],[q,1.812,u],[q,road,z],'c7bda8')
        patch(l,r,Math.min(u,51+s),Math.max(u,51+s),1.812,curb)
      }
      for(const x of [l,r])if(x!==-54&&x!==58)
        quad([x,road,49.69],[x,road,52.31],[x,1.812,52.12],[x,1.812,49.88],curb)
      patch(l,r,50,52,1.812,'77985b')
      for(let x=l+1.14;x<r-.8;x+=1.56)crown(x,2.02,51,1.17,.39,.91,pick(['658646','7a9d48','669049']),4)
    }
    for(const [l,r] of a<0?[[a,b]]:[[a,62],[66,b]]){
      patch(l,r,36,42,walk,paver)
      side(l,42,36,ground,walk,paver)
      side(r,36,42,ground,walk,paver)
      wall(r,l,36,ground,walk,paver)
      wall(l,r,42,road,walk,curb)
      if(l>0){
        patch(l,r,41.8,42,1.7,curb)
        for(let x=l+.15;x<r;x+=.5)patch(x-.009,x+.009,36.02,40.24,1.699,'b38778')
        for(let j=0;j<8;j++)patch(l,r,36.2215+j*.51,36.2385+j*.51,1.698,'b38778')
        patch(l,r,38.8725,39.1475,1.701,'e1b35c')
      }
    }
    for(const [l,r] of a<0?[[a,-77],[-69.8,b]]:[[a,b]]){
      block(l,r,60,62.54,ground,walk,paver)
      patch(l,r,60,60.2,1.7,curb)
      for(const [f,t,u,v] of [[62.54,63.9,walk,1.635],[63.9,65.98,1.635,1.635],[65.98,67.17,1.635,walk]])
        quad([l,u,f],[l,v,t],[r,v,t],[r,u,f],'999c98')
      // Overlap the rounded end of the main island under its foreground pass.
      block(l===58?57.65:l,r,67.17,68.89,ground,walk,'87a469')
      patch(l===58?57.29:l,r,67.11,67.27,1.699,curb)
    }
    for(let x=a+2.6;x<b-1;x+=3.83+rnd()*1.6){
      if(Math.abs(x-120)>2.8)tree(x,51,2.37+rnd()*1.45,1.812)
      if((x< -78||x> -70)&&x<137)tree(x+.51,61.74,3.89+1.85*rnd(),walk,Math.abs(x)<101)
      if(x<61||x>67)tree(x-.14,41.17,4+rnd()*1.77,walk,Math.abs(x)<115)
    }
    for(let x=a+4;x<b-1;x+=22.5)if(Math.abs(x-64)>2.2)lamp(x,41.38,1)
    for(let x=a+4.9;x<b-1.6;x+=4+rnd()*2.1)
      if((x<-79||x>-68)&&x<139&&rnd()>.31)car(x,65.16,.14*rnd(),1.636)
  }
  for(let z=42.6;z<59.8;z+=.527)patch(118.21,121.84,z,z+.224,road+.025,'e8e7d7')
  // Thin the second carriageway into the fork after the east crossing.
  // The distant return and its planting are schematic beyond the mapped stop line.
  for(const s of [-1,1]){
    const a=s*161,b=s*222
    patch(a,b,42,60,road,asphalt)
    for(const z of [45.85,49.5,52.5,56.15])patch(a,b,z,z+.065,road+.014,cream)
    for(let x=162;x<223;x+=5.23){
      for(const z of [40,61.7])tree(s*x,z,4.2+rnd()*2.5,ground)
      if(x<184)tree(s*x,51,3.4+rnd(),road)
    }
    for(const x of [160,178,197,215]){
      const h=10+rnd()*14,z=s>0?30:72
      box(x*s,z,ground,14,12,h,'c5c5bd')
      for(let i=3;i<h;i+=1.82)side(s*(x-7.01),z-5,z+5,i,i+.97,'84999b')
    }
    for(let j=-4;j<=4;j++)tree(s*(220+rnd()*5),51+j*3.2,5+rnd()*4,ground)
  }
  function diagonal(a,b,w,c,level){
    const dx=b[0]-a[0],dz=b[1]-a[1],r=w*.5/Math.hypot(dx,dz)
    const at=(v,s)=>[v[0]+s*r*dz,level,v[1]-s*r*dx]
    quad(at(a,-1),at(a,1),at(b,1),at(b,-1),c)
  }
  diagonal([137,55.1],[184,89.5],9.45,asphalt,walk+.008)
  for(const off of [-3.98,-2.1,2.1,3.98])
    diagonal([139,56.52+off],[184,89.45+off],.096,cream,walk+.028)
  for(let i=0;i<12;i++)diagonal([126+i*.9,55.2],[126.56+i*.98,55.5+.215*i],.11,cream,walk+.029)
  for(const s of [-1,1]){
    const x=s>0?115.32:124.92,z=51+s*9.28
    taper([x,walk,z],.078,[x,4.97,z],.062,'75858a')
    box(x,z-s*2.699,4.84,.114,5.62,.107,'849394',true)
    box(x,z-s*4.98,4.52,.271,1.38,.385,'39474c',true)
    for(let i=-1;i<=1;i++)side(x-s*.144,z-s*4.98+i*.42-.106,z-s*4.98+i*.42+.106,4.59,4.813,i===1?'479d76':'555a55')
  }
  for(const [a,b] of [[-159,-54],[58,141]]){
    street('Rear',a,b,-86,-80)
    for(let x=a<0?-156.7:59.3;x<b-1;x+=4)patch(x-.935,x+.935,-83.0345,-82.9655,1.617,'e5d9af')
    for(const z of [-86,-80])block(a,b,z-.05,z+.05,ground,walk,curb)
  }
  street('West lane',-72.34,-54,-55,-49)
  for(let x=-56.74;x>-69;x-=4)patch(x-.84,x+.84,-52.032,-51.968,1.617,'eee1c5')
  street('Rear access',-29.38,-24.47,-191,-93.8,1.633,'979b94')
  street('West access',-74.8,-69.66,-79.95,35.93,1.617,'90918d')
  street('East access',62,66,-79.95,42,1.62,'9b9d98')
  street('Cross lane',-77,-69.8,60,127,1.615,'888f90')
  street('Far side',-152,133,121.8,128.5,1.616,'939491')

  const glasses=['65818b','708c97','879da0','526e7b','59727b','829494','495e6d']
  const emit=()=>rnd()<.31?100+Math.floor(107*rnd()):0
  // Each mass has an explicit plan. The street faces get stepped loggias,
  // narrow stair bays, canopies and recessed doors. Inner rows use fewer details.
  function house(x,z,w,d,n,style,near=false,sign=1){
    const tall=n>12,tile=style==='tile',store=style==='shop'
    const fh=tall?1.614:1.56,bt=walk+(store?2.26:fh),t=bt+(n-1)*fh
    const paint=tile?'edd6bd':store?'d6ceba':pick(['d1bfaa','dbcab1','c6baae','d7d3bc','c2c4bc','e4ddcc'])
    const accent=tile?'b7795e':store?'a48372':pick(['ba9178','9da8a1','b69e8c','c1ab92','a8a7a0'])
    const a=x-w/2,b=x+w/2,f=z-d/2,r=z+d/2
    record(style,x,z,w,d,t-walk,n)
    block(a,b,f,r,ground,t,paint)
    const bays=Math.max(2,Math.round(w/(near?2.16:2.7))),pitch=w/bays
    const split=Math.floor(bays/2),depth=near?.62:.38
    // End walls are visible along the narrow passages, especially at X=-25.
    for(const s of [-1,1]){
      const q=x+s*w/2,lateral=near&&(Math.abs(x)<65||s*x<0)
      for(let k=store?1:0;k<n;k++){
        const y=k===0?walk:bt+(k-1)*fh
        if(lateral)side(q+s*.015,f-.02,r+.02,y+fh-.119,y+fh,cream)
        for(const u of (lateral?[f+d*.22,r-d*.24]:[z])){
          side(q+s*.045,u-.55,u+.56,y+.45,y+1.31,pick(glasses),emit(),1)
          if(lateral){
            side(q+s*.069,u-.05,u+.02,y+.43,y+1.34,cream)
            box(q+s*.084,u,y+.36,.18,1.21,.085,cream,true)
            if((k+Math.floor(u))%3===0){
              box(q+s*.127,u+.38,y+.09,.28,.47,.25,'dddbc7')
              side(q+s*.273,u+.19,u+.54,y+.132,y+.301,'6c8388')
            }
          }
        }
      }
    }
    for(const s of near?[sign,-sign]:[sign]){
      const v=z+s*d/2,detail=near&&s===sign
      for(let j=0;j<bays;j++){
        const u=a+(j+.5)*pitch,stair=j===split&&bays>3
        const out=!stair&&(j===0||j===bays-1||j%4===1)
        const face=v+s*(out?depth:0),pw=pitch*(stair?.44:out?.74:.68)
        if(out)box(u,v+s*depth*.48,bt-.03,pitch-.08,depth*1.04,t-bt+.1,accent,true)
        if(stair){
          wall(u-pitch*.435,u+pitch*.435,v+s*.023,bt,t,'989a91')
          if(detail)box(u-pitch*.41,v+s*.089,bt,.128,.178,t-bt+.58,cream)
        }
        const base=face+s*.052
        for(let k=1;k<n;k++){
          const y=bt+(k-1)*fh
          const pane=pick(glasses),balcony=out&&detail&&k%4!==0
          wall(u-pw/2,u+pw/2,base,y+(balcony?.23:.4),y+fh-.265,pane,emit(),1)
          if(detail||tall&&out){
            wall(u-.029,u+.03,base+s*.019,y+.355,y+fh-.236,cream)
            if(detail)wall(u-pw/2,u+pw/2,base+s*.023,y+1.085,y+1.126,'b9bdb6')
          }
          if(balcony){
            const end=face+s*.41
            box(u,face+s*.202,y-.044,pitch+.05,.49,.119,cream,true)
            wall(u-pitch*.475,u+pitch*.475,end,y+.055,y+.387,k%3?'627e83':'899998')
            wall(u-pitch*.49,u+pitch*.49,end+s*.009,y+.39,y+.436,cream)
            for(const m of [-1,1])side(u+m*pitch*.484,face,end,y+.04,y+.42,cream)
          }else if(out)wall(u-pitch*.48,u+pitch*.48,base+s*.016,y+.066,y+.169,cream)
          if(detail&&k%3===1&&j%2===0){
            box(u+.26,face+s*.133,y+.141,.55,.29,.263,'dfddcf',true)
            wall(u+.056,u+.48,face+s*.29,y+.19,y+.35,'829295')
          }
        }
      }
      for(let k=1;k<=n;k++){
        const y=bt+(k-1)*fh
        if(detail)box(x,v+s*.062,y-.104,w+.12,.2,.117,cream,true)
        else wall(a,b,v+s*.035,y-.111,y,cream)
      }
      // Lower arcade is continuous under the projecting upper floors.
      wall(a,b,v+s*.031,walk,bt-.16,'596167')
      for(let j=0;j<bays;j++){
        const u=a+(j+.5)*pitch
        wall(u-pitch*.4,u+pitch*.4,v+s*.052,walk+.08,bt-.31,pick(glasses),store?emit():0,1)
        if(detail||store){
          box(u-pitch*.46,v+s*.183,walk,.162,.46,bt-walk,'cdc7b5')
          wall(u-.033,u+.033,v+s*.071,walk+.055,bt-.25,'b1b2a8')
          if(store||j===split){
            box(u,v+s*.485,bt-.328,pitch-.061,1.07,.195,pick(['68858a','985948','6a7e74','9b7152','586b78']),true)
            wall(u-pitch*.405,u+pitch*.405,v+s*1.028,bt-.212,bt-.191,cream)
          }
        }
      }
    }
    if(tile){
      const lip=t+.205,c=pick(['bd7354','c88061','b96c52']),ridge=t+1.82
      const L=a-.33,R=b+.33,F=f-.42,B=r+.42
      box(x,z,t-.075,w+.75,d+.91,.282,cream,true)
      for(const v of [F,B]){
        quad([L,lip,v],[R,lip,v],[R-2.61,ridge,z],[L+2.61,ridge,z],c)
        for(let q=L+3.1;q<R-2.9;q+=4.48)box(q,(z+v)*.5,lip,1.4,.898,1.31,'e8d1ae')
      }
      tri([L,lip,F],[L+2.61,ridge,z],[L,lip,B],'a8553a')
      tri([R,lip,F],[R-2.61,ridge,z],[R,lip,B],'a8553a')
      box(x,z,ridge-.075,w-5.14,.19,.165,'9e4b38')
    }else{
      box(x,z,t,w+.35,d+.42,.18,cream,true)
      box(x,z,t+.18,w-.16,d-.11,.139,pick(['ac998d','a7b1ab','aa8873','c0b4a6']))
      box(x-w*.146,z,t+.304,Math.min(w*.356,3.9),d*.48,tall?1.69:1.05,accent)
      if(near){
        box(x-w*.146,z,t+(tall?1.97:1.31),Math.min(w*.356,3.9)+.31,d*.51,.133,cream)
        box(x+w*.334,z-.61,t+.29,.83,.83,.743,'a9b5b1')
        box(x+w*.334,z-.61,t+1,.895,.895,.089,'e5e4d9')
      }
    }
  }
  group('02 Rear lanes and housing',5017)
  // Leave the break opposite Chunjiang open. The second and third rows
  // behind the cross street are staggered, not a wall facing the viewer.
  for(const [z,x,w,n] of [[-105,-12,12,8],[-105.4,.81,12.8,8],[-106.1,11.04,7.1,7],
    [-120,-11.38,14.65,8],[-120.5,5.56,18.17,8],[-136,-9.8,19.48,7],[-136,7.75,14.12,8],
    [-151,-2.77,32.56,8],[-166,-2.4,32.82,8],[-181,-3.6,32.19,8],
    [-113.8,-46.75,20.64,7],[-128,-43.94,21.48,7],[-141,-46.83,26.02,9]]){
    house(x,z,w,5.86,n,'terrace',z>-122)
  }
  for(const z of [-119.2,-147.4,-174.5]){
    for(const x of [27.36,43.48])house(x,z,14.85,7.56,18,'tower',z>-120)
  }
  for(const z of [-105.4,-120.6,-135.9,-151.4,-166.4,-181.3])
    house(71.1,z,28.9,6.15,8,'terrace')
  for(const [x,z,w,d,n] of [[-61.9,-92.48,12.13,6.42,17],[-62.6,-104.43,7.42,16.71,18],[-79.54,-104.9,12.41,5.69,7],
    [72.77,-90.94,26.17,6.19,8],[99.82,-89.17,22.97,6.75,7],[99.11,-103.42,21.54,6.84,7],
    [98.59,-118.6,22.24,6.94,7],[98.77,-132.36,22.42,6.23,7]])house(x,z,w,d,n,'terrace',z> -110&&Math.abs(x)<80)
  // Concrete aprons and small parking courts flank the tree-lined opening.
  for(const z of [-98.4,-112.16,-127.54,-143.6,-158.54,-173.98]){
    block(-66,-29.36,z-2.3,z+2.18,ground,1.639,'acac9f')
    block(-24.46,87,z-2.56,z+2.26,ground,1.639,'b1ae9f')
    for(const x of [-41,-8,13,29,44,53,72])tree(x+rnd(),z+.98,4.2+rnd()*2,1.638,z> -116&&x<0)
  }
  for(const x of [-30.65,-23.1]){
    block(x-1.21,x+1.21,-186,-93.8,1.58,walk,'c4baa7')
    for(let z=x<-25?-97.47:-100.1;z>-176;z-=7.61+rnd()*3.45){
      box(x,z-.36,walk,1.25,1.25,.079,'8a9a64')
      tree(x,z-.36,4.7+rnd()*1.62,walk+.05,z> -122)
    }
    for(const z of [-101.35,-110.4,-118.72,-131.42,-143.57])hedge(x,z,1.83)
  }
  for(const x of [-49,-43,-38,-17,-14,-11,-8,4,7,10,21,29,37,44,52,61])car(x,-99.39,1.44+rnd()*.27,1.641)
  for(const z of [-103.4,-123,-142,-163])lamp(-29.72,z,1)
  // Short drain grilles, parking stalls and the opening into the shaded court.
  for(const z of [-95,-104,-112,-122,-133,-145]){
    for(let k=0;k<6;k++)patch(-24.84,-24.54,z+k*.092,z+k*.092+.048,1.642,'656d6a')
  }
  for(const x of [-49,-43,-38,-17,-14,-11,-8,4,7,10])patch(x-1.13,x-1.076,-100.5,-98,1.646,'e6e0c3')
  for(const [x,z] of [[-32.75,-96.1],[-33.87,-96.4],[-19.4,-97.1],[-18.03,-96.69],[-33.31,-106.4]]){
    car(x,z,1.35+rnd()*.39,z> -98?1.589:1.59)
  }
  for(const x of [-29.1,-24.83]){
    taper([x,1.633,-94.47],.069,[x,2.16,-94.47],.066,'566567')
    taper([x,2.03,-94.47],.071,[x,2.094,-94.47],.071,'ebcf78')
    box(x,-94.47,2.147,.12,.119,.036,'a8afaa')
  }
  // A receding ridge and two wings at the far end of the shaded drive.
  house(-27,-188,20,6.2,7,'terrace')
  group('03 Neighbourhood east',502)
  for(const z of [-55.54,-23.48]){
    for(const [x,w,n,off] of [[76,16,23,.8],[97.65,15.77,24,-.57],[114.04,16.56,23,-.5],[138.85,17.14,23,.87]]){
      house(x,z+off,w,9.79,n,'tile',x<84)
    }
  }
  for(const z of [1,13.46]){
    house(75.63,z,14.34,5.86,7,'terrace',true)
    house(91.17,z-.76,15.9,5.67,7,'terrace')
  }
  for(const [x,z,w,n] of [[75.45,32.19,14.7,15],[90.94,31.93,15.51,15],[111,32.45,13.85,16],
    [126.14,32.42,14.45,18],[141.98,32.23,15.4,17],[112,8,13.76,17],[127,8,14.69,18],[142.4,8,14.62,16]])
    house(x,z,w,7.88,n,z>28?'shop':'tower',x<100)
  for(const [a,b] of [[-75,-63],[-46,-33],[-15,-6],[19,25]]){
    patch(66.2,149,a,b,1.625,'829953')
    for(let x=67;x<152;x+=4.25+rnd())tree(x,(a+b)/2+rnd()*2,4+rnd()*3,1.621,x<78)
  }
  for(const z of [-72,-62,-45,-37,-30,-15,-7,1,12,22,30]){
    box(60.36,z,1.585,1.56,2.87,.125,'839b54')
    tree(60.33,z,4.2+rnd()*1.8,1.692,true)
  }
  for(const x of [67.2,70,75,78.37,92,95,108,112,127,139])car(x,38.66,1.32+rnd()*.5)

  group('04 West terraces and courts',6503)
  for(const z of [-68.35,-58.07,-38.9,-26.45,-13.98]){
    house(-61.08,z,9.75,5.56,z===-58.07?4:6,'terrace',true)
  }
  for(const [z,n] of [[-1.15,7],[10.94,6],[22.45,6],[34.37,7]]){
    house(-62.27,z,12.35,5.53,n,z>30?'shop':'terrace',true)
    if(z!==22.45)house(-96.7,z===10.94?18:z-.57,25.76,6.017,8,'tile',z>30)
    house(-136.27,z,41.25,6.51,7,'terrace')
  }
  for(const z of [-70,-55,-42,-27,-14])house(-136.6,z,34.71,6.02,7,'terrace')
  for(const z of [74.5,89.5,103.97,116.55]){
    house(-96.4,z,31.63,6.11,7,'terrace',z<80,-1)
    house(-134.72,z-.61,39.6,6.37,7,'terrace',false,-1)
  }
  // The older west aerial shows a light hardstand behind paired red courts.
  patch(-110,-79,-71,-19,1.614,'8eaa65')
  patch(-105,-81,-64,-44,1.633,'b2aa95')
  patch(-108,-80,-39,-20,1.642,'b16b50')
  for(const x of [-98.47,-89.18]){
    patch(x-3.65,x+3.65,-37.37,-22.83,1.648,'507c6b')
    for(const s of [-1,1]){
      patch(x+s*3.58-.036,x+s*3.58+.036,-37.37,-22.83,1.653,cream)
      box(x,-30.1+s*7.54,1.63,.108,.103,1.79,'bdbeb8')
      box(x,-30.1+s*7.39,3.17,.93,.066,.51,cream)
    }
    for(const z of [-37.3,-30.1,-22.91])patch(x-3.6,x+3.6,z,z+.065,1.654,cream)
  }
  house(-93.46,-68.14,30.36,5.17,5,'terrace')
  house(-106.17,-59.19,4.87,11.54,5,'terrace')
  house(-80.76,-59.33,4.31,11.27,5,'terrace')
  for(let x=-108;x<-76;x+=4.53)tree(x,-17.12,4.69+rnd()*1.68,1.584)
  for(const x of [-78.51,-112.53])for(let z=-73;z<34;z+=5.76)
    tree(x,z,4.57+rnd()*1.71,1.587)
  for(const z of [-73,-46,-32,-21,-8,4,16,29]){
    tree(-60,z,4.15+rnd()*.86,1.589,true)
    tree(-67.89,z+.21,4.13+rnd()*1.76,1.589)
  }
  for(const x of [-60,-64,-69,-79,-92,-107,-125,-137])car(x,39.34,1.38+rnd()*.47)
  for(let x=-137;x<140;x+=4.38){
    if(x< -80||x>60)tree(x,-78.42,4.31+rnd()*1.5,1.587)
    if(x< -59||x>60)tree(x,-87.22,3.75+rnd()*1.73,1.589)
  }
  group('05 Industrial roofs across Tianshan',37)
  // Ridge parallel with the road. Low eaves, ribbed panels, paired
  // clerestory windows and structural bays, not domestic apartment windows.
  function shed(a,b,f,r,eave,rise,colour){
    const t=walk+eave,ridge=t+rise,z=(f+r)/2
    record('shed',(a+b)/2,z,b-a,r-f,eave+rise,1)
    block(a,b,f,r,ground,t,'c7ccca')
    for(const x of [a,b]){
      tri([x,t,f],[x,ridge,z],[x,t,r],'d6d9d2')
      for(let u=f+1.3;u<r-1;u+=3.17)side(x+(x===a?-.015:.015),u-.91,u+.94,t-1.44,t-.62,'6e8793',0,1)
    }
    const bays=Math.round((b-a)/4.59),dw=(b-a)/bays
    for(const s of [-1,1]){
      const v=s<0?f:r,q=v+s*.36
      for(let j=0;j<bays;j++){
        const x=a+dw*j
        quad([x,t,q],[x+dw,t,q],[x+dw,ridge,z],[x,ridge,z],j%4?colour:'d0d5d0')
        quad([x,t+.026,q],[x+.064,t+.026,q],[x+.064,ridge+.026,z],[x,ridge+.026,z],'a1b2b5')
      }
      box((a+b)/2,q,t-.183,b-a+.42,.177,.193,'7e959b',true)
    }
    box((a+b)/2,z,ridge-.047,b-a+.12,.275,.126,'b2bdc1')
    box((a+b)/2,f-.035,walk,b-a,.095,.783,'9aabaf')
    for(let j=0;j<bays;j++){
      const x=a+dw*j
      for(let k=1;k<15;k++)wall(x+dw*k/15,x+dw*k/15+.022,f-.014,walk+.8,t-.032,'a3b3b6')
      box(x,f-.06,walk,.144,.156,eave,'e3e5dd')
      const door=(j+1)%7===0
      if(door){
        wall(x+.52,x+dw-.48,f-.082,walk,t-.32,'586975')
        for(let k=0;k<13;k++)wall(x+.67,x+dw-.64,f-.102,walk+.18*k,walk+.18*k+.14,'73878f')
        box(x+dw/2,f-.378,t-.46,dw-.55,.955,.126,'49768c',true)
      }else{
        for(let m=0;m<2;m++){
          const u=x+dw*(m?.559:.132)
          wall(u-.073,u+dw*.318+.073,f-.062,t-1.498,t-.47,cream)
          for(let k=0;k<3;k++)wall(u+dw*.107*k,u+dw*(.107*k+.099),f-.08,t-1.4,t-.55,pick(['6a858e','69868d','718b90']),rnd()<.18?91:0,1)
        }
      }
    }
  }
  shed(-1.82,102.14,76.69,114.85,4.06,1.72,'dedfd7')
  shed(-63.85,-43.38,75.91,114.07,3.93,1.14,'c9c8b6')
  shed(-39.6,-12.37,109.78,118.12,3.02,.74,'e1dfd1')
  shed(107.22,116.27,78.53,108.78,3.61,1.03,'cdcdbf')
  // Small canopies and the open cable-drum yard visible in the 2018 image.
  for(const [x,w] of [[-66.17,5.37],[-29.89,22.66]]){
    box(x,75.2,4.27,w,4.52,.163,'8bb3b3',true)
    for(let v=x-w*.5+.16;v<x+w*.5;v+=2.83)box(v,73.1,walk,.083,.09,2.65,'869995')
  }
  for(let j=0;j<5;j++)for(let i=0;i<10;i++){
    const x=-38.4+i*2.3,z=81.72+j*3.43
    if((j+i)%11===2)continue
    for(const s of [-1,1]){
      const v=z+s*.52
      const rim=k=>[x+.78*Math.cos(k*Math.PI/5),walk+.78+.78*Math.sin(k*Math.PI/5),v]
      for(let k=0;k<10;k++)tri([x,walk+.78,v],rim(k),rim(k+1),'b38756')
      wall(x-.173,x+.173,v+s*.011,walk+.61,walk+.93,'725234')
    }
    box(x,z,walk+.34,1.03,1.03,.91,'7e6552')
  }
  group('06 Verge, gates and avenue planting',191)
  block(-69.3,121.7,68.89,76.6,ground,walk,'c2b9a8')
  for(const [a,b] of [[-69.13,-41.79],[-39.33,-15.36],[-7.43,104.92],[106.96,121.52]]){
    const n=Math.ceil((b-a)/3.22),w=(b-a)/n
    for(let j=0;j<=n;j++){
      const u=a+j*w
      box(u,73.31,walk,.22,.253,1.165,'d3d2c5')
      box(u,73.31,walk+1.165,.263,.309,.096,'ebe6d2')
      if(j===n)break
      box(u+w*.5,73.31,walk,w,.182,.435,'b1b6ae')
      for(const y of [.462,1.075])box(u+w*.5,73.31,walk+y,w,.064,.058,'61757a')
      for(let k=1;k<13;k++)wall(u+w*k/13-.018,u+w*k/13+.018,73.267,walk+.47,walk+1.087,'546b70')
    }
  }
  // Intermittent shade, wheel stops and the forecourt gap, with no later footbridge.
  for(let u=-66;u<121;u+=4.05+rnd()*1.85){
    if(u>-16&&u< -7)continue
    const z=70.65+rnd()*.68
    box(u,z,walk,1.516,1.575,.084,'c1c0b0')
    patch(u-.698,u+.698,z-.72,z+.72,walk+.09,'807957')
    tree(u,z,4.68+1.31*rnd(),walk+.08,u<72&&u> -64)
    if(rnd()<.64)hedge(u+.59,72.51,2.9)
  }
  for(let i=0;i<18;i++){
    const x=7.57+i*5.89
    tree(x,75.53,5.32+1.78*rnd(),walk)
  }
  for(const x of [-54,-36,-17,5,28,51,72,93,110])lamp(x,69.69,-1)
  for(const x of [-58,-47,-44.1,-29,-25.89,-3,9.2,12,24,38,42,55,70,74,81,100])car(x,69.495,.045*rnd())
  for(const z of [81,87,93,99,105,112])tree(-68.19,z,4.56+1.63*rnd(),1.58)
  group('07 Distant masses',932)
  // Only silhouette detail on the far cross streets.
  for(const [x,z,w,d,h] of [[-111,-145,16,20,23],[-96,-156,12,15,31],[-82,-158,12,14,27],
    [-138,-118,31,10,15],[-130,-134,19,9,20],[48,149,23,12,12],[78,143,22,11,9],
    [111,141,17,19,14],[-128,136,32,6,12],[162,23,17,9,23],[163,-29,16,12,19]]){
    const s=z<0?1:-1
    record('skyline',x,z,w,d,h,0)
    box(x,z,1.57,w,d,h,'c4c5be')
    box(x,z,1.57+h,w+.47,d+.47,.279,cream)
    for(let y=3;y<h+1;y+=1.74){
      wall(x-w*.458,x+w*.458,z+s*(d/2+.065),y,y+.924,'78929c',0,1)
      side(x-Math.sign(x)*(w/2+.065),z-d*.396,z+d*.396,y,y+.923,'83989c',0,1)
    }
    for(let a=x-w*.45;a<x+w*.47;a+=3.4)box(a,z+s*(d/2+.14),1.57,.38,.31,h,cream)
  }
  for(const z of [133.92,140.54,147.71])for(let x=-75;x<83;x+=4.66)
    tree(x+2*rnd(),z+1.6*rnd(),5.84+rnd()*3.87,1.585)
  groups.at(-1).count=faces-groups.at(-1).first
  const size=faces*3
  return {distant:true,island:g.island,p:p.subarray(0,size*3),nm:nm.subarray(0,size),
    col:col.subarray(0,size),light:light.subarray(0,faces),surface:surface.subarray(0,faces),
    diameter:2.03*Math.sqrt(span)+3,size,visibleSize:size,bounds:new Float32Array(size*3),groups,blocks,roads,trunks,parking,lamps}
}
if(typeof module!=='undefined')module.exports=createStreetEdges
