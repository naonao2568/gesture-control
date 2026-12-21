// ASTRA. All coordinates are in units of half the viewport height.
function createUniverse(canvas) {
  const gl=canvas.getContext("webgl",{alpha:false,antialias:false,preserveDrawingBuffer:false})
  if(!gl) throw Error("请用支持 WebGL 的浏览器打开，并启用硬件加速")
  const common=`
    precision highp float;
    uniform vec2 size,rot;
    uniform float t,scale,tilt,bh,boom,warp,travel,pulse,pass;
    vec2 spin(vec2 p,vec2 a){return vec2(p.x*a.x-p.y*a.y,p.y*a.x+p.x*a.y);}
    vec2 turn(vec2 p,float a){return spin(p,vec2(cos(a),sin(a)));}
  `
  function program(vert,frag){
    const p=gl.createProgram()
    for(const [type,src] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
      const s=gl.createShader(type)
      gl.shaderSource(s,common+src)
      gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
      gl.attachShader(p,s)
    }
    gl.bindAttribLocation(p,0,"data")
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    const loc={}
    for(const k of "size rot t scale tilt bh boom warp travel pulse pass".split(" "))loc[k]=gl.getUniformLocation(p,k)
    return loc.p=p,loc
  }
  const quad=`attribute vec2 data;
    varying vec2 uv;
    void main(){uv=data;gl_Position=vec4(data,0.,1.);}`
  const nebula=program(quad,`
    varying vec2 uv;
    float hash(vec2 p){vec3 v=fract(p.xyx*vec3(.1031,.1030,.0973));v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
    float noise(vec2 p){
      vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
      return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
    }
    float fbm(vec2 p){
      float s=0.,w=.54;
      for(int i=0;i<7;i++){s+=w*noise(p);p=mat2(1.68,1.26,-1.26,1.68)*p+13.2;w*=.51;}
      return s;
    }
    void main(){
      vec2 p=uv*vec2(size.x/size.y,1.);
      float a=fbm(p*2.1+2.9),b=fbm(p*3.2+a*2.);
      float v=fbm(p*3.+b*2.8);
      float d=abs(p.y-.37*p.x+.20*sin(p.x*3.)+.44*(a-.5));
      float mist=exp(-1.7*d)*(b*.55+v*.5);
      vec3 c=vec3(.006,.012,.035)+mix(vec3(.23,.105,.42),vec3(.035,.25,.41),smoothstep(.28,.7,a))*mist*mist;
      c+=vec3(.055,.14,.36)*exp(-1.92*dot(p,p));
      c*=1.-.45*smoothstep(.55,1.55,length(uv));
      gl_FragColor=vec4(c+hash(gl_FragCoord.xy)*.004,1.);
    }`)
  const space=program(quad,`
    varying vec2 uv;
    uniform sampler2D bg;
    void main(){
      vec2 p=uv*vec2(size.x/size.y,1.);
      float len=length(p),r=len/scale;
      vec2 q=spin(p,rot*vec2(1.,-1.))/scale;
      vec3 c=texture2D(bg,uv*.5+.5).rgb;
      float d=length(q*vec2(1.,1./(abs(tilt)*.68+.31)));
      float h=length(q*vec2(1.,4.));
      vec3 amber=vec3(1.,.44,.17),ice=vec3(.14,.58,1.);
      vec3 core=amber*(.38*exp(-d*7.)+.76*exp(-d*17.)+1.3*exp(-d*42.))
                 +vec3(1.,.85,.58)*2.*exp(-d*68.);
      core+=vec3(1.,.65,.37)*exp(-abs(q.y)*390.-abs(q.x)*6.)*.44;
      float edge=abs(r-.182);
      float ring=.077/(edge+.012)*.095+1.42*exp(-edge*280.);
      vec3 acc=amber*(ring+exp(-h*4.)*.48+exp(-abs(q.y)*53.-r*2.));
      acc+=vec3(1.,.87,.64)*exp(-edge*670.);
      c=mix(c+core,c*.74+acc,bh);
      c*=1.-bh*(1.-smoothstep(.173,.183,r));
      c=mix(c,c*.72+ice*(.23*exp(-len*3.)+.3*exp(-abs(len-.18)*13.)),warp);
      c+=vec3(.42,.7,1.)*pulse*(exp(-len*2.)+.18*exp(-abs(len-(1.-pulse)*2.7)*19.));
      gl_FragColor=vec4(c,1.);
    }`)
  const cloud=program(`
    attribute vec4 data;
    attribute vec4 seed;
    varying vec3 rgb;
    varying vec2 dir;
    varying float kind,streak;
    void main(){
      float r=data.x,a=data.y,z=data.z,l=data.w;
      float rnd=seed.x,s=seed.y,hot=seed.z,star=seed.w;
      float px=clamp(size.y/920.,.65,2.);
      float light=.74+.26*sin(t*(1.2+2.*s)+a*137.);
      vec2 pos;
      float diam;
      kind=0.;streak=0.;dir=vec2(1.,0.);
      if(pass>1.5){
        pos=vec2(r*size.x/size.y,a)+.018*rot*rnd;
        diam=(1.+l*l*2.8)*px;
        rgb=mix(vec3(.42,.62,1.),vec3(1.,.83,.6),hot*hot)*(.18+.72*s)*light;
        rgb*=smoothstep(.175*bh,.19*bh+.0001,length(pos)/scale);
        if(star>.982){kind=1.;diam=(9.+s*23.)*px;rgb*=1.8;}
      }else{
        float ra=mix(r,.185+pow(r,1.6)*.96,bh);
        float angle=a+t*.12+.29*sin(t*.21+3.*r)+bh*(s*6.28+2.3/(.23+ra));
        vec3 v=vec3(ra*cos(angle),ra*sin(angle),z*(1.-bh*.83));
        float k=mix(tilt,.185,bh);
        v.yz=mat2(k,sqrt(1.-k*k),-sqrt(1.-k*k),k)*v.yz;
        float depth=clamp(3.75/(3.75-v.z),.52,1.85);
        pos=v.xy*depth;
        float radius=length(pos);
        float occlude=mix(1.,smoothstep(.179,.185,radius),bh);
        float jet=floor(hot*137.);
        float phi=jet*2.39996+.045*(l-.5)+.027*sin(6.*s+jet);
        vec3 ray=vec3(cos(phi),sin(phi),0.);
        ray.z=2.*s-1.;ray.xy*=sqrt(1.-ray.z*ray.z);
        float dist=(.08+1.25*pow(rnd,1.16)+.26*r)*(.86+.29*cos(jet*7.+s));
        vec2 spark=ray.xy*dist*2.6/max(1.,2.6-ray.z*dist);
        pos=mix(pos,turn(spark,.12*t+boom*1.4),boom);
        pos=spin(pos,rot)*scale;
        float temp=smoothstep(.04,.64,r+.34*(hot-.54));
        vec3 cool=mix(vec3(.22,.49,1.),vec3(.34,.88,1.),smoothstep(-1.,1.,sin(a*1.8+2.*r+hot)));
        cool=mix(cool,vec3(.68,.51,1.),smoothstep(.70,1.,hot));
        vec3 warm=mix(vec3(1.,.34,.12),vec3(1.,.84,.58),hot);
        rgb=mix(warm,cool,temp);
        if(s>.86)rgb=mix(rgb,vec3(.94,.97,1.),.68);
        if(s<.048)rgb=vec3(1.,.63,.34);
        rgb=mix(rgb,mix(warm,vec3(.34,.66,1.),smoothstep(.39,1.,ra+hot*.35)),bh);
        rgb=mix(rgb,mix(vec3(.16,.68,1.),vec3(1.,.27,.07),hot)*1.25,boom);
        diam=(.78+2.45*l*l)*px*depth*sqrt(scale);
        float energy=(.15+.78*l*l)*(.58+.42*light)*(.82+.38*depth);
        if(pass>.5){
          diam=(17.+33.*l)*px*sqrt(scale);
          energy=(.016+.03*l)*(.65+.35*light);
          kind=2.;
        }else if(star>.996){
          diam=(10.+25.*l)*px*sqrt(scale);
          energy=1.55*light;kind=1.;
        }
        rgb*=energy*mix(occlude,1.,boom)*mix(.61,1.,smoothstep(.5,1.12,scale));
        if(warp>.001){
          float f=fract(rnd+travel*(.75+.36*s));
          float radiusW=(.025+pow(f,3.)*2.74)*(.7+r*.3);
          vec2 aim=turn(vec2(1,0),a*4.3+2.7*rnd+t*.13);
          pos=mix(pos,aim*radiusW,warp);
          float w=smoothstep(.1,.45,f)*(.24+.76*hot);
          if(pass<.5 && l<.004){
            rgb=mix(rgb,mix(vec3(.11,.39,1.),vec3(.57,1.,.98),hot)*w,warp);
            float trail=smoothstep(.38,1.,warp);
            diam=mix(diam,(2.+pow(f,5.)*119.)*px,trail);
            streak=smoothstep(0.,.06,trail);dir=aim;
          }else rgb*=1.-smoothstep(.0,.85,warp);
        }
      }
      gl_Position=vec4(pos*vec2(size.y/size.x,1.),0.,1.);
      gl_PointSize=max(1.,diam);
    }`,`
    varying vec3 rgb;
    varying float kind,streak;
    varying vec2 dir;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float d=dot(p,p);
      if(d>1.)discard;
      float glow=exp(-4.8*d);
      if(kind>.5&&kind<1.5){
        vec2 a=abs(p);
        glow=exp(-d*210.)+.28*exp(-d*12.)+.31*exp(-min(a.x,a.y)*66.-3.*sqrt(d));
      }else if(kind>1.5)glow=exp(-5.5*d);
      if(streak>.001){
        float delta=abs(dot(p,dir.yx));
        glow=mix(glow,exp(-delta*max(2.,gl_FragCoord.w*36.))*(1.-d),streak);
      }
      gl_FragColor=vec4(rgb*glow,1.);
    }`)
  const seedLoc=gl.getAttribLocation(cloud.p,"seed")
  function buffer(arr) {
    const b=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,b)
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(arr),gl.STATIC_DRAW)
    return b
  }
  const rect=buffer([-1,-1,1,-1,-1,1,1,1])
  let state=812673
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const normal=()=>Math.sqrt(-2*Math.log(Math.max(1e-8,rand())))*Math.sin(6.283185*rand())
  const count=175000,skyCount=5200,points=[]
  for(let i=0;i<count;i++){
    const r=.008+Math.pow(rand(),.88)*1.09*(.68+.38*rand())+Math.abs(normal())*.028
    const branch=Math.floor(rand()*3),filament=Math.floor(rand()*6)
    const width=rand()<.69?.042:.19
    let a=branch*2.094395+3.55*Math.log(.23+r)+.09*Math.cos(r*12+branch)
    a+=normal()*width/(r+.28)+.077*(filament-2.5)+.098*Math.sin(12*r+filament*9+branch)
    if(rand()<.14)a=rand()*6.2832
    let z=normal()*(.016+.047*Math.exp(-r*4)+.024*r)*(width>.1?1.9:.65)
    points.push(r,a,z,rand()**2,rand(),rand(),rand(),rand())
  }
  for(let i=0;i<skyCount;i++)points.push(rand()*2.1-1.05,rand()*2.1-1.05,0,rand()**3,rand(),rand(),rand(),rand())
  const stars=buffer(points)
  const tex=gl.createTexture(),fbo=gl.createFramebuffer()
  gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  for(const d of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,d,gl.CLAMP_TO_EDGE)
  function drawQuad(p){
    gl.useProgram(p.p)
    gl.bindBuffer(gl.ARRAY_BUFFER,rect)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0)
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
  }
  let W,H
  function resize(){
    let ratio=Math.min(devicePixelRatio,1.75,Math.sqrt(2950000/(innerWidth*innerHeight)))
    W=canvas.width=Math.max(1,Math.round(innerWidth*ratio))
    H=canvas.height=Math.max(1,Math.round(innerHeight*ratio))
    gl.disable(gl.BLEND)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
    gl.viewport(0,0,W,H)
    gl.useProgram(nebula.p)
    gl.uniform2f(nebula.size,W,H)
    drawQuad(nebula)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  }
  resize()
  addEventListener('resize',resize)
  gl.blendFunc(gl.ONE,gl.ONE)
  return function draw({t,angle,zoom,tilt,bh,boom,warp,travel,pulse}){
    const scale=Math.min(1.39,W/H*1.04)*zoom
    for(const p of [space,cloud]){
      gl.useProgram(p.p)
      gl.uniform2f(p.size,W,H)
      gl.uniform2f(p.rot,Math.cos(angle),Math.sin(angle))
      for(const [k,v] of Object.entries({t,scale,tilt,bh,boom,warp,travel,pulse}))gl.uniform1f(p[k],v)
    }
    gl.disable(gl.BLEND)
    drawQuad(space)
    gl.enable(gl.BLEND)
    gl.useProgram(cloud.p)
    gl.bindBuffer(gl.ARRAY_BUFFER,stars)
    gl.enableVertexAttribArray(seedLoc)
    gl.vertexAttribPointer(0,4,gl.FLOAT,false,32,0)
    gl.vertexAttribPointer(seedLoc,4,gl.FLOAT,false,32,16)
    function layer(pass,first,n){
      gl.uniform1f(cloud.pass,pass)
      gl.drawArrays(gl.POINTS,first,n)
    }
    layer(2,count,skyCount)
    if(warp<.98)layer(1,0,12500)
    layer(0,0,count)
    gl.disableVertexAttribArray(seedLoc)
  }
}
