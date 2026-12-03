import React, { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  FileSpreadsheet,
  ImagePlus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {
  RATING_LEVELS,
  SATISFACTION_QUESTIONS,
} from '../data/wardCatalog';
import {
  SatisfactionAttachment,
  SatisfactionEntry,
} from '../types/ward';

interface SatisfactionModuleProps {
  entries: SatisfactionEntry[];
  onAddEntry: (entry: SatisfactionEntry) => void;
  onDeleteEntry: (id: string) => void;
  onSyncToSheets: (entries: SatisfactionEntry[]) => void;
  isSheetConnected: boolean;
}

export const SatisfactionModule: React.FC<SatisfactionModuleProps> = ({
  entries,
  onAddEntry,
  onDeleteEntry,
  onSyncToSheets,
  isSheetConnected,
}) => {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [evaluatorName, setEvaluatorName] = useState('');
  const [scores, setScores] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    SATISFACTION_QUESTIONS.forEach((q) => {
      initial[q.id] = 5;
    });
    return initial;
  });
  const [suggestion, setSuggestion] = useState('');
  const [attachments, setAttachments] = useState<SatisfactionAttachment[]>([]);
  const [chartMonth, setChartMonth] = useState(todayStr.slice(0, 7));
  const [hoveredQ, setHoveredQ] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formattedThaiDate = useMemo(() => {
    if (!selectedDate) return '';
    const d = new Date(`${selectedDate}T00:00:00`);
    return d.toLocaleDateString('th-TH', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }, [selectedDate]);

  const currentTotal = useMemo(
    () =>
      SATISFACTION_QUESTIONS.reduce(
        (sum, q) => sum + (scores[q.id] || 0),
        0
      ),
    [scores]
  );

  const currentAverage = (currentTotal / SATISFACTION_QUESTIONS.length).toFixed(2);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setAttachments((prev) => [
            ...prev,
            {
              id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              name: file.name,
              dataUrl: reader.result as string,
            },
          ]);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newEntry: SatisfactionEntry = {
      id: `sat-${Date.now()}`,
      date: selectedDate || todayStr,
      evaluatorName: evaluatorName.trim() || 'ผู้รับบริการ / ญาติผู้ป่วย',
      scores: { ...scores },
      suggestion: suggestion.trim(),
      attachments: [...attachments],
      createdAt: new Date().toISOString(),
    };
    onAddEntry(newEntry);
    setChartMonth(newEntry.date.slice(0, 7));
    setSuggestion('');
    setEvaluatorName('');
    setAttachments([]);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  // Monthly aggregation for bar chart
  const monthlyStats = useMemo(() => {
    const monthEntries = entries.filter((e) => e.date.startsWith(chartMonth));
    const count = monthEntries.length;
    const perQuestion = SATISFACTION_QUESTIONS.map((q) => {
      if (count === 0) {
        return { id: q.id, label: q.label, avg: 0, total: 0 };
      }
      const total = monthEntries.reduce((acc, item) => acc + (item.scores[q.id] || 0), 0);
      return {
        id: q.id,
        label: q.label,
        avg: Number((total / count).toFixed(2)),
        total,
      };
    });
    const overallAvg =
      count === 0
        ? 0
        : Number(
            (
              perQuestion.reduce((acc, q) => acc + q.avg, 0) /
              SATISFACTION_QUESTIONS.length
            ).toFixed(2)
          );
    const overallTotal = perQuestion.reduce((acc, q) => acc + q.total, 0);
    return { count, perQuestion, overallAvg, overallTotal, monthEntries };
  }, [entries, chartMonth]);

  return (
    <div className="space-y-6">
      {/* Header Summary Card */}
      <div className="glass-ios rounded-3xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="font-cute text-2xl font-bold text-[#3D2428]">
            ระบบประเมินความพึงพอใจผู้รับบริการ
          </h2>
          <p className="text-sm text-[#6E4A50] mt-1">
            ประเมินคะแนนระดับ 1–5 ทั้ง 16 หัวข้อ พร้อมกราฟแท่งเปรียบเทียบผลคะแนนประจำเดือน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onSyncToSheets(entries)}
            className="px-5 py-2.5 rounded-full bg-[#1F7546] hover:bg-[#175B36] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {isSheetConnected
              ? 'บันทึกลง Google Sheets'
              : 'เชื่อมต่อ & บันทึกลง Google Sheets'}
          </button>
        </div>
      </div>

      {/* Main Split: Survey Form + Monthly Bar Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Form Column */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-7 glass-ios rounded-3xl p-5 sm:p-7 space-y-6"
        >
          {/* Real-time Date Selector + Evaluator */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-[#F3E4E6]">
            <div>
              <label className="block text-sm font-semibold text-[#3D2428] mb-1.5">
                วันที่ประเมิน (ปฏิทิน Real-time)
              </label>
              <div className="relative flex items-center gap-2">
                <div className="relative flex-1">
                  <Calendar className="w-4 h-4 text-[#D95D78] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full rounded-full bg-white/90 pl-10 pr-4 py-2.5 text-sm border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78] font-mono-nums"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDate(new Date().toISOString().slice(0, 10))}
                  className="px-3.5 py-2.5 rounded-full bg-[#FADCDC] hover:bg-[#F7C6C8] text-[#6E2A3A] text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer"
                >
                  วันนี้
                </button>
              </div>
              <p className="text-xs text-[#6E4A50] mt-1.5">{formattedThaiDate}</p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#3D2428] mb-1.5">
                ผู้ประเมิน / ญาติผู้ป่วย (ไม่บังคับ)
              </label>
              <input
                type="text"
                value={evaluatorName}
                onChange={(e) => setEvaluatorName(e.target.value)}
                placeholder="เช่น ผู้ปกครองน้อง..."
                className="w-full rounded-full bg-white/90 px-4 py-2.5 text-sm border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
              />
              <div className="text-xs text-[#6E4A50] mt-1.5 flex items-center gap-2">
                <span>คะแนนรวมแบบฟอร์มนี้:</span>
                <span className="font-mono-nums font-bold text-[#B83E59]">
                  {currentTotal} / 80 (เฉลี่ย {currentAverage})
                </span>
              </div>
            </div>
          </div>

          {/* Legend for 1-5 pastel circles */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#5A393E]">
            <span className="font-semibold">ระดับคะแนน:</span>
            {RATING_LEVELS.map((lvl) => (
              <span key={lvl.value} className="inline-flex items-center gap-1.5">
                <span
                  className={`w-6 h-6 rounded-full ${lvl.bg} ${lvl.text} font-bold inline-flex items-center justify-center border border-white`}
                >
                  {lvl.value}
                </span>
                <span>{lvl.label}</span>
              </span>
            ))}
          </div>

          {/* 16 Questions */}
          <div className="divide-y divide-[#F3E4E6]">
            {SATISFACTION_QUESTIONS.map((q) => {
              const selected = scores[q.id] || 0;
              return (
                <div
                  key={q.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <p className="text-sm font-medium text-[#3D2428] leading-snug sm:pr-4">
                    {q.label}
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    {RATING_LEVELS.map((lvl) => {
                      const active = selected === lvl.value;
                      return (
                        <button
                          key={lvl.value}
                          type="button"
                          onClick={() =>
                            setScores((prev) => ({ ...prev, [q.id]: lvl.value }))
                          }
                          aria-label={`${q.label} คะแนน ${lvl.value} (${lvl.label})`}
                          title={`${lvl.value} - ${lvl.label}`}
                          className={`w-10 h-10 rounded-full font-mono-nums text-sm font-bold transition-all cursor-pointer flex items-center justify-center border-2 ${
                            active
                              ? `${lvl.activeBg} text-white border-white shadow-md scale-105`
                              : `${lvl.bg} ${lvl.text} border-white/80 hover:scale-105`
                          }`}
                        >
                          {lvl.value}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Suggestions + Image Upload */}
          <div className="pt-4 border-t border-[#F3E4E6] space-y-4">
            <div>
              <label className="block text-sm font-semibold text-[#3D2428] mb-2">
                หัวข้อเสนอแนะ (พิมพ์ข้อความเพิ่มเติมได้ไม่จำกัด)
              </label>
              <textarea
                rows={4}
                value={suggestion}
                onChange={(e) => setSuggestion(e.target.value)}
                placeholder="เขียนข้อเสนอแนะ ความประทับใจ หรือสิ่งที่ต้องการให้หอผู้ป่วยพัฒนาเพิ่มเติม..."
                className="w-full rounded-2xl bg-white/90 p-4 text-sm border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78] leading-relaxed"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-sm font-semibold text-[#3D2428]">
                  แนบไฟล์รูปภาพประกอบข้อเสนอแนะ
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-full bg-white/90 hover:bg-white text-[#B83E59] border border-[#F3CCD2] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  เพิ่มไฟล์รูปภาพ
                </button>
              </div>

              {attachments.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="relative rounded-2xl overflow-hidden bg-white border border-white shadow-sm group"
                    >
                      <img
                        src={att.dataUrl}
                        alt={att.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-24 object-cover cursor-pointer"
                        onClick={() => setPreviewImg(att.dataUrl)}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) =>
                            prev.filter((item) => item.id !== att.id)
                          )
                        }
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-[#3D2428]/70 text-white flex items-center justify-center hover:bg-[#B83E59] cursor-pointer"
                        aria-label="ลบรูป"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {savedNotice ? (
              <div className="text-sm font-semibold text-[#1F7546] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                บันทึกผลประเมินและอัปเดตกราฟประจำเดือนแล้ว
              </div>
            ) : (
              <span className="text-xs text-[#6E4A50]">
                รวมคะแนน {currentTotal} คะแนน จากเต็ม 80 คะแนน
              </span>
            )}
            <button
              type="submit"
              className="px-7 py-3 rounded-full bg-[#D95D78] hover:bg-[#B83E59] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-md transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              บันทึกแบบประเมิน
            </button>
          </div>
        </form>

        {/* Monthly Analytics & Bar Chart Column */}
        <div className="xl:col-span-5 space-y-6">
          <div className="glass-ios rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-2xl bg-[#FFE1EB] text-[#C8446C] flex items-center justify-center">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-cute text-lg font-bold text-[#3D2428]">
                    กราฟแท่งเปรียบเทียบรายเดือน
                  </h3>
                  <p className="text-xs text-[#6E4A50]">
                    จำแนกคะแนนเฉลี่ยหัวข้อ 1.1 – 1.16
                  </p>
                </div>
              </div>
              <input
                type="month"
                value={chartMonth}
                onChange={(e) => setChartMonth(e.target.value)}
                className="rounded-full bg-white/90 px-3.5 py-1.5 text-xs font-semibold border border-[#F3CCD2] font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
              />
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-3 gap-3 mb-5">
              <div className="rounded-2xl bg-[#FFF8F6]/85 border border-[#F3E2DF] p-3 text-center">
                <div className="text-xs text-[#6E4A50]">จำนวนผู้ประเมิน</div>
                <div className="font-mono-nums text-xl font-bold text-[#3D2428] mt-0.5">
                  {monthlyStats.count}
                </div>
              </div>
              <div className="rounded-2xl bg-[#FFF8F6]/85 border border-[#F3E2DF] p-3 text-center">
                <div className="text-xs text-[#6E4A50]">คะแนนรวมเดือนนี้</div>
                <div className="font-mono-nums text-xl font-bold text-[#B83E59] mt-0.5">
                  {monthlyStats.overallTotal}
                </div>
              </div>
              <div className="rounded-2xl bg-[#FFF8F6]/85 border border-[#F3E2DF] p-3 text-center">
                <div className="text-xs text-[#6E4A50]">ค่าเฉลี่ยรวม (เต็ม 5)</div>
                <div className="font-mono-nums text-xl font-bold text-[#1F7546] mt-0.5">
                  {monthlyStats.overallAvg.toFixed(2)}
                </div>
              </div>
            </div>

            {/* Interactive Bar Chart */}
            {monthlyStats.count === 0 ? (
              <div className="rounded-2xl bg-[#FFF8F6]/80 border border-[#F3E2DF] p-8 text-center text-sm text-[#6E4A50]">
                ยังไม่มีข้อมูลการประเมินในเดือน {chartMonth}
              </div>
            ) : (
              <div className="space-y-2.5">
                {monthlyStats.perQuestion.map((item) => {
                  const pct = Math.min(100, Math.round((item.avg / 5) * 100));
                  const isHovered = hoveredQ === item.id;
                  return (
                    <div
                      key={item.id}
                      onMouseEnter={() => setHoveredQ(item.id)}
                      onMouseLeave={() => setHoveredQ(null)}
                      className="rounded-xl p-1.5 transition-colors hover:bg-white/60"
                    >
                      <div className="flex items-center justify-between text-xs mb-1 gap-2">
                        <span className="font-medium text-[#3D2428] truncate">
                          {item.label}
                        </span>
                        <span className="font-mono-nums font-bold text-[#B83E59] shrink-0">
                          {item.avg.toFixed(2)} / 5 (รวม {item.total})
                        </span>
                      </div>
                      <div className="h-3.5 w-full rounded-full bg-white/80 overflow-hidden p-0.5 border border-white">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isHovered
                              ? 'bg-gradient-to-r from-[#D95D78] to-[#EE8C5B]'
                              : 'bg-gradient-to-r from-[#F29CB0] to-[#D95D78]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Submissions */}
          <div className="glass-ios rounded-3xl p-5 sm:p-6">
            <h3 className="font-cute text-lg font-bold text-[#3D2428] mb-3">
              ประวัติการประเมิน ({monthlyStats.monthEntries.length} รายการในเดือนนี้)
            </h3>
            {monthlyStats.monthEntries.length === 0 ? (
              <p className="text-sm text-[#6E4A50]">ยังไม่มีรายการในเดือนที่เลือก</p>
            ) : (
              <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                {monthlyStats.monthEntries.map((entry) => {
                  const sum = SATISFACTION_QUESTIONS.reduce(
                    (acc, q) => acc + (entry.scores[q.id] || 0),
                    0
                  );
                  const avg = (sum / SATISFACTION_QUESTIONS.length).toFixed(2);
                  return (
                    <div
                      key={entry.id}
                      className="rounded-2xl bg-[#FFFBF9]/90 border border-[#F3E2DF] p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold text-[#3D2428]">
                            {entry.evaluatorName}
                          </div>
                          <div className="text-xs text-[#6E4A50] font-mono-nums">
                            {entry.date} · รวม {sum}/80 · เฉลี่ย {avg}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          className="p-1.5 rounded-full text-[#9E2E47] hover:bg-[#FFE4E8] transition-colors cursor-pointer"
                          title="ลบรายการ"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      {entry.suggestion && (
                        <p className="text-xs text-[#5A393E] bg-[#FFF8F7] rounded-xl p-2.5 leading-relaxed">
                          “{entry.suggestion}”
                        </p>
                      )}
                      {entry.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {entry.attachments.map((att) => (
                            <img
                              key={att.id}
                              src={att.dataUrl}
                              alt={att.name}
                              referrerPolicy="no-referrer"
                              onClick={() => setPreviewImg(att.dataUrl)}
                              className="w-14 h-14 rounded-xl object-cover border border-white shadow-sm cursor-pointer hover:scale-105 transition-transform"
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Image Preview Modal */}
      {previewImg && (
        <div
          className="fixed inset-0 z-50 bg-[#3D2428]/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewImg(null)}
        >
          <div className="relative max-w-3xl max-h-[85vh]">
            <img
              src={previewImg}
              alt="ภาพประกอบข้อเสนอแนะ"
              referrerPolicy="no-referrer"
              className="max-h-[85vh] rounded-3xl shadow-2xl border-4 border-white"
            />
            <button
              type="button"
              onClick={() => setPreviewImg(null)}
              className="absolute -top-3 -right-3 w-9 h-9 rounded-full bg-white text-[#3D2428] shadow-lg flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
