/* Accelerated path. A single static VBO set holds every classroom, railing and
 * tree. Both renderers consume the same GLB, camera and cached CPU shadow map. */
function createCampusGL(canvas,viewer,g){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})
  if(!gl)return null
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  const software=info&&/swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  // JS rasterisation outperforms a software GPU on the midrange mobile preset.
  if(software&&!location.search.includes('forceGL'))return null
  const shared=`#version 300 es
  precision highp float;
  uniform vec3 X,Y,Z,eye,target,skyTop,skyBottom,sun,shade,tint,L,lx,ly;
  uniform vec2 size,center;
  uniform vec4 island;
  uniform float k,d,night,haze,shadowK,nearZ,ns,onFoot,distant;
  float project(float t){
    const float farZ=512.;
    return ((farZ+nearZ)*t-2.*farZ*nearZ)/(farZ-nearZ);
  }
  `
  const vertex=shared+`
  layout(location=0) in vec3 p;
  layout(location=1) in vec4 material;
  layout(location=2) in vec4 color;
  out vec3 shadowPos;
  flat out vec3 ambient;
  flat out vec3 direct;
  out float depth;
  void main(){
    vec3 v=p-target;
    float viewZ=dot(Z,p);
    float t=d>0.?d-dot(v,Z):1.;
    float scale=k*(d>0.?d:1.);
    vec2 q=(center*t+scale*vec2(dot(v,X),dot(v,Y)))*2./size-t;
    gl_Position=vec4(q.x,-q.y,d>0.?project(t):-viewZ/300.,t);
    vec3 normal=material.xyz;
    vec3 N=(dot(normal,d>0.?eye-p:Z)<0.)?-normal:normal;
    float cosine=max(0.,dot(N,L));
    float bias=min(distant>0.?2.:.53,(distant>0.?1.35:.99)/shadowK/max(.085,cosine));
    vec3 t0=p-vec3(0.,6.,0.);
    shadowPos=vec3(ns*.5+shadowK*vec2(dot(lx,t0),dot(ly,t0)),dot(p,L)+bias);
    float fill=.81+.166*N.y-.046*N.x+.022*N.z;
    float kind=round(material.w*127.);
    float facing=clamp(abs(dot(N,Z)),0.,1.);
    float fresnel=(1.-facing)*(1.-facing);
    float highlight=(kind==1.||kind==2.)?pow(max(0.,dot(N,normalize(Z+L))),16.):0.;
    float reflection=kind==1.?7.+fresnel*19.:kind==2.?4.+fresnel*14.:0.;
    vec3 paint=color.rgb;
    if(kind==3.)paint.r*=1.18;
    if(kind==4.)paint*=vec3(1.355,1.48,1.16);
    ambient=(paint*fill+reflection/255.)*shade+tint;
    direct=paint*pow(cosine,.637)*.98*(sun-.81*shade)+sun*highlight*(kind==2.?31.:9.)/255.;
    if(night>0.&&color.a>0.){
      ambient=color.a>.99?vec3(1.,.882,.58):vec3(1.,.812,.537)*(.32+color.a*.654);
      direct=vec3(0.);
    }
    depth=d>0.?t-max(6.,d-54.):6.-viewZ;
  }`
  const fragment=shared+`
  in vec3 shadowPos;
  flat in vec3 ambient;
  flat in vec3 direct;
  in float depth;
  uniform highp sampler2D shadowMap;
  out vec4 frag;
  float sampleLight(ivec2 p){return step(texelFetch(shadowMap,p,0).x,shadowPos.z);}
  void main(){
    ivec2 p=ivec2(shadowPos.xy);
    vec2 f=fract(shadowPos.xy);
    float s=mix(mix(sampleLight(p),sampleLight(p+ivec2(1,0)),f.x),
                mix(sampleLight(p+ivec2(0,1)),sampleLight(p+ivec2(1,1)),f.x),f.y);
    float fog=distant>0.?clamp(depth*.005*haze,0.,.58):clamp(depth*.00175*haze,0.,.14);
    vec3 air=distant>0.?mix(skyTop,skyBottom,.75):skyTop;
    frag=vec4(mix(ambient+s*direct,air,fog),1.);
  }`
  const skyVertex=shared+`
  void main(){
    gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,1.,1.);
  }`
  const skyFrag=shared+`
  out vec4 frag;
  void main(){
    vec2 pixel=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y);
    vec2 uv=(pixel-center)/(k*max(d,.01));
    float a=d>0.?clamp(.8*uv.y+.82+Z.y*.39,0.,1.):pixel.y/size.y;
    frag=vec4(mix(skyTop,skyBottom,a),1.);
    if(onFoot>0.){
      float down=max(0.,Z.y-uv.y*Y.y);
      vec3 verge=vec3(162.,174.,158.)*sun*(.89/255.)+tint;
      frag.rgb=mix(frag.rgb,verge,down/(.034+down));
    }
    gl_FragDepth=1.;
    if(d==0.&&Z.y>.16){
      vec2 xy=(pixel-center)/k;
      vec3 plane=target+xy.x*X+xy.y*Y;
      plane+=(-.45-plane.y)*Z/Z.y;
      vec2 v=max(abs(plane.xz-island.xy+.95*L.xz/L.y)-island.zw+3.8,vec2(0.));
      float r=dot(v,v);
      float contact=.29*exp(-r*.036)+.069*exp(-r*.008);
      frag.rgb*=1.-contact*vec3(1.,.83,.72);
    }
    if(d>0.&&eye.y<8.&&eye.z>island.y+island.w-.02){
      vec3 ray=uv.x*X+uv.y*Y-Z;
      float t=(1.602-eye.y)/ray.y;
      vec3 p=eye+ray*t;
      if(ray.y<0.&&t>nearZ&&t<400.&&p.z>=island.y+island.w-.02){
        vec2 v=(p.xz-vec2(0.,island.y+island.w))/1.68;
        vec2 joint=abs(v-round(v));
        float tile=.988+.009*cos(dot(floor(v),vec2(16.,21.)));
        float f=tile-.081*clamp(1.-min(joint.x,joint.y)*80.,0.,1.);
        frag=vec4(f*(vec3(.835,.78,.694)*sun*.92+tint),1.);
        gl_FragDepth=.5+.5*project(t)/t;
      }
    }
  }`
  function link(vs,fs){
    const p=gl.createProgram()
    for(const [type,code] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
      gl.attachShader(p,s);gl.deleteShader(s)
    }
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    const uniforms={}
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
      const name=gl.getActiveUniform(p,i).name;uniforms[name]=gl.getUniformLocation(p,name)
    }
    return {p,uniforms}
  }
  const building=link(vertex,fragment),background=link(skyVertex,skyFrag)
  function upload(g){
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao)
    const colors=new Uint8Array(g.size*4),normals=new Int8Array(g.size*4)
    let sparse=[],sparseCampus=0
    for(let i=0;i<g.size;i+=3){
      for(let j=0;j<3;j++){
        for(let n=0;n<3;n++){
          colors[(i+j)*4+n]=g.col[i+n]
          normals[(i+j)*4+n]=Math.round(127*g.nm[i+n])
        }
        colors[(i+j)*4+3]=g.light[i/3]
        normals[(i+j)*4+3]=g.surface[i/3]
      }
      const p=g.p,s=i*3
      // Tiny end caps and twigs can be skipped when much smaller than one pixel.
      let max=0
      for(let k=0;k<3;k++)max=Math.max(max,Math.abs(p[s+k]-p[s+k+3]),Math.abs(p[s+k]-p[s+k+6]))
      if(max>.085)sparse.push(i,i+1,i+2)
      if(i+3===g.campusSize)sparseCampus=sparse.length
    }
    for(const [loc,data,n,type] of [[0,g.p,3,gl.FLOAT],[1,normals,4,gl.BYTE],[2,colors,4,gl.UNSIGNED_BYTE]]){
      const buf=gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
      gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,n,type,loc!==0,0,0)
    }
    const sparseCount=sparse.length
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(sparse),gl.STATIC_DRAW)
    sparse=null
    const texture=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,texture)
    for(const id of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,id,gl.NEAREST)
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL)
    return {vao,texture,sparseCount,sparseCampus}
  }
  const main=upload(g)
  let skyline
  return function draw(o,w,h,mode,small,quick,rect){
    const c=viewer.cam(o,w,h,small,false,rect)
    const t=viewer.themes[mode],nearby=viewer.shadow(g,t,small)
    gl.viewport(0,0,w,h)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    const rgb=v=>viewer.rgb(v).map(x=>x/255)
    // Keep the full model in front of the near plane. At aerial distances
    // a street-level near plane would round thin road markings into the asphalt.
    const axis=c.b[2],minDepth=c.d+axis[0]*c.t[0]+axis[1]*(c.t[1]-6)+axis[2]*c.t[2]-g.diameter*.5
    const nearZ=c.d>=100?Math.max(viewer.NEAR,Math.min(12,minDepth)):viewer.NEAR
    const values={island:g.island,size:[w,h],center:[c.cx,c.cy],k:c.k,d:c.d,nearZ,target:c.t,eye:c.eye,X:c.b[0],Y:c.b[1],Z:c.b[2],skyTop:rgb(c.d?t.sky:t.top),skyBottom:rgb(c.d?t.horizon:t.bot),shade:t.shade,sun:t.sun,tint:t.tint.map(x=>x/255),night:mode===3?1:0,haze:t.haze}
    values.L=nearby.light.b[2]
    values.onFoot=c.foot?1:0
    function use({p,uniforms}){
      gl.useProgram(p)
      for(const [name,id] of Object.entries(uniforms)){
        const a=values[name]
        if(name==='shadowMap')gl.uniform1i(id,0)
        else if(typeof a==='number')gl.uniform1f(id,a)
        else if(a.length===2)gl.uniform2fv(id,a)
        else if(a.length===4)gl.uniform4fv(id,a)
        else gl.uniform3fv(id,a)
      }
    }
    use(background)
    gl.drawArrays(gl.TRIANGLES,0,3)
    function layer(scene,buffers){
      const s=scene.distant?viewer.shadow(scene,t,true,nearby):nearby,{ns,light}=s
      gl.bindVertexArray(buffers.vao)
      gl.bindTexture(gl.TEXTURE_2D,buffers.texture)
      if(s!==buffers.previous){
        gl.texImage2D(gl.TEXTURE_2D,0,gl.R32F,ns,ns,0,gl.RED,gl.FLOAT,s.map)
        buffers.previous=s
      }
      Object.assign(values,{lx:light.b[0],ly:light.b[1],L:light.b[2],shadowK:light.k,ns,distant:scene.distant?1:0})
      use(building)
      if(quick&&(!c.d||c.d>=100)&&c.k<8)gl.drawElements(gl.TRIANGLES,g.showDistrict?buffers.sparseCount:buffers.sparseCampus,gl.UNSIGNED_INT,0)
      else {
        const start=c.foot&&scene.plinth||0
        gl.drawArrays(gl.TRIANGLES,start,scene.visibleSize-start)
      }
    }
    if(c.foot){
      const town=viewer.outskirts(g)
      skyline??=upload(town)
      layer(town,skyline)
      gl.clear(gl.DEPTH_BUFFER_BIT)
    }
    layer(g,main)
    return c
  }
}
