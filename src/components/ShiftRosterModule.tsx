import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Plus,
  Printer,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  ShiftCode,
  ShiftRosterMonth,
  ShiftRosterStore,
  StaffMember,
} from '../types/ward';

interface ShiftRosterModuleProps {
  rosterStore: ShiftRosterStore;
  onUpdateStore: (next: ShiftRosterStore) => void;
  onSyncToSheets: (
    month: string,
    thaiMonthLabel: string,
    matrix: (string | number)[][]
  ) => void;
  isSheetConnected: boolean;
}

const DEFAULT_STAFF: StaffMember[] = [
  { id: 'st-1', name: 'พว. สุภาวดี ใจดี', role: 'หัวหน้าหอผู้ป่วย' },
  { id: 'st-2', name: 'พว. กนกวรรณ รักษ์เด็ก', role: 'พยาบาลวิชาชีพ' },
  { id: 'st-3', name: 'พว. ปิยะนุช แสนสุข', role: 'พยาบาลวิชาชีพ' },
  { id: 'st-4', name: 'พว. ณัฐธิดา อ่อนโยน', role: 'พยาบาลวิชาชีพ' },
  { id: 'st-5', name: 'น.ส. มะลิวัลย์ ดูแลดี', role: 'ผู้ช่วยพยาบาล' },
  { id: 'st-6', name: 'น.ส. จันทร์เพ็ญ ยิ้มแย้ม', role: 'ผู้ช่วยพยาบาล' },
];

export const SHIFT_OPTIONS: {
  code: ShiftCode;
  label: string;
  fullName: string;
  group: 'regular' | 'ot' | 'leave' | 'clear';
  bg: string;
  text: string;
}[] = [
  // เวรปกติ
  { code: 'ช', label: 'ช', fullName: 'เช้า', group: 'regular', bg: 'bg-[#FFF3CC]', text: 'text-[#825B0C]' },
  { code: 'บ', label: 'บ', fullName: 'บ่าย', group: 'regular', bg: 'bg-[#DCEBFF]', text: 'text-[#1E4494]' },
  { code: 'ด', label: 'ด', fullName: 'ดึก', group: 'regular', bg: 'bg-[#ECE1FF]', text: 'text-[#5A2D9C]' },
  { code: 'ด/บ', label: 'ด/บ', fullName: 'ดึก/บ่าย', group: 'regular', bg: 'bg-[#E3DCFF]', text: 'text-[#4B278C]' },

  // เวรโอที (* = OT)
  { code: 'ช*', label: 'ช*', fullName: 'เช้า (OT)', group: 'ot', bg: 'bg-[#FFE5B8]', text: 'text-[#8C4B08]' },
  { code: 'บ*', label: 'บ*', fullName: 'บ่าย (OT)', group: 'ot', bg: 'bg-[#C7DEFF]', text: 'text-[#153C8A]' },
  { code: 'ช/บ*', label: 'ช/บ*', fullName: 'เช้า/บ่าย (OT)', group: 'ot', bg: 'bg-[#FFE1D1]', text: 'text-[#963E17]' },
  { code: 'ช*/บ', label: 'ช*/บ', fullName: 'เช้า(OT)/บ่าย', group: 'ot', bg: 'bg-[#FFD8C9]', text: 'text-[#8F3515]' },
  { code: 'ด/บ*', label: 'ด/บ*', fullName: 'ดึก/บ่าย(OT)', group: 'ot', bg: 'bg-[#FADCDC]', text: 'text-[#8B2942]' },

  // วันหยุด และ ลา
  { code: 'O', label: 'O', fullName: 'Off (วันหยุด)', group: 'leave', bg: 'bg-[#DCF5EC]', text: 'text-[#165B44]' },
  { code: 'V', label: 'V', fullName: 'Vacation (ลาพักผ่อน)', group: 'leave', bg: 'bg-[#D6F5F0]', text: 'text-[#0F5C54]' },
  { code: 'ป', label: 'ป', fullName: 'ลาป่วย', group: 'leave', bg: 'bg-[#FFE4E8]', text: 'text-[#9E223D]' },
  { code: 'ก', label: 'ก', fullName: 'ลากิจธุระส่วนตัว', group: 'leave', bg: 'bg-[#FCE5F3]', text: 'text-[#8C2866]' },

  // ล้างค่า
  { code: '', label: 'ว่าง', fullName: 'ล้างช่อง (-)', group: 'clear', bg: 'bg-white', text: 'text-[#8E6970]' },
];

const THAI_WEEKDAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

export const ShiftRosterModule: React.FC<ShiftRosterModuleProps> = ({
  rosterStore,
  onUpdateStore,
  onSyncToSheets,
  isSheetConnected,
}) => {
  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );
  // 'picker' opens quick symbol chooser modal/popover at cell; any ShiftCode paints immediately on click
  const [activeBrush, setActiveBrush] = useState<ShiftCode | 'picker'>('picker');
  const [cellPicker, setCellPicker] = useState<{
    staffId: string;
    staffName: string;
    day: number;
  } | null>(null);

  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('พยาบาลวิชาชีพ');
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCellPicker(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const currentMonthData: ShiftRosterMonth = useMemo(() => {
    if (rosterStore[selectedMonth]) {
      return rosterStore[selectedMonth];
    }
    const existingKeys = Object.keys(rosterStore).sort().reverse();
    const inheritedStaff =
      existingKeys.length > 0 && rosterStore[existingKeys[0]].staff.length > 0
        ? rosterStore[existingKeys[0]].staff
        : DEFAULT_STAFF;
    return {
      staff: inheritedStaff,
      shifts: {},
      note: '',
    };
  }, [rosterStore, selectedMonth]);

  const thaiMonthLabel = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    if (!y || !m) return selectedMonth;
    const d = new Date(y, m - 1, 1);
    return d.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
  }, [selectedMonth]);

  const daysMeta = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const totalDays = y && m ? new Date(y, m, 0).getDate() : 31;
    return Array.from({ length: totalDays }, (_, idx) => {
      const day = idx + 1;
      const dateObj = y && m ? new Date(y, m - 1, day) : new Date();
      const wdIdx = dateObj.getDay();
      return {
        day,
        weekday: THAI_WEEKDAYS[wdIdx],
        isWeekend: wdIdx === 0 || wdIdx === 6,
      };
    });
  }, [selectedMonth]);

  const commitMonthData = (nextMonth: ShiftRosterMonth) => {
    onUpdateStore({
      ...rosterStore,
      [selectedMonth]: nextMonth,
    });
  };

  const getShift = (staffId: string, day: number): ShiftCode => {
    return currentMonthData.shifts[staffId]?.[String(day)] || '';
  };

  const setShift = (staffId: string, day: number, code: ShiftCode) => {
    commitMonthData({
      ...currentMonthData,
      shifts: {
        ...currentMonthData.shifts,
        [staffId]: {
          ...(currentMonthData.shifts[staffId] || {}),
          [String(day)]: code,
        },
      },
    });
  };

  const handleCellClick = (staff: StaffMember, day: number) => {
    if (activeBrush !== 'picker') {
      setShift(staff.id, day, activeBrush);
      return;
    }
    setCellPicker({
      staffId: staff.id,
      staffName: staff.name,
      day,
    });
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const member: StaffMember = {
      id: `st-${Date.now()}`,
      name: newName.trim(),
      role: newRole.trim() || 'พยาบาลวิชาชีพ',
    };
    commitMonthData({
      ...currentMonthData,
      staff: [...currentMonthData.staff, member],
    });
    setNewName('');
  };

  const handleUpdateStaffField = (
    staffId: string,
    field: 'name' | 'role',
    val: string
  ) => {
    commitMonthData({
      ...currentMonthData,
      staff: currentMonthData.staff.map((s) =>
        s.id === staffId ? { ...s, [field]: val } : s
      ),
    });
  };

  const handleRemoveStaff = (staffId: string) => {
    const nextShifts = { ...currentMonthData.shifts };
    delete nextShifts[staffId];
    commitMonthData({
      ...currentMonthData,
      staff: currentMonthData.staff.filter((s) => s.id !== staffId),
      shifts: nextShifts,
    });
  };

  const handleCopyPreviousMonth = () => {
    const [y, m] = selectedMonth.split('-').map(Number);
    if (!y || !m) return;
    const prevDate = new Date(y, m - 2, 1);
    const prevKey = `${prevDate.getFullYear()}-${String(
      prevDate.getMonth() + 1
    ).padStart(2, '0')}`;
    const prev = rosterStore[prevKey];
    if (!prev) {
      commitMonthData({ ...currentMonthData });
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 2500);
      return;
    }
    commitMonthData({
      staff: [...prev.staff],
      shifts: JSON.parse(JSON.stringify(prev.shifts)),
      note: prev.note || '',
    });
  };

  const calcStaffSummary = (staffId: string) => {
    let morning = 0;
    let afternoon = 0;
    let night = 0;
    let otCount = 0;
    let offOrLeave = 0;

    daysMeta.forEach(({ day }) => {
      const c = getShift(staffId, day);
      if (c === 'ช') morning += 1;
      else if (c === 'บ') afternoon += 1;
      else if (c === 'ด') night += 1;
      else if (c === 'ช*') {
        morning += 1;
        otCount += 1;
      } else if (c === 'บ*') {
        afternoon += 1;
        otCount += 1;
      } else if (c === 'ช/บ*' || c === 'ช*/บ') {
        morning += 1;
        afternoon += 1;
        otCount += 1;
      } else if (c === 'ด/บ') {
        night += 1;
        afternoon += 1;
      } else if (c === 'ด/บ*') {
        night += 1;
        afternoon += 1;
        otCount += 1;
      } else if (c === 'O' || c === 'V' || c === 'ป' || c === 'ก') {
        offOrLeave += 1;
      }
    });

    return {
      morning,
      afternoon,
      night,
      otCount,
      offOrLeave,
      totalWork: morning + afternoon + night,
    };
  };

  const dailyCoverage = useMemo(() => {
    return daysMeta.map(({ day }) => {
      let morning = 0;
      let afternoon = 0;
      let night = 0;
      currentMonthData.staff.forEach((s) => {
        const c = getShift(s.id, day);
        if (c === 'ช' || c === 'ช*' || c === 'ช/บ*' || c === 'ช*/บ') {
          morning += 1;
        }
        if (
          c === 'บ' ||
          c === 'บ*' ||
          c === 'ช/บ*' ||
          c === 'ช*/บ' ||
          c === 'ด/บ' ||
          c === 'ด/บ*'
        ) {
          afternoon += 1;
        }
        if (c === 'ด' || c === 'ด/บ' || c === 'ด/บ*') {
          night += 1;
        }
      });
      return { day, morning, afternoon, night };
    });
  }, [daysMeta, currentMonthData]);

  const handleSaveLocal = () => {
    commitMonthData(currentMonthData);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  const handlePrint = () => {
    window.print();
  };

  const buildSheetMatrix = (): (string | number)[][] => {
    const header = [
      'ลำดับ',
      'ชื่อ-สกุล',
      'ตำแหน่ง',
      ...daysMeta.map((d) => `${d.day} (${d.weekday})`),
      'เช้า',
      'บ่าย',
      'ดึก',
      'OT',
      'หยุด/ลา',
      'รวมเวร',
    ];

    const staffRows = currentMonthData.staff.map((s, idx) => {
      const sum = calcStaffSummary(s.id);
      return [
        idx + 1,
        s.name,
        s.role,
        ...daysMeta.map((d) => getShift(s.id, d.day) || '-'),
        sum.morning,
        sum.afternoon,
        sum.night,
        sum.otCount,
        sum.offOrLeave,
        sum.totalWork,
      ];
    });

    const morningRow: (string | number)[] = [
      '',
      'สรุปยอดเวรเช้า (ช)',
      '',
      ...dailyCoverage.map((c) => c.morning),
      '', '', '', '', '', '',
    ];
    const afternoonRow: (string | number)[] = [
      '',
      'สรุปยอดเวรบ่าย (บ)',
      '',
      ...dailyCoverage.map((c) => c.afternoon),
      '', '', '', '', '', '',
    ];
    const nightRow: (string | number)[] = [
      '',
      'สรุปยอดเวรดึก (ด)',
      '',
      ...dailyCoverage.map((c) => c.night),
      '', '', '', '', '', '',
    ];

    return [header, ...staffRows, morningRow, afternoonRow, nightRow];
  };

  const handleExportExcel = () => {
    const matrix = buildSheetMatrix();
    const ws = XLSX.utils.aoa_to_sheet(matrix);
    ws['!cols'] = [
      { wch: 6 },
      { wch: 26 },
      { wch: 18 },
      ...daysMeta.map(() => ({ wch: 6 })),
      { wch: 7 },
      { wch: 7 },
      { wch: 7 },
      { wch: 7 },
      { wch: 8 },
      { wch: 8 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `ตารางเวร_${selectedMonth}`);
    XLSX.writeFile(wb, `ตารางเวรปฏิบัติงาน_กุมารเวช_${selectedMonth}.xlsx`);
  };

  const getShiftStyle = (code: ShiftCode) => {
    const found = SHIFT_OPTIONS.find((o) => o.code === code);
    return found || SHIFT_OPTIONS[SHIFT_OPTIONS.length - 1];
  };

  return (
    <div className="space-y-5">
      {/* Screen Header & Controls */}
      <div className="no-print glass-ios rounded-3xl p-5 sm:p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h2 className="font-cute text-2xl font-bold text-[#3D2428]">
            ตารางเวรปฏิบัติงานเจ้าหน้าที่ประจำเดือน
          </h2>
          <p className="text-sm text-[#6E4A50] mt-0.5">
            รองรับเวรปกติ เวรโอที (*) วันหยุด (O/V) และวันลา (ป/ก) พร้อมสรุปยอด OT และสั่งปริ้นขนาด A4
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-full bg-white/95 px-4 py-2 text-sm font-semibold border border-[#F3CCD2] font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
          />

          <button
            type="button"
            onClick={handleCopyPreviousMonth}
            className="px-4 py-2 rounded-full bg-white/90 hover:bg-white text-[#5A393E] border border-[#EED3D6] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Copy className="w-4 h-4 text-[#4E80E2]" />
            คัดลอกจากเดือนก่อน
          </button>

          <button
            type="button"
            onClick={handleSaveLocal}
            className="px-4 py-2 rounded-full bg-[#D95D78] hover:bg-[#B83E59] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            เซฟตารางเวร
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="px-4 py-2 rounded-full bg-white/90 hover:bg-white text-[#3D2428] border border-[#EED3D6] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#D95D78]" />
            ส่งออก Excel
          </button>

          <button
            type="button"
            onClick={() =>
              onSyncToSheets(selectedMonth, thaiMonthLabel, buildSheetMatrix())
            }
            className="px-4 py-2 rounded-full bg-[#1F7546] hover:bg-[#175B36] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {isSheetConnected ? 'เซฟลง Google Sheets' : 'เชื่อมต่อ Sheets'}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="px-5 py-2 rounded-full bg-[#3D2428] hover:bg-[#271619] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            ปริ้นตารางเวร
          </button>
        </div>
      </div>

      {savedBanner && (
        <div className="no-print rounded-full bg-[#DCF5EC] border border-[#9AD6B6] px-5 py-2.5 text-sm font-semibold text-[#145535] inline-flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>บันทึกตารางเวรเดือน {thaiMonthLabel} เรียบร้อยแล้ว</span>
        </div>
      )}

      {/* Quick Symbol Palette + Add Staff */}
      <div className="no-print glass-ios rounded-3xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#3D2428] mr-1">
            โหมดลงเวร:
          </span>
          <button
            type="button"
            onClick={() => setActiveBrush('picker')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
              activeBrush === 'picker'
                ? 'bg-[#3D2428] text-white border-[#3D2428] shadow-sm'
                : 'bg-white/80 text-[#5A393E] border-white hover:bg-white'
            }`}
          >
            คลิกที่ช่องเพื่อเลือกสัญลักษณ์
          </button>
          <span className="text-xs text-[#6E4A50]">
            หรือเลือกสัญลักษณ์ด้านล่างเพื่อจิ้มระบายเร็ว:
          </span>
        </div>

        {/* Grouped Symbol Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {SHIFT_OPTIONS.map((opt) => {
            const active = activeBrush === opt.code;
            return (
              <button
                key={opt.code || 'empty'}
                type="button"
                onClick={() => setActiveBrush(opt.code)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                  opt.bg
                } ${opt.text} ${
                  active
                    ? 'ring-2 ring-[#D95D78] border-white shadow-sm scale-105'
                    : 'border-white/80 hover:scale-105'
                }`}
              >
                <span className="font-bold">{opt.label}</span>
                <span className="opacity-85 font-normal">{opt.fullName}</span>
              </button>
            );
          })}
        </div>

        <form
          onSubmit={handleAddStaff}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2 border-t border-white/70"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="เพิ่มรายชื่อเจ้าหน้าที่ใหม่ (เช่น พว. ...)"
            className="flex-1 rounded-full bg-white/90 px-4 py-2 text-sm border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
          />
          <input
            type="text"
            value={newRole}
            onChange={(e) => setNewRole(e.target.value)}
            placeholder="ตำแหน่ง (เช่น พยาบาลวิชาชีพ)"
            className="w-full sm:w-52 rounded-full bg-white/90 px-4 py-2 text-sm border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
          />
          <button
            type="submit"
            className="px-5 py-2 rounded-full bg-[#4E80E2] hover:bg-[#3A6ACC] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            เพิ่มเจ้าหน้าที่
          </button>
        </form>
      </div>

      {/* Printable Roster Sheet Card */}
      <div className="glass-ios rounded-3xl p-4 sm:p-6 space-y-4">
        <div className="text-center space-y-1 pb-2">
          <h3 className="font-cute text-lg sm:text-xl font-bold text-[#3D2428]">
            ตารางเวรปฏิบัติงานเจ้าหน้าที่ หอผู้ป่วยกุมารเวชกรรม
          </h3>
          <p className="text-sm font-semibold text-[#5A393E]">
            โรงพยาบาลสมเด็จพระยุพราชเวียงสระ · ประจำเดือน {thaiMonthLabel}
          </p>
        </div>

        {/* Duty Roster Table */}
        <div className="overflow-x-auto excel-scroll print-roster-container rounded-2xl border border-white">
          <table className="w-full border-collapse text-xs print-roster-table bg-white/90">
            <thead>
              <tr className="bg-[#FADCDC] text-[#3D2428]">
                <th className="sticky left-0 z-20 bg-[#FADCDC] border border-white px-2 py-2 text-center w-9">
                  ที่
                </th>
                <th className="sticky left-9 z-20 bg-[#FADCDC] border border-white px-2.5 py-2 text-left min-w-[175px]">
                  ชื่อ - สกุล / ตำแหน่ง
                </th>
                {daysMeta.map((d) => (
                  <th
                    key={`h-${d.day}`}
                    className={`border border-white px-0.5 py-1.5 text-center min-w-[38px] font-mono-nums ${
                      d.isWeekend ? 'bg-[#F6C8CF]' : ''
                    }`}
                  >
                    <div className="font-bold">{d.day}</div>
                    <div className="text-[10px] font-normal opacity-80">
                      {d.weekday}
                    </div>
                  </th>
                ))}
                <th className="border border-white bg-[#FFF3CC] px-1.5 py-2 text-center min-w-[32px] text-[#825B0C]">
                  ช
                </th>
                <th className="border border-white bg-[#DCEBFF] px-1.5 py-2 text-center min-w-[32px] text-[#1E4494]">
                  บ
                </th>
                <th className="border border-white bg-[#ECE1FF] px-1.5 py-2 text-center min-w-[32px] text-[#5A2D9C]">
                  ด
                </th>
                <th className="border border-white bg-[#FFE1D1] px-1.5 py-2 text-center min-w-[34px] text-[#963E17]">
                  OT
                </th>
                <th className="border border-white bg-[#DCF5EC] px-1.5 py-2 text-center min-w-[40px] text-[#165B44]">
                  หยุด/ลา
                </th>
                <th className="border border-white bg-[#E8F8EE] px-2 py-2 text-center min-w-[42px] font-bold text-[#1F7546]">
                  รวม
                </th>
                <th className="no-print border border-white px-1.5 py-2 text-center w-9">
                  ลบ
                </th>
              </tr>
            </thead>

            <tbody>
              {currentMonthData.staff.map((staff, idx) => {
                const summary = calcStaffSummary(staff.id);
                return (
                  <tr
                    key={staff.id}
                    className="hover:bg-[#FFF8F9] transition-colors"
                  >
                    <td className="sticky left-0 z-10 bg-white border border-[#EFE2E4] px-2 py-1.5 text-center font-mono-nums text-[#6E4A50]">
                      {idx + 1}
                    </td>
                    <td className="sticky left-9 z-10 bg-white border border-[#EFE2E4] px-2 py-1 min-w-[175px]">
                      <input
                        type="text"
                        value={staff.name}
                        onChange={(e) =>
                          handleUpdateStaffField(staff.id, 'name', e.target.value)
                        }
                        className="w-full font-semibold text-[#3D2428] bg-transparent focus:bg-[#FFF8F8] rounded px-1 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={staff.role}
                        onChange={(e) =>
                          handleUpdateStaffField(staff.id, 'role', e.target.value)
                        }
                        className="w-full text-[11px] text-[#6E4A50] bg-transparent focus:bg-[#FFF8F8] rounded px-1 focus:outline-none"
                      />
                    </td>

                    {daysMeta.map((d) => {
                      const code = getShift(staff.id, d.day);
                      const st = getShiftStyle(code);
                      return (
                        <td
                          key={`${staff.id}-${d.day}`}
                          className={`border border-[#EFE2E4] p-0.5 text-center ${
                            d.isWeekend && !code ? 'bg-[#FDF4F5]' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleCellClick(staff, d.day)}
                            title={code ? `${code} - ${st.fullName}` : 'คลิกเพื่อเลือกเวร'}
                            className={`w-full h-8 rounded-lg font-bold text-[11px] tracking-tight flex items-center justify-center transition-transform active:scale-95 cursor-pointer whitespace-nowrap px-0.5 ${
                              code ? `${st.bg} ${st.text}` : 'text-[#C8B2B6] hover:bg-[#FFF2F4]'
                            }`}
                          >
                            {code || '·'}
                          </button>
                        </td>
                      );
                    })}

                    <td className="border border-[#EFE2E4] bg-[#FFF9E6] px-1.5 py-1 text-center font-mono-nums font-semibold text-[#825B0C]">
                      {summary.morning}
                    </td>
                    <td className="border border-[#EFE2E4] bg-[#EFF6FF] px-1.5 py-1 text-center font-mono-nums font-semibold text-[#1E4494]">
                      {summary.afternoon}
                    </td>
                    <td className="border border-[#EFE2E4] bg-[#F5F0FF] px-1.5 py-1 text-center font-mono-nums font-semibold text-[#5A2D9C]">
                      {summary.night}
                    </td>
                    <td className="border border-[#EFE2E4] bg-[#FFF0E8] px-1.5 py-1 text-center font-mono-nums font-semibold text-[#963E17]">
                      {summary.otCount}
                    </td>
                    <td className="border border-[#EFE2E4] bg-[#EEFBF5] px-1.5 py-1 text-center font-mono-nums text-[#165B44]">
                      {summary.offOrLeave}
                    </td>
                    <td className="border border-[#EFE2E4] bg-[#E3F7EB] px-2 py-1 text-center font-mono-nums font-bold text-[#145535]">
                      {summary.totalWork}
                    </td>
                    <td className="no-print border border-[#EFE2E4] px-1 py-1 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveStaff(staff.id)}
                        className="p-1 rounded-full text-[#9E2E47] hover:bg-[#FFE4E8] cursor-pointer"
                        title="ลบรายชื่อ"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>

            {/* Daily Coverage Summary Rows */}
            <tfoot>
              <tr className="bg-[#FFF8E1] text-[#825B0C] font-semibold">
                <td className="sticky left-0 z-10 bg-[#FFF8E1] border border-[#E6D4D7] px-2 py-1.5 text-center">
                  ช
                </td>
                <td className="sticky left-9 z-10 bg-[#FFF8E1] border border-[#E6D4D7] px-2.5 py-1.5">
                  ยอดเจ้าหน้าที่เวรเช้า (คน/วัน)
                </td>
                {dailyCoverage.map((c) => (
                  <td
                    key={`cov-m-${c.day}`}
                    className="border border-[#E6D4D7] px-1 py-1.5 text-center font-mono-nums"
                  >
                    {c.morning}
                  </td>
                ))}
                <td colSpan={7} className="border border-[#E6D4D7] bg-white/70" />
              </tr>

              <tr className="bg-[#EBF3FF] text-[#1E4494] font-semibold">
                <td className="sticky left-0 z-10 bg-[#EBF3FF] border border-[#E6D4D7] px-2 py-1.5 text-center">
                  บ
                </td>
                <td className="sticky left-9 z-10 bg-[#EBF3FF] border border-[#E6D4D7] px-2.5 py-1.5">
                  ยอดเจ้าหน้าที่เวรบ่าย (คน/วัน)
                </td>
                {dailyCoverage.map((c) => (
                  <td
                    key={`cov-a-${c.day}`}
                    className="border border-[#E6D4D7] px-1 py-1.5 text-center font-mono-nums"
                  >
                    {c.afternoon}
                  </td>
                ))}
                <td colSpan={7} className="border border-[#E6D4D7] bg-white/70" />
              </tr>

              <tr className="bg-[#F3ECFF] text-[#5A2D9C] font-semibold">
                <td className="sticky left-0 z-10 bg-[#F3ECFF] border border-[#E6D4D7] px-2 py-1.5 text-center">
                  ด
                </td>
                <td className="sticky left-9 z-10 bg-[#F3ECFF] border border-[#E6D4D7] px-2.5 py-1.5">
                  ยอดเจ้าหน้าที่เวรดึก (คน/วัน)
                </td>
                {dailyCoverage.map((c) => (
                  <td
                    key={`cov-n-${c.day}`}
                    className="border border-[#E6D4D7] px-1 py-1.5 text-center font-mono-nums"
                  >
                    {c.night}
                  </td>
                ))}
                <td colSpan={7} className="border border-[#E6D4D7] bg-white/70" />
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Notes & Clear Symbol Legend + Printable Signature Block */}
        <div className="pt-2 space-y-4">
          <div className="no-print">
            <label className="block text-xs font-semibold text-[#5A393E] mb-1">
              หมายเหตุประจำเดือน
            </label>
            <input
              type="text"
              value={currentMonthData.note || ''}
              onChange={(e) =>
                commitMonthData({ ...currentMonthData, note: e.target.value })
              }
              placeholder="ระบุหมายเหตุการแลกเวร วันหยุดนักขัตฤกษ์ หรือข้อสังเกต..."
              className="w-full rounded-full bg-white/90 px-4 py-2 text-sm border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
            />
          </div>

          {currentMonthData.note && (
            <p className="text-xs text-[#5A393E]">
              <strong>หมายเหตุ:</strong> {currentMonthData.note}
            </p>
          )}

          {/* Legend for all 13 symbols (visible on both screen & printout) */}
          <div className="text-[11px] text-[#3D2428] leading-relaxed border-t border-white/80 pt-2">
            <strong>คำอธิบายสัญลักษณ์เวร (* = เวรโอที OT): </strong>
            ช = เช้า · บ = บ่าย · ด = ดึก · ช* = เช้า(OT) · บ* = บ่าย(OT) · ช/บ* = เช้า/บ่าย(OT) · ช*/บ = เช้า(OT)/บ่าย · ด/บ = ดึก/บ่าย · ด/บ* = ดึก/บ่าย(OT) · O = Off (หยุด) · V = Vacation (พักผ่อน) · ป = ลาป่วย · ก = ลากิจธุระส่วนตัว
          </div>

          <div className="hidden print-only pt-6 grid grid-cols-3 gap-8 text-center text-xs text-[#111111]">
            <div className="space-y-6">
              <div>ลงชื่อ......................................................ผู้จัดทำตารางเวร</div>
              <div>(............................................................)</div>
              <div>ตำแหน่ง......................................................</div>
            </div>
            <div className="space-y-6">
              <div>ลงชื่อ......................................................ผู้ตรวจสอบ</div>
              <div>(............................................................)</div>
              <div>หัวหน้าหอผู้ป่วยกุมารเวชกรรม</div>
            </div>
            <div className="space-y-6">
              <div>ลงชื่อ......................................................ผู้อนุมัติ</div>
              <div>(............................................................)</div>
              <div>หัวหน้ากลุ่มการพยาบาล</div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Cell Symbol Picker Modal (when clicking a cell in picker mode) */}
      {cellPicker && (
        <div
          className="no-print fixed inset-0 z-50 bg-[#3D2428]/35 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCellPicker(null)}
        >
          <div
            className="glass-ios w-full max-w-md rounded-3xl p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="font-cute text-base font-bold text-[#3D2428]">
                  เลือกเวรวันที่ {cellPicker.day} ({thaiMonthLabel})
                </h4>
                <p className="text-xs text-[#6E4A50]">{cellPicker.staffName}</p>
              </div>
              <button
                type="button"
                onClick={() => setCellPicker(null)}
                className="w-8 h-8 rounded-full bg-white text-[#3D2428] flex items-center justify-center shadow cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <div className="text-xs font-semibold text-[#5A393E] mb-1.5">
                  เวรปฏิบัติงานปกติ
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {SHIFT_OPTIONS.filter((o) => o.group === 'regular').map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => {
                        setShift(cellPicker.staffId, cellPicker.day, opt.code);
                        setCellPicker(null);
                      }}
                      className={`px-3 py-2.5 rounded-2xl text-xs font-semibold border border-white flex items-center justify-between cursor-pointer hover:scale-[1.02] transition-transform ${opt.bg} ${opt.text}`}
                    >
                      <span className="font-bold text-sm">{opt.label}</span>
                      <span>{opt.fullName}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#5A393E] mb-1.5">
                  เวรโอที (OT) — สัญลักษณ์ *
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {SHIFT_OPTIONS.filter((o) => o.group === 'ot').map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => {
                        setShift(cellPicker.staffId, cellPicker.day, opt.code);
                        setCellPicker(null);
                      }}
                      className={`px-3 py-2.5 rounded-2xl text-xs font-semibold border border-white flex items-center justify-between cursor-pointer hover:scale-[1.02] transition-transform ${opt.bg} ${opt.text}`}
                    >
                      <span className="font-bold text-sm">{opt.label}</span>
                      <span>{opt.fullName}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#5A393E] mb-1.5">
                  วันหยุดและวันลา
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {SHIFT_OPTIONS.filter(
                    (o) => o.group === 'leave' || o.group === 'clear'
                  ).map((opt) => (
                    <button
                      key={opt.code || 'clear'}
                      type="button"
                      onClick={() => {
                        setShift(cellPicker.staffId, cellPicker.day, opt.code);
                        setCellPicker(null);
                      }}
                      className={`px-3 py-2.5 rounded-2xl text-xs font-semibold border border-white flex items-center justify-between cursor-pointer hover:scale-[1.02] transition-transform ${opt.bg} ${opt.text}`}
                    >
                      <span className="font-bold text-sm">{opt.label}</span>
                      <span>{opt.fullName}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
