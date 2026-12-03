import React, { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  FileImage,
  FileSpreadsheet,
  FileText,
  Paperclip,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  deleteFileRecord,
  getFileRecord,
  saveFileBlob,
} from '../services/fileStorage';
import { WardDocumentItem } from '../types/ward';

type DocCategory = 'meetings' | 'supervision' | 'knowledge' | 'risk';

interface DocumentModuleProps {
  category: DocCategory;
  items: WardDocumentItem[];
  onAddItem: (item: WardDocumentItem) => void;
  onDeleteItem: (id: string) => void;
  onSyncToSheets: (items: WardDocumentItem[], categoryLabel: string) => void;
  isSheetConnected: boolean;
}

const CATEGORY_META: Record<
  DocCategory,
  {
    title: string;
    subtitle: string;
    accept: string;
    fileHint: string;
    emptyText: string;
  }
> = {
  meetings: {
    title: 'รายงานการประชุมประจำหอผู้ป่วย',
    subtitle: 'บันทึกรายงานการประชุม แนบรูปภาพหรือไฟล์เอกสาร และคลิกเปิดดูได้ทันที',
    accept: 'image/*,.pdf,.doc,.docx,.xls,.xlsx',
    fileHint: 'รองรับรูปภาพ, PDF, Word, Excel',
    emptyText: 'ยังไม่มีรายงานการประชุม กรุณาเพิ่มรายการใหม่ด้านบน',
  },
  supervision: {
    title: 'บันทึกการนิเทศงานทางการพยาบาล',
    subtitle: 'จัดเก็บแผนและผลการนิเทศงาน พร้อมแนบไฟล์และรูปภาพประกอบ',
    accept: 'image/*,.pdf,.doc,.docx,.xls,.xlsx',
    fileHint: 'รองรับรูปภาพ, PDF และเอกสารประกอบการนิเทศ',
    emptyText: 'ยังไม่มีบันทึกการนิเทศงาน กรุณาเพิ่มรายการใหม่ด้านบน',
  },
  knowledge: {
    title: 'คลังความรู้วิชาการกุมารเวชกรรม',
    subtitle: 'แนบไฟล์ PDF หรือรูปภาพความรู้วิชาการ เปิดอ่านเนื้อหาและดาวน์โหลดได้ทันที',
    accept: '.pdf,image/*',
    fileHint: 'รองรับไฟล์ PDF และไฟล์รูปภาพ (JPG, PNG)',
    emptyText: 'ยังไม่มีเอกสารความรู้วิชาการ กรุณาอัปโหลดไฟล์ PDF หรือรูปภาพ',
  },
  risk: {
    title: 'การบริหารจัดการความเสี่ยง (Risk Management)',
    subtitle: 'บันทึกเหตุการณ์ความเสี่ยง ระดับความรุนแรง และแนบไฟล์แบบประเมินความเสี่ยง',
    accept: '.pdf,image/*,.doc,.docx,.xls,.xlsx',
    fileHint: 'รองรับไฟล์แบบประเมินความเสี่ยง PDF, Excel, Word และรูปภาพ',
    emptyText: 'ยังไม่มีรายการประเมินความเสี่ยง กรุณาเพิ่มข้อมูลด้านบน',
  },
};

export const DocumentModule: React.FC<DocumentModuleProps> = ({
  category,
  items,
  onAddItem,
  onDeleteItem,
  onSyncToSheets,
  isSheetConnected,
}) => {
  const meta = CATEGORY_META[category];
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [author, setAuthor] = useState('');
  const [summary, setSummary] = useState('');
  const [riskLevel, setRiskLevel] = useState<'ต่ำ' | 'ปานกลาง' | 'สูง' | 'วิกฤต'>('ต่ำ');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [viewer, setViewer] = useState<{
    item: WardDocumentItem;
    url: string;
    mime: string;
  } | null>(null);
  const [viewerError, setViewerError] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((i) => i.category === category)
      .filter(
        (i) =>
          !q ||
          i.title.toLowerCase().includes(q) ||
          i.summary.toLowerCase().includes(q) ||
          i.author.toLowerCase().includes(q) ||
          (i.fileName || '').toLowerCase().includes(q)
      );
  }, [items, category, search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      let fileId: string | undefined;
      let fileName: string | undefined;
      let fileType: string | undefined;
      let fileSize: number | undefined;

      if (selectedFile) {
        const stored = await saveFileBlob(selectedFile);
        fileId = stored.id;
        fileName = stored.name;
        fileType = stored.type;
        fileSize = stored.size;
      }

      const newItem: WardDocumentItem = {
        id: `doc-${Date.now()}`,
        category,
        title: title.trim(),
        date,
        author: author.trim() || 'ทีมพยาบาลกุมารเวชกรรม',
        summary: summary.trim(),
        riskLevel: category === 'risk' ? riskLevel : undefined,
        fileId,
        fileName,
        fileType,
        fileSize,
        createdAt: new Date().toISOString(),
      };

      onAddItem(newItem);
      setTitle('');
      setSummary('');
      setSelectedFile(null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenPreview = async (item: WardDocumentItem) => {
    setViewerError(null);
    if (!item.fileId) {
      setViewer({ item, url: '', mime: 'text/plain' });
      return;
    }
    const rec = await getFileRecord(item.fileId);
    if (!rec) {
      setViewerError('ไม่พบไฟล์แนบในเครื่องนี้ (อาจถูกล้างแคชของเบราว์เซอร์)');
      return;
    }
    const url = URL.createObjectURL(rec.blob);
    setViewer({ item, url, mime: rec.type || item.fileType || '' });
  };

  const handleDownload = async (item: WardDocumentItem) => {
    if (!item.fileId) return;
    const rec = await getFileRecord(item.fileId);
    if (!rec) {
      setViewerError('ไม่พบไฟล์สำหรับดาวน์โหลด');
      return;
    }
    const url = URL.createObjectURL(rec.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = rec.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleRemove = async (item: WardDocumentItem) => {
    if (item.fileId) {
      await deleteFileRecord(item.fileId).catch(() => {});
    }
    onDeleteItem(item.id);
  };

  const closeViewer = () => {
    if (viewer?.url) {
      URL.revokeObjectURL(viewer.url);
    }
    setViewer(null);
  };

  const formatBytes = (bytes?: number) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-ios rounded-3xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="font-cute text-2xl font-bold text-[#3D2428]">
            {meta.title}
          </h2>
          <p className="text-sm text-[#6E4A50] mt-1">{meta.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => onSyncToSheets(filteredItems, meta.title)}
          className="px-5 py-2.5 rounded-full bg-[#1F7546] hover:bg-[#175B36] text-white text-sm font-semibold inline-flex items-center gap-2 self-start lg:self-auto transition-colors cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4" />
          {isSheetConnected
            ? 'บันทึกรายการลง Google Sheets'
            : 'เชื่อมต่อ Google Sheets'}
        </button>
      </div>

      {viewerError && (
        <div className="rounded-2xl bg-[#FFE4E8] border border-[#F5B7C2] px-4 py-3 text-sm text-[#9B223C]">
          {viewerError}
        </div>
      )}

      {/* Upload / Entry Form */}
      <form
        onSubmit={handleSubmit}
        className="glass-ios rounded-3xl p-5 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-5">
            <label className="block text-xs font-semibold text-[#5A393E] mb-1.5">
              หัวข้อ / ชื่อเอกสาร *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`ระบุหัวข้อ${meta.title}...`}
              className="w-full rounded-full bg-white/90 px-4 py-2.5 text-sm border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-[#5A393E] mb-1.5">
              วันที่
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-full bg-white/90 px-4 py-2.5 text-sm border border-[#F3CCD2] font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-[#5A393E] mb-1.5">
              ผู้บันทึก / ผู้นำเสนอ
            </label>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="เช่น พว. ..."
              className="w-full rounded-full bg-white/90 px-4 py-2.5 text-sm border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
            />
          </div>
        </div>

        {category === 'risk' && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#5A393E] mr-1">
              ระดับความเสี่ยง:
            </span>
            {(['ต่ำ', 'ปานกลาง', 'สูง', 'วิกฤต'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setRiskLevel(lvl)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  riskLevel === lvl
                    ? 'bg-[#D95D78] text-white shadow-sm'
                    : 'bg-white/80 text-[#5A393E] hover:bg-white'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-[#5A393E] mb-1.5">
            สรุปเนื้อหา / หมายเหตุ
          </label>
          <textarea
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="รายละเอียดสำคัญ มติที่ประชุม แนวทางปฏิบัติ หรือข้อเสนอแนะ..."
            className="w-full rounded-2xl bg-white/90 p-3.5 text-sm border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-white/90 hover:bg-white border border-dashed border-[#D95D78] text-sm text-[#B83E59] font-semibold cursor-pointer transition-colors">
            <Upload className="w-4 h-4" />
            <span>
              {selectedFile
                ? `${selectedFile.name} (${formatBytes(selectedFile.size)})`
                : `แนบไฟล์ (${meta.fileHint})`}
            </span>
            <input
              type="file"
              accept={meta.accept}
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-2.5 rounded-full bg-[#D95D78] hover:bg-[#B83E59] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {submitting ? 'กำลังบันทึก...' : 'บันทึกรายการ'}
          </button>
        </div>
      </form>

      {/* Search & List */}
      <div className="glass-ios rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-cute text-lg font-bold text-[#3D2428]">
            รายการทั้งหมด ({filteredItems.length})
          </h3>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#6E4A50] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อเรื่องหรือไฟล์..."
              className="w-full rounded-full bg-white/90 pl-10 pr-4 py-2 text-sm border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
            />
          </div>
        </div>

        {filteredItems.length === 0 ? (
          <div className="rounded-2xl bg-[#FFF9F7]/80 border border-[#F3E2DF] p-10 text-center text-sm text-[#6E4A50]">
            {meta.emptyText}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredItems.map((item) => {
              const isImg = item.fileType?.startsWith('image/');
              const isPdf =
                item.fileType === 'application/pdf' ||
                item.fileName?.toLowerCase().endsWith('.pdf');
              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-[#FFFBF9]/90 border border-[#F3E2DF] p-4 flex flex-col justify-between gap-3 hover:shadow-md transition-shadow"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-cute font-bold text-base text-[#3D2428]">
                        {item.title}
                      </h4>
                      <button
                        type="button"
                        onClick={() => handleRemove(item)}
                        className="p-1.5 rounded-full text-[#9E2E47] hover:bg-[#FFE4E8] shrink-0 cursor-pointer"
                        title="ลบรายการ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="text-xs text-[#6E4A50] flex flex-wrap items-center gap-2">
                      <span className="font-mono-nums">{item.date}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.author}</span>
                      {item.riskLevel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#B83E59]">
                            ระดับความเสี่ยง: {item.riskLevel}
                          </span>
                        </>
                      )}
                    </div>

                    {item.summary && (
                      <p className="text-sm text-[#5A393E] leading-relaxed">
                        {item.summary}
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#F7E0E2] flex flex-wrap items-center justify-between gap-2">
                    {item.fileName ? (
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[#5A393E] min-w-0">
                        {isImg ? (
                          <FileImage className="w-4 h-4 text-[#D95D78] shrink-0" />
                        ) : isPdf ? (
                          <FileText className="w-4 h-4 text-[#B83E59] shrink-0" />
                        ) : (
                          <Paperclip className="w-4 h-4 text-[#4E80E2] shrink-0" />
                        )}
                        <span className="truncate max-w-[180px]">{item.fileName}</span>
                        <span className="text-[#8E6970] shrink-0">
                          {formatBytes(item.fileSize)}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-[#8E6970]">ไม่มีไฟล์แนบ</span>
                    )}

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenPreview(item)}
                        className="px-3.5 py-1.5 rounded-full bg-[#FADCDC] hover:bg-[#F5C5C8] text-[#5A202E] text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        เปิดดู
                      </button>
                      {item.fileId && (
                        <button
                          type="button"
                          onClick={() => handleDownload(item)}
                          className="px-3.5 py-1.5 rounded-full bg-[#E1ECFF] hover:bg-[#CCDEFF] text-[#1E4494] text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          ดาวน์โหลด
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Inline Content / PDF / Image Preview Modal */}
      {viewer && (
        <div
          className="fixed inset-0 z-50 bg-[#3D2428]/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closeViewer}
        >
          <div
            className="glass-ios w-full max-w-4xl rounded-3xl p-5 sm:p-6 max-h-[90vh] flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-cute text-lg font-bold text-[#3D2428]">
                  {viewer.item.title}
                </h3>
                <p className="text-xs text-[#6E4A50]">
                  {viewer.item.date} · {viewer.item.author}
                  {viewer.item.fileName ? ` · ${viewer.item.fileName}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {viewer.item.fileId && (
                  <button
                    type="button"
                    onClick={() => handleDownload(viewer.item)}
                    className="px-4 py-2 rounded-full bg-[#4E80E2] hover:bg-[#3A6ACC] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    ดาวน์โหลดไฟล์
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeViewer}
                  className="w-9 h-9 rounded-full bg-white text-[#3D2428] flex items-center justify-center shadow cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto rounded-2xl bg-white/90 p-3 min-h-[320px]">
              {!viewer.url ? (
                <div className="p-6 text-sm text-[#3D2428] whitespace-pre-wrap leading-relaxed">
                  {viewer.item.summary || 'ไม่มีรายละเอียดเพิ่มเติม'}
                </div>
              ) : viewer.mime.startsWith('image/') ? (
                <img
                  src={viewer.url}
                  alt={viewer.item.fileName || viewer.item.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[70vh] mx-auto rounded-xl object-contain"
                />
              ) : viewer.mime === 'application/pdf' ||
                viewer.item.fileName?.toLowerCase().endsWith('.pdf') ? (
                <iframe
                  src={viewer.url}
                  title={viewer.item.title}
                  className="w-full h-[68vh] rounded-xl border-0"
                />
              ) : (
                <div className="p-8 text-center space-y-3">
                  <FileText className="w-12 h-12 text-[#D95D78] mx-auto" />
                  <p className="text-sm text-[#3D2428] font-medium">
                    ไฟล์ {viewer.item.fileName} พร้อมสำหรับการดาวน์โหลดเพื่อเปิดใช้งานในโปรแกรมที่รองรับ
                  </p>
                  <button
                    type="button"
                    onClick={() => handleDownload(viewer.item)}
                    className="px-5 py-2.5 rounded-full bg-[#D95D78] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    ดาวน์โหลดไฟล์นี้
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
