import { CheckCircle2 } from 'lucide-react';
import Aurora from './reactbits/Aurora';
import ShinyText from './reactbits/ShinyText';
import boardPreview from '../assets/board-preview.png';

const HIGHLIGHTS = [
  'Kanban board with a status workflow the server enforces',
  'Full history of every change, beside the discussion',
  'Dashboard for overdue work and time to resolve',
];

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-accent to-fuchsia-500 text-sm font-bold text-white shadow-lg shadow-accent/40">
        T
      </div>
      <span className="text-base font-semibold tracking-tight">TriageHub</span>
    </div>
  );
}

/**
 * Split sign-in layout: a visual panel on the left (React Bits Aurora, the
 * pitch, and a preview of the real board) and the form on the right.
 * Below the lg breakpoint the visual panel is hidden and the form fills the screen.
 */
export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[1.1fr_1fr]">
      {/* Left: visual */}
      <aside className="theme-dark relative hidden overflow-hidden bg-canvas lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <div className="pointer-events-none absolute inset-0">
          <Aurora colorStops={['#3b2bd9', '#7c6cff', '#c026d3']} amplitude={1.1} blend={0.6} speed={0.6} />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-canvas/10 via-canvas/40 to-canvas" />

        <div className="relative z-10 flex flex-1 flex-col p-10 xl:p-14">
          <Logo />

          <div className="mt-16 max-w-lg xl:mt-20">
            <h2 className="text-4xl font-semibold leading-[1.1] tracking-tight xl:text-5xl">
              Triage incidents.
              <br />
              <ShinyText text="Ship the fix." color="#a5a0ff" shineColor="#ffffff" speed={2.5} />
            </h2>
            <p className="mt-4 text-base text-muted">
              One place for your team&apos;s bugs and incidents: who owns each one, what state it&apos;s in, and how long it has been open.
            </p>
            <ul className="mt-6 flex flex-col gap-2.5">
              {HIGHLIGHTS.map((h) => (
                <li key={h} className="flex items-center gap-2.5 text-sm text-fg/90">
                  <CheckCircle2 className="size-4 shrink-0 text-accent" />
                  {h}
                </li>
              ))}
            </ul>
          </div>

          {/* Product preview: a real screenshot of the board, bleeding off the edge. */}
          <div className="relative mt-auto pt-12">
            <div className="-mr-40 overflow-hidden rounded-xl border border-line-strong bg-panel shadow-[0_30px_80px_-20px_rgb(0_0_0/0.8)] [transform:perspective(1600px)_rotateX(4deg)_rotateY(-8deg)]">
              <div className="flex h-7 items-center gap-1.5 border-b border-line bg-raised px-3">
                <span className="size-2.5 rounded-full bg-white/15" />
                <span className="size-2.5 rounded-full bg-white/15" />
                <span className="size-2.5 rounded-full bg-white/15" />
              </div>
              <img src={boardPreview} alt="TriageHub board view" className="block w-full" draggable={false} />
            </div>
          </div>
        </div>
      </aside>

      {/* Right: form */}
      {/*
        Light grey with a faint dot grid, so this side reads as its own panel
        next to the dark one; the form sits on a raised white card.
      */}
      <main className="relative flex flex-col overflow-hidden bg-[#f4f4f7] px-6 py-8 sm:px-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 [background-image:radial-gradient(#d4d4dc_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_45%,#000_30%,transparent_100%)]"
        />
        <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/3 size-[28rem] -translate-x-1/2 rounded-full bg-accent/10 blur-3xl" />

        <div className="relative lg:hidden">
          <Logo />
        </div>
        <div className="relative mx-auto flex w-full max-w-[26rem] flex-1 animate-fade-up flex-col justify-center py-10">
          <div className="rounded-2xl border border-line bg-panel p-8 shadow-[0_1px_2px_rgb(16_16_24/0.04),0_24px_48px_-16px_rgb(16_16_24/0.16)]">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            <p className="mt-1.5 text-sm text-muted">{subtitle}</p>
            <div className="mt-7">{children}</div>
          </div>
          {footer && <p className="mt-6 text-center text-sm text-muted">{footer}</p>}
        </div>
        <p className="relative text-center text-xs text-faint">TriageHub · MERN stack issue tracker</p>
      </main>
    </div>
  );
}
