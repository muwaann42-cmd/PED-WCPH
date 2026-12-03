import React, { useMemo } from 'react';
import {
  Activity,
  CalendarDays,
  HeartHandshake,
  TrendingUp,
} from 'lucide-react';
import {
  NURSING_EXCEL_ROWS,
  SATISFACTION_QUESTIONS,
} from '../data/wardCatalog';
import {
  IndicatorRow,
  ModuleId,
  NursingMonthlyGrid,
  SatisfactionEntry,
  ShiftRosterStore,
} from '../types/ward';

interface DashboardChartsProps {
  satisfactionEntries: SatisfactionEntry[];
  indicators: IndicatorRow[];
  indicatorYear: string;
  nursingGrid: NursingMonthlyGrid;
  shiftRosterStore: ShiftRosterStore;
  onNavigate: (module: ModuleId, label: string) => void;
}

export const DashboardCharts: React.FC<DashboardChartsProps> = ({
  satisfactionEntries,
  indicators,
  indicatorYear,
  nursingGrid,
  shiftRosterStore,
  onNavigate,
}) => {
  const currentMonthKey = new Date().toISOString().slice(0, 7);

  // KPI summary metrics
  const summaryMetrics = useMemo(() => {
    const totalSurveys = satisfactionEntries.length;
    const avgSatisfaction =
      totalSurveys === 0
        ? 0
        : satisfactionEntries.reduce((acc, entry) => {
            const s = SATISFACTION_QUESTIONS.reduce(
              (qSum, q) => qSum + (entry.scores[q.id] || 0),
              0
            );
            return acc + s / SATISFACTION_QUESTIONS.length;
          }, 0) / totalSurveys;

    const currentMonthGrid = nursingGrid[currentMonthKey] || {};
    const nursingTotalCount = NURSING_EXCEL_ROWS.reduce((sum, row) => {
      if (row.type !== 'item') return sum;
      const dayMap = currentMonthGrid[row.id] || {};
      const rowSum = Object.values(dayMap).reduce((a, b) => a + (b || 0), 0);
      return sum + rowSum;
    }, 0);

    const currentRoster = shiftRosterStore[currentMonthKey];
    const staffCount = currentRoster?.staff.length || 0;
    const scheduledShifts = currentRoster
      ? Object.values(currentRoster.shifts).reduce((acc, dayObj) => {
          return (
            acc +
            Object.values(dayObj).filter(
              (c) => c && c !== 'O' && c !== 'V' && c !== 'ป' && c !== 'ก'
            ).length
          );
        }, 0)
      : 0;

    return {
      totalSurveys,
      avgSatisfaction: avgSatisfaction.toFixed(2),
      avgPercent: Math.round((avgSatisfaction / 5) * 100),
      nursingTotalCount,
      staffCount,
      scheduledShifts,
    };
  }, [satisfactionEntries, nursingGrid, shiftRosterStore, currentMonthKey]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="font-cute text-xl font-bold text-[#3D2428]">
            ภาพรวมข้อมูลสำคัญของหอผู้ป่วย
          </h2>
          <p className="text-sm text-[#6E4A50]">
            สรุปตัวชี้วัด ความพึงพอใจ ยอดกิจกรรมการพยาบาล และตารางเวรประจำเดือน
          </p>
        </div>
        <span className="text-xs font-medium text-[#6E4A50] font-mono-nums">
          ปีงบประมาณ/พ.ศ. {indicatorYear} · เดือนปัจจุบัน {currentMonthKey}
        </span>
      </div>

      {/* 4-Column KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('satisfaction', 'ระบบความพึงพอใจ')}
          className="glass-ios glass-ios-card-hover rounded-3xl p-4 sm:p-5 flex items-center gap-4 text-left cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#FFE1EB] text-[#C8446C] flex items-center justify-center shrink-0">
            <HeartHandshake className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-[#6E4A50]">ความพึงพอใจเฉลี่ยรวม</div>
            <div className="font-mono-nums text-2xl font-bold text-[#3D2428]">
              {summaryMetrics.avgSatisfaction}{' '}
              <span className="text-sm font-normal text-[#6E4A50]">/ 5</span>
            </div>
            <div className="text-xs text-[#B83E59] font-medium font-mono-nums">
              คิดเป็น {summaryMetrics.avgPercent}% · จาก {summaryMetrics.totalSurveys} ราย
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('indicators', 'รายงานตัวชี้วัด')}
          className="glass-ios glass-ios-card-hover rounded-3xl p-4 sm:p-5 flex items-center gap-4 text-left cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#DCF5EC] text-[#1E7A5B] flex items-center justify-center shrink-0">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-[#6E4A50]">ตัวชี้วัดคุณภาพที่ติดตาม</div>
            <div className="font-mono-nums text-2xl font-bold text-[#3D2428]">
              {indicators.length}{' '}
              <span className="text-sm font-normal text-[#6E4A50]">ตัวชี้วัด</span>
            </div>
            <div className="text-xs text-[#1E7A5B] font-medium truncate">
              ปี พ.ศ. {indicatorYear} (อัปเดตอัตโนมัติ)
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            onNavigate('nursing-excel', 'บันทึกกิจกรรมการพยาบาล')
          }
          className="glass-ios glass-ios-card-hover rounded-3xl p-4 sm:p-5 flex items-center gap-4 text-left cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#DDF5E5] text-[#1F7546] flex items-center justify-center shrink-0">
            <Activity className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-[#6E4A50]">ยอดบันทึกการพยาบาลเดือนนี้</div>
            <div className="font-mono-nums text-2xl font-bold text-[#3D2428]">
              {summaryMetrics.nursingTotalCount.toLocaleString()}{' '}
              <span className="text-sm font-normal text-[#6E4A50]">ครั้ง</span>
            </div>
            <div className="text-xs text-[#1F7546] font-medium">
              รวมทุกหมวดในตาราง Excel
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('shift-roster', 'ตารางเวรปฏิบัติงาน')}
          className="glass-ios glass-ios-card-hover rounded-3xl p-4 sm:p-5 flex items-center gap-4 text-left cursor-pointer"
        >
          <div className="w-12 h-12 rounded-2xl bg-[#E5E8FF] text-[#4452B8] flex items-center justify-center shrink-0">
            <CalendarDays className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="text-xs text-[#6E4A50]">จัดตารางเวรเดือนนี้</div>
            <div className="font-mono-nums text-2xl font-bold text-[#3D2428]">
              {summaryMetrics.scheduledShifts}{' '}
              <span className="text-sm font-normal text-[#6E4A50]">เวร</span>
            </div>
            <div className="text-xs text-[#4452B8] font-medium font-mono-nums">
              {summaryMetrics.staffCount > 0
                ? `เจ้าหน้าที่ ${summaryMetrics.staffCount} คน`
                : 'คลิกเมนู 8 เพื่อจัดตารางเวร'}
            </div>
          </div>
        </button>
      </div>
    </section>
  );
};
