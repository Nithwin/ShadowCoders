'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { UserPlus, FileEdit, Play, Award } from 'lucide-react';
import SectionHeading from '@/features/landing/components/section-heading';

gsap.registerPlugin(ScrollTrigger);

const steps = [
  {
    num: '01',
    icon: UserPlus,
    title: 'Sign Up',
    desc: 'Create your account in seconds. Students get enrolled by their admin automatically.',
    accent: '#2563eb',
  },
  {
    num: '02',
    icon: FileEdit,
    title: 'Take an Exam',
    desc: 'Browse available exams, enter the coding environment, and start solving challenges.',
    accent: '#7c3aed',
  },
  {
    num: '03',
    icon: Play,
    title: 'Live Evaluation',
    desc: 'Code is evaluated in real-time with sandboxed execution. See results instantly.',
    accent: '#0d9488',
  },
  {
    num: '04',
    icon: Award,
    title: 'Earn & Climb',
    desc: 'Earn points, climb leaderboards, and redeem rewards. Track your growth over time.',
    accent: '#d97706',
  },
];

/**
 * Landing "how it works" section. Animates the heading and the four numbered
 * steps into view as the section scrolls past.
 *
 * @returns The four-step onboarding section.
 */
export default function HowItWorksSection() {
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.hiw-heading',
        { autoAlpha: 0, x: -30, clipPath: 'inset(0% 100% 0% 0%)' },
        {
          autoAlpha: 1,
          x: 0,
          clipPath: 'inset(0% 0% 0% 0%)',
          duration: 0.9,
          ease: 'power4.out',
          scrollTrigger: { trigger: '.hiw-heading', start: 'top 88%', once: true },
        },
      );

      const stepEls = gsap.utils.toArray<HTMLElement>('.hiw-step');
      stepEls.forEach((step, i) => {
        gsap.fromTo(
          step,
          { autoAlpha: 0, y: 40, x: i % 2 === 0 ? -20 : 20, rotateZ: i % 2 === 0 ? -2 : 2 },
          {
            autoAlpha: 1,
            y: 0,
            x: 0,
            rotateZ: 0,
            duration: 0.7,
            delay: i * 0.1,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: step,
              start: 'top 90%',
              once: true,
            },
          },
        );
      });

      const numEls = gsap.utils.toArray<HTMLElement>('.hiw-num');
      numEls.forEach((el, i) => {
        gsap.fromTo(
          el,
          { autoAlpha: 0, scale: 0.5 },
          {
            autoAlpha: 1,
            scale: 1,
            duration: 0.5,
            delay: i * 0.12,
            ease: 'back.out(2)',
            scrollTrigger: { trigger: el, start: 'top 92%', once: true },
          },
        );
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={sectionRef} className="py-16 sm:py-20 bg-gray-50/60 dark:bg-slate-900/40">
      <div className="max-w-6xl mx-auto px-6">
        <SectionHeading
          wrapperClassName="hiw-heading invisible text-center mb-16"
          badgeClassName="inline-flex items-center text-xs font-semibold text-violet-700 dark:text-violet-200 bg-violet-50 dark:bg-slate-900 border border-violet-100 dark:border-slate-700 rounded-full px-3 py-1 mb-4"
          badge="How it works"
          title={
            <>
              From signup to <span className="text-violet-600">leaderboard</span> in minutes
            </>
          }
          description="A streamlined flow designed to get you coding fast."
        />

        <div className="hiw-grid grid sm:grid-cols-2 lg:grid-cols-4 gap-8 relative">
          {steps.map((s, i) => (
            <div key={s.num} className="hiw-step invisible relative text-center sm:text-left">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto sm:mx-0 mb-4 transition-transform duration-300 hover:scale-110"
                style={{ backgroundColor: s.accent + '12' }}
              >
                <s.icon className="w-6 h-6" style={{ color: s.accent }} />
              </div>

              <span
                className="hiw-num invisible text-xs font-bold tracking-widest uppercase mb-2 block"
                style={{ color: s.accent }}
              >
                Step {s.num}
              </span>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-slate-100 mb-1">
                {s.title}
              </h3>
              <p className="text-sm text-gray-500 dark:text-slate-300 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
