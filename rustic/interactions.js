(() => {
  'use strict';

  const root = document.documentElement;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = n => Math.max(0, Math.min(n, 1));
  const mix = (a, b, t) => a + (b - a) * t;
  function between(start, end, t) {
    const f = clamp((t - start) / (end - start));
    return f * f * (3 - 2 * f);
  }

  // Unroll a section of the lower right loop once. Follow both selvages
  // in the source so the little woven stitches turn with the strip.
  function satinMaterial(bow) {
    const sw=240, sh=100, height=48;
    const tile=document.createElement('canvas');
    tile.width=sw;
    tile.height=sh;
    const brush=tile.getContext('2d',{willReadFrequently:true});
    if (!brush) return null;
    brush.drawImage(bow,830,365,sw,sh,0,0,sw,sh);
    const pixels=brush.getImageData(0,0,sw,sh).data;
    const surface=new Float32Array(sw*height);
    for (let x=0;x<sw;x++) {
      const pos=y=>(sw*y+x)*4;
      let top=0, bottom=sh-1;
      while(top<bottom && pixels[pos(top)+3]<205) top++;
      while(bottom>top && pixels[pos(bottom)+3]<205) bottom--;
      // A not-yet-decoded or blocked image can yield a transparent sample.
      // Leave that column at neutral grain instead of reading past the pixels.
      if (bottom-top<3) continue;
      let light=0;
      for(let y=0;y<height;y++) {
        const i=pos(Math.round(mix(top+1,bottom-1,y/(height-1))));
        light+=surface[y*sw+x]=pixels[i+1];
      }
      // Retain the yarn, with the broad lighting supplied by the moving fold.
      for(let y=0;y<height;y++) surface[y*sw+x]-=light/height;
    }
    return {surface,sw,height};
  }

  // Precompute opaque textile colors. The moving strip never uses a browser
  // pattern fill or CSS color filter, even for the deepest crease.
  function silkPalette(wine) {
    const ramp=wine ?
      [[81,6,24],[95,8,29],[113,14,37],[142,25,48],[190,67,86]] :
      [[186,160,135],[201,179,156],[219,202,182],[237,225,210],[255,249,240]];
    const palette=new Uint8ClampedArray(256*3);
    for (let i=0;i<256;i++) {
      const n=i*4/255, k=Math.min(3,Math.floor(n));
      for(let c=0;c<3;c++) palette[3*i+c]=mix(ramp[k][c],ramp[k+1][c],n-k);
    }
    return palette;
  }

  // Rasterize each fold directly into a reused RGBA buffer. Each vertex
  // carries screen x/y, length along the ribbon, width fraction and light.
  function silkFace({frame,material,palette,alpha},a,b,c) {
    const {width,height,data}=frame;
    const left=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])));
    const right=Math.min(width-1,Math.floor(Math.max(a[0],b[0],c[0])));
    const top=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])));
    const bottom=Math.min(height-1,Math.floor(Math.max(a[1],b[1],c[1])));
    const bx=b[0]-a[0], by=b[1]-a[1], cx=c[0]-a[0], cy=c[1]-a[1];
    const det=bx*cy-by*cx;
    if (left>right || top>bottom || Math.abs(det)<.0001) return;
    const dp=cy/det, dq=-by/det;
    for(let y=top;y<=bottom;y++) {
      let p=((left-a[0])*cy-(y-a[1])*cx)/det;
      let q=((y-a[1])*bx-(left-a[0])*by)/det;
      for(let x=left;x<=right;x++,p+=dp,q+=dq) {
        const r=1-p-q;
        if (p<-.00001 || q<-.00001 || r<-.00001) continue;
        const u=r*a[2]+p*b[2]+q*c[2];
        const v=clamp(r*a[3]+p*b[3]+q*c[3]);
        const light=r*a[4]+p*b[4]+q*c[4];
        let grain=0;
        if (material) {
          const {surface,sw,height:h}=material;
          const col=Math.max(0,Math.floor(u))%(2*sw);
          grain=surface[Math.round(v*(h-1))*sw+(col<sw?col:2*sw-1-col)];
        }
        const sheen=14*Math.sin(v*Math.PI)-6;
        const n=Math.round(255*clamp(.88*light+.005+(1.42*grain+sheen)/100))*3;
        const i=(y*width+x)*4;
        if (data[i+3]>alpha) continue;
        data[i]=palette[n];
        data[i+1]=palette[n+1];
        data[i+2]=palette[n+2];
        data[i+3]=alpha;
      }
    }
  }

  // The band and the loose silk are modeled as strips. Each guide contains
  // x, y, lift from the paper, and roll of the fabric about its tangent.
  // Map light onto each fold, keeping the narrow woven hem on both edges.
  function satin(silk, guides, width, bias = 0) {
    const track = [];
    for (let k = 0; k < guides.length - 1; k++) {
      const a = guides[Math.max(0, k - 1)], b = guides[k];
      const c = guides[k + 1], d = guides[Math.min(k + 2, guides.length - 1)];
      const steps = Math.max(3, Math.ceil(Math.hypot(b[0]-c[0], b[1]-c[1]) / 2.7));
      for (let step=0; step<steps; step++) {
        const t=step/steps, v=1-t;
        track.push(b.map((p,j) => p + (c[j]-p)*t*t*(3-2*t)
          + .5*t*v*((c[j]-a[j])*v - (d[j]-p)*t)));
      }
    }
    track.push(guides[guides.length-1]);
    let prev, distance=0;
    track.forEach(([x,y,z,roll],i) => {
      const a = track[Math.max(0, i-1)], b = track[Math.min(i+1, track.length-1)];
      const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2];
      const length=Math.hypot(dx,dy) || 1;
      const tx=dx/length, ty=dy/length, slope=dz/Math.hypot(length,dz);
      const f=Math.cos(roll), twist=Math.sin(roll);
      // A bias cut slides the last few sections of fabric along the grain.
      const shear=bias*between(track.length-6,track.length-1,i);
      const depth=width*.5*(1+z*.0018);
      const wx=depth*(-ty*f-tx*slope*twist+shear*tx);
      const wy=depth*( tx*f-ty*slope*twist+shear*ty);
      const intensity=clamp(.51+.18*f-.33*slope+.28*Math.sin(roll*2.6+ty)+.15*Math.cos(tx*3+z*.28));
      if (prev) distance+=Math.hypot(x-track[i-1][0],y-track[i-1][1],z-track[i-1][2]);
      const u=distance*48/(width*1.24);
      const {side,cos,sin}=silk;
      const edge=(sx,sy,v)=>[651+3*(cos*side*sx-sin*sy),318+3*(sin*side*sx+cos*sy),u,v,intensity];
      const low=edge(x-wx,y-wy,0), high=edge(x+wx,y+wy,1);
      if (prev) {
        silkFace(silk,prev.low,prev.high,low);
        silkFace(silk,prev.high,high,low);
      }
      prev={low,high};
    });
  }

  function silkRibbon(tie) {
    const canvas=tie.querySelector('canvas');
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const bow=tie.querySelector('.silk-bow'), knot=tie.querySelector('.silk-knot');
    const angle=-8*Math.PI/180;
    const silk={
      frame:ctx?.createImageData(canvas.width,canvas.height),
      palette:silkPalette(root.dataset.ribbon==='burgundy'),
      cos:Math.cos(angle), sin:Math.sin(angle), material:null
    };
    let previous = -1;
    const render = time => {
      const t = clamp(time/.25);
      if (previous === t) return;
      previous=t;
      tie.style.opacity=1-between(.77,.985,t);
      if (t === 1) return;
      if (!ctx) {bow.style.opacity=1-between(0,.53,t); return}
      silk.frame.data.fill(0);

      // Hand off from the still macro shot to matching folds. The knot is
      // held under tension while ribbon passes through it, then rolls free.
      const drawn=between(.05,.129,t);
      bow.style.opacity=1-drawn;
      knot.style.opacity=drawn*(1-between(.395,.526,t));
      knot.style.transform='rotate('+(-8-43*between(.29,.545,t))+'deg)';
      for (const side of [-1,1]) {
        const right=side>0;
        const phase=t-(right ? .031 : 0);
        const take=between(.115,.495,phase);
        const release=between(.415,.99,phase);
        const slide=(right ? 184 : 215)*release;
        const wave=Math.sin(release*Math.PI);
        const turn=between(.33,.58,phase);
        const bend=(right ? 8.8 : 6.4)*turn;
        const rise=(right ? -4.5 : 21)*wave;
        const reach=right ? 71.75 : 100.8;
        const pitch=right?6.8:-11.7;
        silk.side=side;
        silk.alpha=255;
        // The band first stays tucked around the deckled edge. As it slips
        // loose, the fold lifts before the trailing length follows.
        const band=[
          [reach+slide*.71,pitch,0,-.67],
          [reach-4+slide*.71,pitch*.96,1,.03],
          [reach*.72+slide*.79,pitch*.7-12*wave,2+10*wave,.28],
          [reach*.36+slide*.92,pitch*.34-4*wave,2+13*wave,-.46-.58*wave],
          [slide+6,1+rise-.55*bend,4+9*wave,.25+.4*wave],
          [slide,1+rise,5+9*wave,.54+.57*turn]
        ];
        if (drawn < 1) satin(silk,band,9.8);
        if (drawn>0) {
          const flutter=take*(1-release);
          const end=right?112:76;
          const x=right?65:73;
          const slip=slide*.83;
          silk.alpha=255*drawn;
          // A length of silk moves from the collapsing loop into the tail.
          const tail=[
            [slide+1-2*bend/7,1+rise+.76*bend,8+9*wave,.84+.47*turn],
            [slide+11+4*take,6+rise+1.33*bend,10+9*wave,.31],
            [slip+(right?26:23)+16*take,22-7*take+22*wave,10+6*wave,-.29-.3*flutter],
            [slip+(right?32:35)+31*take,45-15*take+21*wave,7+6*wave,right?1.32:1.12],
            [slip+(right?31:42)+44*take,(right?end*.66:end*.72)-17*take+15*wave,5+9*wave,.44+flutter*.54],
            [slip+x*(right ? .72 : .82)+52*take,end*.86-20*take+2*wave,12+5*wave,-.19-.53*flutter],
            [slip+x+65*take,end-23*take-12*wave,5,.14]
          ];
          // Run one continuous strip around the fold as it leaves the knot.
          satin(silk,drawn===1 ? band.concat(tail) : [band.at(-1),...tail],10,right ? -.94 : -1.13);
          const loop=1-between(.11,right ? .393 : .486,phase);
          if (loop>.032) {
            silk.alpha=255*drawn*between(.055,.30,loop);
            const h=right?22:35;
            const l=Math.pow(loop,.67);
            satin(silk,[
              [1,0,4,.53],[31*loop,-h*.62*l,10,-.42],[60*loop,-h*l,14,-.23],
              [79*loop,-h*.84*l,10,.66],[84*loop,-h*.52*l,5,1.19],
              [76*loop,-2*l,2,1.01],[46*loop,(right?5:-1)*l,3,.23],
              [22*loop,(right?3:-1)*l,5,-.38],[1,1,4,.72]
            ],9.4);
          }
        }
      }
      ctx.putImageData(silk.frame,0,0);
    };
    function prepare() {
      if (!ctx) return;
      // If pixel access is restricted the same palette still lights each fold.
      try { silk.material=satinMaterial(bow); } catch { silk.material=null; }
      const time=previous*.25;
      previous=-1;
      if (time>=0) render(time);
    }
    if (bow.complete && bow.naturalWidth) prepare();
    else bow.addEventListener('load',prepare,{once:true});
    return render;
  }

  function portraitScene(cover) {
    const papers = [...cover.querySelectorAll('.impression')];
    if (root.dataset.keepsake === 'birds') {
      papers[1].querySelector('img').src = 'art/lovebirds.svg';
      cover.querySelector('.stamp-column').setAttribute('aria-label',
        '정원에서 팔짱을 낀 두 사람, 이니셜과 리본을 문 새 한 쌍, 불빛 아래 춤추는 두 사람을 담은 우표 세 장');
      return () => {};
    }
    const photos = papers.map(paper => paper.querySelector('img'));
    const silk = silkRibbon(cover.querySelector('.silk-tie'));
    const mark = cover.querySelector('.wedding-cancel');
    let last = -1;

    function pose(i, x, y, width, tilt, color) {
      papers[i].style.transform = 'translate3d(' + (x / 1.74) + '%, ' + (y / 2.4)
        + '%, 0) rotate(' + tilt + 'deg) scale(' + width / 174 + ')';
      photos[i].style.filter = 'grayscale(' + (1 - .88 * color) + ') contrast(1.035) brightness(1.065)';
    }

    return t => {
      if (last === t) return;
      silk(t);

      // Keep the outside corners inside the two vertical captions at full swing.
      const opening = between(.081, .614, t);
      const fan = Math.sin(Math.PI * opening);
      const front = between(.108, .611, t);
      const third = between(.128, .661, t);
      const rightFan = Math.sin(Math.PI * third);
      const lift = n => 1 - Math.pow(1 - n, 1.5);
      pose(1, mix(-16, -41, opening) - 23 * fan, mix(-10, -132, lift(opening)),
           mix(165, 103, opening) - 11 * fan, mix(-13, -8, opening) - 8 * fan, between(.125, .41, t));
      pose(0, 5 * front, -5 * fan, mix(174, 111, front) - 6 * fan,
           mix(-2, 3, front), between(.21, .505, t));
      pose(2, mix(17, 52, third) + 9 * rightFan, mix(8, 132, lift(third)),
           mix(165, 104, third) - 12 * rightFan, mix(11, 7, third) + 8 * rightFan, between(.31, .615, t));

      // Slightly uneven pressure across the pad, followed by the ink
      // soaking in. The seal does not float or bounce off the stationery.
      if (last < 0 || (t > .628 && last < .835) || (last > .628 && t < .835)) {
        const press=between(.628,.746,t);
        const dry=between(.73,.835,t);
        mark.style.opacity=press===1 ? 1-.11*dry : between(0,.62,press);
        const contact=150*press-25;
        const mask=press>0 && press<1
          ? 'linear-gradient(47deg,#000 '+(contact-22)+'%,transparent '+(contact+22)+'%)' : 'none';
        mark.style.webkitMaskImage=mask;
        mark.style.maskImage=mask;
      }
      if (last < 0) cover.classList.add('laid-out');
      last = t;
    };
  }

  // Native scroll positions drive the artwork. A short catch-up lets a quick
  // swipe show the in-between frames without intercepting touch or wheel input.
  function trackCover() {
    const stage = document.querySelector('.print-stage');
    const cover = stage.querySelector('.post-cover');
    const details = cover.querySelector('.cover-details');
    const tint = document.querySelector('meta[name="theme-color"]');
    const dispenser = cover.querySelector('.dispenser');
    const booth = root.dataset.cover === 'booth';
    const draw = booth ? null : portraitScene(cover);
    const coverTone = booth ? '#62182a' : '#64202a';
    let frame = 0, progress = -1, pastCover, lastTime = 0;
    // An explicit review link plays one pass of the very same scene. The
    // invitation itself has no autoplay and no synthetic page scrolling.
    let demo = !booth && new URLSearchParams(location.search).get('motion') === 'preview';
    let ready = false, start = null;
    if (demo) {
      const images = cover.querySelectorAll('.print-ink img,.silk-bow,.cancel-mark');
      Promise.allSettled([...images].map(img => img.decode?.())).then(() => {
        ready = true;
        requestPaint();
      });
    }

    function paint(now) {
      frame = 0;
      const primary = root.dataset.design === 'letter';
      const clearedCover = !primary || details.getBoundingClientRect().bottom <= 0;
      const bounds = stage.getBoundingClientRect();
      const distance = bounds.height - cover.getBoundingClientRect().height;
      // Never show the finished seal during the first unmeasured frame.
      if (primary && bounds.height < 1) return;
      const animate = primary && !motion.matches && distance > 1;
      const target = animate ? clamp(-bounds.top / (distance * (booth ? .80 : 1))) : 1;
      if (pastCover !== clearedCover) {
        if (tint) tint.content = clearedCover ? '#fffaf2' : coverTone;
        pastCover = clearedCover;
      }
      if (demo && (!animate || window.scrollY > 0)) demo = false;
      if (demo && ready) {
        if (start === null) start = now;
        const time = (now - start) / 1000;
        progress = clamp((time - .62) / 3.75) * (1 - between(5.03, 7.25, time));
        draw(progress);
        if (time < 7.25) requestPaint();
        else demo = false;
        return;
      }
      if (progress === target) return;
      if (booth) {
        progress = target;
        dispenser.style.setProperty('--feed', progress);
        return;
      }
      if (progress < 0 || !animate || clearedCover || Math.abs(target - progress) < .001) {
        progress = target;
      } else {
        const elapsed = Math.min(34, Math.max(1, now - lastTime));
        const delta = target - progress;
        const step = Math.min(elapsed / 510, Math.abs(delta) * (1 - Math.exp(-elapsed / 43)));
        progress += Math.sign(delta) * step;
        requestPaint();
      }
      lastTime = now;
      draw(progress);
    }

    function requestPaint() {
      if (!frame) frame = requestAnimationFrame(paint);
    }
    window.addEventListener('scroll', requestPaint, {passive:true});
    window.addEventListener('resize',requestPaint);
    window.addEventListener('pageshow',requestPaint);
    document.addEventListener('wedding:designchange',requestPaint);
    if (motion.addEventListener) motion.addEventListener('change',requestPaint);
    else motion.addListener?.(requestPaint);
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(requestPaint);
      [stage,cover,details].forEach(el=>observer.observe(el));
    }
    document.fonts?.ready.then(requestPaint);
    paint(performance.now());
  }
  trackCover();

  // Keep the content readable without JS, with motion disabled, and when
  // jumping straight to a link using the keyboard or a saved URL.
  function revealOnScroll() {
    if (motion.matches || !('IntersectionObserver' in window)) return;
    const targets = document.querySelectorAll([
      '#story-title', '.gallery-title', '.stamp-carousel',
      '.date-section > *',
      '.location-section > :not(.journey)', '.journey details',
      '.guest-photo-section > :not(.snap-invitation)', '.snap-invitation p',
      '.gifts > *', '.closing > *'
    ].join(','));
    const observer = new IntersectionObserver(entries => {
      let delay = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        observer.unobserve(el);
        // Skip the entrance for a section passed at speed or focused by keyboard.
        const top = entry.boundingClientRect.top;
        const height = entry.rootBounds?.height ?? innerHeight;
        if (top >= 0 && !el.matches(':focus-within')) {
          // Keep content already near the top ready to read after a fast swipe.
          if (top < height * .3) delay = 0;
          el.style.setProperty('--enter-delay', delay + 'ms');
          el.classList.add('arriving');
          delay = Math.min(210, delay + 85);
        }
        el.classList.remove('waiting');
      }
    }, {rootMargin: '0px 0px -48px 0px'});
    // Replay on the next pass only after scrolling well back above the piece.
    // The extra margin prevents its own entrance or a small reversal re-triggering it.
    const reset = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const el = entry.target;
        if (entry.isIntersecting || entry.boundingClientRect.top < innerHeight ||
            el.matches(':focus-within')) continue;
        reset.unobserve(el);
        el.classList.add('waiting');
        observer.observe(el);
      }
    }, {rootMargin:'0px 0px 150px 0px'});
    function finish(el) {
      observer.unobserve(el);
      el.classList.remove('waiting','arriving');
      el.style.removeProperty('--enter-delay');
      if (!motion.matches) reset.observe(el);
    }
    const page = document.querySelector('.invitation-page');
    page.addEventListener('animationend', event => {
      if (event.animationName === 'arrive') finish(event.target);
    });
    page.addEventListener('focusin', event => {
      const el = event.target.closest('.waiting,.arriving');
      if (el) finish(el);
    });
    const stop = () => {
      if (!motion.matches) return;
      observer.disconnect();
      reset.disconnect();
      targets.forEach(finish);
    };
    if (motion.addEventListener) motion.addEventListener('change', stop);
    else motion.addListener?.(stop);
    for (const el of targets) {
      observer.observe(el);
      el.classList.add('waiting');
    }
  }
  revealOnScroll();

  const week = document.querySelector('.week');
  const ring = week?.querySelector('.date-ring');
  if (ring && 'IntersectionObserver' in window) {
    // Arm only after leaving. Small scroll reversals should not interrupt the pen.
    const dateObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.intersectionRatio < .08) {
          week.classList.remove('inked');
          week.classList.add('awaiting-ink');
        } else if (entry.intersectionRatio >= .55) {
          week.classList.replace('awaiting-ink','inked');
        }
      }
    }, {threshold:[0,.08,.55]});
    function watchDate() {
      dateObserver.disconnect();
      week.classList.remove('inked','awaiting-ink');
      if (motion.matches) return;
      week.classList.add('awaiting-ink');
      dateObserver.observe(ring);
    }
    motion.addEventListener?.('change',watchDate);
    watchDate();
  }
})();
