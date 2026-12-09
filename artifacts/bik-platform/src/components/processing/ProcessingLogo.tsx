import React, { useEffect, useRef } from 'react';

// Optical colors are the supplied metallic artwork's documented exception.
const W = 400, H = 300;
const Art={x:56,y:42,w:288,h:216};
const CYAN_INTENSITY = 0.6;
const clamp=(n: number) => Math.max(0,Math.min(1,n));
const smooth=(n: number) => {const t=clamp(n);return t*t*(3-2*t);};
function createScene(canvas: HTMLCanvasElement, photo: HTMLImageElement, duration: number) {
  const makeCanvas = (width: number, height: number) => Object.assign(document.createElement('canvas'), { width, height });
  const ctx=canvas.getContext('2d')!;
  const artwork=makeCanvas(W,H), lit=makeCanvas(W,H);
  const a=artwork.getContext('2d')!, l=lit.getContext('2d')!;
  a.drawImage(photo,Art.x,Art.y,Art.w,Art.h);
  const mask=makeCanvas(W,H), m=mask.getContext('2d')!;
  m.drawImage(artwork,0,0);
  const pixels=m.getImageData(0,0,W,H);
  const channels = pixels.data;
  for(let i=0;i<channels.length;i+=4){
    const r=channels[i], g=channels[i+1], b=channels[i+2];
    channels[i+3]=Math.round(255*smooth((g-37)/130)*smooth((b-r-4)/42));
  }
  m.putImageData(pixels,0,0);
  a.globalCompositeOperation='destination-in';
  const vignette=a.createRadialGradient(200,150,72.5,200,150,131.5);
  vignette.addColorStop(0,'#fff');vignette.addColorStop(.56,'#fff');vignette.addColorStop(1,'#fff0');
  a.fillStyle=vignette;a.fillRect(0,0,W,H);
  const vertical=a.createLinearGradient(0,Art.y,0,Art.y+Art.h);
  vertical.addColorStop(0,'#fff0');vertical.addColorStop(.14,'#fff');
  vertical.addColorStop(.86,'#fff');vertical.addColorStop(1,'#fff0');
  a.fillStyle=vertical;a.fillRect(0,0,W,H);
  const R=118.5,X=W/2,Y=H/2;
  function light(context: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
    const gradient=context.createRadialGradient(x,y,0,x,y,radius);
    gradient.addColorStop(0,color);gradient.addColorStop(1,'#0000');
    context.fillStyle=gradient;context.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
  function arc(theta: number, length: number, opacity: number, thickness: number, power: number, color: string) {
    const count=40;
    ctx.lineCap='butt';
    ctx.strokeStyle=color;
    for(let i=0;i<count;i++){
      const t=(i+.5)/count;
      ctx.globalAlpha=opacity*t**power;
      ctx.lineWidth=thickness*(.3+.7*t);
      ctx.beginPath();
      ctx.arc(X,Y,R,theta-length+length*i/count,theta-length+length*(i+1.015)/count);
      ctx.stroke();
    }
  }
  return function render(seconds: number) {
    const progress=clamp(seconds / duration);
    const strength=CYAN_INTENSITY*smooth(progress/.13)*smooth((1-progress)/.22);
    const theta=-2.37+Math.PI*2*(.86*progress+.14*smooth(progress));
    const hx=X+Math.cos(theta)*R, hy=Y+Math.sin(theta)*R;
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
    ctx.clearRect(0, 0, W, H);
    light(ctx,X,Y,166.5,`rgba(12,34,47,${.64*CYAN_INTENSITY})`);
    if(strength>0){
      ctx.globalAlpha=strength*.66;
      for(let i=0;i<9;i++){
        const fade=(1-i/9)**1.45;
        const t=theta-.20-i*.245;
        const inset=i<3?12:16;
        light(ctx,X+Math.cos(t)*(R-inset),Y+Math.sin(t)*(R-inset),42+i*1.5,
          'rgba(53,158,220,'+(.27*fade)+')');
      }
    }
    ctx.globalAlpha=1;
    ctx.drawImage(artwork,0,0);
    if(strength<=0)return;
    l.clearRect(0,0,W,H);
    const x=X+Math.cos(theta)*66,y=Y+Math.sin(theta)*49;
    light(l,x,y,62,'rgba(124,215,247,.43)');
    l.globalCompositeOperation='destination-in';l.drawImage(mask,0,0);
    l.globalCompositeOperation='source-over';
    ctx.globalCompositeOperation='screen';
    ctx.globalAlpha=strength*.65;ctx.drawImage(lit,0,0);
    ctx.globalAlpha=strength;
    light(ctx,hx,hy,21,'rgba(122,212,250,.24)');
    const length=3.44;
    arc(theta,length,strength*.13,9,1.8,'#2e93c4');
    arc(theta,length,strength*.69,2.4,1.55,'#75cbef');
    arc(theta,.60,strength*.92,1.4,.72,'#e1f8ff');
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  };
}

const source = '/assets/processing/bik-logo-3d.webp';

export default function ProcessingLogo({ durationMs }: { durationMs: number }) {
  const view = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = view.current;
    if (!canvas) return;
    const duration = durationMs / 1000;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const photo = new Image();
    let observer: IntersectionObserver | undefined;
    let frame = 0;
    let draw: ReturnType<typeof createScene> | undefined;
    let start: number | undefined;
    let rendered = 0;
    const finish = () => {
      cancelAnimationFrame(frame);
      draw?.(duration);
    };
    const tick = (now: number) => {
      start ??= now;
      const elapsed = now - start;
      if (elapsed >= durationMs || (elapsed >= 500 && rendered / (elapsed / 1000) < 30)) {
        canvas.dataset.animation = elapsed < durationMs ? 'frame-rate-fallback' : 'complete';
        finish();
        return;
      }
      draw?.(elapsed / 1000);
      rendered++;
      frame = requestAnimationFrame(tick);
    };
    const reduce = () => {
      if (motion.matches) {
        observer?.disconnect();
        canvas.dataset.animation = 'reduced';
        finish();
      }
    };
    photo.onload = () => {
      if (!canvas.getContext('2d')) return;
      draw = createScene(canvas, photo, duration);
      draw(duration);
      if (motion.matches) {
        canvas.dataset.animation = 'reduced';
        return;
      }
      if (!('IntersectionObserver' in window)) return;
      observer = new IntersectionObserver(([entry]) => {
        if (entry.intersectionRatio < .28) return;
        observer?.disconnect();
        canvas.dataset.animation = 'running';
        frame = requestAnimationFrame(tick);
      }, { threshold: .28 });
      observer.observe(canvas);
    };
    photo.src = source;
    motion.addEventListener('change', reduce);
    return () => {
      photo.onload = null;
      observer?.disconnect();
      motion.removeEventListener('change', reduce);
      cancelAnimationFrame(frame);
    };
  }, [durationMs]);

  return <canvas ref={view} className="r1-processing-logo" width={W} height={H}
    role="img" aria-label="شعار Bik Business Solutions المعدني" />;
}
