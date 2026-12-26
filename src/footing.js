/* Y-up, in the same relative units as the GLB. Build this index only on entering
 * walk mode. Partition the original triangles, not a second set of floor plans. */
function createFooting(g){
  'use strict'
  const {p,nm,part,names,island:[cx,cz,rx,rz]}=g
  const eyeHeight=.98,radius=.19,head=1.15,step=.15
  const stride=.055,guard=radius+.003
  const xmin=cx-rx,zmin=cz-rz,width=Math.ceil(rx*2)+1,height=Math.ceil(rz*2)+1
  const grid=new Array(width*height)
  // A shared position can appear *inside* a closed building without touching
  // any of its walls. To disallow this, flood the accessible side of a single
  // horizontal cut common to all walkers. Mark an 8-connected line of cells
  // for each cut segment, flood with 4 neighbours. The cell diagonal is less
  // than the body radius. This mask never rounds or constrains the actual walk.
  const cut=2.513,scale=8,w=width*scale,h=height*scale,mask=new Uint8Array(w*h)
  const index=(x,z)=>Math.floor((z-zmin)*scale)*w+Math.floor((x-xmin)*scale)
  function slice(i){
    let x,z
    for(let a=i+6,b=i;b<=i+6;a=b,b+=3){
      if((p[a+1]<cut)===(p[b+1]<cut))continue
      const t=(cut-p[a+1])/(p[b+1]-p[a+1])
      const u=p[a]+t*(p[b]-p[a]),v=p[a+2]+t*(p[b+2]-p[a+2])
      if(x===undefined){x=u;z=v;continue}
      const n=Math.ceil(Math.max(Math.abs(x-u),Math.abs(z-v))*scale)+1
      for(let j=0;j<=n;j++)mask[index(x+(u-x)*j/n,z+(v-z)*j/n)]=1
    }
  }
  function flood(source){
    const queue=new Int32Array(w*h)
    let at=0,end=0
    function visit(k){
      if(!mask[k]){mask[k]=2;queue[end++]=k}
    }
    mask.fill(1,0,w);mask.fill(1,-w)
    for(let j=0;j<h;j++)mask[j*w]=mask[j*w+w-1]=1
    visit(source)
    while(at<end){
      const k=queue[at++]
      visit(k-1);visit(k+1);visit(k-w);visit(k+w)
    }
  }
  const column=x=>Math.floor(x-xmin),row=z=>Math.floor(z-zmin)
  // Ignore the display plinth and paint. Include the low stairs on the dais
  // facing the track. Roofs, parked cars and stair flights are not terrain.
  const caps=names.map(n=>n==='Field side - Colonnade and platform'?2.015:
    n==='Stone - Median'?1.74:n==='Stone - Athletics'?1.684:
    n==='Stone - Basketball and badminton'?1.657:1.845)
  const skip=names.map(n=>/^Stone - (Street island|Street markings|Drainage)$/.test(n))
  const floors=names.map(n=>/^(Stone|West|East|Atrium|Stair|Rear|Field side|District - Stone)/.test(n))
  for(let k=0,i=0;i<p.length;i+=9,k++){
    const group=part[k]
    if(skip[group])continue
    const lo=Math.min(p[i+1],p[i+4],p[i+7]),hi=Math.max(p[i+1],p[i+4],p[i+7])
    if(lo>2.015+head||hi<1.599)continue
    if(lo<=cut&&hi>=cut)slice(i)
    const top=floors[group]&&hi<=caps[group]&&nm[k*3+1]>.90
    // Paint on the athletics pitches is offset slightly to avoid z-fighting.
    // One face can be a tread from the top and a high edge from the side.
    // Decide step clearance relative to local ground, not global grade.
    const wall=hi>1.6+step
    if(!top&&!wall)continue
    const a=column(Math.min(p[i],p[i+3],p[i+6])-guard),b=column(Math.max(p[i],p[i+3],p[i+6])+guard)
    const c=row(Math.min(p[i+2],p[i+5],p[i+8])-guard),d=row(Math.max(p[i+2],p[i+5],p[i+8])+guard)
    for(let j=c;j<=d;j++)for(let l=a;l<=b;l++){
      const cell=grid[j*width+l]??={tops:[],walls:[]}
      if(top)cell.tops.push(i)
      if(wall)cell.walls.push(i)
    }
  }
  function ground(cell,x,z){
    let y=-Infinity
    for(const i of cell.tops){
      const ax=p[i],az=p[i+2],bx=p[i+3]-ax,bz=p[i+5]-az,cx=p[i+6]-ax,cz=p[i+8]-az
      const dx=x-ax,dz=z-az,det=bx*cz-bz*cx
      // All upward faces have negative determinant in XZ.
      const b=(dx*cz-dz*cx)/det,c=(bx*dz-bz*dx)/det
      if(b>=-1e-6&&c>=-1e-6&&b+c<=1.000001)
        y=Math.max(y,p[i+1]+b*(p[i+4]-p[i+1])+c*(p[i+7]-p[i+1]))
    }
    return y
  }
  // Contact normal of the nearest face, edge or corner in the body-height
  // band. Projecting sloping obstacles is conservative for overhanging foliage.
  let nx=0,nz=0
  function probe(x,z){
    nx=nz=0
    if(!(Math.abs(x-cx)<rx-1-guard&&Math.abs(z-cz)<rz-1-guard))return null
    const cell=grid[row(z)*width+column(x)]
    if(!cell)return null
    const y=ground(cell,x,z)
    if(!Number.isFinite(y))return null
    let best=guard*guard
    for(const i of cell.walls){
      if(Math.min(p[i+1],p[i+4],p[i+7])>y+head||Math.max(p[i+1],p[i+4],p[i+7])<=y+step)continue
      let s=0
      for(let a=i+6,b=i;b<=i+6;a=b,b+=3){
        const u=p[b]-p[a],v=p[b+2]-p[a+2],dx=x-p[a],dz=z-p[a+2]
        const d=u*u+v*v,t=d?Math.min(1,Math.max(0,(u*dx+v*dz)/d)):0
        const ex=dx-u*t,ez=dz-v*t,dist=ex*ex+ez*ez
        if(dist<best){best=dist;nx=ex;nz=ez}
        s+=Math.sign(u*dz-v*dx)
      }
      if(Math.abs(s)===3)return null
    }
    if(best<guard*guard)return null
    return {x,y,z}
  }
  const spawn=probe(0,45.5)
  flood(index(spawn.x,spawn.z))
  function locate(x,z){
    return Number.isFinite(x)&&Number.isFinite(z)&&mask[index(x,z)]===2?probe(x,z):null
  }
  function move(pos,dx,dz){
    const travel=Math.hypot(dx,dz)
    if(!travel||!Number.isFinite(travel))return pos
    // A substep is shorter than the diameter of even a grazing collision:
    // sqrt(guard² - (stride/2)²) > radius. A missed frame cannot skip a fence.
    const n=Math.ceil(travel/stride),count=Math.min(n,Math.ceil(4*(rx+rz)/stride))
    dx/=n;dz/=n
    for(let j=0;j<count;j++){
      const {x,y,z}=pos
      function tryStep(u,v){
        const q=probe(x+u,z+v)
        return q&&Math.abs(q.y-y)<=step?q:null
      }
      let q=tryStep(dx,dz)
      if(!q){
        const len=nx*nx+nz*nz
        if(len){
          const t=Math.min(0,(dx*nx+dz*nz)/len)
          if(t<0)q=tryStep(dx-t*nx,dz-t*nz)
        }
        if(!q&&dx&&dz)q=tryStep(dx,0)||tryStep(0,dz)
      }
      if(!q||Math.hypot(q.x-x,q.z-z)<1e-9)break
      pos=q
    }
    return pos
  }
  return {spawn,locate,move,eyeHeight,radius}
}
if(typeof module!=='undefined')module.exports=createFooting
