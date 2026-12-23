// Ri's 3D face, drawn with a small WebGL shader. No library and no download. speaking(true) moves the mouth.
const FRAG = `precision highp float;
uniform vec2 res; uniform float t, open, blink, care; uniform vec2 look;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float ell(vec3 p,vec3 r){float a=length(p/r),b=length(p/(r*r));return a*(a-1.)/b;}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
vec3 head(vec3 p){p.y+=.02*sin(t*1.3);vec3 q=p-vec3(0.,-.9,0.);q.yz=rot(look.y*.35+.03*sin(t*.7))*q.yz;q.xz=rot(-look.x*.3-.05*sin(t*.45))*q.xz;q.xy=rot(care*.07)*q.xy;return q+vec3(0.,-.9,0.);}
vec2 near2(vec2 a,vec2 b){return a.x<b.x?a:b;}
float ball(vec3 p,float x,float y,float z,float r){return length(p-vec3(x,y,z))-r;}
vec3 clip(vec3 q){vec3 f=q-vec3(.66,.74,.60);f.xy=rot(.55)*f.xy;f.xz=rot(-.35)*f.xz;return f;}
vec2 map(vec3 p){
  vec3 q=head(p),s=vec3(abs(q.x),q.yz);
  float skin=ell(q-vec3(0.,-.14,0.),vec3(.84,.74,.76));
  skin=smin(skin,ell(s-vec3(.4,-.42,.3),vec3(.34,.28,.36)),.2);            // round cheeks
  skin=smin(skin,length(q-vec3(0.,-.33,.755))-.03,.05);                    // button nose
  skin=min(skin,cap(p,vec3(0.,-1.2,-.02),vec3(0.,-.75,-.02),.27));
  float hair=ell(q-vec3(0.,.3,-.2),vec3(.98,.8,.8)),k=.07;                // curls: soft balls that melt together
  hair=smin(hair,ball(s,.0,.98,-.05,.4),k); hair=smin(hair,ball(s,.46,.86,-.02,.38),k); hair=smin(hair,ball(s,.82,.56,.0,.34),k);
  hair=smin(hair,ball(s,.17,.44,.58,.27),k); hair=smin(hair,ball(s,.5,.38,.46,.27),k); hair=smin(hair,ball(s,.78,.2,.24,.25),k);
  hair=smin(hair,ball(s,.99,.1,.02,.27),k); hair=smin(hair,ball(s,1.05,-.27,.04,.29),k); hair=smin(hair,ball(s,1.0,-.65,.04,.28),k); hair=smin(hair,ball(s,.86,-.97,.02,.24),k);
  vec3 g=s-vec3(.315,-.17,.83); g.yz=rot(-.06)*g.yz; float glass=length(vec2(length(g.xy)-.245,g.z))-.021;
  glass=min(glass,cap(q,vec3(-.07,-.13,.835),vec3(.07,-.13,.835),.017)); glass=min(glass,cap(s,vec3(.56,-.15,.82),vec3(.86,-.08,.2),.016));
  vec3 b=p-vec3(0.,-1.72,-.05); float cloth=ell(b,vec3(.86,.66,.55)); vec3 c=p-vec3(0.,-1.05,.02); c.yz=rot(.22)*c.yz;
  cloth=smin(cloth,length(vec2(length(c.xz*vec2(.86,1.))-.4,c.y))-.14,.06);
  vec3 a=vec3(abs(p.x),p.yz); float cord=min(cap(a,vec3(.13,-1.14,.5),vec3(.15,-1.38,.55),.02),length(a-vec3(.15,-1.4,.555))-.03);
  vec3 f=clip(q); float fe=ell(f,vec3(.17,.25,.05)); fe=min(fe,cap(f,vec3(0.,-.2,0.),vec3(-.02,-.36,-.02),.018));
  vec2 o=vec2(skin,1.); o=near2(o,vec2(hair,3.)); o=near2(o,vec2(cloth,4.)); o=near2(o,vec2(glass,5.)); o=near2(o,vec2(fe,6.)); o=near2(o,vec2(cord,7.));
  return o;
}
vec3 nor(vec3 p){vec2 e=vec2(.002,-.002);return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x);}
void main(){
  vec2 uv=(2.*gl_FragCoord.xy-res)/res.y; vec3 ro=vec3(0.,-.1,6.),rd=normalize(vec3(uv*1.6,-6.)); ro.y+=.02;
  float d=4.2,best=9.,db=0.,al=1.; vec2 h,hb; bool hit=false;
  for(int i=0;i<56;i++){h=map(ro+rd*d);float px=h.x/(3.2/res.y);if(px<best){best=px;db=d;hb=h;}if(h.x<.0015){hit=true;break;}d+=h.x*.85;if(d>8.)break;}
  if(!hit){if(best>1.){gl_FragColor=vec4(0.);return;}al=1.-best;d=db;h=hb;}   // soft edge
  vec3 p=ro+rd*d,n=nor(p),q=head(p),c; float shine=.12;
  float ax=abs(q.x),glow=0.;
  if(h.y<1.5){
    c=vec3(.95,.72,.55);
    c=mix(c,vec3(.98,.45,.47),.62*smoothstep(1.,.35,length(vec2((ax-.56)/.17,(q.y+.45)/.115))));       // blush
    c=mix(c,vec3(.93,.52,.42),.35*smoothstep(.07,.0,length(q.xy-vec2(0.,-.33))));
    if(q.z>.2){
      vec2 e=vec2(ax-.3,q.y+.17); float shut=blink*.94;
      float d=length(e/vec2(.128,.158*(1.-shut)+.012)); float lashes=length((e-vec2(.0,.018*(1.-shut)))/vec2(.142,.17*(1.-shut)+.018));
      c=mix(c,vec3(.13,.07,.055),smoothstep(1.06,.98,lashes)*smoothstep(-.06,.03,e.y+.06*blink));
      vec3 iris=mix(vec3(.10,.055,.045),vec3(.46,.25,.14),1.-smoothstep(-.15,.07,e.y));
      c=mix(c,iris,smoothstep(1.05,.96,d)); 
      vec2 u=vec2(q.x-sign(q.x)*.3,q.y+.17)-look*vec2(.018,.014); float on=smoothstep(.5,.2,blink)*smoothstep(1.02,.95,d);
      c=mix(c,vec3(1.),on*smoothstep(1.,.86,length((u-vec2(.042,.058))/vec2(.043,.05)))); c=mix(c,vec3(1.),on*smoothstep(1.,.8,length((u-vec2(-.045,-.065))/.022)));
      glow=on*.35*smoothstep(1.,.8,length((u-vec2(.042,.058))/.045));
      float by=q.y-.105-.05*care*(1.-ax*3.)+.9*(ax-.3)*(ax-.3); c=mix(c,vec3(.33,.18,.11),.85*smoothstep(.02,.011,abs(by))*smoothstep(.11,.09,abs(ax-.3)));
      float mx=q.x/.115,cv=mix(1.1,.25,care)*q.x*q.x*3.,my=q.y+.545-cv;                                 // mouth
      float line=smoothstep(.019,.010,abs(my))*smoothstep(1.05,.9,abs(mx)); vec2 mo=vec2(q.x/(.085+.02*open),(q.y+.555+.03*open)/(.012+.085*open)); float hole=smoothstep(1.06,.94,length(mo)),op=smoothstep(.06,.18,open);
      vec3 in1=mix(vec3(.42,.10,.10),vec3(.95,.47,.48),smoothstep(-.1,-.45,mo.y)); c=mix(c,vec3(.45,.17,.13),line*(1.-op)); c=mix(c,in1,hole*op);
    }
  }else if(h.y<3.5){c=vec3(.40,.215,.12);}
  else if(h.y<4.5){c=vec3(.97,.60,.17);}
  else if(h.y<5.5){c=vec3(.50,.29,.17);shine=.6;}
  else if(h.y<6.5){vec3 f=clip(q);float d=length((f.xy-vec2(0.,-.05))/vec2(1.,1.12));c=vec3(.20,.56,.38);c=mix(c,vec3(.93,.68,.20),smoothstep(.125,.112,d));c=mix(c,vec3(.13,.66,.68),smoothstep(.09,.078,d));c=mix(c,vec3(.10,.14,.38),smoothstep(.052,.042,d));shine=.15;}
  else c=vec3(1.,.97,.9);
  vec3 l=normalize(vec3(.4,.75,.95)); float nl=dot(n,l),up=.5+.5*n.y,ao=clamp(map(p+n*.13).x/.13,.0,1.),fre=pow(1.-max(dot(n,-rd),0.),3.);
  ao=mix(.55,1.,ao); float dif=smoothstep(-.45,1.,nl); vec3 hv=normalize(l-rd);
  vec3 col=c*(.50*ao+.24*up*ao+.46*dif)*mix(vec3(1.,.90,.86),vec3(1.),dif)+fre*.13*vec3(1.,.8,.6)*ao+glow;
  col+=shine*pow(max(dot(n,hv),0.),40.);
  if(h.y>2.5&&h.y<3.5)col+=vec3(.52,.32,.19)*.42*smoothstep(.86,.97,dot(n,normalize(vec3(-.25,.75,.6))))*ao;   // soft shine on each curl
  gl_FragColor=vec4(pow(col,vec3(.88))*al,al);
}`;
export function makeFace(canvas) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, powerPreference: "low-power" });
  if (!gl) return null;
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram(); gl.attachShader(pr, shader(gl.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}")); gl.attachShader(pr, shader(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error("Ri's face could not be drawn");
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const at = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(["res", "t", "open", "blink", "care", "look"].map((n) => [n, gl.getUniformLocation(pr, n)]));
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let speaking = false, word = 0, open = 0, care = 0, careTo = 0, lx = 0, ly = 0, tx = 0, ty = 0, nextBlink = 2, last = 0, seen = true, timer = 0, lost = false, size = 300, slow = 0, before = 0;
  function draw(now) {
    const t = now / 1000, box = canvas.getBoundingClientRect(), px = Math.min(size, Math.round(box.width * (devicePixelRatio || 1)));
    if (!px || lost) return;
    if (canvas.width !== px || canvas.height !== px) canvas.width = canvas.height = px;
    const beat = Math.exp(-(t - word) * 5), want = speaking ? Math.min(1, .12 + .45 * Math.abs(Math.sin(t * 9.5)) * (.6 + .4 * Math.sin(t * 3.7)) + .4 * Math.max(0, beat)) : 0;
    open += (want - open) * .5; care += (careTo - care) * .08; lx += (tx - lx) * .12; ly += (ty - ly) * .12;
    if (t > nextBlink + .22) nextBlink = t + 2 + Math.random() * 3.5;
    const b = t > nextBlink ? Math.sin(Math.min(1, (t - nextBlink) / .22) * Math.PI) : 0;
    gl.viewport(0, 0, px, px); gl.uniform2f(U.res, px, px); gl.uniform1f(U.t, still.matches ? 0 : t % 600); gl.uniform1f(U.open, open); gl.uniform1f(U.blink, still.matches ? 0 : b); gl.uniform1f(U.care, care); gl.uniform2f(U.look, lx, ly);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // About 22 pictures a second while speaking, 12 while waiting, none when out of sight
  function loop() { timer = 0; if (!seen || document.hidden || lost) return; const now = performance.now();
    if (speaking && before) { slow = slow * .9 + (now - before) * .1; if (slow > 75 && size > 180) { size -= 40; slow = 45; } }   // weak graphics: draw a smaller picture
    before = speaking ? now : 0; draw(now); if (!still.matches || Math.abs(careTo - care) > .01 || open > .01) timer = setTimeout(() => requestAnimationFrame(loop), speaking ? 28 : 66); }
  const wake = () => { if (!timer) { timer = 1; requestAnimationFrame(loop); } };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(canvas);
  document.addEventListener("visibilitychange", wake); new ResizeObserver(wake).observe(canvas); still.addEventListener("change", wake);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; canvas.classList.add("lost"); });
  if (!still.matches) addEventListener("pointermove", (e) => { const r = canvas.getBoundingClientRect(), k = (v) => Math.max(-1, Math.min(1, v)); tx = k((e.clientX - r.left - r.width / 2) / 500); ty = -k((e.clientY - r.top - r.height / 2) / 500); }, { passive: true });
  wake();
  return { speaking(on) { speaking = on && !still.matches; wake(); }, word() { word = performance.now() / 1000; }, care(on) { careTo = on ? 1 : 0; wake(); } };
}
