import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Download,
  FileSpreadsheet,
  Plus,
  Trash2,
} from 'lucide-react';
import { THAI_MONTHS_SHORT } from '../data/wardCatalog';
import { IndicatorRow } from '../types/ward';

interface IndicatorsModuleProps {
  rows: IndicatorRow[];
  year: string;
  onChangeYear: (year: string) => void;
  onChangeRows: (rows: IndicatorRow[]) => void;
  onSyncToSheets: (rows: IndicatorRow[], year: string) => void;
  isSheetConnected: boolean;
}

export const IndicatorsModule: React.FC<IndicatorsModuleProps> = ({
  rows,
  year,
  onChangeYear,
  onChangeRows,
  onSyncToSheets,
  isSheetConnected,
}) => {
  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState('%');
  const [newTarget, setNewTarget] = useState('≥ 90%');

  const updateCell = (rowId: string, monthKey: string, val: string) => {
    onChangeRows(
      rows.map((r) =>
        r.id === rowId ? { ...r, months: { ...r.months, [monthKey]: val } } : r
      )
    );
  };

  const updateField = (
    rowId: string,
    field: 'name' | 'target' | 'unit',
    val: string
  ) => {
    onChangeRows(
      rows.map((r) => (r.id === rowId ? { ...r, [field]: val } : r))
    );
  };

  const handleAddRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const nextIdx = rows.length + 1;
    const newRow: IndicatorRow = {
      id: `ind-${Date.now()}`,
      code: `KPI-${String(nextIdx).padStart(2, '0')}`,
      name: newName.trim(),
      unit: newUnit.trim() || '%',
      target: newTarget.trim() || '-',
      months: THAI_MONTHS_SHORT.reduce(
        (acc, m) => ({ ...acc, [m.key]: '' }),
        {} as Record<string, string>
      ),
    };
    onChangeRows([...rows, newRow]);
    setNewName('');
  };

  const handleDeleteRow = (rowId: string) => {
    onChangeRows(rows.filter((r) => r.id !== rowId));
  };

  const calcRowStats = (row: IndicatorRow) => {
    const nums = THAI_MONTHS_SHORT.map((m) => parseFloat(row.months[m.key] || '')).filter(
      (n) => !Number.isNaN(n)
    );
    if (nums.length === 0) return { sum: '-', avg: '-' };
    const sum = nums.reduce((a, b) => a + b, 0);
    const avg = sum / nums.length;
    return {
      sum: Number.isInteger(sum) ? String(sum) : sum.toFixed(2),
      avg: avg.toFixed(2),
    };
  };

  const handleExportExcel = () => {
    const headers = [
      'รหัส',
      'ชื่อตัวชี้วัด',
      'หน่วย',
      'เป้าหมาย',
      ...THAI_MONTHS_SHORT.map((m) => m.label),
      'ผลรวม',
      'ค่าเฉลี่ย',
    ];
    const data = rows.map((r) => {
      const stats = calcRowStats(r);
      return [
        r.code,
        r.name,
        r.unit,
        r.target,
        ...THAI_MONTHS_SHORT.map((m) => r.months[m.key] || ''),
        stats.sum,
        stats.avg,
      ];
    });
    const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `ตัวชี้วัด_${year}`);
    XLSX.writeFile(wb, `รายงานตัวชี้วัด_กุมารเวชกรรม_${year}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <div className="glass-ios rounded-3xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="font-cute text-2xl font-bold text-[#3D2428]">
            รายงานตัวชี้วัดคุณภาพหอผู้ป่วยกุมารเวชกรรม
          </h2>
          <p className="text-sm text-[#6E4A50] mt-1">
            กรอกข้อมูลตัวชี้วัดรายเดือน ระบบคำนวณผลรวมและค่าเฉลี่ยอัตโนมัติ พร้อมส่งออก Excel และบันทึก Google Sheets
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="text-xs font-semibold text-[#5A393E]">ปี พ.ศ.</label>
          <select
            value={year}
            onChange={(e) => onChangeYear(e.target.value)}
            className="rounded-full bg-white/90 px-4 py-2 text-sm font-semibold border border-[#F3CCD2] font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
          >
            <option value="2568">2568</option>
            <option value="2569">2569</option>
            <option value="2570">2570</option>
          </select>

          <button
            type="button"
            onClick={handleExportExcel}
            className="px-4 py-2.5 rounded-full bg-white/90 hover:bg-white text-[#3D2428] border border-[#EED3D6] text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#D95D78]" />
            ส่งออก Excel
          </button>

          <button
            type="button"
            onClick={() => onSyncToSheets(rows, year)}
            className="px-5 py-2.5 rounded-full bg-[#1F7546] hover:bg-[#175B36] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {isSheetConnected ? 'บันทึกลง Google Sheets' : 'เชื่อมต่อ Google Sheets'}
          </button>
        </div>
      </div>

      {/* Add new indicator form */}
      <form
        onSubmit={handleAddRow}
        className="glass-ios rounded-3xl p-4 sm:p-5 flex flex-col md:flex-row items-stretch md:items-center gap-3"
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="เพิ่มชื่อตัวชี้วัดใหม่..."
          className="flex-1 rounded-full bg-white/90 px-4 py-2.5 text-sm border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
        />
        <input
          type="text"
          value={newUnit}
          onChange={(e) => setNewUnit(e.target.value)}
          placeholder="หน่วย (เช่น %)"
          className="w-full md:w-36 rounded-full bg-white/90 px-4 py-2.5 text-sm border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
        />
        <input
          type="text"
          value={newTarget}
          onChange={(e) => setNewTarget(e.target.value)}
          placeholder="เป้าหมาย"
          className="w-full md:w-32 rounded-full bg-white/90 px-4 py-2.5 text-sm border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
        />
        <button
          type="submit"
          className="px-5 py-2.5 rounded-full bg-[#D95D78] hover:bg-[#B83E59] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          เพิ่มตัวชี้วัด
        </button>
      </form>

      {/* Indicators Table */}
      <div className="glass-ios rounded-3xl overflow-hidden">
        <div className="overflow-x-auto excel-scroll">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-[#FADCDC]/90 text-[#3D2428] border-b border-white">
                <th className="sticky left-0 z-10 bg-[#FADCDC] px-3 py-3 text-left font-semibold min-w-[76px] border-r border-white">
                  รหัส
                </th>
                <th className="px-3 py-3 text-left font-semibold min-w-[260px] border-r border-white">
                  ตัวชี้วัดคุณภาพ
                </th>
                <th className="px-2.5 py-3 text-center font-semibold min-w-[90px] border-r border-white">
                  เป้าหมาย
                </th>
                {THAI_MONTHS_SHORT.map((m) => (
                  <th
                    key={m.key}
                    className="px-2 py-3 text-center font-semibold min-w-[68px] border-r border-white"
                  >
                    {m.label}
                  </th>
                ))}
                <th className="px-3 py-3 text-center font-semibold min-w-[76px] bg-[#DCF5EC]/80 border-r border-white">
                  รวม
                </th>
                <th className="px-3 py-3 text-center font-semibold min-w-[78px] bg-[#E1ECFF]/80 border-r border-white">
                  เฉลี่ย
                </th>
                <th className="px-2 py-3 text-center font-semibold w-12">ลบ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/80">
              {rows.map((row) => {
                const stats = calcRowStats(row);
                return (
                  <tr key={row.id} className="hover:bg-white/60 transition-colors">
                    <td className="sticky left-0 z-10 bg-white/90 px-3 py-2 font-mono-nums font-semibold text-[#B83E59] border-r border-white">
                      {row.code}
                    </td>
                    <td className="px-2 py-1.5 border-r border-white">
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) => updateField(row.id, 'name', e.target.value)}
                        className="w-full bg-transparent px-2 py-1 rounded-lg focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#D95D78] text-[#3D2428]"
                      />
                      <div className="px-2 text-xs text-[#6E4A50]">
                        หน่วย: {row.unit}
                      </div>
                    </td>
                    <td className="px-1.5 py-1.5 border-r border-white">
                      <input
                        type="text"
                        value={row.target}
                        onChange={(e) => updateField(row.id, 'target', e.target.value)}
                        className="w-full text-center font-mono-nums bg-white/60 rounded-lg px-2 py-1 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#D95D78]"
                      />
                    </td>
                    {THAI_MONTHS_SHORT.map((m) => (
                      <td key={m.key} className="px-1 py-1.5 border-r border-white">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={row.months[m.key] || ''}
                          onChange={(e) => updateCell(row.id, m.key, e.target.value)}
                          placeholder="-"
                          className="w-full text-right font-mono-nums bg-white/65 rounded-lg px-2 py-1.5 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
                        />
                      </td>
                    ))}
                    <td className="px-2.5 py-2 text-right font-mono-nums font-semibold text-[#165B44] bg-[#DCF5EC]/45 border-r border-white">
                      {stats.sum}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono-nums font-semibold text-[#1E4494] bg-[#E1ECFF]/45 border-r border-white">
                      {stats.avg}
                    </td>
                    <td className="px-2 py-2 text-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteRow(row.id)}
                        className="p-1.5 rounded-full text-[#9E2E47] hover:bg-[#FFE4E8] transition-colors cursor-pointer"
                        title="ลบแถว"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
