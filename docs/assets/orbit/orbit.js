const mounts = document.querySelectorAll("[data-orbit]");

if (mounts.length) {
  for (const mount of mounts) mount.classList.add("is-loading");
  import("./vendor/three.module.min.js")
    .then(three => mounts.forEach(mount => start(mount, three)))
    .catch(() => mounts.forEach(mount => mount.classList.remove("is-loading")));
}

function start(mount, three) {
  const fallback = mount.querySelector(".visual-fallback");
  const letters = document.createElement("div");
  letters.className = "living-letters";
  const chants = mount.dataset.orbit === "star" ? "OÍR RITMO TIMBRE LUZ" : "LUNA ARDE LUZ PROPIA";
  for (const [i, letter] of [...chants.replaceAll(" ", "•")].entries()) {
    const glyph = document.createElement("span");
    glyph.textContent = letter;
    glyph.style.setProperty("--bearing", (i * 360 / chants.length) + "deg");
    letters.append(glyph);
  }

  let renderer;
  try {
    renderer = new three.WebGLRenderer({ alpha: true, antialias: false, powerPreference: "low-power" });
    const scene = new three.Scene();
    const lens = new three.Camera();
    const uniforms = {
      viewport: { value: new three.Vector2(1, 1) },
      time: { value: 17 },
      hit: { value: 0 },
      music: { value: Number(mount.dataset.orbit === "star") }
    };
    const mesh = new three.Mesh(new three.PlaneGeometry(2, 2), new three.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms,
      vertexShader: "void main(){gl_Position=vec4(position.xy,0.0,1.0);}",
      fragmentShader
    }));
    scene.add(mesh);

    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let active = false;
    let scheduled = 0;
    let lastFrame = 0;
    let lastPulse = -10000;
    let lost = false;
    function draw(now) {
      scheduled = 0;
      if (lost) return;
      const pulse = now - lastPulse;
      uniforms.time.value = motion.matches ? 17 : 17 + now / 1000;
      uniforms.hit.value = motion.matches ? 0 : Math.exp(-Math.max(pulse, 0) / 145);
      if (now - lastFrame >= (pulse < 350 ? 15 : 46) || !active || motion.matches) {
        renderer.render(scene, lens);
        lastFrame = now;
      }
      if (active && !document.hidden && !motion.matches) scheduled = requestAnimationFrame(draw);
    }
    function refresh() {
      if (scheduled) cancelAnimationFrame(scheduled);
      draw(performance.now());
    }
    function resize() {
      const width = mount.clientWidth;
      const height = mount.clientHeight;
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.35, 920 / Math.max(width, height)));
      renderer.setSize(width, height, false);
      renderer.getDrawingBufferSize(uniforms.viewport.value);
      refresh();
    }

    mount.append(renderer.domElement, letters);
    new ResizeObserver(resize).observe(mount);
    new IntersectionObserver(([entry]) => {
      active = entry.isIntersecting;
      refresh();
    }).observe(mount);
    motion.addEventListener("change", refresh);
    document.addEventListener("visibilitychange", refresh);
    renderer.domElement.addEventListener("webglcontextlost", event => {
      event.preventDefault();
      lost = true;
      if (scheduled) cancelAnimationFrame(scheduled);
      renderer.domElement.hidden = true;
      fallback.hidden = false;
    });
    renderer.domElement.addEventListener("webglcontextrestored", () => {
      lost = false;
      renderer.domElement.hidden = false;
      fallback.hidden = true;
      refresh();
    });

    const frame = document.querySelector("iframe[data-attack-demo]");
    if (frame) {
      addEventListener("message", event => {
        if (event.origin !== location.origin || event.source !== frame.contentWindow ||
          event.data?.type !== "mvcl-attack") return;
        lastPulse = performance.now();
        mount.classList.remove("on-hit");
        requestAnimationFrame(() => mount.classList.add("on-hit"));
      });
    }

    resize();
    fallback.hidden = true;
  } catch {
    renderer?.dispose();
    renderer?.domElement.remove();
    fallback.hidden = false;
  } finally {
    mount.classList.remove("is-loading");
  }
}

const fragmentShader = /* glsl */ `
uniform vec2 viewport;
uniform float time, hit, music;
float hash(vec2 p){
  return fract(sin(dot(p,vec2(123.34,456.21)))*43758.5453);
}
float noise(vec2 p){
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
  return noise(p)*.52 + noise(p*2.02+3.)*.27 + noise(p*4.1-8.)*.14 + noise(p*8.16)*.07;
}
vec3 spectral(float n){
  return clamp(.48+.48*cos(6.283*(n+vec3(.04,.7,.45))),0.,1.);
}
vec3 body(vec2 p,vec2 center,float radius,float chroma,float energy){
  vec2 q=(p-center)/radius;
  float d=length(q);
  float angle=atan(q.y,q.x);
  vec2 bearing=vec2(cos(angle),sin(angle));
  float lava=fbm(bearing*(5.8+d*1.3)+vec2(0.,d*10.-time*.022));
  float rim=exp(-abs(d-1.)*14.);
  float rays=exp(-max(d-1.,0.)*8.)*pow(lava,3.)*smoothstep(.92,1.12,d);
  float bloom=exp(-max(d-.94,0.)*4.)*smoothstep(.92,1.1,d);
  vec3 cyan=vec3(.09,.53,1.);
  vec3 hue=mix(cyan,spectral(lava+sin(angle)*.34+time*.004),chroma);
  vec3 outer=(rim*.9+rays*1.7+bloom*.32)*(hue+vec3(.05,.16,.24));
  vec3 surface=vec3(0.);
  if(d<1.){
    float z=sqrt(max(1.-d*d,0.));
    vec2 uv=vec2(atan(q.x,z)*.88,asin(q.y));
    float waves=fbm(uv*5.+vec2(time*.016,0.));
    float creases=fbm(uv*12.+vec2(waves*3.,waves*-.8));
    float knots=pow(fbm(uv*23.+waves*3.),2.);
    float veins=exp(-abs(creases-.51)*22.);
    float pale=smoothstep(.52,.83,waves);
    float soft=clamp(.55+q.y*.20-q.x*.20,0.,1.);
    vec3 blue=mix(vec3(.022,.075,.28),vec3(.18,.69,1.),waves*.78+soft*.18);
    blue+=vec3(.08,.32,.55)*veins*knots*2.1;
    blue=mix(blue,vec3(.82,.99,1.),pale*.6+pow(1.-z,5.)*.42);
    vec3 color=spectral(waves*1.55+creases*.37+time*.008);
    vec3 stellar=mix(color*.76+vec3(.12,.13,.22),vec3(.95,.98,1.),pale*.77+pow(1.-z,5.)*.3);
    surface=mix(blue,stellar,chroma)*(.68+.38*soft);
  }
  return (outer+surface)*energy;
}
float ring(vec2 p,vec2 center,vec2 axes,float curve){
  vec2 r=p-center;
  r=mat2(.96,-.28,.28,.96)*r;
  float arrival=length(r/axes);
  return exp(-abs(arrival-1.)*290.)*curve;
}
void main(){
  vec2 p=(gl_FragCoord.xy-.5*viewport)/viewport.y;
  float aspect=viewport.x/viewport.y;
  p.x*=max(1.,1.11/aspect);
  vec3 color=vec3(0.);
  vec2 cell=p*104.;
  vec2 id=floor(cell), f=fract(cell)-.5;
  float speck=hash(id);
  color+=vec3(.31,.60,.93)*step(.95,speck)*(1.-smoothstep(.01,.13,length(f)))*.42;
  float mist=fbm(p*5.6+vec2(time*.002,0.))*exp(-length(p*1.6)*2.);
  color+=vec3(.025,.075,.18)*mist*.65;
  vec2 center=vec2(.06,-.012);
  float angle=time*.016;
  vec2 drift=vec2(cos(angle),sin(angle)*.53);
  vec2 moon=center-drift*mix(.22,.29,music);
  vec2 twin=center+drift*mix(.29,.11,music);
  if(music>.5){moon+=vec2(-.16,-.12);twin+=vec2(.12,.06);}
  color+=vec3(.20,.48,.70)*ring(p,center,vec2(.49,.25),.24);
  color+=vec3(.24,.40,.63)*ring(p,center,vec2(.37,.19),.17);
  color+=body(p,moon,mix(.226,.097,music),0.,mix(1.,.62,music));
  float sisterR=mix(.065,.236,music);
  color+=body(p,twin,sisterR,music,mix(.56,1.,music));
  color+=vec3(.04,.47,1.)*hit*exp(-abs(length(p-twin)-sisterR)*17.)*.85;
  float alpha=clamp(max(color.r,max(color.g,color.b))*1.65,0.,1.);
  gl_FragColor=vec4(color/max(alpha,.001),alpha);
}
`;
