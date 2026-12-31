/* Y-up, in the same relative units as the GLB. Build this index only on entering
 * walk mode. Partition the original triangles, not a second set of floor plans. */
function createFooting(g){
  'use strict'
  const {p,nm,part,names,island:[cx,cz,rx,rz]}=g
  const eyeHeight=.98,radius=.19,step=.15
  const stride=.055,guard=radius+.003,head=eyeHeight+guard
  const xmin=cx-rx,zmin=cz-rz,width=Math.ceil(rx*2)+1,height=Math.ceil(rz*2)+1
  const grid=new Array(width*height)
  const column=x=>Math.floor(x-xmin),row=z=>Math.floor(z-zmin)
  // Ignore the display plinth and paint. Include the low stairs on the dais
  // facing the track. Roofs, parked cars and stair flights are not terrain.
  const caps=names.map(n=>n==='Field side - Colonnade and platform'?2.015:
    n==='Stone - Median'?1.74:n==='Stone - Athletics'?1.684:
    n==='Stone - Basketball and badminton'?1.657:1.845)
  const skip=names.map(n=>/^Stone - (Street island|Street markings|Drainage)$/.test(n))
  const median=names.indexOf('Stone - Median')
  const floors=names.map(n=>/^(Stone|West|East|Atrium|Stair|Rear|Field side|District - Stone)/.test(n))
  for(let k=0,i=0;i<p.length;i+=9,k++){
    const group=part[k]
    if(skip[group])continue
    const lo=Math.min(p[i+1],p[i+4],p[i+7]),hi=Math.max(p[i+1],p[i+4],p[i+7])
    if(lo>2.015+head||hi<1.599)continue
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
  // Clip each edge to the walker's height band BEFORE projecting it. Otherwise
  // the high end of a ramp blocks its foot, and overhead branches block paths.
  // A triangle cut by two parallel planes has at most five vertices.
  const polygon=new Float64Array(10)
  function slice(i,low,high){
    let n=0
    for(let a=i+6,b=i;b<=i+6;a=b,b+=3){
      const y=p[a+1],v=p[b+1]
      if(y>=low&&y<=high){polygon[n++]=p[a];polygon[n++]=p[a+2]}
      const first=y<v?low:high,last=y<v?high:low
      for(let j=0;j<2;j++){
        const plane=j===0?first:last
        if((y<plane&&v>plane)||(y>plane&&v<plane)){
          const t=(plane-y)/(v-y)
          polygon[n++]=p[a]+t*(p[b]-p[a])
          polygon[n++]=p[a+2]+t*(p[b+2]-p[a+2])
        }
      }
    }
    return n
  }
  // Contact normal of the nearest face, edge or corner in the body-height band.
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
      // Retain the full toe of the raised traffic island as a road barrier.
      const n=slice(i,part[i/9]===median?y:y+step,y+head)
      let s=0
      for(let a=n-2,b=0;b<n;a=b,b+=2){
        const u=polygon[b]-polygon[a],v=polygon[b+1]-polygon[a+1],dx=x-polygon[a],dz=z-polygon[a+1]
        const d=u*u+v*v,t=d?Math.min(1,Math.max(0,(u*dx+v*dz)/d)):0
        const ex=dx-u*t,ez=dz-v*t,dist=ex*ex+ez*ez
        if(dist<best){best=dist;nx=ex;nz=ez}
        s+=Math.sign(u*dz-v*dx)
      }
      if(n>=6&&Math.abs(s)===n/2)return null
    }
    if(best<guard*guard)return null
    return {x,y,z}
  }
  const spawn=probe(0,45.5)
  // A shared point can have ample headroom yet be trapped inside a curved
  // window or a ring of low planters. Look for an actual path from that point
  // to the gate. Test every link with the same substeps as walking, without
  // wall sliding (which would change the endpoint). Never snap a shared pose.
  function connected(a,b){
    const dx=b.x-a.x,dz=b.z-a.z,n=Math.ceil(Math.hypot(dx,dz)/stride)
    let y=a.y
    for(let j=1;j<n;j++){
      const q=probe(a.x+dx*j/n,a.z+dz*j/n)
      if(!q||Math.abs(q.y-y)>step)return false
      y=q.y
    }
    return Math.abs(b.y-y)<=step
  }
  // Search only when loading a link. A coarse grid guides the search, while
  // the continuous triangle probes decide if a passage is clear.
  const scale=4,w=width*scale,h=height*scale
  const sx=Math.round((spawn.x-xmin)*scale),sz=Math.round((spawn.z-zmin)*scale)
  const index=(x,z)=>(sz+Math.round((z-spawn.z)*scale))*w+sx+Math.round((x-spawn.x)*scale)
  let reach
  function accessible(pos){
    if(!reach){
      reach=new Uint8Array(w*h)
      reach[index(spawn.x,spawn.z)]=1
    }
    const seen=[],front=[]
    let best=Infinity
    function visit(a,k){
      if(reach[k]===2)return false
      const x=spawn.x+(k%w-sx)/scale,z=spawn.z+(Math.floor(k/w)-sz)/scale
      const b=probe(x,z)
      if(!b||!connected(a,b))return false
      if(reach[k]===1)return true
      reach[k]=2;seen.push(k)
      // Explore towards the gate first; detours around buildings remain
      // on the frontier.
      const d=Math.round(scale*Math.hypot(spawn.x-x,spawn.z-z))
      if(!front[d])front[d]=[]
      front[d].push({k,b})
      best=Math.min(best,d)
      return false
    }
    function seed(q){
      const i=index(q.x,q.z)
      return visit(q,i)||visit(q,i-1)||visit(q,i+1)||visit(q,i-w)||visit(q,i+w)
    }
    function search(){
      while(best<front.length){
        if(!front[best]?.length){best++;continue}
        const {k,b}=front[best].pop()
        if(visit(b,k-1)||visit(b,k+1)||visit(b,k-w)||visit(b,k+w))return true
      }
      return false
    }
    let found=seed(pos)||search()
    // The free space around posts or rounded edges can be thinner than the
    // grid spacing. Follow the normal walking solver out of the gap first.
    for(let i=0;i<8&&!found;i++){
      const dx=Math.cos(i*Math.PI/4)/scale,dz=Math.sin(i*Math.PI/4)/scale
      let a=pos
      for(let j=0;j<12;j++){
        const b=move(a,dx,dz)
        if(b===a)break
        if(seed(b)||search()){found=true;break}
        a=b
      }
    }
    // All visited nodes are connected through pos. Persist only proven
    // paths; another sub-grid point may connect along a different approach.
    for(const k of seen)reach[k]=found?1:0
    return found
  }
  function locate(x,z){
    const q=Number.isFinite(x)&&Number.isFinite(z)&&probe(x,z)
    return q&&accessible(q)?q:null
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
