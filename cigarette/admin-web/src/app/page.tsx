'use client';

import { useEffect, useState, useRef } from 'react';
import { LuArrowRight, LuGamepad2, LuCalendarCheck, LuLifeBuoy, LuHeartHandshake, LuBellRing, LuWifiOff, LuShieldCheck, LuMessageCircle, LuPhone } from 'react-icons/lu';

// The Next Breath app (mobile-app project on Vercel).
const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://app-ciga-next9.vercel.app").replace(/\/+$/, "");

interface Stats {
  users: number;
  cigarettesAvoided: number;
  moneySaved: number;
}

const AnimatedNumber = ({ value, duration = 2000 }: { value: number, duration?: number }) => {
  const [count, setCount] = useState(0);
  const [isInView, setIsInView] = useState(false);
  
  const countRef = useRef(0);
  const animatedToRef = useRef<number | null>(null);
  const nodeRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsInView(entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    
    if (nodeRef.current) observer.observe(nodeRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isInView) return;
    if (value === animatedToRef.current) return;
    
    const startValue = countRef.current;
    const distance = value - startValue;
    
    if (distance === 0) {
      animatedToRef.current = value;
      return;
    }
    
    let startTimestamp: number | null = null;
    let animationFrame: number;
    
    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      
      const currentVal = Math.floor(startValue + (distance * progress));
      setCount(currentVal);
      countRef.current = currentVal;
      
      if (progress < 1) {
        animationFrame = window.requestAnimationFrame(step);
      } else {
        setCount(value);
        countRef.current = value;
        animatedToRef.current = value;
      }
    };
    animationFrame = window.requestAnimationFrame(step);
    
    return () => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
    };
  }, [isInView, value, duration]);

  return <span ref={nodeRef}>{count.toLocaleString()}</span>;
};

const START = (path: 'try' | 'quit' | 'help') => `${APP_URL}/login?start=${path}&openExternalBrowser=1`;


const PATHS = [
  {
    id: 'try' as const,
    tag: 'ไม่ต้องสูบก็ใช้ได้',
    title: 'ลองใช้งานเลย',
    text: 'ไม่ต้องสมัคร ไม่ต้องตอบคำถาม เปิดมาเล่นเกมผ่อนคลายได้ทันที มีหมากรุก XO เกมสี่มุมที่เล่นกับเพื่อนหรือบอทได้',
    cta: 'ลองเลย',
  },
  {
    id: 'quit' as const,
    tag: 'สำหรับคนที่อยากเลิก',
    title: 'ฉันอยากเลิกสูบ',
    text: 'ตั้งแผนของตัวเอง นับวันที่ไม่สูบ ดูเงินที่ประหยัดได้ และมีปุ่มช่วยเมื่อใจอ่อน คำถามเริ่มต้นสั้นและข้ามได้ทุกข้อ',
    cta: 'เริ่มเลิกสูบ',
  },
  {
    id: 'help' as const,
    tag: 'สำหรับคนที่ห่วงใย',
    title: 'ฉันอยากช่วยคนใกล้ตัว',
    text: 'ส่งกำลังใจและดูความก้าวหน้าของคนที่คุณห่วง ถ้ามีรหัส 4 หลักของเขาก็ใส่ได้เลย ไม่มีก็ข้ามไปก่อน',
    cta: 'ช่วยเขา',
  },
];

const FEATURES = [
  { title: 'ช่วยเมื่อใจอ่อน', text: 'ปุ่ม SOS พาหายใจลึกๆ และชวนเล่นเกมสั้นๆ ให้ช่วงอยากสูบผ่านไป', Icon: LuLifeBuoy, tone: 'text-nb-danger bg-red-500/10' },
  { title: 'นับวันที่ไม่สูบ', text: 'บันทึกสั้นๆ วันละครั้ง ดูจำนวนวัน บุหรี่ที่ลดได้ และเงินที่เก็บได้ สำหรับคนที่ตั้งใจเลิก', Icon: LuCalendarCheck, tone: 'text-nb-primary bg-nb-primary/10' },
  { title: 'เกมกว่า 20 เกม', text: 'ไขปริศนา หมากรุก XO เรียงสี่ ฮอกกี้ และเกมสี่มุมที่นั่งเล่นรอบเครื่องเดียว เล่นกับบอทหรือเพื่อนก็ได้ เก็บเหรียญไปซื้อสกินและตัวช่วย', Icon: LuGamepad2, tone: 'text-nb-amber bg-nb-amber/10' },
  { title: 'ครอบครัวร่วมเชียร์', text: 'คนใกล้ตัวส่งกำลังใจและเห็นความก้าวหน้าได้ด้วยรหัส 4 หลัก โดยไม่ต้องแชร์ข้อมูลส่วนตัวอะไรเพิ่ม', Icon: LuHeartHandshake, tone: 'text-nb-sky bg-nb-sky/10' },
  { title: 'เตือนผ่าน LINE', text: 'ผูกบัญชีด้วยรหัส 4 หลักของคุณ แล้วให้บอทเตือนเมื่อไม่ได้บันทึกมาหลายวัน เปิดปิดและตั้งเวลาได้เอง', Icon: LuBellRing, tone: 'text-nb-primary bg-nb-primary/10' },
  { title: 'ใช้ได้แม้ไม่มีเน็ต', text: 'ติดตั้งเป็นแอปบนหน้าจอหลัก เกมและบันทึกพื้นฐานเปิดใช้ได้แบบออฟไลน์', Icon: LuWifiOff, tone: 'text-nb-sky bg-nb-sky/10' },
];

export default function LandingPage() {
  const [stats, setStats] = useState<Stats>({ users: 0, cigarettesAvoided: 0, moneySaved: 0 });

  useEffect(() => {
    fetch('/api/public/stats')
      .then((res) => res.json())
      .then((json) => {
        if (json.success && json.data) {
          setStats({
            users: json.data.totalUsers || 0,
            cigarettesAvoided: json.data.totalCigarettesAvoided || 0,
            moneySaved: json.data.totalMoneySaved || 0,
          });
        }
      })
      .catch((err) => console.error('Error fetching stats', err));
  }, []);

  return (
    <div className="min-h-screen overflow-x-hidden bg-nb-bg font-prompt text-nb-text">
      <nav className="sticky top-0 z-50 border-b border-white/10 bg-nb-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <div className="text-xl font-extrabold">Next Breath</div>
          <a
            href={`${APP_URL}/login?openExternalBrowser=1`}
            className="inline-flex min-h-11 items-center rounded-full border border-white/20 px-5 text-sm font-semibold transition-colors hover:border-nb-primary hover:text-nb-primary"
          >
            เปิดแอป
          </a>
        </div>
      </nav>

      {/* Hero: headline, one sentence, actions on the left; the breath on the right */}
      <section className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 pb-20 pt-14 sm:px-8 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:pb-28 md:pt-20">
        <div className="min-w-0">
          <h1 className="text-[2.6rem] font-extrabold leading-[1.12] sm:text-6xl md:text-7xl [overflow-wrap:break-word]">
            หายใจครั้งต่อไป
            <span className="block text-nb-primary">ที่ไร้ควัน</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-nb-dim">
            แอปที่ช่วยคนอยากเลิกบุหรี่ และเปิดให้ทุกคนลองเล่นเกมผ่อนคลายได้ฟรี
          </p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <a
              href={START('quit')}
              className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-nb-primary px-8 text-lg font-bold text-nb-on-primary transition-opacity hover:opacity-90"
            >
              ฉันอยากเลิกสูบ <LuArrowRight aria-hidden />
            </a>
            <a
              href={START('try')}
              className="inline-flex min-h-14 items-center justify-center rounded-full border border-white/25 px-8 text-lg font-semibold transition-colors hover:border-nb-primary hover:text-nb-primary"
            >
              ลองใช้งานเลย
            </a>
          </div>
        </div>

        <div aria-hidden className="relative mx-auto aspect-square w-full max-w-[460px]">
          <div className="nb-ring absolute inset-0" />
          <div className="nb-ring absolute inset-[11%]" />
          <div className="nb-ring absolute inset-[22%]" />
          <div className="nb-ring absolute inset-[33%]" />
          <div className="absolute inset-[40%] rounded-full bg-nb-primary/25 blur-2xl" />
          <div className="absolute inset-[44%] rounded-full bg-nb-primary" />
        </div>
      </section>

      {/* The three ways in */}
      <section className="border-t border-white/10 bg-nb-bg2" id="paths">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <h2 className="max-w-2xl text-3xl font-extrabold leading-tight md:text-5xl">คุณอยากทำอะไร</h2>
          <p className="mt-3 text-nb-dim">เลือกทางที่ตรงกับคุณ เปลี่ยนใจทีหลังได้</p>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {PATHS.map((p, i) => (
              <a
                key={p.id}
                href={START(p.id)}
                className="group flex min-w-0 flex-col rounded-[28px] border border-white/10 bg-nb-surface p-7 transition-colors hover:border-nb-primary/60"
              >
                <span className="text-5xl font-extrabold text-nb-primary/40 group-hover:text-nb-primary">{i + 1}</span>
                <span className="mt-5 text-sm text-nb-mute">{p.tag}</span>
                <h3 className="mt-1 text-2xl font-bold">{p.title}</h3>
                <p className="mt-3 flex-1 leading-relaxed text-nb-dim">{p.text}</p>
                <span className="mt-6 inline-flex items-center gap-2 font-semibold text-nb-primary">
                  {p.cta} <LuArrowRight aria-hidden />
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Real numbers from the app, drawn large */}
      <section className="border-t border-white/10">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 md:grid-cols-3">
          <div>
            <div className="text-5xl font-extrabold md:text-6xl">
              <AnimatedNumber value={stats.users} />
            </div>
            <div className="mt-2 text-nb-dim">คน กำลังเลิกบุหรี่กับเรา</div>
          </div>
          <div>
            <div className="text-5xl font-extrabold text-nb-primary md:text-6xl">
              <AnimatedNumber value={stats.cigarettesAvoided} />
            </div>
            <div className="mt-2 text-nb-dim">มวน บุหรี่ที่ลดได้รวมกัน</div>
          </div>
          <div>
            <div className="text-5xl font-extrabold text-nb-amber md:text-6xl">
              <AnimatedNumber value={stats.moneySaved} />
            </div>
            <div className="mt-2 text-nb-dim">บาท เงินที่ประหยัดได้รวมกัน</div>
          </div>
        </div>
      </section>

      <section className="border-t border-white/10 bg-nb-bg2" id="features">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <h2 className="text-3xl font-extrabold md:text-5xl">มีอะไรในแอป</h2>
          <div className="mt-10 grid gap-x-10 gap-y-0 md:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex gap-5 border-t border-white/10 py-7">
                <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${f.tone}`}>
                  <f.Icon size={24} aria-hidden />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xl font-bold">{f.title}</h3>
                  <p className="mt-2 leading-relaxed text-nb-dim">{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-white/10">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 md:grid-cols-[1fr_1.2fr]">
          <div>
            <LuShieldCheck size={36} className="text-nb-primary" aria-hidden />
            <h2 className="mt-5 text-3xl font-extrabold leading-tight md:text-4xl">เราขอข้อมูลเท่าที่จำเป็น</h2>
          </div>
          <ul className="space-y-5 text-lg leading-relaxed text-nb-dim">
            <li className="border-t border-white/10 pt-5">ไม่ขอชื่อจริง เบอร์โทร อีเมล หรือที่อยู่</li>
            <li className="border-t border-white/10 pt-5">ใช้รหัส 4 หลักที่สุ่มให้ แทนบัญชีและรหัสผ่าน</li>
            <li className="border-t border-white/10 pt-5">ลองใช้งานได้ก่อนโดยไม่ต้องตอบคำถามใดๆ</li>
            <li className="border-t border-white/10 pt-5">คำถามอายุ เพศ และพฤติกรรมการสูบ ข้ามได้ทุกข้อ ใช้เพื่อปรับแอปและดูภาพรวมโดยไม่ระบุตัวตน</li>
          </ul>
        </div>
      </section>

      <section className="relative overflow-hidden border-t border-white/10 bg-nb-bg2">
        <div aria-hidden className="pointer-events-none absolute -right-40 top-1/2 h-[520px] w-[520px] -translate-y-1/2">
          <div className="nb-ring absolute inset-0" />
          <div className="nb-ring absolute inset-[14%]" />
          <div className="nb-ring absolute inset-[28%]" />
        </div>
        <div className="relative mx-auto max-w-6xl px-5 py-24 sm:px-8">
          <h2 className="max-w-2xl text-4xl font-extrabold leading-tight md:text-6xl">พร้อมแล้วก็เริ่มได้เลย</h2>
          <p className="mt-4 text-lg text-nb-dim">ฟรี ไม่มีค่าใช้จ่าย</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <a href={START('try')} className="inline-flex min-h-14 items-center justify-center rounded-full bg-nb-primary px-8 text-lg font-bold text-nb-on-primary transition-opacity hover:opacity-90">
              ลองใช้งานเลย
            </a>
            <a
              href="https://lin.ee/xwrSHNg"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full border border-white/25 px-8 text-lg font-semibold transition-colors hover:border-nb-primary hover:text-nb-primary"
            >
              <LuMessageCircle aria-hidden /> คุยกับเจ้าหน้าที่ทาง LINE
            </a>
          </div>
          <p className="mt-8 flex items-center gap-2 text-nb-dim">
            <LuPhone aria-hidden /> ถ้าต้องการคุยกับผู้เชี่ยวชาญ โทรสายด่วนเลิกบุหรี่{' '}
            <a href="tel:1600" className="font-bold text-nb-text underline">1600</a> ฟรี
          </p>
        </div>
      </section>

      <footer className="border-t border-white/10 py-10 text-center">
        <div className="text-lg font-extrabold">Next Breath</div>
        <div className="mt-1 text-sm text-nb-mute">&copy; {new Date().getFullYear()} Next Breath</div>
        <a href="/login" className="mt-3 inline-flex min-h-11 items-center text-sm text-nb-mute underline hover:text-nb-text">สำหรับผู้ดูแลระบบ</a>
      </footer>
    </div>
  );
}
