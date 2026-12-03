import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  Phone,
} from 'lucide-react';
import { ModuleId, PersonnelRecord } from '../types/ward';

interface LicenseRenewalAlertProps {
  personnel: PersonnelRecord[];
  onNavigate: (module: ModuleId, label: string) => void;
}

interface AlertItem {
  person: PersonnelRecord;
  diffDays: number;
  isExpired: boolean;
  formattedDate: string;
}

export const LicenseRenewalAlert: React.FC<LicenseRenewalAlertProps> = ({
  personnel,
  onNavigate,
}) => {
  const alerts = useMemo<AlertItem[]>(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return personnel
      .filter((p) => Boolean(p.licenseRenewalDate))
      .map((person) => {
        const target = new Date(`${person.licenseRenewalDate}T00:00:00`);
        const diffDays = Math.ceil(
          (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
        );
        const formattedDate = Number.isNaN(target.getTime())
          ? person.licenseRenewalDate
          : target.toLocaleDateString('th-TH', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });
        return {
          person,
          diffDays,
          isExpired: diffDays < 0,
          formattedDate,
        };
      })
      .filter((item) => item.diffDays <= 30)
      .sort((a, b) => a.diffDays - b.diffDays);
  }, [personnel]);

  return (
    <section className="glass-ios rounded-2xl px-4 py-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
              alerts.length > 0
                ? 'bg-[#FFE4D9] text-[#B8431B]'
                : 'bg-[#DCF5EC] text-[#1F7546]'
            }`}
          >
            {alerts.length > 0 ? (
              <AlertTriangle className="w-4 h-4" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <h2 className="font-cute text-sm sm:text-base font-bold text-[#3D2428]">
              แจ้งเตือนต่ออายุใบประกอบวิชาชีพ (30 วัน)
            </h2>
            <span className="text-xs text-[#6E4A50]">
              {alerts.length > 0
                ? `· พบ ${alerts.length} คนใกล้ครบกำหนด`
                : '· ไม่มีรายการครบกำหนดใน 30 วันข้างหน้า'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('staff-directory', 'บุคลากรหอผู้ป่วย')}
          className="px-3 py-1 rounded-full bg-white/90 hover:bg-white text-[#B83E59] border border-[#F3CCD2] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <span>จัดการบุคลากร</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>

      {alerts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {alerts.map(({ person, diffDays, isExpired, formattedDate }) => (
            <div
              key={person.id}
              className="rounded-xl bg-[#FFF9F7]/85 border border-[#F3E2DF] px-3 py-2 flex items-center justify-between gap-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#FADCDC] border border-white overflow-hidden flex items-center justify-center shrink-0 font-cute text-xs font-bold text-[#B83E59]">
                  {person.photoDataUrl ? (
                    <img
                      src={person.photoDataUrl}
                      alt={person.fullName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{(person.nickname || person.fullName).slice(0, 2)}</span>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="font-cute font-bold text-xs sm:text-sm text-[#3D2428] truncate">
                    {person.fullName}
                    {person.nickname ? (
                      <span className="font-sans font-normal text-xs text-[#6E4A50] ml-1">
                        ({person.nickname})
                      </span>
                    ) : null}
                  </div>
                  <div className="text-[11px] text-[#6E4A50] flex flex-wrap items-center gap-x-2">
                    <span className="inline-flex items-center gap-1 font-mono-nums">
                      <BadgeCheck className="w-3 h-3 text-[#4E80E2]" />
                      {person.licenseNumber || '-'}
                    </span>
                    {person.phone && (
                      <>
                        <span aria-hidden="true">·</span>
                        <a
                          href={`tel:${person.phone.replace(/[^0-9+]/g, '')}`}
                          className="inline-flex items-center gap-0.5 font-mono-nums text-[#1E4494] hover:underline"
                        >
                          <Phone className="w-2.5 h-2.5" />
                          {person.phone}
                        </a>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-[11px] text-[#6E4A50] inline-flex items-center gap-1 font-mono-nums">
                  <CalendarClock className="w-3 h-3 text-[#B8431B]" />
                  <span>{formattedDate}</span>
                </div>
                <div
                  className={`text-[11px] font-bold font-mono-nums ${
                    isExpired ? 'text-[#B8243E]' : 'text-[#B8431B]'
                  }`}
                >
                  {isExpired
                    ? `เลยกำหนด ${Math.abs(diffDays)} วัน`
                    : diffDays === 0
                    ? 'ครบกำหนดวันนี้'
                    : `อีก ${diffDays} วัน`}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
