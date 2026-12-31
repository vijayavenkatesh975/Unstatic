import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
gsap.registerPlugin(ScrollTrigger);
export function Wave() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!,
      c = el.getContext("2d")!;
    c.scale(2, 2);
    let seed = 7387;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const y = (x: number, t: number) =>
      210 +
      Math.sin(x / 152 - 2.6 + t * 0.94) * 85 +
      Math.sin(x / 95 + t * 1.8) * 27 +
      t * (45 + 50 * Math.sin(x / 114 + 1.7)) -
      52 * Math.exp(-(((x - 770) / 170) ** 2));
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 205; i++) {
      const t = i / 102 - 1;
      c.beginPath();
      for (let x = 0; x <= 1000; x += 2)
        c.lineTo(x, y(x, t) + Math.sin(t * 17 + x * 0.004) * 6);
      c.lineWidth = 0.42 + rand() * 0.64;
      c.strokeStyle =
        "rgba(255," +
        (65 + Math.round(rand() * 54)) +
        ",22," +
        (0.105 + rand() ** 4 * 0.56) +
        ")";
      c.stroke();
    }
    for (let i = 0; i < 14500; i++) {
      const x = rand() * 1000,
        t = rand() * 2 - 1,
        r = rand() ** 6 * 1.35 + 0.2;
      c.fillStyle = "rgba(255,119,45," + rand() ** 2 + ")";
      c.fillRect(
        x,
        i % 4 ? y(x, t) + (rand() - 0.5) * rand() ** 3 * 240 : rand() * 400,
        r,
        r,
      );
    }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.to(el, {
        y: 30,
        scrollTrigger: {
          trigger: el.parentElement,
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
      });
      gsap.to(el, {
        scaleY: 1.08,
        scaleX: 1.04,
        duration: 6,
        yoyo: true,
        repeat: -1,
        ease: "sine.inOut",
      });
    });
    return () => ctx.revert();
  }, []);
  return <canvas aria-hidden ref={ref} width="2000" height="800" />;
}
