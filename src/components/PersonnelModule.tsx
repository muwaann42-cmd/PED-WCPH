import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  BadgeCheck,
  Cake,
  CalendarClock,
  Camera,
  Download,
  Edit3,
  FileSpreadsheet,
  Phone,
  Plus,
  Search,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { PersonnelRecord } from '../types/ward';

interface PersonnelModuleProps {
  records: PersonnelRecord[];
  onChangeRecords: (next: PersonnelRecord[]) => void;
  onSyncToSheets: (records: PersonnelRecord[]) => void;
  isSheetConnected: boolean;
}

export const INITIAL_PERSONNEL: PersonnelRecord[] = [
  {
    id: 'per-1',
    fullName: 'พว. สุภาวดี ใจดี',
    nickname: 'พี่ติ๊ก',
    role: 'หัวหน้าหอผู้ป่วยกุมารเวชกรรม',
    birthDate: '1984-05-14',
    phone: '081-234-5678',
    licenseNumber: '4811054321',
    licenseRenewalDate: '2028-05-14',
  },
  {
    id: 'per-2',
    fullName: 'พว. กนกวรรณ รักษ์เด็ก',
    nickname: 'นก',
    role: 'พยาบาลวิชาชีพชำนาญการ',
    birthDate: '1991-09-22',
    phone: '089-456-7890',
    licenseNumber: '5511098765',
    licenseRenewalDate: '2026-12-18',
  },
  {
    id: 'per-3',
    fullName: 'พว. ปิยะนุช แสนสุข',
    nickname: 'นุช',
    role: 'พยาบาลวิชาชีพปฏิบัติการ',
    birthDate: '1996-02-08',
    phone: '092-345-6789',
    licenseNumber: '6111023456',
    licenseRenewalDate: '2029-02-08',
  },
  {
    id: 'per-4',
    fullName: 'น.ส. มะลิวัลย์ ดูแลดี',
    nickname: 'มะลิ',
    role: 'ผู้ช่วยพยาบาล',
    birthDate: '1993-11-30',
    phone: '086-789-0123',
    licenseNumber: '-',
    licenseRenewalDate: '',
  },
];

// Resize uploaded portrait gently so localStorage stays fast and reliable
function compressPortrait(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 420;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ได้'));
    reader.readAsDataURL(file);
  });
}

function formatThaiDate(dateStr: string): string {
  if (!dateStr) return '-';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function getRenewalStatus(dateStr: string): {
  kind: 'none' | 'ok' | 'soon' | 'expired';
  text: string;
} {
  if (!dateStr) return { kind: 'none', text: 'ไม่มีข้อมูลวันต่ออายุ' };
  const target = new Date(`${dateStr}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays < 0) {
    return { kind: 'expired', text: `เลยกำหนด ${Math.abs(diffDays)} วัน` };
  }
  if (diffDays <= 30) {
    return { kind: 'soon', text: `ใกล้ครบกำหนดใน ${diffDays} วัน` };
  }
  return { kind: 'ok', text: `ปกติ (อีก ${diffDays} วัน)` };
}

const EMPTY_FORM: Omit<PersonnelRecord, 'id'> = {
  photoDataUrl: undefined,
  fullName: '',
  nickname: '',
  role: 'พยาบาลวิชาชีพ',
  birthDate: '',
  phone: '',
  licenseNumber: '',
  licenseRenewalDate: '',
};

export const PersonnelModule: React.FC<PersonnelModuleProps> = ({
  records,
  onChangeRecords,
  onSyncToSheets,
  isSheetConnected,
}) => {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<PersonnelRecord, 'id'>>(EMPTY_FORM);

  const uniqueRoles = useMemo(() => {
    const roles = Array.from(
      new Set(records.map((r) => r.role.trim()).filter(Boolean))
    );
    return roles;
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      const matchesRole = roleFilter === 'all' || r.role.trim() === roleFilter;
      if (!matchesRole) return false;
      if (!q) return true;
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.nickname.toLowerCase().includes(q) ||
        r.role.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.licenseNumber.toLowerCase().includes(q)
      );
    });
  }, [records, search, roleFilter]);

  const renewalAlertCount = useMemo(
    () =>
      records.filter((r) => {
        const st = getRenewalStatus(r.licenseRenewalDate);
        return st.kind === 'soon' || st.kind === 'expired';
      }).length,
    [records]
  );

  const openAddModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (rec: PersonnelRecord) => {
    setEditingId(rec.id);
    setForm({
      photoDataUrl: rec.photoDataUrl,
      fullName: rec.fullName,
      nickname: rec.nickname,
      role: rec.role,
      birthDate: rec.birthDate,
      phone: rec.phone,
      licenseNumber: rec.licenseNumber,
      licenseRenewalDate: rec.licenseRenewalDate,
    });
    setModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) return;

    if (editingId) {
      onChangeRecords(
        records.map((r) =>
          r.id === editingId
            ? {
                ...r,
                ...form,
                fullName: form.fullName.trim(),
                nickname: form.nickname.trim(),
                role: form.role.trim(),
                phone: form.phone.trim(),
                licenseNumber: form.licenseNumber.trim(),
              }
            : r
        )
      );
    } else {
      const newRec: PersonnelRecord = {
        id: `per-${Date.now()}`,
        ...form,
        fullName: form.fullName.trim(),
        nickname: form.nickname.trim(),
        role: form.role.trim() || 'พยาบาลวิชาชีพ',
        phone: form.phone.trim(),
        licenseNumber: form.licenseNumber.trim(),
      };
      onChangeRecords([...records, newRec]);
    }
    setModalOpen(false);
  };

  // Instant inline photo change directly from any staff card
  const handleQuickPhotoChange = async (
    staffId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressPortrait(file);
    onChangeRecords(
      records.map((r) =>
        r.id === staffId ? { ...r, photoDataUrl: compressed } : r
      )
    );
    e.target.value = '';
  };

  const handleModalPhotoChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressPortrait(file);
    setForm((prev) => ({ ...prev, photoDataUrl: compressed }));
    e.target.value = '';
  };

  const handleDelete = (id: string) => {
    onChangeRecords(records.filter((r) => r.id !== id));
  };

  const handleExportExcel = () => {
    const headers = [
      'ลำดับ',
      'ชื่อ-สกุล',
      'ชื่อเล่น',
      'ตำแหน่ง',
      'วันเกิด',
      'เบอร์โทร',
      'เลขใบประกอบวิชาชีพ',
      'วันต่ออายุใบประกอบวิชาชีพ',
    ];
    const rows = records.map((r, idx) => [
      idx + 1,
      r.fullName,
      r.nickname,
      r.role,
      r.birthDate || '-',
      r.phone || '-',
      r.licenseNumber || '-',
      r.licenseRenewalDate || '-',
    ]);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws['!cols'] = [
      { wch: 6 },
      { wch: 26 },
      { wch: 12 },
      { wch: 24 },
      { wch: 14 },
      { wch: 15 },
      { wch: 20 },
      { wch: 22 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'ทำเนียบบุคลากร');
    XLSX.writeFile(wb, 'ทำเนียบบุคลากร_หอผู้ป่วยกุมารเวชกรรม.xlsx');
  };

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="glass-ios rounded-3xl p-5 sm:p-6 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h2 className="font-cute text-2xl font-bold text-[#3D2428]">
            ทำเนียบบุคลากรหอผู้ป่วยกุมารเวชกรรม
          </h2>
          <p className="text-sm text-[#6E4A50] mt-1">
            จัดเก็บข้อมูลบุคลากร เปลี่ยนรูปถ่ายได้ตลอดเวลา พร้อมแจ้งเตือนวันต่ออายุใบประกอบวิชาชีพ ({records.length} คน
            {renewalAlertCount > 0
              ? ` · ใกล้ครบกำหนดต่ออายุ ${renewalAlertCount} คน`
              : ''}
            )
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openAddModal}
            className="px-5 py-2.5 rounded-full bg-[#D95D78] hover:bg-[#B83E59] text-white text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            เพิ่มบุคลากร
          </button>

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
            onClick={() => onSyncToSheets(records)}
            className="px-5 py-2.5 rounded-full bg-[#1F7546] hover:bg-[#175B36] text-white text-sm font-semibold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            {isSheetConnected
              ? 'บันทึกลง Google Sheets'
              : 'เชื่อมต่อ Google Sheets'}
          </button>
        </div>
      </div>

      {/* Search & Role Filter Bar */}
      <div className="glass-ios rounded-3xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#D95D78] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อ-สกุล ชื่อเล่น ตำแหน่งงาน เบอร์โทร หรือเลขใบประกอบฯ..."
              className="w-full rounded-full bg-white/95 pl-11 pr-10 py-2.5 text-sm border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="ล้างคำค้นหา"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#FADCDC] hover:bg-[#F5C5C8] text-[#6E2A3A] flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="text-sm font-semibold text-[#3D2428] font-mono-nums shrink-0">
            พบ {filteredRecords.length} จาก {records.length} คน
          </div>
        </div>

        {/* Interactive Role Filter Tabs */}
        {uniqueRoles.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-xs font-semibold text-[#6E4A50] mr-1">
              ตำแหน่งงาน:
            </span>
            <button
              type="button"
              onClick={() => setRoleFilter('all')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                roleFilter === 'all'
                  ? 'bg-[#D95D78] text-white shadow-sm'
                  : 'bg-white/75 text-[#5A393E] hover:bg-white'
              }`}
            >
              ทั้งหมด
            </button>
            {uniqueRoles.map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => setRoleFilter(role)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  roleFilter === role
                    ? 'bg-[#D95D78] text-white shadow-sm'
                    : 'bg-white/75 text-[#5A393E] hover:bg-white'
                }`}
              >
                {role}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Personnel Cards Grid */}
      {filteredRecords.length === 0 ? (
        <div className="glass-ios rounded-3xl p-10 text-center space-y-3">
          <UserRound className="w-10 h-10 text-[#D95D78] mx-auto" />
          <p className="text-sm text-[#6E4A50]">
            ไม่พบข้อมูลบุคลากรที่ตรงกับคำค้นหาหรือตำแหน่งที่เลือก
          </p>
          {(search || roleFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setRoleFilter('all');
              }}
              className="px-4 py-2 rounded-full bg-white hover:bg-[#FFF5F6] text-[#B83E59] border border-[#F3CCD2] text-xs font-semibold cursor-pointer"
            >
              ล้างตัวกรองทั้งหมด
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredRecords.map((person) => {
            const renewal = getRenewalStatus(person.licenseRenewalDate);
            return (
              <div
                key={person.id}
                className="glass-ios rounded-3xl p-5 flex flex-col justify-between gap-4"
              >
                {/* Top Row: Editable Photo + Name + Nickname + Actions */}
                <div className="flex items-start gap-4">
                  <div className="relative shrink-0">
                    <div className="w-20 h-20 rounded-2xl bg-[#FADCDC] border-2 border-white shadow-md overflow-hidden flex items-center justify-center">
                      {person.photoDataUrl ? (
                        <img
                          src={person.photoDataUrl}
                          alt={person.fullName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <UserRound className="w-9 h-9 text-[#B83E59]" />
                      )}
                    </div>

                    {/* Change photo anytime directly on the card */}
                    <label
                      title="เปลี่ยนรูปโปรไฟล์"
                      className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-white hover:bg-[#FFF2F4] border border-[#F3CCD2] text-[#B83E59] flex items-center justify-center shadow cursor-pointer transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleQuickPhotoChange(person.id, e)}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-cute font-bold text-lg text-[#3D2428] truncate">
                          {person.fullName}
                        </h3>
                        <div className="text-xs text-[#6E4A50] flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span>ชื่อเล่น: {person.nickname || '-'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{person.role || 'เจ้าหน้าที่'}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditModal(person)}
                          title="แก้ไขข้อมูล"
                          className="p-1.5 rounded-full text-[#4E80E2] hover:bg-[#E1ECFF] transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(person.id)}
                          title="ลบข้อมูล"
                          className="p-1.5 rounded-full text-[#9E2E47] hover:bg-[#FFE4E8] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Details List (Clean unboxed rows with subtle hairline dividers) */}
                <div className="divide-y divide-[#F3E4E6] text-sm bg-[#FFF8F6]/70 rounded-2xl px-4 py-1 border border-[#F3E2DF]">
                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs text-[#6E4A50] inline-flex items-center gap-1.5">
                      <Cake className="w-3.5 h-3.5 text-[#D95D78]" />
                      วันเกิด
                    </span>
                    <span className="font-mono-nums font-medium text-[#3D2428]">
                      {formatThaiDate(person.birthDate)}
                    </span>
                  </div>

                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs text-[#6E4A50] inline-flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-[#3FA885]" />
                      เบอร์โทร
                    </span>
                    {person.phone ? (
                      <a
                        href={`tel:${person.phone.replace(/[^0-9+]/g, '')}`}
                        className="font-mono-nums font-semibold text-[#1E4494] hover:underline"
                      >
                        {person.phone}
                      </a>
                    ) : (
                      <span className="text-[#8E6970]">-</span>
                    )}
                  </div>

                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs text-[#6E4A50] inline-flex items-center gap-1.5">
                      <BadgeCheck className="w-3.5 h-3.5 text-[#4E80E2]" />
                      เลขใบประกอบวิชาชีพ
                    </span>
                    <span className="font-mono-nums font-semibold text-[#3D2428]">
                      {person.licenseNumber || '-'}
                    </span>
                  </div>

                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs text-[#6E4A50] inline-flex items-center gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5 text-[#A66E12]" />
                      วันต่ออายุใบประกอบฯ
                    </span>
                    <div className="text-right">
                      <div className="font-mono-nums font-medium text-[#3D2428]">
                        {formatThaiDate(person.licenseRenewalDate)}
                      </div>
                      {renewal.kind !== 'none' && (
                        <div
                          className={`text-[11px] font-semibold inline-flex items-center gap-1 ${
                            renewal.kind === 'expired'
                              ? 'text-[#B8243E]'
                              : renewal.kind === 'soon'
                              ? 'text-[#A66E12]'
                              : 'text-[#1F7546]'
                          }`}
                        >
                          {(renewal.kind === 'expired' ||
                            renewal.kind === 'soon') && (
                            <AlertCircle className="w-3 h-3" />
                          )}
                          <span>{renewal.text}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Personnel Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#3D2428]/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSaveModal}
            onClick={(e) => e.stopPropagation()}
            className="glass-ios w-full max-w-lg rounded-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-cute text-xl font-bold text-[#3D2428]">
                {editingId ? 'แก้ไขข้อมูลบุคลากร' : 'เพิ่มบุคลากรใหม่'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-full bg-white text-[#3D2428] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Portrait Uploader */}
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-2xl bg-[#FADCDC] border-2 border-white shadow overflow-hidden flex items-center justify-center shrink-0">
                {form.photoDataUrl ? (
                  <img
                    src={form.photoDataUrl}
                    alt="ตัวอย่างรูป"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <UserRound className="w-9 h-9 text-[#B83E59]" />
                )}
              </div>
              <div className="space-y-1.5">
                <label className="px-4 py-2 rounded-full bg-white hover:bg-[#FFF5F6] text-[#B83E59] border border-[#F3CCD2] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <Camera className="w-4 h-4" />
                  <span>{form.photoDataUrl ? 'เปลี่ยนรูปภาพ' : 'อัปโหลดรูปภาพ'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleModalPhotoChange}
                    className="hidden"
                  />
                </label>
                {form.photoDataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, photoDataUrl: undefined }))
                    }
                    className="block text-xs text-[#6E4A50] hover:text-[#9E2E47] cursor-pointer"
                  >
                    ลบรูปภาพ
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#5A393E] mb-1">
                  ชื่อ-สกุล *
                </label>
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, fullName: e.target.value }))
                  }
                  placeholder="เช่น พว. สุภาวดี ใจดี"
                  className="w-full rounded-full bg-white/95 px-4 py-2 text-sm border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5A393E] mb-1">
                  ชื่อเล่น
                </label>
                <input
                  type="text"
                  value={form.nickname}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, nickname: e.target.value }))
                  }
                  placeholder="เช่น นก"
                  className="w-full rounded-full bg-white/95 px-4 py-2 text-sm border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5A393E] mb-1">
                  ตำแหน่ง
                </label>
                <input
                  type="text"
                  value={form.role}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, role: e.target.value }))
                  }
                  placeholder="เช่น พยาบาลวิชาชีพ"
                  className="w-full rounded-full bg-white/95 px-4 py-2 text-sm border border-[#F3CCD2] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5A393E] mb-1">
                  วันเกิด
                </label>
                <input
                  type="date"
                  value={form.birthDate}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, birthDate: e.target.value }))
                  }
                  className="w-full rounded-full bg-white/95 px-4 py-2 text-sm border border-[#F3CCD2] font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5A393E] mb-1">
                  เบอร์โทร
                </label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, phone: e.target.value }))
                  }
                  placeholder="เช่น 081-234-5678"
                  className="w-full rounded-full bg-white/95 px-4 py-2 text-sm border border-[#F3CCD2] font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5A393E] mb-1">
                  เลขใบประกอบวิชาชีพ
                </label>
                <input
                  type="text"
                  value={form.licenseNumber}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      licenseNumber: e.target.value,
                    }))
                  }
                  placeholder="เช่น 5511098765"
                  className="w-full rounded-full bg-white/95 px-4 py-2 text-sm border border-[#F3CCD2] font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5A393E] mb-1">
                  วันต่ออายุใบประกอบวิชาชีพ
                </label>
                <input
                  type="date"
                  value={form.licenseRenewalDate}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      licenseRenewalDate: e.target.value,
                    }))
                  }
                  className="w-full rounded-full bg-white/95 px-4 py-2 text-sm border border-[#F3CCD2] font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-5 py-2.5 rounded-full bg-white text-[#5A393E] border border-[#EED3D6] text-sm font-semibold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-full bg-[#D95D78] hover:bg-[#B83E59] text-white text-sm font-semibold cursor-pointer"
              >
                {editingId ? 'บันทึกการแก้ไข' : 'เพิ่มบุคลากร'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
