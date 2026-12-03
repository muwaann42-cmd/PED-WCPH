import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  BedDouble,
  Download,
  FileSpreadsheet,
  HeartPulse,
  Stethoscope,
  UserPlus,
} from 'lucide-react';
import { ModuleId, NursingMonthlyGrid } from '../types/ward';
import {
  computeMonthPatientStats,
  formatThaiMonthLabel,
  getMonthsWithNursingData,
} from '../utils/patientStats';

interface PatientStatsSummaryProps {
  nursingGrid: NursingMonthlyGrid;
  selectedMonth?: string;
  onChangeMonth?: (month: string) => void;
  onNavigateToExcel?: (module: ModuleId, label: string) => void;
  compactHeader?: boolean;
}

export const PatientStatsSummary: React.FC<PatientStatsSummaryProps> = ({
  nursingGrid,
  selectedMonth: controlledMonth,
  onChangeMonth,
  onNavigateToExcel,
  compactHeader = false,
}) => {
  const [internalMonth, setInternalMonth] = useState(() =>
    new Date().toISOString().slice(0, 7)
  );
  const activeMonth = controlledMonth ?? internalMonth;
  const setActiveMonth = (next: string) => {
    if (onChangeMonth) {
      onChangeMonth(next);
    } else {
      setInternalMonth(next);
    }
  };

  const [chartTab, setChartTab] = useState<'types' | 'specialty' | 'daily'>(
    'types'
  );

  const monthsWithData = useMemo(
    () => getMonthsWithNursingData(nursingGrid),
    [nursingGrid]
  );

  const stats = useMemo(
    () => computeMonthPatientStats(nursingGrid, activeMonth),
    [nursingGrid, activeMonth]
  );

  const thaiMonthLabel = useMemo(
    () => formatThaiMonthLabel(activeMonth),
    [activeMonth]
  );

  const handleExportSummaryXlsx = () => {
    const aoa: (string | number)[][] = [
      ['สรุปสถิติผู้ป่วยตึกกุมารเวชกรรม โรงพยาบาลสมเด็จพระยุพราชเวียงสระ'],
      [`ประจำเดือน: ${thaiMonthLabel} (${activeMonth})`],
      [],
      ['หมวดสถิติภาพรวม', 'จำนวน', 'หน่วย'],
      ['ยอดผู้ป่วยสะสมรายวัน (วันนอนรวม)', stats.dailyCensusTotal, 'ราย-วัน'],
      ['เฉลี่ยยอดผู้ป่วยต่อวัน (วันที่มีการบันทึก)', stats.avgDailyCensus, 'ราย/วัน'],
      ['การ Admit ทั้งหมด', stats.admitTotal, 'ราย'],
      ['- รับใหม่', stats.admitNew, 'ราย'],
      ['- รับย้าย', stats.admitTransfer, 'ราย'],
      ['จำนวนผู้ป่วยพิเศษ', stats.vipCount, 'ราย'],
      ['จำหน่าย', stats.discharged, 'ราย'],
      ['ส่ง OR', stats.sentOR, 'ราย'],
      ['Refer ออก', stats.referredOut, 'ราย'],
      ['รับ Refer จาก ส.อ. / รพศ.', stats.referredIn, 'ราย'],
      ['ตาย', stats.deaths, 'ราย'],
      ['หนีกลับ', stats.absconded, 'ราย'],
      ['ไม่สมัครอยู่', stats.ama, 'ราย'],
      ['ผู้ป่วยคดี', stats.forensic, 'ราย'],
      [],
      ['สรุปยอดผู้ป่วยแยกตามประเภท (ประเภท 1 - 4)', 'จำนวน (ราย)', 'สัดส่วน (%)'],
      ...stats.patientTypes.map((pt) => [pt.label, pt.count, `${pt.percent}%`]),
      ['รวมผู้ป่วยประเภท 1 - 4', stats.patientTypesTotal, '100%'],
      [],
      ['จำแนกตามสาขา / กลุ่มโรค', 'จำนวน (ราย)', ''],
      ...stats.specialtyGroups.map((sg) => [sg.label, sg.count, 'ราย']),
      ['ผู้ป่วย Sepsis Admit', stats.sepsisAdmit, 'ราย'],
      ['ผู้ป่วย Appendicitis Admit', stats.appendicitisAdmit, 'ราย'],
      [],
      ['หัตถการสำคัญ', 'จำนวน', 'หน่วย'],
      ...stats.procedures.map((p) => [p.label, p.count, 'ครั้ง/ราย']),
    ];

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 44 }, { wch: 16 }, { wch: 14 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'สรุปสถิติผู้ป่วย');
    XLSX.writeFile(wb, `สรุปสถิติผู้ป่วย_กุมารเวช_${activeMonth}.xlsx`);
  };

  return (
    <section className="space-y-4">
      {/* Section Header + Month Picker */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <h2 className="font-cute text-xl font-bold text-[#3A2026]">
            {compactHeader
              ? `สรุปสถิติผู้ป่วยและประเภทผู้ป่วยอัตโนมัติ (${thaiMonthLabel})`
              : 'สรุปสถิติผู้ป่วยตึกกุมารเวชกรรม และประเภทผู้ป่วย'}
          </h2>
          <p className="text-sm text-[#6E4A50]">
            ดึงยอดผู้ป่วยและประเภทผู้ป่วย (ประเภท 1–4) จากใบบันทึกกิจกรรมการพยาบาล (Excel) ประจำเดือนโดยอัตโนมัติ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!controlledMonth && (
            <input
              type="month"
              value={activeMonth}
              onChange={(e) => setActiveMonth(e.target.value)}
              aria-label="เลือกเดือนสรุปสถิติผู้ป่วย"
              className="rounded-full bg-white/95 px-4 py-2 text-xs font-semibold border border-[#F3CCD2] font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
            />
          )}

          <button
            type="button"
            onClick={handleExportSummaryXlsx}
            className="px-4 py-2 rounded-full bg-white/95 hover:bg-white text-[#3A2026] border border-[#EED3D6] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#D95D78]" />
            ส่งออกสรุป Excel
          </button>

          {onNavigateToExcel && (
            <button
              type="button"
              onClick={() =>
                onNavigateToExcel('nursing-excel', 'บันทึกกิจกรรมการพยาบาล')
              }
              className="px-4 py-2 rounded-full bg-[#1F7546] hover:bg-[#175B36] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              เปิดใบบันทึกกิจกรรม
            </button>
          )}
        </div>
      </div>

      {/* Quick month selector when user has data in other months */}
      {!stats.hasAnyData ? (
        <div className="glass-ios rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#FFE5EC] text-[#B83E59] flex items-center justify-center shrink-0">
              <BedDouble className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-cute text-lg font-bold text-[#3A2026]">
                ยังไม่มีข้อมูลยอดผู้ป่วยในเดือน {thaiMonthLabel}
              </h3>
              <p className="text-sm text-[#6E4A50] max-w-2xl">
                เมื่อลงตัวเลขในหัวข้อ “ส่วนที่ 1 : ข้อมูลการรับผู้ป่วยและสถิติประจำวัน (ข้อ 1–28)” ในใบบันทึกกิจกรรมการพยาบาล ระบบจะคำนวณสถิติและประเภทผู้ป่วย 1–4 ให้ที่นี่ทันที
              </p>
              {monthsWithData.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs font-semibold text-[#6E4A50]">
                    เดือนที่มีข้อมูลแล้ว:
                  </span>
                  {monthsWithData.slice(0, 6).map((mKey) => (
                    <button
                      key={mKey}
                      type="button"
                      onClick={() => setActiveMonth(mKey)}
                      className="px-3 py-1 rounded-full bg-[#FFF7F5] hover:bg-[#FADCDC] border border-[#F3CCD2] text-xs font-mono-nums font-semibold text-[#B83E59] transition-colors cursor-pointer"
                    >
                      {mKey}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {onNavigateToExcel && (
            <button
              type="button"
              onClick={() =>
                onNavigateToExcel('nursing-excel', 'บันทึกกิจกรรมการพยาบาล')
              }
              className="luxury-btn-primary px-5 py-2.5 rounded-full text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer whitespace-nowrap"
            >
              <span>ไปลงยอดในใบบันทึกกิจกรรม</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* 4-Column Auto-Computed Patient Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="glass-ios rounded-3xl p-4 sm:p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#FFE1EB] text-[#C8446C] flex items-center justify-center shrink-0">
                <BedDouble className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="text-xs text-[#6E4A50]">ยอดผู้ป่วยสะสมประจำวัน</div>
                <div className="font-mono-nums text-2xl font-bold text-[#3A2026]">
                  {stats.dailyCensusTotal.toLocaleString()}{' '}
                  <span className="text-sm font-normal text-[#6E4A50]">ราย-วัน</span>
                </div>
                <div className="text-xs text-[#B83E59] font-medium font-mono-nums">
                  เฉลี่ย {stats.avgDailyCensus} ราย/วัน · บันทึก {stats.activeDaysCount} วัน
                </div>
              </div>
            </div>

            <div className="glass-ios rounded-3xl p-4 sm:p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#E1ECFF] text-[#3162B8] flex items-center justify-center shrink-0">
                <UserPlus className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="text-xs text-[#6E4A50]">การ Admit ทั้งหมด</div>
                <div className="font-mono-nums text-2xl font-bold text-[#3A2026]">
                  {stats.admitTotal.toLocaleString()}{' '}
                  <span className="text-sm font-normal text-[#6E4A50]">ราย</span>
                </div>
                <div className="text-xs text-[#3162B8] font-medium font-mono-nums">
                  รับใหม่ {stats.admitNew} · รับย้าย {stats.admitTransfer}
                </div>
              </div>
            </div>

            <div className="glass-ios rounded-3xl p-4 sm:p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#DCF5EC] text-[#1E7A5B] flex items-center justify-center shrink-0">
                <HeartPulse className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="text-xs text-[#6E4A50]">รวมผู้ป่วยประเภท 1–4</div>
                <div className="font-mono-nums text-2xl font-bold text-[#3A2026]">
                  {stats.patientTypesTotal.toLocaleString()}{' '}
                  <span className="text-sm font-normal text-[#6E4A50]">ราย</span>
                </div>
                <div className="text-xs text-[#1E7A5B] font-medium font-mono-nums">
                  ผู้ป่วยพิเศษ {stats.vipCount} · จำหน่าย {stats.discharged}
                </div>
              </div>
            </div>

            <div className="glass-ios rounded-3xl p-4 sm:p-5 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#FFF2D6] text-[#A66E12] flex items-center justify-center shrink-0">
                <Stethoscope className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="text-xs text-[#6E4A50]">ส่งต่อ / ผ่าตัด / เคสสำคัญ</div>
                <div className="font-mono-nums text-2xl font-bold text-[#3A2026]">
                  {(stats.sentOR + stats.referredOut).toLocaleString()}{' '}
                  <span className="text-sm font-normal text-[#6E4A50]">ราย</span>
                </div>
                <div className="text-xs text-[#A66E12] font-medium font-mono-nums">
                  OR {stats.sentOR} · Refer {stats.referredOut} · Sepsis {stats.sepsisAdmit}
                </div>
              </div>
            </div>
          </div>

          {/* Main 2-Column Analytical Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left: Patient Types 1-4 Card + Breakdown Table */}
            <div className="lg:col-span-5 glass-ios rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-cute text-lg font-bold text-[#3A2026]">
                    สัดส่วนประเภทผู้ป่วย (ประเภท 1–4)
                  </h3>
                  <span className="text-xs font-mono-nums font-semibold text-[#B83E59]">
                    รวม {stats.patientTypesTotal.toLocaleString()} ราย
                  </span>
                </div>
                <p className="text-xs text-[#6E4A50] mt-0.5">
                  จำแนกตามระดับความรุนแรงจากข้อ 25–28 ในใบบันทึกกิจกรรม
                </p>
              </div>

              {stats.patientTypesTotal > 0 ? (
                <div className="h-[210px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.patientTypes}
                        dataKey="count"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={3}
                      >
                        {stats.patientTypes.map((entry) => (
                          <Cell key={entry.id} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value, name) => [
                          `${Number(value).toLocaleString()} ราย`,
                          String(name),
                        ]}
                        contentStyle={{
                          backgroundColor: 'rgba(255,254,252,0.97)',
                          borderRadius: '14px',
                          border: '1px solid #F3E2DF',
                          fontSize: '12px',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[180px] rounded-2xl bg-[#FFF9F7]/85 border border-[#F3E2DF] flex items-center justify-center p-4 text-center text-xs text-[#6E4A50]">
                  ยังไม่ได้กรอกยอดผู้ป่วยประเภท 1–4 (ข้อ 25–28) ในเดือน {thaiMonthLabel}
                </div>
              )}

              {/* Clean tabular list for Types 1-4 */}
              <div className="rounded-2xl bg-[#FFFBF9]/90 border border-[#F3E2DF] divide-y divide-[#F3E4E6]">
                {stats.patientTypes.map((pt) => (
                  <div
                    key={pt.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex items-center gap-2.5">
                      <span
                        className="w-3 h-3 rounded-sm shrink-0"
                        style={{ backgroundColor: pt.color }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#3A2026]">
                          {pt.label}
                        </div>
                        <div className="text-[11px] text-[#745058] truncate">
                          {pt.description}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono-nums">
                      <span className="text-sm font-bold text-[#3A2026]">
                        {pt.count.toLocaleString()}
                      </span>
                      <span className="text-xs text-[#745058] ml-1.5">
                        ({pt.percent}%)
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: Interactive Chart Switcher (Types Bar / Specialty Groups / Daily Census Trend) */}
            <div className="lg:col-span-7 glass-ios rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-cute text-lg font-bold text-[#3A2026]">
                    {chartTab === 'types'
                      ? 'เปรียบเทียบยอดประเภทผู้ป่วย (ประเภท 1–4)'
                      : chartTab === 'specialty'
                      ? 'สถิติผู้ป่วยจำแนกตามสาขาโรค (ข้อ 4–11)'
                      : `แนวโน้มยอดผู้ป่วยรายวัน (${thaiMonthLabel})`}
                  </h3>
                  <p className="text-xs text-[#6E4A50]">
                    {chartTab === 'types'
                      ? 'แสดงจำนวนผู้ป่วยแต่ละประเภทเทียบกันตลอดเดือน'
                      : chartTab === 'specialty'
                      ? 'กุมารอายุรกรรม อายุรกรรม ศัลยกรรม กระดูก และโรคติดต่อ'
                      : 'เปรียบเทียบยอดผู้ป่วยประจำวัน กับยอด Admit และจำหน่าย'}
                  </p>
                </div>

                <div className="flex items-center p-1 rounded-full bg-[#FFF7F5] border border-[#F3E2DF] shrink-0 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setChartTab('types')}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      chartTab === 'types'
                        ? 'bg-[#D95D78] text-white'
                        : 'text-[#5A393E] hover:text-[#3A2026]'
                    }`}
                  >
                    ประเภท 1–4
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartTab('specialty')}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      chartTab === 'specialty'
                        ? 'bg-[#D95D78] text-white'
                        : 'text-[#5A393E] hover:text-[#3A2026]'
                    }`}
                  >
                    สาขาโรค
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartTab('daily')}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      chartTab === 'daily'
                        ? 'bg-[#D95D78] text-white'
                        : 'text-[#5A393E] hover:text-[#3A2026]'
                    }`}
                  >
                    รายวัน
                  </button>
                </div>
              </div>

              <div className="h-[265px] w-full">
                {chartTab === 'types' ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stats.patientTypes}
                      margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(184,62,89,0.12)"
                      />
                      <XAxis
                        dataKey="shortLabel"
                        tick={{ fill: '#5A393E', fontSize: 12 }}
                        axisLine={{ stroke: '#EED3D6' }}
                      />
                      <YAxis
                        tick={{ fill: '#5A393E', fontSize: 12 }}
                        axisLine={{ stroke: '#EED3D6' }}
                        allowDecimals={false}
                      />
                      <Tooltip
                        formatter={(value) => [
                          `${Number(value).toLocaleString()} ราย`,
                          'จำนวนผู้ป่วย',
                        ]}
                        contentStyle={{
                          backgroundColor: 'rgba(255,254,252,0.97)',
                          borderRadius: '14px',
                          border: '1px solid #F3E2DF',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="count" name="จำนวนผู้ป่วย (ราย)" radius={[10, 10, 0, 0]}>
                        {stats.patientTypes.map((entry) => (
                          <Cell key={entry.id} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : chartTab === 'specialty' ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={stats.specialtyGroups}
                      margin={{ top: 10, right: 16, left: -12, bottom: 18 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(184,62,89,0.12)"
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#5A393E', fontSize: 11 }}
                        interval={0}
                        angle={-15}
                        textAnchor="end"
                        height={50}
                        axisLine={{ stroke: '#EED3D6' }}
                      />
                      <YAxis
                        tick={{ fill: '#5A393E', fontSize: 12 }}
                        axisLine={{ stroke: '#EED3D6' }}
                        allowDecimals={false}
                      />
                      <Tooltip
                        formatter={(value) => [
                          `${Number(value).toLocaleString()} ราย`,
                          'ยอดรวมทั้งเดือน',
                        ]}
                        contentStyle={{
                          backgroundColor: 'rgba(255,254,252,0.97)',
                          borderRadius: '14px',
                          border: '1px solid #F3E2DF',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="count" name="ยอดรวม (ราย)" radius={[8, 8, 0, 0]}>
                        {stats.specialtyGroups.map((entry) => (
                          <Cell key={entry.id} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={stats.dailySeries}
                      margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(184,62,89,0.12)"
                      />
                      <XAxis
                        dataKey="day"
                        tick={{ fill: '#5A393E', fontSize: 11 }}
                        axisLine={{ stroke: '#EED3D6' }}
                      />
                      <YAxis
                        tick={{ fill: '#5A393E', fontSize: 11 }}
                        axisLine={{ stroke: '#EED3D6' }}
                        allowDecimals={false}
                      />
                      <Tooltip
                        labelFormatter={(d) => `วันที่ ${d} (${activeMonth})`}
                        contentStyle={{
                          backgroundColor: 'rgba(255,254,252,0.97)',
                          borderRadius: '14px',
                          border: '1px solid #F3E2DF',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Line
                        type="monotone"
                        dataKey="census"
                        name="ยอดผู้ป่วยประจำวัน"
                        stroke="#D95D78"
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="admit"
                        name="Admit"
                        stroke="#4E80E2"
                        strokeWidth={2}
                        dot={{ r: 2.5 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="discharge"
                        name="จำหน่าย"
                        stroke="#3FA885"
                        strokeWidth={2}
                        dot={{ r: 2.5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>

              {/* Concise Clinical & Movement Summary Strip */}
              <div className="rounded-2xl bg-[#FFFBF9]/90 border border-[#F3E2DF] px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <div className="text-[#745058]">รับ Refer (ส.อ./รพศ.)</div>
                  <div className="font-mono-nums font-bold text-sm text-[#3A2026]">
                    {stats.referredIn.toLocaleString()} ราย
                  </div>
                </div>
                <div>
                  <div className="text-[#745058]">Sepsis / Appendicitis</div>
                  <div className="font-mono-nums font-bold text-sm text-[#3A2026]">
                    {stats.sepsisAdmit} / {stats.appendicitisAdmit} ราย
                  </div>
                </div>
                <div>
                  <div className="text-[#745058]">หัตถการ (เจาะ/ให้เลือด)</div>
                  <div className="font-mono-nums font-bold text-sm text-[#3A2026]">
                    {stats.procedures
                      .reduce((acc, p) => acc + p.count, 0)
                      .toLocaleString()}{' '}
                    ครั้ง
                  </div>
                </div>
                <div>
                  <div className="text-[#745058]">หนีกลับ / ไม่สมัครอยู่ / ตาย</div>
                  <div className="font-mono-nums font-bold text-sm text-[#B83E59]">
                    {stats.absconded} / {stats.ama} / {stats.deaths}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
