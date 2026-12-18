'use client';

import { useEffect, useState, useRef } from 'react';
import Image from 'next/image';
import { LuArrowRight, LuGamepad2, LuCalendarCheck, LuLifeBuoy, LuHeartHandshake, LuBellRing, LuWifiOff, LuShieldCheck, LuMessageCircle, LuPhone, LuPlay } from 'react-icons/lu';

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
  { title: 'ช่วยเมื่อใจอ่อน', text: 'ปุ่ม SOS พาหายใจลึกๆ และชวนเล่นเกมสั้นๆ ให้ช่วงอยากสูบผ่านไป', Icon: LuLifeBuoy, tone: 'text-cs-danger' },
  { title: 'นับวันที่ไม่สูบ', text: 'บันทึกสั้นๆ วันละครั้ง ดูจำนวนวัน บุหรี่ที่ลดได้ และเงินที่เก็บได้ สำหรับคนที่ตั้งใจเลิก', Icon: LuCalendarCheck, tone: 'text-cs-primary' },
  { title: 'เกมกว่า 20 เกม', text: 'ไขปริศนา หมากรุก XO เรียงสี่ ฮอกกี้ และเกมสี่มุมที่นั่งเล่นรอบเครื่องเดียว เล่นกับบอทหรือเพื่อนก็ได้ เก็บเหรียญไปซื้อสกินและตัวช่วย', Icon: LuGamepad2, tone: 'text-cs-amber' },
  { title: 'ครอบครัวร่วมเชียร์', text: 'คนใกล้ตัวส่งกำลังใจและเห็นความก้าวหน้าได้ด้วยรหัส 4 หลัก โดยไม่ต้องแชร์ข้อมูลส่วนตัวอะไรเพิ่ม', Icon: LuHeartHandshake, tone: 'text-cs-aqua' },
  { title: 'เตือนผ่าน LINE', text: 'ผูกบัญชีด้วยรหัส 4 หลักของคุณ แล้วให้บอทเตือนเมื่อไม่ได้บันทึกมาหลายวัน เปิดปิดและตั้งเวลาได้เอง', Icon: LuBellRing, tone: 'text-cs-primary' },
  { title: 'ใช้ได้แม้ไม่มีเน็ต', text: 'ติดตั้งเป็นแอปบนหน้าจอหลัก เกมและบันทึกพื้นฐานเปิดใช้ได้แบบออฟไลน์', Icon: LuWifiOff, tone: 'text-cs-aqua' },
];

export default function LandingPage() {
  const [stats, setStats] = useState<Stats | null>(null);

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

  // Real numbers only: a figure that is zero or failed to load is not shown at all.
  const figures = stats
    ? [
        { value: stats.users, label: 'คน กำลังเลิกบุหรี่กับเรา', tone: 'text-cs-text' },
        { value: stats.cigarettesAvoided, label: 'มวน บุหรี่ที่ลดได้รวมกัน', tone: 'text-cs-primary' },
        { value: stats.moneySaved, label: 'บาท เงินที่ประหยัดได้รวมกัน', tone: 'text-cs-amber' },
      ].filter((f) => f.value > 0)
    : [];

  const quit = PATHS[1];
  const others = [PATHS[0], PATHS[2]];

  return (
    <div className="cs-page min-h-screen font-prompt">
      <nav className="sticky top-3 z-50 px-4 sm:px-6">
        <div className="cs-glass mx-auto flex h-16 max-w-6xl items-center justify-between rounded-full pl-3 pr-2 shadow-cs-md">
          <a href="#top" className="flex items-center gap-3 rounded-full pr-2">
            <Image src="/logo.png" alt="" width={40} height={40} className="h-10 w-10 rounded-xl" />
            <span className="text-lg font-extrabold">Next Breath</span>
          </a>
          <a
            href={`${APP_URL}/login?openExternalBrowser=1`}
            className="cs-lift inline-flex min-h-12 items-center gap-2 rounded-full bg-cs-primary px-5 text-[15px] font-bold text-white shadow-cs-blue hover:bg-cs-primary-deep"
          >
            เปิดแอป <LuArrowRight aria-hidden />
          </a>
        </div>
      </nav>

      {/* Hero: the headline, one sentence and the actions; the real app screen breathing on the right */}
      <header id="top" className="relative -mt-[76px] overflow-hidden pt-[76px]">
        <div className="cs-sky" aria-hidden><i /><i /><i /></div>
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-12 sm:px-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:pb-24 md:pt-16">
          <div className="min-w-0">
            <h1 className="cs-rise min-w-0 text-[2.9rem] font-extrabold leading-[1.22] [overflow-wrap:break-word] sm:text-6xl md:text-[4.6rem] md:leading-[1.2]">
              หายใจครั้งต่อไป
              <br />
              ที่ไร้ควัน
            </h1>
            <p className="cs-rise cs-rise-1 mt-6 max-w-md font-sarabun text-xl leading-relaxed text-cs-dim">
              แอปที่ช่วยคนอยากเลิกบุหรี่ และเปิดให้ทุกคนลองเล่นเกมผ่อนคลายได้ฟรี
            </p>
            <div className="cs-rise cs-rise-2 mt-9 flex flex-col gap-3 sm:flex-row">
              <a
                href={START('quit')}
                className="cs-lift inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-cs-primary px-8 text-lg font-bold text-white shadow-cs-blue hover:bg-cs-primary-deep"
              >
                ฉันอยากเลิกสูบ <LuArrowRight aria-hidden />
              </a>
              <a
                href={START('try')}
                className="cs-lift cs-glass inline-flex min-h-14 items-center justify-center gap-2 rounded-full px-8 text-lg font-semibold text-cs-text shadow-cs-md hover:text-cs-primary"
              >
                <LuPlay aria-hidden /> ลองใช้งานเลย
              </a>
            </div>
          </div>

          <div className="cs-rise cs-rise-3 relative mx-auto w-full max-w-[420px]">
            <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[150%] -translate-x-1/2 -translate-y-1/2">
              <div className="cs-ring inset-0" />
              <div className="cs-ring inset-[13%]" />
              <div className="cs-ring inset-[26%]" />
            </div>
            <div className="cs-float relative mx-auto w-[78%] max-w-[300px] overflow-hidden rounded-[38px] border-[6px] border-white bg-white shadow-cs-lg">
              <Image
                src="/images/app-home.png"
                alt="หน้าตัวติดตามวันนี้ในแอป Next Breath: ปุ่มลบและบวกจำนวนบุหรี่ ปุ่มบันทึก และระดับพลังใจ"
                width={780}
                height={1520}
                priority
                className="block h-auto w-full"
              />
            </div>
            <div aria-hidden className="absolute -left-2 bottom-[18%] h-16 w-16 rounded-full bg-cs-sun shadow-cs-md sm:-left-4" />
          </div>
        </div>
      </header>

      {/* The three ways in: the main path leads, the other two sit beside it */}
      <section id="paths" className="relative">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <h2 className="cs-reveal text-3xl font-extrabold leading-tight md:text-5xl md:leading-tight">คุณอยากทำอะไร</h2>
          <p className="mt-3 font-sarabun text-lg text-cs-mute">เลือกทางที่ตรงกับคุณ เปลี่ยนใจทีหลังได้</p>
          <div className="mt-10 grid gap-5 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:grid-rows-2">
            <a
              href={START(quit.id)}
              className="cs-lift cs-reveal relative flex min-w-0 flex-col overflow-hidden rounded-[34px] bg-gradient-to-br from-cs-primary to-cs-primary-soft p-8 text-white shadow-cs-blue md:row-span-2 md:p-10"
            >
              <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/15" />
              <div aria-hidden className="pointer-events-none absolute -bottom-40 -right-32 hidden h-[420px] w-[420px] md:block">
                <div className="cs-ring cs-ring--light inset-0" />
                <div className="cs-ring cs-ring--light inset-[16%]" />
                <div className="cs-ring cs-ring--light inset-[32%]" />
              </div>
              <span className="relative font-sarabun text-base text-white/85">{quit.tag}</span>
              <h3 className="relative mt-2 text-3xl font-extrabold md:text-4xl">{quit.title}</h3>
              <p className="relative mt-4 max-w-md flex-1 font-sarabun text-lg leading-relaxed text-white/90">{quit.text}</p>
              <span className="relative mt-10 inline-flex min-h-14 items-center gap-2 self-start rounded-full bg-white px-7 text-lg font-bold text-cs-primary">
                {quit.cta} <LuArrowRight aria-hidden />
              </span>
            </a>
            {others.map((p) => (
              <a
                key={p.id}
                href={START(p.id)}
                className="cs-lift cs-reveal group flex min-w-0 flex-col rounded-[28px] bg-cs-surface p-7 shadow-cs-md hover:shadow-cs-lg"
              >
                <span className="font-sarabun text-base text-cs-mute">{p.tag}</span>
                <h3 className="mt-1 text-2xl font-bold">{p.title}</h3>
                <p className="mt-2 flex-1 font-sarabun text-[17px] leading-relaxed text-cs-dim">{p.text}</p>
                <span className="mt-5 inline-flex items-center gap-2 font-semibold text-cs-primary">
                  {p.cta} <LuArrowRight aria-hidden className="transition-transform duration-200 group-hover:translate-x-1" />
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Real numbers from the app; the band only appears when there is something real to show */}
      {figures.length > 0 && (
        <section className="bg-cs-bg2">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-8 md:grid-cols-3">
            {figures.map((f) => (
              <div key={f.label} className="cs-reveal">
                <div className={`text-5xl font-extrabold tabular-nums md:text-6xl ${f.tone}`}>
                  <AnimatedNumber value={f.value} />
                </div>
                <div className="mt-2 font-sarabun text-lg text-cs-dim">{f.label}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section id="features">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <h2 className="cs-reveal text-3xl font-extrabold md:text-5xl md:leading-tight">มีอะไรในแอป</h2>
          <div className="mt-10 grid gap-x-12 md:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="cs-reveal flex gap-5 border-t border-cs-line py-7">
                <f.Icon size={28} aria-hidden className={`mt-1 shrink-0 ${f.tone}`} />
                <div className="min-w-0">
                  <h3 className="text-xl font-bold">{f.title}</h3>
                  <p className="mt-2 font-sarabun text-[17px] leading-relaxed text-cs-dim">{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-cs-bg2">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 md:grid-cols-[1fr_1.2fr]">
          <div className="cs-reveal">
            <LuShieldCheck size={40} className="text-cs-aqua" aria-hidden />
            <h2 className="mt-5 text-3xl font-extrabold leading-tight md:text-4xl md:leading-tight">เราขอข้อมูลเท่าที่จำเป็น</h2>
          </div>
          <ul className="space-y-5 font-sarabun text-lg leading-relaxed text-cs-dim">
            <li className="cs-reveal border-t border-cs-line pt-5">ไม่ขอชื่อจริง เบอร์โทร อีเมล หรือที่อยู่</li>
            <li className="cs-reveal border-t border-cs-line pt-5">ใช้รหัส 4 หลักที่สุ่มให้ แทนบัญชีและรหัสผ่าน</li>
            <li className="cs-reveal border-t border-cs-line pt-5">ลองใช้งานได้ก่อนโดยไม่ต้องตอบคำถามใดๆ</li>
            <li className="cs-reveal border-t border-cs-line pt-5">คำถามอายุ เพศ และพฤติกรรมการสูบ ข้ามได้ทุกข้อ ใช้เพื่อปรับแอปและดูภาพรวมโดยไม่ระบุตัวตน</li>
          </ul>
        </div>
      </section>

      {/* The close: the one lit band */}
      <section className="px-4 py-16 sm:px-6">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[40px] bg-gradient-to-br from-cs-primary to-cs-primary-soft text-white shadow-cs-blue">
          <div aria-hidden className="pointer-events-none absolute -right-40 top-1/2 h-[560px] w-[560px] -translate-y-1/2">
            <div className="cs-ring cs-ring--light inset-0" />
            <div className="cs-ring cs-ring--light inset-[14%]" />
            <div className="cs-ring cs-ring--light inset-[28%]" />
          </div>
          <div className="relative px-7 py-16 sm:px-14 md:py-20">
            <h2 className="max-w-2xl text-4xl font-extrabold leading-tight md:text-6xl md:leading-tight">พร้อมแล้วก็เริ่มได้เลย</h2>
            <p className="mt-4 font-sarabun text-xl text-white/90">ฟรี ไม่มีค่าใช้จ่าย</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <a href={START('try')} className="cs-lift inline-flex min-h-14 items-center justify-center rounded-full bg-white px-8 text-lg font-bold text-cs-primary shadow-cs-md">
                ลองใช้งานเลย
              </a>
              <a
                href="https://lin.ee/xwrSHNg"
                target="_blank"
                rel="noreferrer"
                className="cs-lift inline-flex min-h-14 items-center justify-center gap-2 rounded-full border border-white/50 bg-white/10 px-8 text-lg font-semibold text-white hover:bg-white/20"
              >
                <LuMessageCircle aria-hidden /> คุยกับเจ้าหน้าที่ทาง LINE
              </a>
            </div>
            <p className="mt-8 flex flex-wrap items-center gap-2 font-sarabun text-lg text-white/90">
              <LuPhone aria-hidden /> ถ้าต้องการคุยกับผู้เชี่ยวชาญ โทรสายด่วนเลิกบุหรี่{' '}
              <a href="tel:1600" className="font-bold text-white underline underline-offset-4">1600</a> ฟรี
            </p>
          </div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 pb-12 pt-4 text-cs-mute sm:flex-row sm:px-8">
        <div className="flex items-center gap-3">
          <Image src="/logo.png" alt="" width={32} height={32} className="h-8 w-8 rounded-lg" />
          <span className="font-extrabold text-cs-text">Next Breath</span>
          <span className="text-sm">&copy; {new Date().getFullYear()}</span>
        </div>
        <a href="/login" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4 hover:text-cs-text">สำหรับผู้ดูแลระบบ</a>
      </footer>
    </div>
  );
}
