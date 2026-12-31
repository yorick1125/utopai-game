// Rainforest materials and geometry shared by the two modes. Scene art has its
// own noise and seeds so that generating it never advances a gameplay RNG.
const Rainforest = (() => {
  'use strict';
  const T = THREE, tau = Math.PI*2, small = matchMedia('(pointer: coarse)').matches;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const time = { value:0 };
  const textures = new Map();
  function random(seed){return () => (seed = seed*16807 % 2147483647)/2147483647;}
  function noise(n, m, seed){
    const r=random(seed), field=Float32Array.from({length:n*m}, r);
    return (u,v)=>{
      const x=u*n,y=v*m,i=Math.floor(x),j=Math.floor(y);
      const a=(i%n+n)%n,b=(a+1)%n,c=(j%m+m)%m*n,d=(c+n)%(n*m);
      let s=x-i,t=y-j;s=s*s*(3-2*s);t=t*t*(3-2*t);
      return (field[c+a]*(1-s)+field[c+b]*s)*(1-t)+(field[d+a]*(1-s)+field[d+b]*s)*t;
    };
  }

  // Periodic colour and relief. Directional grain runs up trunks, not around them.
  function surface(kind) {
    if(textures.has(kind))return textures.get(kind);
    const wood=kind==='bark', stone=kind==='stone', cloth=kind==='cloth';
    const size=cloth ? 128 : small ? 256 : 512;
    const data=new Uint8Array(size*size*4), gr=random(7951);
    const base=noise(6,wood?2:6,937), n1=noise(18,wood?4:18,431),
          n2=noise(52,wood?8:52,349), n3=noise(113,wood?14:113,763);
    for(let j=0,k=0;j<size;j++)for(let i=0;i<size;i++){
      const u=i/size,v=j/size,b=base(u,v),warp=wood ? u+.046*b+.012*n1(u,v) : u;
      const a=n1(warp,v),f=n2(warp,v),g=n3(warp,v);
      let h=0,r=1,l=1,z=1;
      if(wood){
        const groove=Math.max(0,.42-f)*.92 + Math.max(0,.25-g)*.66;
        h=.45+.26*a+.19*f+.12*g+.12*(gr()-.5)-groove;
        const moss=Math.min(1,Math.max(0,(b*.65+a*.25+g*.1-.6)*5));
        r=1-.44*moss; l=.85+.4*moss; z=.72+.09*moss;
      }else if(cloth){
        h=.85+.06*Math.sin(tau*u*32)*Math.cos(tau*v*32)+.05*gr()+.04*b;
      }else{
        h=.24+.24*b+.18*a+.16*f+.13*g+.14*gr();
        if(stone){ h+=.09-Math.max(0,.09-Math.abs(a*.6+b*.4-.49))*1.25; l=.96;z=.88; }
        else{const dry=Math.min(1,Math.max(0,(b*.7+a*.2+f*.1-.46)*3));
          r=.72+.55*dry;l=1-.2*dry;z=.79-.22*dry;
          h-=Math.max(0,.35-f)*.5;}
      }
      h=Math.min(1,Math.max(.055,h))*255;
      data[k++]=Math.min(255,h*r);data[k++]=Math.min(255,h*l);data[k++]=Math.min(255,h*z);data[k++]=255;
    }
    const t=new T.DataTexture(data,size,size,T.RGBAFormat);
    t.wrapS=t.wrapT=T.RepeatWrapping; t.generateMipmaps=true;
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=small?2:4;t.needsUpdate=true;
    textures.set(kind,t);return t;
  }
  // ---- the pictures of nature-art.js (tools/make-nature.mjs): colour, and relief (red, green = slope, blue = height or, for leaves, where there is a leaf)
  const pictures = new Map(), PLAIN = {bark:'#6b5847',moss:'#53681f',earth:'#4c3326',stone:'#6d675c',spray:'#96ac76',frond:'#a4bc7e',twig:'#a4bc7e'}, NATURE = typeof natureArt==='object' ? natureArt : {};
  /** how many metres one picture covers in nature */
  const SIZE = {bark:1.9,moss:2.1,earth:2.3,stone:3.4};
  function picture(kind,relief){
    const key=kind+(relief?'/relief':'');
    if(!pictures.has(key)){
      const c=document.createElement('canvas');c.width=c.height=4;const x=c.getContext('2d');x.fillStyle=relief?'#8080'+(kind==='spray'||kind==='frond'||kind==='twig'?'ff':'80'):PLAIN[kind];x.fillRect(0,0,4,4);
      const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=small?2:16;if(!relief)t.encoding=T.sRGBEncoding;pictures.set(key,t);
      const uri=NATURE[kind]&&NATURE[kind][relief?1:0];if(uri){const im=new Image();im.onload=()=>{t.image=im;t.needsUpdate=true;};im.src=uri;}
    }
    return pictures.get(key);
  }
  const ready = () => Promise.all([...pictures.values()].map(t=>t.image instanceof Image?0:new Promise(ok=>{const k=setInterval(()=>{if(t.image instanceof Image){clearInterval(k);ok();}},60);setTimeout(()=>{clearInterval(k);ok();},9000);})));
  function tileMap(kind,x,y){
    const key=kind+'/'+x+'/'+y;
    if(x===1&&y===1)return picture(kind);
    if(!pictures.has(key)){const from=picture(kind),t=from.clone();t.repeat.set(x,y);pictures.set(key,t);const k=setInterval(()=>{if(from.image instanceof Image){clearInterval(k);t.image=from.image;t.needsUpdate=true;}},60);}
    return pictures.get(key);
  }
  // Relief for any paint: slopes from the picture, laid along the way the picture runs. n = the smooth normal in view space
  const RELIEF = `
    vec3 carved(vec3 n, vec3 at, vec2 uv, vec2 slope){ vec3 q0 = dFdx(at), q1 = dFdy(at); vec2 s0 = dFdx(uv), s1 = dFdy(uv); vec3 a = cross(q1, n), b = cross(n, q0), t = a * s0.x + b * s1.x, u = a * s0.y + b * s1.y; float m = max(dot(t, t), dot(u, u)); if (m <= 0.) return n; vec3 r = normalize(n + (t * slope.x + u * slope.y) * inversesqrt(m)), v = -normalize(at); float d = dot(r, v); return d < .06 ? normalize(r + v * (.06 - d)) : r; }   // never turned away from you: that gives white sparks
    vec2 slopeOf(vec4 r){ vec2 s = r.xy * 2. - 1.; return s / max(.25, sqrt(max(0., 1. - dot(s, s)))); }`;
  function material(color,roughness=.82,kind=null,repeatX=1,repeatY=1,bump=0){
    const options={color,roughness};
    if(kind==='bark')return wood(roughness);
    if(SIZE[kind]){
      options.map=tileMap(kind,repeatX,repeatY);
      options.color=0xffffff;
    }else if(kind){
      const key=kind+'/'+repeatX+'/'+repeatY;
      if(!textures.has(key)){
        const t=surface(kind).clone();t.repeat.set(repeatX,repeatY);t.needsUpdate=true;textures.set(key,t);
      }
      options.map=textures.get(key);
      if(bump&&!small){options.bumpMap=options.map;options.bumpScale=bump;}
    }
    const mat=new T.MeshStandardMaterial(options);
    // r128 passes hex paint colours straight to the shader. Decode these before
    // lighting. Keeping the public values intact lets outfits still change colour.
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        'diffuseColor.rgb = sRGBToLinear(diffuseColor).rgb;\n#include <map_fragment>');
    };
    return mat;
  }
  /** the trunk of a tree. The bark always has the size it has in nature, however thick or tall the tree is. Close by it has real depth; round the roots it is damp and mossy */
  function wood(roughness,branch=false){
    const m=new T.MeshStandardMaterial({color:0xffffff,roughness,map:picture('bark')}), relief=picture('bark',true), green=picture('moss');
    m.onBeforeCompile=sh=>{
      sh.uniforms.reliefMap={value:relief};sh.uniforms.greenMap={value:green};
      sh.vertexShader='attribute vec2 aTree; varying vec2 vBark; varying vec3 vWood; varying vec4 vTree;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        { mat4 M = modelMatrix;
        #ifdef USE_INSTANCING
          M = modelMatrix * instanceMatrix;
        #endif
          vec3 foot = M[3].xyz; float round = aTree.x > 0. ? max(1., floor(6.2832 * aTree.x * length(M[0].xyz) / ${SIZE.bark.toFixed(2)} + .5)) : 5.;   // aTree = how thick at the foot, how far above it (trunk())
          float who = fract(sin(dot(foot.xz, vec2(12.9898, 78.233))) * 43758.5453);
          vWood = (M * vec4(position, 1.)).xyz; float up = dot(vWood - foot, normalize(M[1].xyz));
          ${branch ? `vBark = vec2(vUv.x + who, vUv.y * 4. / ${SIZE.bark.toFixed(2)} + who * 7.); vTree = vec4(who, 50., 0., 0.);` : `vBark = vec2(vUv.x * round + who, up / ${SIZE.bark.toFixed(2)} + who * 7.); vTree = vec4(who, aTree.x > 0. ? aTree.y * length(M[1].xyz) : 50., 0., 0.);`} }`);
      sh.fragmentShader='uniform sampler2D reliefMap, greenMap; varying vec2 vBark; varying vec3 vWood; varying vec4 vTree;\n'+RELIEF+'\n'+sh.fragmentShader.replace('#include <map_fragment>',`
        float away = length(vViewPosition), rim = dot(normalize(vNormal), normalize(vViewPosition)), close = (1. - smoothstep(9., 26., away)) * smoothstep(.18, .55, rim); vec2 uvB = vBark; vec4 rel = texture2D(reliefMap, uvB);
        if (close > .01){ vec3 q0 = dFdx(vViewPosition), q1 = dFdy(vViewPosition), N0 = normalize(vNormal), a = cross(q1, N0), b = cross(N0, q0), v = normalize(vViewPosition); vec2 s0 = dFdx(vBark), s1 = dFdy(vBark); vec3 t = a * s0.x + b * s1.x, u = a * s0.y + b * s1.y; float im = inversesqrt(max(1e-12, max(dot(t, t), dot(u, u)))); vec2 lean = vec2(dot(t, v), dot(u, v)) * im / max(.35, dot(N0, v));
          for (int k = 0; k < 3; k++){ uvB = vBark - lean * (rel.b - .62) * .022 * close; rel = texture2D(reliefMap, uvB); } }
        vec4 tex = mix(mapTexelToLinear(texture2D(map, uvB)), mapTexelToLinear(texture2D(map, vBark * .31 + .2)), .55 * smoothstep(8., 34., away)), wide = mapTexelToLinear(texture2D(map, vBark.yx * .23 + .4)); float deep = rel.b;
        vec3 c = tex.rgb * mix(.80, 1.22, smoothstep(.02, .30, dot(wide.rgb, vec3(.33)) * 1.5));                          // light and dark stretches along the trunk
        c = mix(c, vec3(dot(c, vec3(.33))) * vec3(1.12, .98, .80), .30 * sin(vTree.x * 40.) * .5 + .10) * (.86 + .30 * fract(vTree.x * 7.)); c *= mix(.62, 1.05, smoothstep(.05, .55, deep));
        float low = 1. - smoothstep(.2, 2.6, vTree.y + (wide.g - .15) * 5.), north = .5 + .5 * dot(normalize(vNormal), normalize((viewMatrix * vec4(-.62, .1, -.78, 0.)).xyz));
        float mossy = smoothstep(.50, .78, low * .62 + north * .34 + (1. - deep) * .22 + (wide.r - .13) * .9 - .10); vec3 gr = mapTexelToLinear(texture2D(greenMap, vBark * .9)).rgb; c = mix(c, gr * vec3(1.15, 1.3, .9), mossy * .82);
        c *= mix(.55, 1., smoothstep(-.1, 1.1, vTree.y)); diffuseColor.rgb = c;
        /*more*/`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor = roughness - .10 * low * (1. - mossy);')
      .replace('#include <normal_fragment_maps>','normal = carved(normal, -vViewPosition, vBark, slopeOf(rel) * vec2(1., 1.) * mix(.55, 1.25, close) * (1. - .45 * mossy));');
    };
    m.customProgramCacheKey=()=>'bark'+branch; return m;
  }
  function ground(w,d){
    const m=material(0xffffff,.96,'earth',w/9,d/9,.075);
    m.vertexColors=true;
    return m;
  }

  // The sky and water share a light direction. Distant ridges are continuous
  // around the horizon, including behind the camera when the player turns.
  function sky(fog,sun){
    const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,
      uniforms:{horizon:{value:fog},sunDir:{value:sun},clock:time},
      vertexShader:`
        varying vec3 ray;
        void main(){ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,fragmentShader:`
        uniform vec3 horizon,sunDir;
        uniform float clock;
        varying vec3 ray;
        float hash21(vec2 p){
          vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
          a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
        }
        float n(vec2 x){
          vec2 p=floor(x), f=fract(x); f=f*f*(3.-2.*f);
          return mix(mix(hash21(p),hash21(p+vec2(1.,0.)),f.x),
                     mix(hash21(p+vec2(0.,1.)),hash21(p+1.),f.x),f.y);
        }
        float fractal(vec2 p){
          mat2 basis=mat2(1.72,1.13,-1.13,1.72);
          float h=.52*n(p);p=basis*p;h+=.27*n(p);p=basis*p;h+=.14*n(p);
          return h+.07*n(basis*p);
        }
        void main(){
          vec3 d=normalize(ray);
          float y=max(0.,d.y),glow=max(0.,dot(d,sunDir));
          vec3 c=mix(horizon,vec3(.98,.878,.679),.43*smoothstep(.0,.12,y));
          c=mix(c,vec3(.26,.59,.78),smoothstep(.05,.56,y));
          c=mix(c,vec3(.11,.36,.61),smoothstep(.42,1.,y)*.8);
          if(y>.06){
            vec2 p=d.xz/(y+.065)*1.25+vec2(clock*.0025,0.);
            float f=fractal(p);
            float cloud=smoothstep(.46,.75,f)*smoothstep(.06,.28,y);
            c=mix(c,mix(vec3(.77,.856,.886),vec3(1.,.967,.84),smoothstep(.52,.77,f)),cloud*.81);
          }
          c=mix(c,vec3(1.,.856,.575),.34*pow(glow,7.));
          c+=vec3(1.,.83,.58)*(.19*pow(glow,64.)+.27*pow(glow,720.)+.34*smoothstep(.99972,.99994,glow));
          if(d.y<.235){
            vec2 radial=normalize(d.xz+vec2(.0001));
            float farRidge=.017+.19*fractal(radial*3.+8.);
            float nearRidge=-.013+.126*fractal(radial*5.-7.);
            c=mix(c,mix(horizon,vec3(.33,.53,.592),.38),1.-smoothstep(farRidge-.004,farRidge+.002,d.y));
            c=mix(c,mix(horizon,vec3(.18,.42,.392),.48),1.-smoothstep(nearRidge-.002,nearRidge+.002,d.y));
            c=mix(horizon,c,smoothstep(-.012,.106,d.y));
          }
          gl_FragColor=vec4(c,1.);
        }`});
    const dome=new T.Mesh(new T.SphereGeometry(790,40,22),mat);dome.renderOrder=-5;return dome;
  }
  function light(scene,renderer,sun,dx,dy,dz){
    const dir=new T.Vector3(dx,dy,dz).normalize();
    renderer.toneMappingExposure=.91;
    sun.color.setHex(0xffe2b4);sun.intensity=1.26;sun.shadow.normalBias=.044;sun.shadow.bias=-.00024;
    scene.add(new T.HemisphereLight(0xd6efff,0x8e8960,.74));
    const bounce=new T.DirectionalLight(0x88cbbb,.21);bounce.position.set(-dx,dy*.21,-dz);scene.add(bounce);
    const dome=sky(scene.fog.color,dir);scene.add(dome);
    return dome;
  }
  function water(w,y){
    const mat=material(0x278785,.27,'ripples',w/14,w/14,.025);
    mat.transparent=true;mat.opacity=.86;mat.depthWrite=false;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.riverTime=time;
      shader.fragmentShader='uniform float riverTime;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`
          vec2 a=vUv+riverTime*vec2(.009,.003);
          vec2 b=vec2(vUv.y*1.6,vUv.x*.68)-riverTime*vec2(.006,.004);
          float ripples=texture2D(map,a).g*.55+texture2D(map,b).g*.45;
          diffuseColor.rgb=vec3(.016,.207,.185)*(.61+.6*ripples);
        `).replace('#include <tonemapping_fragment>',`
          float edge=pow(clamp(1.0-dot(normal,normalize(vViewPosition)),0.,1.),3.);
          vec3 reflected=mix(vec3(.11,.32,.27),vec3(.53,.79,.89),smoothstep(.43,.76,ripples));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,reflected,.115+edge*.72);
          gl_FragColor.a=min(.98,.81+edge*.17);
          #include <tonemapping_fragment>`);
    };
    const river=new T.Mesh(new T.PlaneGeometry(w,w),mat);
    river.rotation.x=-Math.PI/2;river.position.y=y;river.receiveShadow=true;return river;
  }

  // Leaves on cards: every leaf of the picture has its own veins, fold and green. The edge stays sharp from close by and does not thin out from far. Sun behind a leaf shines through it.
  // Shadows have the shape of the leaves too.
  const LEAFY = `
    float leafAt(sampler2D m, vec2 uv){ vec2 d = uv * 2048.; float lod = max(0., .5 * log2(max(dot(dFdx(d), dFdx(d)), dot(dFdy(d), dFdy(d))))); return texture2D(m, uv).b * (1. + lod * .22); }`;
  function leaves(frond=false){
    const kind=frond==='twig'?'twig':frond?'frond':'spray', where=picture(kind,true);
    const m=new T.MeshStandardMaterial({map:picture(kind),side:T.DoubleSide,color:frond?0x9cbf70:0x80ab69,roughness:.62,alphaTest:.45});
    m.onBeforeCompile=sh=>{
      sh.uniforms.leafMap={value:where};
      sh.vertexShader='varying vec2 vLeafy; varying float vWho;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        { mat4 M = modelMatrix;
        #ifdef USE_INSTANCING
          M = modelMatrix * instanceMatrix;
        #endif
          vWho = fract(sin(dot(M[3].xz, vec2(12.9898, 78.233))) * 43758.5453); vLeafy = vec2(length(position.xz), position.y); }`);
      sh.fragmentShader='uniform sampler2D leafMap; varying vec2 vLeafy; varying float vWho;\n'+RELIEF+LEAFY+'\n'+sh.fragmentShader
        .replace('#include <map_fragment>',`
          vec4 leaf = texture2D(leafMap, vUv); vec4 tex = mapTexelToLinear(texture2D(map, vUv)); diffuseColor.rgb *= tex.rgb * 1.16; diffuseColor.a = leafAt(leafMap, vUv) * smoothstep(.05, .30, abs(dot(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), normalize(vViewPosition))));   // a card seen from its edge is a line, not a leaf
          diffuseColor.rgb *= mix(.52, 1.10, smoothstep(.05, .85, vUv.y)) * (.90 + .20 * vWho);                                      // it is dark near the wood, light at the tips
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.35, 1.06, .62), .35 * smoothstep(.55, 1., fract(vWho * 9.)));`)
        .replace('#include <color_fragment>',`#include <color_fragment>
          { float own = dot(diffuseColor.rgb, vec3(.30, .60, .10)); vec3 hue = tex.rgb * vec3(.80, 1., .55); hue *= own / max(.02, dot(hue, vec3(.30, .60, .10))); diffuseColor.rgb = mix(diffuseColor.rgb, hue, .42); }   // each leaf keeps some of its own green`)
        .replace('#include <normal_fragment_begin>','float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;')   // the crown is lit like one round thing, not like a pile of cards
        .replace('#include <normal_fragment_maps>','normal = carved(normal, -vViewPosition, vUv, slopeOf(leaf) * .85 * (1. - smoothstep(18., 70., length(vViewPosition))));')
        .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n reflectedLight.directSpecular *= smoothstep(.0, .45, dot(normal, normalize(vViewPosition)));')   // no white shine on the side you cannot see
        .replace('#include <tonemapping_fragment>',`
          #if NUM_DIR_LIGHTS > 0
            float through = pow(clamp(-dot(normalize(vViewPosition), directionalLights[0].direction), 0., 1.), 3.) * .9 + .16 * (1. - clamp(dot(normal, directionalLights[0].direction), 0., 1.));
            gl_FragColor.rgb += diffuseColor.rgb * vec3(.95, 1.10, .34) * directionalLights[0].color * through * .34;
          #endif
          gl_FragColor.rgb += diffuseColor.rgb * vec3(.10, .125, .045);
          #include <tonemapping_fragment>`);
    };
    m.userData.leafy=kind;m.customProgramCacheKey=()=>'leaves';
    return m;
  }
  const casts = {};
  /** the shadow of the leaves: every mesh whose paint comes from leaves() throws it, without being asked (see below) */
  function cast(kind){
    if(!casts[kind]){const where=picture(kind,true),d=casts[kind]=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:where,side:T.DoubleSide,alphaTest:.5});
      d.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>','diffuseColor.a = texture2D(map, vUv).b * 1.25;');};}
    return casts[kind];
  }
  Object.defineProperty(T.Mesh.prototype,'customDepthMaterial',{configurable:true,get(){return this._cast||(this.material&&this.material.userData&&this.material.userData.leafy?cast(this.material.userData.leafy):undefined);},set(m){this._cast=m;}});

  function crown(type){
    const palm=type==='palm', fern=type==='fern', rosette=palm||fern, r=random(129);
    const angles=palm?13:fern?8:small?8:12, steps=palm?7:fern?5:4;
    const points=[],uv=[],indices=[];
    for(let k=0;k<angles;k++){
      const a=k*2.39996,dx=Math.cos(a),dz=Math.sin(a),s=.8+r()*.23;
      const level=k/angles;
      const start=points.length/3;
      for(let row=0;row<=steps;row++){
        const f=row/steps;
        let y,rad,w;
        if(rosette){
          rad=f*s*(1-.4*level);
          y=(palm?0:-.43)+s*f*((palm?1.52:1.85)+.97*level-f*(palm?2.33:1.58));
          w=palm?.24:.4;
        }else{
          rad=.04+s*f*(1.04-.45*Math.pow(level,4));
          y=-.3+f*(.46+level*1.61)-f*f*.67;
          w=.67;
        }
        for(const sign of [-1,1]){
          const width=w*sign;
          points.push(rad*dx-width*dz, y+sign*(rosette?.047:.22)*Math.sin(a*4+f),rad*dz+width*dx);
          uv.push(sign===1?1:0,f);
        }
        if(row){const i=start+row*2;indices.push(i-2,i-1,i,i,i-1,i+1);}
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();
    { const p=g.attributes.position,q=g.attributes.normal,v=new T.Vector3(),u=new T.Vector3(),k=palm?.35:fern?.45:.72; for(let i=0;i<p.count;i++){ v.set(q.getX(i),q.getY(i),q.getZ(i)); if(v.y<0)v.negate(); u.set(p.getX(i),p.getY(i)*.9+.42,p.getZ(i)).normalize(); v.lerp(u,k).normalize(); q.setXYZ(i,v.x,v.y,v.z); } }
    return g;
  }
  function leafBlade(){
    const p=[],uv=[],ix=[];
    for(let k=0;k<=8;k++){
      const u=k/8, half=.15*Math.sin(Math.PI*u)**.8;
      const i=k*3;
      for(let s=-1;s<=1;s++){
        p.push((u-.5)*.59,half*s,.075*Math.sin(Math.PI*u)-.04*Math.abs(s));uv.push(u,(s+1)/2);
      }
      for(let j=i;j<i+2&&k>0;j++)ix.push(j-3,j,j+1,j-3,j+1,j-2);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
  }
  function trunk(top,bottom,len,segments,raised=false){
    const g=new T.CylinderGeometry(top,bottom,len,segments,raised?8:7);
    const p=g.attributes.position,n=g.attributes.normal;
    const out=(a,u)=>1+.026*Math.sin(5*a+u*1.7)+.015*Math.cos(9*a-u*2.4)+(.13+.13*Math.cos(5*a))*(1-u)**8;
    for(let i=0;i<p.count;i++){
      let x=p.getX(i),z=p.getZ(i),y=p.getY(i),u=y/len+.5;const a=Math.atan2(z,x);
      if(raised){const row=Math.round((1-u)*8),r=Math.hypot(x,z)>1e-6?(row===8?bottom:top+(bottom-top)*row/7)/Math.hypot(x,z):0;x*=r;z*=r;u=1-Math.min(row,7)/7;y=row===8?-.38*len:u*len;}   // the last piece goes into the ground, so that no tree hangs in the air on a slope
      const taper=out(a,u),turn=(out(a+.02,u)-out(a-.02,u))/.04/taper;
      p.setXYZ(i,x*taper,y,z*taper);
      if(Math.abs(n.getY(i))<.7){const nx=Math.cos(a)+turn*Math.sin(a),nz=Math.sin(a)-turn*Math.cos(a),l=Math.hypot(nx,nz);n.setXYZ(i,nx/l,n.getY(i),nz/l);}
    }
    const tree=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){tree[i*2]=(top+bottom)/2;tree[i*2+1]=p.getY(i)+(raised?0:len*.5);}
    g.setAttribute('aTree',new T.BufferAttribute(tree,2));
    return g;
  }
  // Mesh profiles are [height, half-width, half-depth, optional forward offset].
  // They let cloth drape around a joint without box corners.
  function profile(rows,sides=18){
    const v=[],uv=[],idx=[];
    for(let k=0;k<rows.length;k++){
      const [y,rx,rz,offset=0]=rows[k];
      for(let i=0;i<=sides;i++){
        const a=tau*i/sides;
        v.push(Math.sin(a)*rx,y,Math.cos(a)*rz+offset);
        uv.push(i/sides,k/(rows.length-1));
        const j=v.length/3-1;
        if(k&&i)idx.push(j-sides-2,j-sides-1,j,j-sides-2,j,j-1);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();
    const n=g.attributes.normal,normal=new T.Vector3();
    for(let k=0;k<rows.length;k++){
      const i=k*(sides+1),j=i+sides;
      normal.set(n.getX(i)+n.getX(j),n.getY(i)+n.getY(j),n.getZ(i)+n.getZ(j)).normalize();
      n.setXYZ(i,normal.x,normal.y,normal.z);n.setXYZ(j,normal.x,normal.y,normal.z);
    }
    return g;
  }
  return {light,ground,wood,leaves,picture,ready,RELIEF,LEAFY,SIZE,crown,material,leafBlade,trunk,water,profile,time,small,tileMap,
    tick(dt){if(!still.matches)time.value+=dt;}};
})();
