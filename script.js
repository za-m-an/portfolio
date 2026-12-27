// The Museum of Kamruzzaman Chowdhury. A journey, not a page.
// Scroll dollies a camera through a warm 3D hall; placards carry the text.
(function () {
  "use strict";
  document.documentElement.classList.add("js");
  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Floor plan menu (mobile)
  var btn = document.querySelector(".menu-button");
  var nav = document.getElementById("site-nav");
  if (btn && nav) {
    btn.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(open));
    });
    nav.addEventListener("click", function () { nav.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { nav.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); } });
  }

  // Smooth scroll journey
  var lenis = null;
  if (!reduced && window.Lenis) {
    lenis = new window.Lenis({ duration: 1.25, smoothWheel: true });
    function raf(t) { lenis.raf(t); requestAnimationFrame(raf); }
    requestAnimationFrame(raf);
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      a.addEventListener("click", function (e) {
        var el = document.querySelector(a.getAttribute("href"));
        if (el) { e.preventDefault(); lenis.scrollTo(el, { offset: -40 }); }
      });
    });
  }

  // Reveal placards as visitor reaches them
  var reveals = document.querySelectorAll(".reveal");
  if (reduced || !("IntersectionObserver" in window)) {
    reveals.forEach(function (el) { el.classList.add("in"); });
  } else if (window.gsap && window.ScrollTrigger) {
    window.gsap.registerPlugin(window.ScrollTrigger);
    reveals.forEach(function (el) {
      window.ScrollTrigger.create({
        trigger: el, start: "top 88%", once: true,
        onEnter: function () { el.classList.add("in"); }
      });
    });
    if (lenis) lenis.on("scroll", window.ScrollTrigger.update);
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: 0.12 });
    reveals.forEach(function (el) { io.observe(el); });
  }

  // Route progress: floor plan dots + bar
  var rooms = Array.prototype.slice.call(document.querySelectorAll("[data-room]"));
  var fpItems = {};
  document.querySelectorAll(".fp-route li").forEach(function (li) { fpItems[li.dataset.room] = li; });
  var fill = document.getElementById("fp-fill");
  function onScrollRoute() {
    var mid = window.scrollY + window.innerHeight * 0.45;
    var current = rooms[0];
    rooms.forEach(function (r) { if (r.offsetTop <= mid) current = r; });
    var idx = rooms.indexOf(current);
    rooms.forEach(function (r, i) {
      var li = fpItems[r.dataset.room]; if (!li) return;
      li.classList.toggle("here", i === idx);
      li.classList.toggle("done", i < idx);
    });
    var max = document.documentElement.scrollHeight - window.innerHeight;
    if (fill) fill.style.width = (max > 0 ? Math.min(100, window.scrollY / max * 100) : 0) + "%";
  }
  window.addEventListener("scroll", onScrollRoute, { passive: true });
  onScrollRoute();

  // Exhibit tilt: mouse and touch
  if (!reduced && window.matchMedia("(hover:hover)").matches) {
    document.querySelectorAll("[data-tilt]").forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5;
        var y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = "perspective(900px) rotateY(" + (x * 9) + "deg) rotateX(" + (-y * 9) + "deg) translateY(-4px)";
      });
      card.addEventListener("pointerleave", function () { card.style.transform = ""; });
    });
  }

  // Archive reel drag
  var reel = document.getElementById("reel");
  if (reel) {
    var down = false, startX = 0, startL = 0;
    reel.addEventListener("pointerdown", function (e) { down = true; startX = e.clientX; startL = reel.scrollLeft; });
    window.addEventListener("pointermove", function (e) { if (down) reel.scrollLeft = startL - (e.clientX - startX); });
    window.addEventListener("pointerup", function () { down = false; });
  }

  // 3D museum hall, self-contained WebGL shader: scrolling dollies the
  // visitor through arches and colonnades, artifacts pass in depth,
  // dust hangs in warm light. No library, no CDN, gradient fallback.
  var canvas = document.getElementById("hall");
  if (!canvas || reduced) return;
  var gl = canvas.getContext("webgl", { alpha: false, antialias: false }) ||
           canvas.getContext("experimental-webgl");
  if (!gl) return;
  var VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  var FS = [
    "precision highp float;",
    "uniform vec2 R;uniform float T;uniform float S;uniform vec2 M;",
    "float hash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}",
    "float arch(vec2 q,float w,float h){",
    "  float x=abs(q.x)-w; float y=q.y;",
    "  float top=length(vec2(max(x,0.),max(y-h,0.)))+min(max(x,y-h),0.);",
    "  float sides=abs(abs(q.x)-w);",
    "  float d=y>h?top:sides;",
    "  return smoothstep(0.012,0.0,abs(d));}",
    "void main(){",
    "  vec2 uv=(gl_FragCoord.xy*2.0-R)/min(R.x,R.y);",
    "  vec2 vp=vec2(M.x*0.22,0.12-M.y*0.12);",
    "  vec2 q=uv-vp;",
    "  vec3 deep=vec3(0.09,0.05,0.02);",
    "  vec3 warm=vec3(0.32,0.19,0.08);",
    "  vec3 gold=vec3(0.85,0.62,0.28);",
    "  vec3 ember=vec3(0.62,0.30,0.13);",
    "  float glow=exp(-length(q)*1.55);",
    "  vec3 col=mix(deep,warm,glow*0.95);",
    "  col+=gold*pow(glow,3.0)*0.55;",
    // floor: perspective marble bands rushing underfoot
    "  if(uv.y<vp.y-0.02){",
    "    float d=1.0/max(0.06,(vp.y-uv.y));",
    "    vec2 f=vec2(q.x*d*1.4, d*1.15+S*46.0);",
    "    float band=smoothstep(0.46,0.5,abs(fract(f.y)-0.5));",
    "    float seam=smoothstep(0.47,0.5,abs(fract(f.x)-0.5));",
    "    float fade=exp(-d*0.16);",
    "    col+=gold*(band*0.20+seam*0.13)*fade;",
    "    col+=ember*0.10*fade;",
    "  }",
    // ceiling coffers
    "  if(uv.y>vp.y+0.35){",
    "    float d=1.0/max(0.08,(uv.y-vp.y));",
    "    vec2 c=vec2(q.x*d*1.2,d*1.05+S*42.0);",
    "    float grid=max(smoothstep(0.44,0.5,abs(fract(c.x)-0.5)),smoothstep(0.44,0.5,abs(fract(c.y)-0.5)));",
    "    col+=gold*grid*0.12*exp(-d*0.15);",
    "  }",
    // colonnade silhouettes left and right, parallax with depth
    "  for(int i=0;i<7;i++){",
    "    float fi=float(i);",
    "    float z=fract(fi/7.0 - S*1.9);",
    "    float scale=mix(0.16,2.6,pow(z,2.4));",
    "    float fade=smoothstep(0.0,0.18,z)*smoothstep(1.0,0.72,z);",
    "    float w=0.055*scale;",
    "    float lx=abs(q.x+0.92*scale); float rx=abs(q.x-0.92*scale);",
    "    float colm=max(smoothstep(w,w*0.55,lx),smoothstep(w,w*0.55,rx));",
    "    float vert=smoothstep(1.25*scale,0.9*scale,abs(q.y+0.1));",
    "    col=mix(col,vec3(0.16,0.09,0.04),colm*vert*fade*0.82);",
    "    col+=gold*colm*vert*fade*0.10;",
    // thresholds: golden arches the visitor passes through
    "    float a=arch(q/scale,0.92,0.55);",
    "    col+=gold*a*fade*(0.16+0.5*pow(z,2.0));",
    "  }",
    // floating artifacts: rings drifting past in depth
    "  for(int i=0;i<10;i++){",
    "    float fi=float(i);",
    "    float z=fract(fi/10.0 - S*2.6 + hash(vec2(fi,3.0))*0.4);",
    "    float scale=mix(0.05,1.5,pow(z,2.6));",
    "    vec2 c=vec2((hash(vec2(fi,7.0))-0.5)*2.5*scale,",
    "                (hash(vec2(fi,11.0))-0.35)*1.5*scale + sin(T*0.7+fi*2.1)*0.03*scale);",
    "    float ring=smoothstep(0.014*scale+0.004,0.0,abs(length(q-c)-0.17*scale));",
    "    float fade=smoothstep(0.02,0.2,z)*smoothstep(1.0,0.78,z);",
    "    col+=(i==3||i==7?ember:gold)*ring*fade*0.85;",
    "    col+=gold*exp(-length(q-c)*7.0/max(scale,0.2))*fade*0.10;",
    "  }",
    // dust motes in the light
    "  vec2 g=floor((uv+vec2(0.0,T*0.014+S*1.4))*90.0);",
    "  float mote=step(0.997,hash(g))* (0.5+0.5*sin(T*2.0+hash(g+1.0)*40.0));",
    "  col+=vec3(1.0,0.85,0.6)*mote*glow*0.8;",
    "  col*=1.0-0.42*pow(length(uv*vec2(0.72,0.9)),2.2);",
    "  gl_FragColor=vec4(col,1.0);",
    "}"
  ].join("\n");
  function shader(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  }
  var vs = shader(gl.VERTEX_SHADER, VS), fs = shader(gl.FRAGMENT_SHADER, FS);
  if (!vs || !fs) return;
  var prog = gl.createProgram();
  gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var uR = gl.getUniformLocation(prog, "R"), uT = gl.getUniformLocation(prog, "T"),
      uS = gl.getUniformLocation(prog, "S"), uM = gl.getUniformLocation(prog, "M");
  var mx = 0, my = 0, tx = 0, ty = 0, scrollP = 0, smoothP = 0, visible = true;
  window.addEventListener("pointermove", function (e) {
    tx = (e.clientX / window.innerWidth - 0.5) * 2;
    ty = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });
  document.addEventListener("visibilitychange", function () { visible = !document.hidden; });
  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  window.addEventListener("resize", resize); resize();
  var t0 = performance.now();
  (function tick(now) {
    requestAnimationFrame(tick);
    if (!visible) return;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    scrollP = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    smoothP += (scrollP - smoothP) * 0.06;
    mx += (tx - mx) * 0.045; my += (ty - my) * 0.045;
    gl.uniform2f(uR, canvas.width, canvas.height);
    gl.uniform1f(uT, (now - t0) / 1000);
    gl.uniform1f(uS, smoothP);
    gl.uniform2f(uM, mx, my);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  })(t0);
})();
