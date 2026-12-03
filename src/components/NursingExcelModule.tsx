import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  BarChart3,
  Calendar,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileSpreadsheet,
  LayoutList,
  Minus,
  Plus,
  Search,
  Table2,
  Upload,
  X,
} from 'lucide-react';
import {
  EXCEL_SECTIONS,
  NURSING_EXCEL_ROWS,
} from '../data/wardCatalog';
import { NursingExcelRow, NursingMonthlyGrid } from '../types/ward';
import { PatientStatsSummary } from './PatientStatsSummary';

interface NursingExcelModuleProps {
  gridData: NursingMonthlyGrid;
  onUpdateGrid: (next: NursingMonthlyGrid) => void;
  onSyncToSheets: (
    month: string,
    rows: (string | number)[][]
  ) => void;
  isSheetConnected: boolean;
}

function getColumnLetter(colIdxZeroBased: number): string {
  let n = colIdxZeroBased;
  let s = '';
  while (n >= 0) {
    s = String.fromCharCode((n % 26) + 65) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

export const NursingExcelModule: React.FC<NursingExcelModuleProps> = ({
  gridData,
  onUpdateGrid,
  onSyncToSheets,
  isSheetConnected,
}) => {
  const today = new Date();
  const [selectedMonth, setSelectedMonth] = useState(
    today.toISOString().slice(0, 7)
  );
  const [selectedDay, setSelectedDay] = useState(today.getDate());
  const [entryMode, setEntryMode] = useState<'easy' | 'excel'>('easy');
  const [activeSection, setActiveSection] = useState('sec-stat');
  const [onlyNonZeroToday, setOnlyNonZeroToday] = useState(false);
  const [search, setSearch] = useState('');
  const [copyNotice, setCopyNotice] = useState<string | null>(null);

  const [activeCell, setActiveCell] = useState<{
    rowId: string;
    day: number;
    excelRowNum: number;
  } | null>(null);
  const [shiftModalDay, setShiftModalDay] = useState<number | null>(null);
  const [shiftDraft, setShiftDraft] = useState<
    Record<string, { night: number; morning: number; afternoon: number }>
  >({});
  const [showPatientSummary, setShowPatientSummary] = useState(false);

  const fileImportRef = useRef<HTMLInputElement>(null);

  const daysInMonth = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    if (!y || !m) return 31;
    return new Date(y, m, 0).getDate();
  }, [selectedMonth]);

  useEffect(() => {
    if (selectedDay > daysInMonth) {
      setSelectedDay(daysInMonth);
    }
  }, [daysInMonth, selectedDay]);

  const dayColumns = useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => i + 1),
    [daysInMonth]
  );

  const monthMap = useMemo(
    () => gridData[selectedMonth] || {},
    [gridData, selectedMonth]
  );

  const getRawValue = (rowId: string, day: number): number => {
    return monthMap[rowId]?.[String(day)] || 0;
  };

  // Evaluate Excel cell value (supports item input + formula rows)
  const getCellValue = (row: NursingExcelRow, day: number): number => {
    if (row.type === 'section' || row.type === 'subsection') return 0;
    if (row.type === 'item') {
      return getRawValue(row.id, day);
    }
    if (row.formulaType === 'sepsis_death_rate' && row.childIds) {
      const deaths = getRawValue(row.childIds[0], day);
      const admits = getRawValue(row.childIds[1], day);
      if (admits <= 0) return 0;
      return Number(((deaths / admits) * 100).toFixed(1));
    }
    if (row.childIds && row.childIds.length > 0) {
      return row.childIds.reduce((sum, cid) => sum + getRawValue(cid, day), 0);
    }
    return 0;
  };

  const getRowMonthlyTotal = (row: NursingExcelRow): number => {
    if (row.type === 'section' || row.type === 'subsection') return 0;
    if (row.formulaType === 'sepsis_death_rate' && row.childIds) {
      const totalDeaths = dayColumns.reduce(
        (acc, d) => acc + getRawValue(row.childIds![0], d),
        0
      );
      const totalAdmits = dayColumns.reduce(
        (acc, d) => acc + getRawValue(row.childIds![1], d),
        0
      );
      if (totalAdmits <= 0) return 0;
      return Number(((totalDeaths / totalAdmits) * 100).toFixed(2));
    }
    return dayColumns.reduce((sum, day) => sum + getCellValue(row, day), 0);
  };

  const setCellValue = (rowId: string, day: number, value: number) => {
    const cleanVal = Number.isNaN(value) || value < 0 ? 0 : value;
    const nextMonth = {
      ...monthMap,
      [rowId]: {
        ...(monthMap[rowId] || {}),
        [String(day)]: cleanVal,
      },
    };
    onUpdateGrid({
      ...gridData,
      [selectedMonth]: nextMonth,
    });
  };

  const adjustCellValue = (rowId: string, day: number, delta: number) => {
    const curr = getRawValue(rowId, day);
    setCellValue(rowId, day, Math.max(0, curr + delta));
  };

  const selectedDateString = useMemo(() => {
    const dd = String(Math.min(selectedDay, daysInMonth)).padStart(2, '0');
    return `${selectedMonth}-${dd}`;
  }, [selectedMonth, selectedDay, daysInMonth]);

  const selectedThaiDateLabel = useMemo(() => {
    const d = new Date(`${selectedDateString}T00:00:00`);
    if (Number.isNaN(d.getTime())) return selectedDateString;
    return d.toLocaleDateString('th-TH', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, [selectedDateString]);

  const handleDatePickerChange = (dateStr: string) => {
    if (!dateStr) return;
    const [y, m, d] = dateStr.split('-');
    if (y && m && d) {
      setSelectedMonth(`${y}-${m}`);
      setSelectedDay(Number(d));
    }
  };

  const handleCopyPreviousDayStats = () => {
    if (selectedDay <= 1) return;
    const prevDay = selectedDay - 1;
    const nextMonth = { ...monthMap };
    let copiedCount = 0;

    NURSING_EXCEL_ROWS.forEach((row) => {
      if (row.sectionId === 'sec-stat' && row.type === 'item') {
        const prevVal = monthMap[row.id]?.[String(prevDay)] || 0;
        if (prevVal > 0) {
          nextMonth[row.id] = {
            ...(nextMonth[row.id] || {}),
            [String(selectedDay)]: prevVal,
          };
          copiedCount++;
        }
      }
    });

    onUpdateGrid({
      ...gridData,
      [selectedMonth]: nextMonth,
    });
    setCopyNotice(
      copiedCount > 0
        ? `ดึงข้อมูลสถิติผู้ป่วยจากวันที่ ${prevDay} (${copiedCount} รายการ) เรียบร้อยแล้ว`
        : `ไม่พบยอดบันทึกในวันที่ ${prevDay}`
    );
    setTimeout(() => setCopyNotice(null), 3200);
  };

  // Per-section count for the selected day (for Easy Mode sidebar/tabs)
  const sectionDayStats = useMemo(() => {
    const counts: Record<string, { sum: number; filledItems: number }> = {};
    EXCEL_SECTIONS.forEach((sec) => {
      if (sec.id === 'all') return;
      const items = NURSING_EXCEL_ROWS.filter(
        (r) => r.sectionId === sec.id && r.type === 'item'
      );
      let sum = 0;
      let filledItems = 0;
      items.forEach((item) => {
        const v = getRawValue(item.id, selectedDay);
        sum += v;
        if (v > 0) filledItems++;
      });
      counts[sec.id] = { sum, filledItems };
    });
    return counts;
  }, [monthMap, selectedDay]);

  // Quick KPI metrics for selectedDay in Easy Mode
  const dayQuickStats = useMemo(() => {
    const census = getRawValue('stat-2', selectedDay);
    const admit =
      getRawValue('stat-1-1', selectedDay) + getRawValue('stat-1-2', selectedDay);
    const typesTotal =
      getRawValue('stat-25', selectedDay) +
      getRawValue('stat-26', selectedDay) +
      getRawValue('stat-27', selectedDay) +
      getRawValue('stat-28', selectedDay);
    const actTotal = NURSING_EXCEL_ROWS.filter(
      (r) => r.sectionId === 'sec-act' && r.type === 'item'
    ).reduce((acc, r) => acc + getRawValue(r.id, selectedDay), 0);
    return { census, admit, typesTotal, actTotal };
  }, [monthMap, selectedDay]);

  // Visible rows for Excel mode
  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return NURSING_EXCEL_ROWS.filter((row) => {
      if (!q && activeSection !== 'all' && row.sectionId !== activeSection) {
        return false;
      }
      if (!q) return true;
      if (row.type === 'section') return true;
      return (
        row.label.toLowerCase().includes(q) ||
        row.rowNo.toLowerCase().includes(q)
      );
    });
  }, [activeSection, search]);

  // Visible rows for Easy Mode (supports auto cross-section search + non-zero today filter)
  const easyVisibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = NURSING_EXCEL_ROWS.filter((row) => {
      if (!q && !onlyNonZeroToday && activeSection !== 'all' && row.sectionId !== activeSection) {
        return false;
      }
      if (row.type === 'section') {
        if (q || onlyNonZeroToday) return false;
        return true;
      }
      if (onlyNonZeroToday) {
        if (row.type !== 'item') return false;
        if (getRawValue(row.id, selectedDay) <= 0) return false;
      }
      if (!q) return true;
      return (
        row.label.toLowerCase().includes(q) ||
        row.rowNo.toLowerCase().includes(q)
      );
    });
    return filtered;
  }, [activeSection, search, onlyNonZeroToday, selectedDay, monthMap]);

  // Daily column sum across all item rows (excluding formulas/headers to avoid double counting)
  const dailyGrandTotals = useMemo(() => {
    const totals: Record<number, number> = {};
    dayColumns.forEach((day) => {
      totals[day] = NURSING_EXCEL_ROWS.reduce((sum, row) => {
        if (row.type !== 'item') return sum;
        return sum + getRawValue(row.id, day);
      }, 0);
    });
    return totals;
  }, [dayColumns, monthMap]);

  const monthGrandTotal = useMemo(
    () =>
      dayColumns.reduce((sum, day) => sum + (dailyGrandTotals[day] || 0), 0),
    [dayColumns, dailyGrandTotals]
  );

  // Formula bar display for active cell
  const formulaBarInfo = useMemo(() => {
    if (!activeCell) {
      return {
        coord: 'B2',
        formula: '=SUM(C2:AG2)',
      };
    }
    const colLetter = getColumnLetter(activeCell.day + 1);
    const coord = `${colLetter}${activeCell.excelRowNum}`;
    const row = NURSING_EXCEL_ROWS.find((r) => r.id === activeCell.rowId);
    if (!row) return { coord, formula: '' };
    if (row.type === 'formula') {
      if (row.formulaType === 'sepsis_death_rate') {
        return {
          coord,
          formula: `=(${colLetter}${activeCell.excelRowNum - 1}/${colLetter}${activeCell.excelRowNum - 2})*100`,
        };
      }
      return {
        coord,
        formula: `=SUM(${row.childIds?.length || 0} รายการย่อยในวัน ${activeCell.day})`,
      };
    }
    return {
      coord,
      formula: String(getRawValue(row.id, activeCell.day)),
    };
  }, [activeCell, monthMap]);

  // Export real .xlsx Excel workbook with Excel formulas intact
  const handleExportXlsx = () => {
    const lastDayColLetter = getColumnLetter(daysInMonth + 1);
    const headers = [
      'ลำดับ',
      `รายการกิจกรรมการพยาบาล (${selectedMonth})`,
      ...dayColumns.map((d) => `วันที่ ${d}`),
      'รวมทั้งเดือน',
      'หน่วย',
    ];

    const aoa: (string | number | { f: string })[][] = [headers];

    NURSING_EXCEL_ROWS.forEach((row, idx) => {
      const excelRowNum = idx + 2;
      if (row.type === 'section') {
        aoa.push([row.label]);
        return;
      }
      const dayCells = dayColumns.map((day) => getCellValue(row, day));
      const sumFormula =
        row.formulaType === 'sepsis_death_rate'
          ? getRowMonthlyTotal(row)
          : { f: `SUM(C${excelRowNum}:${lastDayColLetter}${excelRowNum})` };
      aoa.push([
        row.rowNo,
        row.label,
        ...dayCells,
        sumFormula,
        row.unit || '',
      ]);
    });

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [
      { wch: 8 },
      { wch: 48 },
      ...dayColumns.map(() => ({ wch: 6 })),
      { wch: 12 },
      { wch: 10 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `กิจกรรมการพยาบาล_${selectedMonth}`);
    XLSX.writeFile(wb, `บันทึกกิจกรรมการพยาบาล_กุมารเวช_${selectedMonth}.xlsx`);
  };

  const handleImportXlsx = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<(string | number)[]>(firstSheet, {
      header: 1,
    });

    const nextMonth = { ...monthMap };
    rows.forEach((r) => {
      const label = String(r[1] || '').trim();
      if (!label) return;
      const matched = NURSING_EXCEL_ROWS.find(
        (item) => item.type === 'item' && item.label === label
      );
      if (matched) {
        const dayObj: Record<string, number> = { ...(nextMonth[matched.id] || {}) };
        dayColumns.forEach((d, dIdx) => {
          const val = Number(r[2 + dIdx]);
          if (!Number.isNaN(val)) {
            dayObj[String(d)] = val;
          }
        });
        nextMonth[matched.id] = dayObj;
      }
    });

    onUpdateGrid({
      ...gridData,
      [selectedMonth]: nextMonth,
    });
    e.target.value = '';
  };

  // Prepare matrix for Google Sheets Sync
  const handleSyncClick = () => {
    const headers = [
      'เดือน',
      'ลำดับ',
      'รายการ',
      ...dayColumns.map((d) => `วันที่ ${d}`),
      'รวมทั้งเดือน',
      'หน่วย',
    ];
    const rows: (string | number)[][] = [
      headers,
      ...NURSING_EXCEL_ROWS.map((row) => {
        if (row.type === 'section') {
          return [selectedMonth, '', row.label];
        }
        return [
          selectedMonth,
          row.rowNo,
          row.label,
          ...dayColumns.map((d) => getCellValue(row, d)),
          getRowMonthlyTotal(row),
          row.unit || '',
        ];
      }),
    ];
    onSyncToSheets(selectedMonth, rows);
  };

  const handleKeyNav = (
    e: React.KeyboardEvent<HTMLInputElement>,
    visibleIdx: number,
    day: number
  ) => {
    let nextRowIdx = visibleIdx;
    let nextDay = day;
    if (e.key === 'ArrowDown' || e.key === 'Enter') {
      e.preventDefault();
      nextRowIdx = Math.min(visibleRows.length - 1, visibleIdx + 1);
      while (
        nextRowIdx < visibleRows.length - 1 &&
        visibleRows[nextRowIdx].type !== 'item'
      ) {
        nextRowIdx++;
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      nextRowIdx = Math.max(0, visibleIdx - 1);
      while (nextRowIdx > 0 && visibleRows[nextRowIdx].type !== 'item') {
        nextRowIdx--;
      }
    } else if (e.key === 'ArrowRight') {
      if (e.currentTarget.selectionStart === e.currentTarget.value.length) {
        nextDay = Math.min(daysInMonth, day + 1);
      } else {
        return;
      }
    } else if (e.key === 'ArrowLeft') {
      if (e.currentTarget.selectionStart === 0) {
        nextDay = Math.max(1, day - 1);
      } else {
        return;
      }
    } else {
      return;
    }

    const targetRow = visibleRows[nextRowIdx];
    if (targetRow && targetRow.type === 'item') {
      const el = document.getElementById(`cell-${targetRow.id}-${nextDay}`);
      if (el instanceof HTMLInputElement) {
        el.focus();
        el.select();
      }
    }
  };

  const openShiftModal = (day: number) => {
    const draft: Record<string, { night: number; morning: number; afternoon: number }> = {};
    NURSING_EXCEL_ROWS.filter((r) => r.type === 'item').forEach((r) => {
      const current = getRawValue(r.id, day);
      draft[r.id] = { night: current, morning: 0, afternoon: 0 };
    });
    setShiftDraft(draft);
    setShiftModalDay(day);
  };

  const applyShiftModal = () => {
    if (!shiftModalDay) return;
    const nextMonth = { ...monthMap };
    Object.entries(shiftDraft).forEach(([rowId, s]) => {
      const total = (s.night || 0) + (s.morning || 0) + (s.afternoon || 0);
      nextMonth[rowId] = {
        ...(nextMonth[rowId] || {}),
        [String(shiftModalDay)]: total,
      };
    });
    onUpdateGrid({
      ...gridData,
      [selectedMonth]: nextMonth,
    });
    setShiftModalDay(null);
  };

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="glass-ios rounded-3xl p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h2 className="font-cute text-2xl font-bold text-[#3D2428]">
            แบบบันทึกกิจกรรมการพยาบาล
          </h2>
          <p className="text-sm text-[#6E4A50] mt-0.5">
            เลือกกรอกแบบง่ายรายวันด้วยปุ่ม +/− หรือสลับดูตาราง Excel ทั้งเดือน พร้อมส่งออก .xlsx และบันทึก Google Sheets
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Primary View Mode Switcher */}
          <div className="flex items-center p-1 rounded-full bg-[#FFF7F5] border border-[#F3E2DF]">
            <button
              type="button"
              onClick={() => setEntryMode('easy')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                entryMode === 'easy'
                  ? 'bg-[#D95D78] text-white shadow-sm'
                  : 'text-[#5A393E] hover:text-[#3D2428]'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              กรอกแบบง่าย (รายวัน)
            </button>
            <button
              type="button"
              onClick={() => setEntryMode('excel')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                entryMode === 'excel'
                  ? 'bg-[#1F7546] text-white shadow-sm'
                  : 'text-[#5A393E] hover:text-[#3D2428]'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              ตาราง Excel ทั้งเดือน
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowPatientSummary((prev) => !prev)}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              showPatientSummary
                ? 'bg-[#D95D78] text-white'
                : 'bg-[#FFF3F5] hover:bg-[#FADCDC] text-[#9E2E52] border border-[#F3CCD2]'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            {showPatientSummary ? 'ซ่อนสรุปสถิติผู้ป่วย' : 'สรุปสถิติผู้ป่วย'}
          </button>

          <input
            ref={fileImportRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleImportXlsx}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileImportRef.current?.click()}
            className="px-3.5 py-2 rounded-full bg-white/95 hover:bg-white text-[#3D2428] border border-[#EED3D6] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5 text-[#4E80E2]" />
            นำเข้า Excel
          </button>

          <button
            type="button"
            onClick={handleExportXlsx}
            className="px-3.5 py-2 rounded-full bg-white/95 hover:bg-white text-[#3D2428] border border-[#EED3D6] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#D95D78]" />
            ดาวน์โหลด .xlsx
          </button>

          <button
            type="button"
            onClick={handleSyncClick}
            className="px-4 py-2 rounded-full bg-[#1F7546] hover:bg-[#175B36] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {isSheetConnected
              ? 'บันทึกลง Google Sheets'
              : 'เชื่อมต่อ Google Sheets'}
          </button>
        </div>
      </div>

      {/* Live Automatic Patient Statistics & Patient Types Summary */}
      {showPatientSummary && (
        <PatientStatsSummary
          nursingGrid={gridData}
          selectedMonth={selectedMonth}
          onChangeMonth={setSelectedMonth}
          compactHeader
        />
      )}

      {/* ===================================================================== */}
      {/* MODE 1: EASY DAILY ENTRY (DEFAULT)                                    */}
      {/* ===================================================================== */}
      {entryMode === 'easy' ? (
        <div className="space-y-4">
          {/* Date Picker + Daily Summary Strip */}
          <div className="glass-ios rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              {/* Day Navigation Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDay((d) => Math.max(1, d - 1))}
                  disabled={selectedDay <= 1}
                  className="w-10 h-10 rounded-full bg-white/95 hover:bg-white disabled:opacity-40 border border-[#EED3D6] text-[#3D2428] flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="วันก่อนหน้า"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="relative">
                  <Calendar className="w-4 h-4 text-[#D95D78] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    value={selectedDateString}
                    onChange={(e) => handleDatePickerChange(e.target.value)}
                    aria-label="เลือกวันที่บันทึกข้อมูล"
                    className="rounded-full bg-white/95 pl-10 pr-4 py-2 text-sm font-semibold border border-[#F3CCD2] font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setSelectedDay((d) => Math.min(daysInMonth, d + 1))
                  }
                  disabled={selectedDay >= daysInMonth}
                  className="w-10 h-10 rounded-full bg-white/95 hover:bg-white disabled:opacity-40 border border-[#EED3D6] text-[#3D2428] flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="วันถัดไป"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const now = new Date();
                    setSelectedMonth(now.toISOString().slice(0, 7));
                    setSelectedDay(now.getDate());
                  }}
                  className="px-3.5 py-2 rounded-full bg-[#FADCDC] hover:bg-[#F5C5C8] text-[#6E2A3A] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  วันนี้
                </button>

                <span className="text-xs sm:text-sm font-semibold text-[#5A393E] ml-1">
                  {selectedThaiDateLabel}
                </span>
              </div>

              {/* Quick Shift & Copy Helpers */}
              <div className="flex flex-wrap items-center gap-2">
                {selectedDay > 1 && (
                  <button
                    type="button"
                    onClick={handleCopyPreviousDayStats}
                    className="px-3.5 py-2 rounded-full bg-white/95 hover:bg-white text-[#5A393E] border border-[#EED3D6] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Copy className="w-3.5 h-3.5 text-[#4E80E2]" />
                    ดึงยอดสถิติจากวันที่ {selectedDay - 1}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openShiftModal(selectedDay)}
                  className="px-4 py-2 rounded-full bg-[#FFE1EB] hover:bg-[#FFD0E0] text-[#9E2E52] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <CalendarCheck2 className="w-4 h-4" />
                  คีย์แยก 3 เวร (ดึก/เช้า/บ่าย)
                </button>
              </div>
            </div>

            {copyNotice && (
              <div className="rounded-xl bg-[#DCF5EC] border border-[#9AD6B6] px-4 py-2 text-xs font-semibold text-[#145535]">
                {copyNotice}
              </div>
            )}

            {/* Clean Daily Live Counters Strip (Hairline-separated) */}
            <div className="rounded-2xl bg-[#FFF9F7]/90 border border-[#F3E2DF] grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-[#F3E4E6]">
              <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                <span className="text-xs text-[#6E4A50]">ยอดผู้ป่วยวันนี้ (ข้อ 2)</span>
                <span className="font-mono-nums text-base font-bold text-[#3D2428]">
                  {dayQuickStats.census} ราย
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                <span className="text-xs text-[#6E4A50]">Admit (ใหม่+ย้าย)</span>
                <span className="font-mono-nums text-base font-bold text-[#3162B8]">
                  {dayQuickStats.admit} ราย
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                <span className="text-xs text-[#6E4A50]">ผู้ป่วยประเภท 1–4</span>
                <span className="font-mono-nums text-base font-bold text-[#1F7546]">
                  {dayQuickStats.typesTotal} ราย
                </span>
              </div>
              <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                <span className="text-xs text-[#6E4A50]">กิจกรรมการพยาบาลวันนี้</span>
                <span className="font-mono-nums text-base font-bold text-[#B83E59]">
                  {dayQuickStats.actTotal} ครั้ง
                </span>
              </div>
            </div>
          </div>

          {/* 2-Column Workspace: Left Section List + Right Spacious Touch Entry List */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left Sidebar: 9 Sections */}
            <aside className="lg:col-span-4 xl:col-span-3 glass-ios rounded-3xl p-4 space-y-3 lg:sticky lg:top-20">
              <div className="relative">
                <Search className="w-4 h-4 text-[#6E4A50] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหารายการทุกหมวด..."
                  className="w-full rounded-full bg-white/95 pl-10 pr-8 py-2 text-xs border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="ล้างคำค้นหา"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E4A50] hover:text-[#3D2428] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-xs font-bold text-[#3D2428]">
                  เลือกหมวดหมู่ที่ต้องการลงข้อมูล
                </span>
                <button
                  type="button"
                  onClick={() => setOnlyNonZeroToday((prev) => !prev)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    onlyNonZeroToday
                      ? 'bg-[#1F7546] text-white'
                      : 'bg-[#FFF5F3] text-[#6E4A50] hover:bg-[#FADCDC]'
                  }`}
                >
                  {onlyNonZeroToday ? 'แสดงทุกข้อ' : 'เฉพาะที่ลงวันนี้'}
                </button>
              </div>

              <div className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-x-visible pb-1 lg:pb-0">
                {EXCEL_SECTIONS.map((sec) => {
                  const isAll = sec.id === 'all';
                  const active = !onlyNonZeroToday && activeSection === sec.id;
                  const stat = sectionDayStats[sec.id];
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => {
                        setOnlyNonZeroToday(false);
                        setActiveSection(sec.id);
                      }}
                      className={`px-3.5 py-2.5 rounded-2xl text-xs font-semibold flex items-center justify-between gap-2 text-left transition-colors cursor-pointer shrink-0 lg:shrink ${
                        active
                          ? 'bg-[#D95D78] text-white shadow-sm'
                          : 'bg-[#FFFBF9]/90 hover:bg-white text-[#3D2428] border border-[#F3E2DF]'
                      }`}
                    >
                      <span className="truncate">{sec.label}</span>
                      {!isAll && stat && (
                        <span
                          className={`font-mono-nums text-[11px] shrink-0 ${
                            active
                              ? 'text-white/95'
                              : stat.sum > 0
                              ? 'text-[#1F7546] font-bold'
                              : 'text-[#8E6970]'
                          }`}
                        >
                          {stat.sum > 0 ? `${stat.sum}` : '0'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right Panel: Easy Stepper Entry Rows */}
            <div className="lg:col-span-8 xl:col-span-9 glass-ios rounded-3xl p-4 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#F3E4E6]">
                <div>
                  <h3 className="font-cute text-lg font-bold text-[#3D2428]">
                    {search.trim()
                      ? `ผลการค้นหา "${search.trim()}"`
                      : onlyNonZeroToday
                      ? `รายการที่บันทึกยอดแล้วในวันที่ ${selectedDay}`
                      : EXCEL_SECTIONS.find((s) => s.id === activeSection)?.label ||
                        'รายการทั้งหมด'}
                  </h3>
                  <p className="text-xs text-[#6E4A50]">
                    แตะปุ่ม + / − หรือพิมพ์ตัวเลขในช่องได้ทันที ระบบคำนวณยอดรวมและอัปเดตตาราง Excel ให้อัตโนมัติ
                  </p>
                </div>
                <span className="text-xs font-mono-nums text-[#6E4A50]">
                  รวมยอดคีย์ทั้งเดือน: <strong className="text-[#1F7546]">{monthGrandTotal.toLocaleString()}</strong>
                </span>
              </div>

              {easyVisibleRows.length === 0 ? (
                <div className="rounded-2xl bg-[#FFF9F7]/85 border border-[#F3E2DF] p-8 text-center text-sm text-[#6E4A50]">
                  {onlyNonZeroToday
                    ? `ยังไม่มีรายการที่กรอกตัวเลขในวันที่ ${selectedDay} (${selectedMonth})`
                    : 'ไม่พบรายการที่ค้นหา ลองพิมพ์คำค้นอื่นหรือเลือกหมวดหมู่ทั้งหมด'}
                </div>
              ) : (
                <div className="divide-y divide-[#F3E4E6]">
                  {easyVisibleRows.map((row) => {
                    if (row.type === 'section') {
                      return (
                        <div
                          key={row.id}
                          className="pt-4 pb-2 first:pt-1 font-cute font-bold text-sm text-[#8B2942]"
                        >
                          {row.label}
                        </div>
                      );
                    }

                    const isFormula = row.type === 'formula';
                    const dayVal = getCellValue(row, selectedDay);
                    const monthTotal = getRowMonthlyTotal(row);

                    if (isFormula) {
                      return (
                        <div
                          key={row.id}
                          className="my-1.5 rounded-2xl bg-[#EAF9F1] border border-[#C7EEDB] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-bold text-[#145535]">
                              {row.rowNo ? `${row.rowNo}. ` : ''}
                              {row.label}
                            </div>
                            <div className="text-[11px] text-[#2B6E47] font-mono-nums">
                              คำนวณอัตโนมัติ · สะสมทั้งเดือน {monthTotal.toLocaleString()}
                              {row.formulaType === 'sepsis_death_rate' ? '%' : ` ${row.unit || ''}`}
                            </div>
                          </div>
                          <div className="font-mono-nums text-lg font-bold text-[#11482C]">
                            {row.formulaType === 'sepsis_death_rate'
                              ? `${dayVal}%`
                              : `${dayVal.toLocaleString()} ${row.unit || ''}`}
                          </div>
                        </div>
                      );
                    }

                    const isFilled = dayVal > 0;

                    return (
                      <div
                        key={row.id}
                        className={`py-2.5 px-2 sm:px-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl transition-colors ${
                          isFilled ? 'bg-[#FFF5F6]' : 'hover:bg-[#FFF9F8]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-2">
                            <span className="font-mono-nums text-xs font-bold text-[#8E6970] shrink-0">
                              {row.rowNo}
                            </span>
                            <span className="text-sm font-medium text-[#3D2428] leading-snug">
                              {row.label}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#745058] pl-6 mt-0.5 flex items-center gap-2 font-mono-nums">
                            <span>หน่วย: {row.unit || 'ราย'}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              สะสมเดือนนี้: <strong className="text-[#1F7546]">{monthTotal.toLocaleString()}</strong>
                            </span>
                          </div>
                        </div>

                        {/* Touch-friendly stepper + direct input */}
                        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => adjustCellValue(row.id, selectedDay, -1)}
                            disabled={dayVal <= 0}
                            aria-label={`ลด ${row.label}`}
                            className="w-10 h-10 rounded-full bg-white hover:bg-[#FFE6EA] disabled:opacity-35 border border-[#EED3D6] text-[#9E2E47] flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Minus className="w-4 h-4" />
                          </button>

                          <input
                            type="number"
                            min={0}
                            value={dayVal === 0 ? '' : dayVal}
                            placeholder="0"
                            aria-label={`${row.label} วันที่ ${selectedDay}`}
                            onChange={(e) =>
                              setCellValue(
                                row.id,
                                selectedDay,
                                e.target.value === '' ? 0 : Number(e.target.value)
                              )
                            }
                            className={`w-16 h-10 rounded-xl border text-center font-mono-nums text-base font-bold focus:outline-none focus:ring-2 focus:ring-[#D95D78] ${
                              isFilled
                                ? 'bg-white border-[#D95D78]/60 text-[#B83E59]'
                                : 'bg-white/95 border-[#EED3D6] text-[#3D2428]'
                            }`}
                          />

                          <button
                            type="button"
                            onClick={() => adjustCellValue(row.id, selectedDay, 1)}
                            aria-label={`เพิ่ม ${row.label}`}
                            className="w-10 h-10 rounded-full bg-[#D95D78] hover:bg-[#B83E59] text-white flex items-center justify-center shadow-sm transition-colors cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => adjustCellValue(row.id, selectedDay, 5)}
                            aria-label={`เพิ่ม 5 สำหรับ ${row.label}`}
                            className="h-10 px-2.5 rounded-full bg-[#FFF0F3] hover:bg-[#FADCDC] border border-[#F3CCD2] text-[#B83E59] font-mono-nums text-xs font-bold transition-colors cursor-pointer"
                          >
                            +5
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* =================================================================== */
        /* MODE 2: AUTHENTIC MONTHLY EXCEL MATRIX                              */
        /* =================================================================== */
        <>
          {/* Section Filter Tabs, Month Picker & Search */}
          <div className="glass-ios rounded-3xl p-4 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-semibold border border-[#F3CCD2] font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#D95D78] mr-1"
                />
                {EXCEL_SECTIONS.map((sec) => {
                  const active = activeSection === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setActiveSection(sec.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#D95D78] text-white shadow-sm'
                          : 'bg-white/75 text-[#5A393E] hover:bg-white'
                      }`}
                    >
                      {sec.label}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full md:w-64 shrink-0">
                <Search className="w-4 h-4 text-[#6E4A50] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหารายการกิจกรรม..."
                  className="w-full rounded-full bg-white/95 pl-10 pr-4 py-1.5 text-xs border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
                />
              </div>
            </div>

            {/* Excel Formula Bar */}
            <div className="flex items-center gap-2 rounded-xl bg-white/95 border border-[#E5D5D7] px-3 py-1.5 text-xs">
              <span className="font-mono-nums font-bold text-[#1F7546] bg-[#E8F8EE] px-2.5 py-0.5 rounded-md min-w-[54px] text-center">
                {formulaBarInfo.coord}
              </span>
              <span className="font-serif italic font-bold text-[#6E4A50] px-1">
                fx
              </span>
              <div className="font-mono-nums text-[#3D2428] truncate flex-1">
                {formulaBarInfo.formula}
              </div>
              <div className="hidden sm:flex items-center gap-3 text-xs text-[#6E4A50] shrink-0">
                <span>
                  รวมยอดคีย์ทั้งเดือน:{' '}
                  <strong className="font-mono-nums text-[#1F7546]">
                    {monthGrandTotal.toLocaleString()}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* Authentic Excel Spreadsheet Viewport */}
          <div className="glass-ios rounded-3xl overflow-hidden border-2 border-white">
            <div className="overflow-auto excel-scroll max-h-[68vh]">
              <table className="border-collapse text-xs select-none">
                <thead className="sticky top-0 z-20">
                  {/* Excel Column Letters Row */}
                  <tr className="bg-[#EEF3F0] text-[#4B5E53] border-b border-[#D2DFD7]">
                    <th className="sticky left-0 z-30 bg-[#E6EFEA] border-r border-[#D2DFD7] px-2 py-1 font-mono-nums text-center w-12">
                      A
                    </th>
                    <th className="sticky left-12 z-30 bg-[#E6EFEA] border-r border-[#D2DFD7] px-3 py-1 font-mono-nums text-center min-w-[280px]">
                      B
                    </th>
                    {dayColumns.map((day, idx) => (
                      <th
                        key={`col-${day}`}
                        className="border-r border-[#D2DFD7] px-1 py-1 font-mono-nums text-center min-w-[50px]"
                      >
                        {getColumnLetter(idx + 2)}
                      </th>
                    ))}
                    <th className="sticky right-0 z-30 bg-[#DCF5EC] border-l border-[#BBE7CB] px-3 py-1 font-mono-nums text-center min-w-[84px]">
                      {getColumnLetter(daysInMonth + 2)}
                    </th>
                  </tr>

                  {/* Day Numbers Row */}
                  <tr className="bg-[#FADCDC] text-[#3D2428] border-b border-white">
                    <th className="sticky left-0 z-30 bg-[#FADCDC] border-r border-white px-2 py-2.5 text-center font-bold w-12">
                      ข้อ
                    </th>
                    <th className="sticky left-12 z-30 bg-[#FADCDC] border-r border-white px-3 py-2.5 text-left font-bold min-w-[280px]">
                      รายการ / กิจกรรมการพยาบาล
                    </th>
                    {dayColumns.map((day) => (
                      <th
                        key={`day-${day}`}
                        className="border-r border-white px-1 py-2 text-center font-mono-nums font-bold min-w-[50px]"
                      >
                        <button
                          type="button"
                          onClick={() => openShiftModal(day)}
                          title={`คลิกเพื่อคีย์รวม 3 เวร วันที่ ${day}`}
                          className="w-full hover:bg-white/60 rounded py-0.5 cursor-pointer transition-colors"
                        >
                          {day}
                        </button>
                      </th>
                    ))}
                    <th className="sticky right-0 z-30 bg-[#C7EEDB] border-l border-white px-3 py-2.5 text-center font-bold text-[#145535] min-w-[84px]">
                      รวม (SUM)
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {visibleRows.map((row, vIdx) => {
                    const excelRowNum = vIdx + 2;
                    if (row.type === 'section') {
                      return (
                        <tr
                          key={row.id}
                          className="bg-[#FDE9EA] border-b border-[#F2CFD3]"
                        >
                          <td className="sticky left-0 z-10 bg-[#FDE9EA] px-2 py-2" />
                          <td
                            colSpan={daysInMonth + 2}
                            className="sticky left-12 z-10 bg-[#FDE9EA] px-3 py-2 font-cute font-bold text-sm text-[#8B2942]"
                          >
                            {row.label}
                          </td>
                        </tr>
                      );
                    }

                    const isFormula = row.type === 'formula';
                    const rowTotal = getRowMonthlyTotal(row);

                    return (
                      <tr
                        key={row.id}
                        className={`border-b border-[#EFE3E5] ${
                          isFormula
                            ? 'bg-[#EAF9F1] font-semibold text-[#145535]'
                            : 'bg-white/90 hover:bg-[#FFF7F8]'
                        }`}
                      >
                        <td
                          className={`sticky left-0 z-10 border-r border-[#EFE3E5] px-2 py-1.5 text-center font-mono-nums ${
                            isFormula ? 'bg-[#E1F5EA]' : 'bg-[#FFFDFD]'
                          }`}
                        >
                          {row.rowNo}
                        </td>
                        <td
                          className={`sticky left-12 z-10 border-r border-[#E6D1D4] px-3 py-1.5 min-w-[280px] max-w-[320px] ${
                            isFormula ? 'bg-[#E1F5EA]' : 'bg-[#FFFDFD]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate" title={row.label}>
                              {row.label}
                            </span>
                            {row.unit && (
                              <span className="text-[11px] text-[#8E6970] shrink-0">
                                {row.unit}
                              </span>
                            )}
                          </div>
                        </td>

                        {dayColumns.map((day) => {
                          const val = getCellValue(row, day);
                          const isActive =
                            activeCell?.rowId === row.id && activeCell?.day === day;
                          return (
                            <td
                              key={`${row.id}-${day}`}
                              className={`border-r border-[#EFE3E5] p-0 text-right ${
                                isActive ? 'ring-2 ring-inset ring-[#1F7546]' : ''
                              }`}
                            >
                              {isFormula ? (
                                <div
                                  onClick={() =>
                                    setActiveCell({ rowId: row.id, day, excelRowNum })
                                  }
                                  className="px-1.5 py-1.5 text-right font-mono-nums cursor-default"
                                >
                                  {val === 0
                                    ? '-'
                                    : row.formulaType === 'sepsis_death_rate'
                                    ? `${val}%`
                                    : val}
                                </div>
                              ) : (
                                <input
                                  id={`cell-${row.id}-${day}`}
                                  type="number"
                                  min={0}
                                  value={val === 0 ? '' : val}
                                  placeholder=""
                                  onFocus={() =>
                                    setActiveCell({ rowId: row.id, day, excelRowNum })
                                  }
                                  onChange={(e) =>
                                    setCellValue(
                                      row.id,
                                      day,
                                      e.target.value === ''
                                        ? 0
                                        : Number(e.target.value)
                                    )
                                  }
                                  onKeyDown={(e) => handleKeyNav(e, vIdx, day)}
                                  className="w-full h-8 px-1.5 text-right font-mono-nums bg-transparent focus:bg-[#FFFDF2] focus:outline-none text-[#2B1B1E]"
                                />
                              )}
                            </td>
                          );
                        })}

                        <td
                          className={`sticky right-0 z-10 border-l border-[#C7EEDB] px-3 py-1.5 text-right font-mono-nums font-bold ${
                            isFormula
                              ? 'bg-[#C7EEDB] text-[#11482C]'
                              : 'bg-[#F0FAF4] text-[#1F7546]'
                          }`}
                        >
                          {row.formulaType === 'sepsis_death_rate'
                            ? `${rowTotal}%`
                            : rowTotal.toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                {/* Daily Column Grand Totals Footer */}
                <tfoot className="sticky bottom-0 z-20">
                  <tr className="bg-[#DCF5EC] text-[#145535] font-bold border-t-2 border-[#9AD6B6]">
                    <td className="sticky left-0 z-30 bg-[#DCF5EC] px-2 py-2.5 text-center border-r border-[#BBE7CB]">
                      Σ
                    </td>
                    <td className="sticky left-12 z-30 bg-[#DCF5EC] px-3 py-2.5 text-left border-r border-[#BBE7CB]">
                      รวมยอดที่บันทึกประจำวัน (Daily SUM)
                    </td>
                    {dayColumns.map((day) => (
                      <td
                        key={`total-${day}`}
                        className="px-1.5 py-2.5 text-right font-mono-nums border-r border-[#BBE7CB]"
                      >
                        {dailyGrandTotals[day] || 0}
                      </td>
                    ))}
                    <td className="sticky right-0 z-30 bg-[#B8E8CE] px-3 py-2.5 text-right font-mono-nums border-l border-[#9AD6B6]">
                      {monthGrandTotal.toLocaleString()}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}

      {/* 3-Shift Quick Entry Modal */}
      {shiftModalDay !== null && (
        <div
          className="fixed inset-0 z-50 bg-[#3D2428]/45 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShiftModalDay(null)}
        >
          <div
            className="glass-ios w-full max-w-3xl rounded-3xl p-5 sm:p-6 max-h-[88vh] flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-cute text-lg font-bold text-[#3D2428]">
                  คีย์ข้อมูลแยก 3 เวร ประจำวันที่ {shiftModalDay} ({selectedMonth})
                </h3>
                <p className="text-xs text-[#6E4A50]">
                  กรอกยอด เวรดึก + เวรเช้า + เวรบ่าย ระบบจะรวมผลลงในช่องวันที่ {shiftModalDay} ให้อัตโนมัติ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShiftModalDay(null)}
                className="w-9 h-9 rounded-full bg-white text-[#3D2428] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-auto excel-scroll rounded-2xl bg-white/85 border border-white">
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-[#FADCDC] text-[#3D2428]">
                  <tr>
                    <th className="px-3 py-2 text-left">รายการ</th>
                    <th className="px-2 py-2 text-center w-20">ดึก</th>
                    <th className="px-2 py-2 text-center w-20">เช้า</th>
                    <th className="px-2 py-2 text-center w-20">บ่าย</th>
                    <th className="px-3 py-2 text-right w-20 bg-[#DCF5EC]">รวมวัน</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5E4E6]">
                  {NURSING_EXCEL_ROWS.filter((r) => r.type === 'item').map((row) => {
                    const s = shiftDraft[row.id] || {
                      night: 0,
                      morning: 0,
                      afternoon: 0,
                    };
                    const rowSum = (s.night || 0) + (s.morning || 0) + (s.afternoon || 0);
                    return (
                      <tr key={`sh-${row.id}`} className="hover:bg-[#FFF8F8]">
                        <td className="px-3 py-1.5 text-[#3D2428]">
                          <span className="font-mono-nums text-[#8E6970] mr-1.5">
                            {row.rowNo}
                          </span>
                          {row.label}
                        </td>
                        {(['night', 'morning', 'afternoon'] as const).map((shift) => (
                          <td key={shift} className="px-1.5 py-1">
                            <input
                              type="number"
                              min={0}
                              value={s[shift] === 0 ? '' : s[shift]}
                              onChange={(e) => {
                                const v = e.target.value === '' ? 0 : Number(e.target.value);
                                setShiftDraft((prev) => ({
                                  ...prev,
                                  [row.id]: {
                                    ...prev[row.id],
                                    [shift]: Math.max(0, v),
                                  },
                                }));
                              }}
                              className="w-full rounded-lg border border-[#EED3D6] px-2 py-1 text-right font-mono-nums focus:outline-none focus:ring-1 focus:ring-[#D95D78]"
                            />
                          </td>
                        ))}
                        <td className="px-3 py-1.5 text-right font-mono-nums font-bold text-[#1F7546] bg-[#DCF5EC]/40">
                          {rowSum}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShiftModalDay(null)}
                className="px-5 py-2 rounded-full bg-white text-[#5A393E] text-sm font-semibold border border-[#EED3D6] cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={applyShiftModal}
                className="px-6 py-2 rounded-full bg-[#D95D78] hover:bg-[#B83E59] text-white text-sm font-semibold cursor-pointer"
              >
                บันทึกยอดรวมลงวันที่ {shiftModalDay}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
