import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  ContactRound,
  FileSpreadsheet,
  HeartHandshake,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { ModuleId } from '../types/ward';

export const FloatingBackgroundDecor: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 overflow-hidden z-0"
    >
      {/* Top-left soft cloud */}
      <svg
        viewBox="0 0 180 100"
        className="absolute top-20 -left-8 w-44 text-white/65 animate-float-slow"
        fill="currentColor"
      >
        <path d="M36 82h104c18 0 32-12 32-27 0-13-10-24-24-26-5-16-20-27-38-27-19 0-36 12-40 30-4-1-8-2-12-2-19 0-34 13-34 29 0 13 6 23 12 23z" />
      </svg>

      {/* Top-right soft cloud */}
      <svg
        viewBox="0 0 200 110"
        className="absolute top-32 right-6 w-48 text-white/55 animate-float-slow"
        style={{ animationDelay: '2.2s' }}
        fill="currentColor"
      >
        <path d="M40 90h118c20 0 34-13 34-29 0-15-12-27-27-29-6-17-22-28-42-28-21 0-39 14-44 33-4-2-9-2-14-2-20 0-36 14-36 31 0 13 5 24 11 24z" />
      </svg>

      {/* Bottom-left cloud */}
      <svg
        viewBox="0 0 180 100"
        className="absolute bottom-12 left-10 w-40 text-white/50 animate-float-slow"
        style={{ animationDelay: '4s' }}
        fill="currentColor"
      >
        <path d="M36 82h104c18 0 32-12 32-27 0-13-10-24-24-26-5-16-20-27-38-27-19 0-36 12-40 30-4-1-8-2-12-2-19 0-34 13-34 29 0 13 6 23 12 23z" />
      </svg>

      {/* Pearl-champagne twinkling stars */}
      <svg
        viewBox="0 0 32 32"
        className="absolute top-28 left-1/4 w-6 h-6 text-[#FFF7E2] animate-twinkle-float"
        fill="currentColor"
      >
        <path d="M16 2l3.8 9.2L29 15l-9.2 3.8L16 28l-3.8-9.2L3 15l9.2-3.8z" />
      </svg>

      <svg
        viewBox="0 0 32 32"
        className="absolute top-64 right-1/4 w-5 h-5 text-[#FFF2EA] animate-twinkle-float"
        style={{ animationDelay: '1.8s' }}
        fill="currentColor"
      >
        <path d="M16 2l3.8 9.2L29 15l-9.2 3.8L16 28l-3.8-9.2L3 15l9.2-3.8z" />
      </svg>

      <svg
        viewBox="0 0 32 32"
        className="absolute bottom-28 right-16 w-7 h-7 text-[#FFF7E2] animate-twinkle-float"
        style={{ animationDelay: '3.1s' }}
        fill="currentColor"
      >
        <path d="M16 2l3.8 9.2L29 15l-9.2 3.8L16 28l-3.8-9.2L3 15l9.2-3.8z" />
      </svg>

      <svg
        viewBox="0 0 32 32"
        className="absolute bottom-44 left-1/3 w-4 h-4 text-[#F8EBDD] animate-twinkle-float"
        style={{ animationDelay: '0.9s' }}
        fill="currentColor"
      >
        <path d="M16 2l3.8 9.2L29 15l-9.2 3.8L16 28l-3.8-9.2L3 15l9.2-3.8z" />
      </svg>
    </div>
  );
};

interface TopicLaunchBurstProps {
  burst: { id: number; module: ModuleId; label: string } | null;
}

const MODULE_VISUAL: Record<
  ModuleId,
  { icon: React.ComponentType<{ className?: string }>; bg: string; fg: string }
> = {
  dashboard: { icon: HeartHandshake, bg: 'bg-[#FADCDC]', fg: 'text-[#B83E59]' },
  satisfaction: { icon: HeartHandshake, bg: 'bg-[#FFE1EB]', fg: 'text-[#C8446C]' },
  indicators: { icon: BarChart3, bg: 'bg-[#DCF5EC]', fg: 'text-[#1E7A5B]' },
  meetings: { icon: Users, bg: 'bg-[#E1ECFF]', fg: 'text-[#3162B8]' },
  supervision: { icon: ClipboardCheck, bg: 'bg-[#FFF2D6]', fg: 'text-[#A66E12]' },
  knowledge: { icon: BookOpen, bg: 'bg-[#EFE3FF]', fg: 'text-[#6A41B5]' },
  risk: { icon: ShieldAlert, bg: 'bg-[#FFE6DB]', fg: 'text-[#B84B24]' },
  'nursing-excel': { icon: FileSpreadsheet, bg: 'bg-[#DDF5E5]', fg: 'text-[#1F7546]' },
  'shift-roster': { icon: CalendarDays, bg: 'bg-[#E5E8FF]', fg: 'text-[#4452B8]' },
  'staff-directory': { icon: ContactRound, bg: 'bg-[#FFE5EC]', fg: 'text-[#B83E59]' },
};

export const TopicLaunchBurst: React.FC<TopicLaunchBurstProps> = ({ burst }) => {
  return (
    <AnimatePresence>
      {burst && (
        <motion.div
          key={burst.id}
          initial={{ opacity: 0, y: 50, scale: 0.7 }}
          animate={{ opacity: [0, 1, 1, 0], y: [45, -10, -48, -90], scale: [0.75, 1.08, 1.04, 0.9] }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.45, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center justify-center"
        >
          {(() => {
            const visual = MODULE_VISUAL[burst.module] || MODULE_VISUAL.dashboard;
            const Icon = visual.icon;
            return (
              <div className="glass-ios px-6 py-4 rounded-full flex items-center gap-3 shadow-2xl">
                <div
                  className={`w-12 h-12 rounded-full ${visual.bg} ${visual.fg} flex items-center justify-center shadow-inner`}
                >
                  <Icon className="w-6 h-6" />
                </div>
                <span className="font-cute font-semibold text-base text-[#3D2428] whitespace-nowrap">
                  {burst.label}
                </span>
              </div>
            );
          })()}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
