import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  CalendarDays,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  ContactRound,
  FileSpreadsheet,
  HeartHandshake,
  ShieldAlert,
  Users,
} from 'lucide-react';
import {
  INITIAL_INDICATORS,
  INITIAL_SATISFACTION_ENTRIES,
  SATISFACTION_QUESTIONS,
  THAI_MONTHS_SHORT,
} from './data/wardCatalog';
import {
  appendRowsToSheet,
  getAccessToken,
  googleSignIn,
  initAuth,
  logoutGoogle,
  replaceTabValues,
} from './services/googleSheets';
import {
  IndicatorRow,
  ModuleId,
  NursingMonthlyGrid,
  PendingSheetWrite,
  PersonnelRecord,
  SatisfactionEntry,
  SheetSyncTarget,
  ShiftRosterStore,
  WardDocumentItem,
} from './types/ward';
import {
  FloatingBackgroundDecor,
  TopicLaunchBurst,
} from './components/FloatingDecor';
import { HospitalEmblem } from './components/HospitalEmblem';
import {
  GoogleSheetsModal,
  SheetConfirmModal,
} from './components/GoogleSheetsModal';
import { SatisfactionModule } from './components/SatisfactionModule';
import { IndicatorsModule } from './components/IndicatorsModule';
import { DocumentModule } from './components/DocumentModule';
import { NursingExcelModule } from './components/NursingExcelModule';
import { ShiftRosterModule } from './components/ShiftRosterModule';
import { DashboardCharts } from './components/DashboardCharts';
import {
  INITIAL_PERSONNEL,
  PersonnelModule,
} from './components/PersonnelModule';
import { LicenseRenewalAlert } from './components/LicenseRenewalAlert';
import { PatientStatsSummary } from './components/PatientStatsSummary';

const DEFAULT_TEAM_IMAGE =
  '/src/assets/images/pediatric_nurse_team_1795848665457.jpg';

function loadLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [topicBurst, setTopicBurst] = useState<{
    id: number;
    module: ModuleId;
    label: string;
  } | null>(null);

  // Domain State
  const [satisfactionEntries, setSatisfactionEntries] = useState<
    SatisfactionEntry[]
  >(() => loadLocal('peds_satisfaction_entries', INITIAL_SATISFACTION_ENTRIES));
  const [indicators, setIndicators] = useState<IndicatorRow[]>(() =>
    loadLocal('peds_indicators', INITIAL_INDICATORS)
  );
  const [indicatorYear, setIndicatorYear] = useState<string>(() =>
    loadLocal('peds_indicator_year', '2569')
  );
  const [documents, setDocuments] = useState<WardDocumentItem[]>(() =>
    loadLocal('peds_documents', [])
  );
  const [nursingGrid, setNursingGrid] = useState<NursingMonthlyGrid>(() =>
    loadLocal('peds_nursing_grid', {})
  );
  const [shiftRosterStore, setShiftRosterStore] = useState<ShiftRosterStore>(
    () => loadLocal('peds_shift_roster', {})
  );
  const [personnel, setPersonnel] = useState<PersonnelRecord[]>(() =>
    loadLocal('peds_personnel', INITIAL_PERSONNEL)
  );
  const [customEmblem, setCustomEmblem] = useState<string | null>(() =>
    loadLocal('peds_custom_emblem', null)
  );
  const [customTeamPhoto, setCustomTeamPhoto] = useState<string | null>(() =>
    loadLocal('peds_custom_team_photo', null)
  );
  const [teamImgFailed, setTeamImgFailed] = useState(false);

  // Google Sheets OAuth State (token strictly in-memory)
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [sheetsModalOpen, setSheetsModalOpen] = useState(false);
  const [sheetTarget, setSheetTarget] = useState<SheetSyncTarget | null>(() =>
    loadLocal('peds_sheet_target', null)
  );
  const [pendingWrite, setPendingWrite] = useState<PendingSheetWrite | null>(
    null
  );
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    const unsub = initAuth(
      (user) => setGoogleUser(user),
      () => setGoogleUser(null)
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    localStorage.setItem(
      'peds_satisfaction_entries',
      JSON.stringify(satisfactionEntries)
    );
  }, [satisfactionEntries]);

  useEffect(() => {
    localStorage.setItem('peds_indicators', JSON.stringify(indicators));
  }, [indicators]);

  useEffect(() => {
    localStorage.setItem(
      'peds_indicator_year',
      JSON.stringify(indicatorYear)
    );
  }, [indicatorYear]);

  useEffect(() => {
    localStorage.setItem('peds_documents', JSON.stringify(documents));
  }, [documents]);

  useEffect(() => {
    localStorage.setItem('peds_nursing_grid', JSON.stringify(nursingGrid));
  }, [nursingGrid]);

  useEffect(() => {
    localStorage.setItem(
      'peds_shift_roster',
      JSON.stringify(shiftRosterStore)
    );
  }, [shiftRosterStore]);

  useEffect(() => {
    localStorage.setItem('peds_personnel', JSON.stringify(personnel));
  }, [personnel]);

  useEffect(() => {
    localStorage.setItem('peds_custom_emblem', JSON.stringify(customEmblem));
  }, [customEmblem]);

  useEffect(() => {
    localStorage.setItem(
      'peds_custom_team_photo',
      JSON.stringify(customTeamPhoto)
    );
  }, [customTeamPhoto]);

  useEffect(() => {
    localStorage.setItem('peds_sheet_target', JSON.stringify(sheetTarget));
  }, [sheetTarget]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const navigateWithBurst = (module: ModuleId, label: string) => {
    setActiveModule(module);
    if (module !== 'dashboard') {
      const burstId = Date.now();
      setTopicBurst({ id: burstId, module, label });
      setTimeout(() => {
        setTopicBurst((curr) => (curr?.id === burstId ? null : curr));
      }, 1500);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    try {
      const res = await googleSignIn();
      setGoogleUser(res.user);
      showToast('success', 'เข้าสู่ระบบ Google Sheets สำเร็จ');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบ Google ได้';
      showToast('error', msg);
      throw new Error(msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await logoutGoogle();
    setGoogleUser(null);
    showToast('success', 'ออกจากระบบ Google เรียบร้อยแล้ว');
  };

  const ensureSheetReady = (): string | null => {
    const token = getAccessToken();
    if (!token || !sheetTarget) {
      setSheetsModalOpen(true);
      return null;
    }
    return token;
  };

  const handleSyncSatisfaction = (entries: SatisfactionEntry[]) => {
    const token = ensureSheetReady();
    if (!token || !sheetTarget) return;

    const headers = [
      'รหัส',
      'วันที่ประเมิน',
      'ผู้ประเมิน',
      ...SATISFACTION_QUESTIONS.map((q) => q.id),
      'คะแนนรวม',
      'ค่าเฉลี่ย',
      'ข้อเสนอแนะ',
      'จำนวนรูปแนบ',
    ];

    const rows = entries.map((e) => {
      const sum = SATISFACTION_QUESTIONS.reduce(
        (acc, q) => acc + (e.scores[q.id] || 0),
        0
      );
      const avg = Number((sum / SATISFACTION_QUESTIONS.length).toFixed(2));
      return [
        e.id,
        e.date,
        e.evaluatorName,
        ...SATISFACTION_QUESTIONS.map((q) => e.scores[q.id] || 0),
        sum,
        avg,
        e.suggestion,
        e.attachments.length,
      ];
    });

    setPendingWrite({
      title: 'ยืนยันการบันทึกข้อมูลความพึงพอใจ',
      description:
        'ระบบจะอัปเดตข้อมูลผลประเมินความพึงพอใจทั้งหมดลงในแท็บ "ความพึงพอใจ" ของ Google Sheets ที่เชื่อมต่อไว้',
      tabName: 'ความพึงพอใจ',
      rowCount: rows.length,
      onConfirm: async () => {
        try {
          await replaceTabValues(token, sheetTarget.spreadsheetId, 'ความพึงพอใจ', [
            headers,
            ...rows,
          ]);
          setPendingWrite(null);
          showToast('success', 'บันทึกข้อมูลความพึงพอใจลง Google Sheets สำเร็จ');
        } catch (err) {
          setPendingWrite(null);
          showToast(
            'error',
            err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกข้อมูล'
          );
        }
      },
    });
  };

  const handleSyncIndicators = (rows: IndicatorRow[], year: string) => {
    const token = ensureSheetReady();
    if (!token || !sheetTarget) return;

    const headers = [
      'ปี พ.ศ.',
      'รหัส',
      'ตัวชี้วัด',
      'หน่วย',
      'เป้าหมาย',
      ...THAI_MONTHS_SHORT.map((m) => m.label),
    ];

    const dataRows = rows.map((r) => [
      year,
      r.code,
      r.name,
      r.unit,
      r.target,
      ...THAI_MONTHS_SHORT.map((m) => r.months[m.key] || ''),
    ]);

    setPendingWrite({
      title: 'ยืนยันการอัปเดตรายงานตัวชี้วัด',
      description: `ระบบจะอัปเดตตารางตัวชี้วัดประจำปี ${year} ลงในแท็บ "ตัวชี้วัด" ของ Google Sheets`,
      tabName: 'ตัวชี้วัด',
      rowCount: dataRows.length,
      onConfirm: async () => {
        try {
          await replaceTabValues(token, sheetTarget.spreadsheetId, 'ตัวชี้วัด', [
            headers,
            ...dataRows,
          ]);
          setPendingWrite(null);
          showToast('success', 'อัปเดตรายงานตัวชี้วัดลง Google Sheets สำเร็จ');
        } catch (err) {
          setPendingWrite(null);
          showToast(
            'error',
            err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกข้อมูล'
          );
        }
      },
    });
  };

  const handleSyncDocuments = (
    items: WardDocumentItem[],
    categoryLabel: string
  ) => {
    const token = ensureSheetReady();
    if (!token || !sheetTarget) return;

    const headers = [
      'รหัส',
      'หมวดหมู่',
      'วันที่',
      'หัวข้อ',
      'ผู้บันทึก',
      'ระดับความเสี่ยง',
      'สรุปเนื้อหา',
      'ชื่อไฟล์แนบ',
    ];

    const rows = items.map((d) => [
      d.id,
      categoryLabel,
      d.date,
      d.title,
      d.author,
      d.riskLevel || '-',
      d.summary,
      d.fileName || '-',
    ]);

    setPendingWrite({
      title: `ยืนยันการบันทึก${categoryLabel}`,
      description:
        'ระบบจะเพิ่มรายการเอกสารและสรุปข้อมูลลงในแท็บ "เอกสารและการประชุม" ของ Google Sheets',
      tabName: 'เอกสารและการประชุม',
      rowCount: rows.length,
      onConfirm: async () => {
        try {
          await appendRowsToSheet(
            token,
            sheetTarget.spreadsheetId,
            'เอกสารและการประชุม',
            headers,
            rows
          );
          setPendingWrite(null);
          showToast('success', 'บันทึกรายการเอกสารลง Google Sheets สำเร็จ');
        } catch (err) {
          setPendingWrite(null);
          showToast(
            'error',
            err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกข้อมูล'
          );
        }
      },
    });
  };

  const handleSyncNursingExcel = (
    month: string,
    matrix: (string | number)[][]
  ) => {
    const token = ensureSheetReady();
    if (!token || !sheetTarget) return;

    setPendingWrite({
      title: `ยืนยันบันทึกกิจกรรมการพยาบาล (${month})`,
      description:
        'ระบบจะเขียนข้อมูลตาราง Excel กิจกรรมการพยาบาลทั้งเดือนลงในแท็บ "บันทึกกิจกรรมการพยาบาล" ของ Google Sheets',
      tabName: 'บันทึกกิจกรรมการพยาบาล',
      rowCount: matrix.length - 1,
      onConfirm: async () => {
        try {
          await replaceTabValues(
            token,
            sheetTarget.spreadsheetId,
            'บันทึกกิจกรรมการพยาบาล',
            matrix
          );
          setPendingWrite(null);
          showToast(
            'success',
            `บันทึกข้อมูลกิจกรรมการพยาบาลเดือน ${month} ลง Google Sheets สำเร็จ`
          );
        } catch (err) {
          setPendingWrite(null);
          showToast(
            'error',
            err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกข้อมูล'
          );
        }
      },
    });
  };

  const handleSyncShiftRoster = (
    month: string,
    thaiMonthLabel: string,
    matrix: (string | number)[][]
  ) => {
    const token = ensureSheetReady();
    if (!token || !sheetTarget) return;

    setPendingWrite({
      title: `ยืนยันบันทึกตารางเวรปฏิบัติงาน (${thaiMonthLabel})`,
      description:
        'ระบบจะบันทึกตารางเวรปฏิบัติงานของเจ้าหน้าที่ทั้งหมดในเดือนนี้ลงในแท็บ "ตารางเวรปฏิบัติงาน" ของ Google Sheets',
      tabName: 'ตารางเวรปฏิบัติงาน',
      rowCount: matrix.length - 1,
      onConfirm: async () => {
        try {
          await replaceTabValues(
            token,
            sheetTarget.spreadsheetId,
            'ตารางเวรปฏิบัติงาน',
            matrix
          );
          setPendingWrite(null);
          showToast(
            'success',
            `บันทึกตารางเวรเดือน ${month} ลง Google Sheets สำเร็จ`
          );
        } catch (err) {
          setPendingWrite(null);
          showToast(
            'error',
            err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกข้อมูล'
          );
        }
      },
    });
  };

  const handleSyncPersonnel = (records: PersonnelRecord[]) => {
    const token = ensureSheetReady();
    if (!token || !sheetTarget) return;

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
      r.nickname || '-',
      r.role || '-',
      r.birthDate || '-',
      r.phone || '-',
      r.licenseNumber || '-',
      r.licenseRenewalDate || '-',
    ]);

    setPendingWrite({
      title: 'ยืนยันบันทึกข้อมูลทำเนียบบุคลากร',
      description:
        'ระบบจะอัปเดตข้อมูลรายชื่อ วันเกิด เบอร์โทร และเลข/วันต่ออายุใบประกอบวิชาชีพทั้งหมดลงในแท็บ "ทำเนียบบุคลากร" ของ Google Sheets',
      tabName: 'ทำเนียบบุคลากร',
      rowCount: rows.length,
      onConfirm: async () => {
        try {
          await replaceTabValues(
            token,
            sheetTarget.spreadsheetId,
            'ทำเนียบบุคลากร',
            [headers, ...rows]
          );
          setPendingWrite(null);
          showToast('success', 'บันทึกข้อมูลบุคลากรลง Google Sheets สำเร็จ');
        } catch (err) {
          setPendingWrite(null);
          showToast(
            'error',
            err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกข้อมูล'
          );
        }
      },
    });
  };

  const handleTeamPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomTeamPhoto(reader.result);
        setTeamImgFailed(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const isSheetConnected = Boolean(getAccessToken() && sheetTarget);

  const dashboardTopics: {
    id: ModuleId;
    title: string;
    desc: string;
    meta: string;
    icon: React.ComponentType<{ className?: string }>;
    iconBg: string;
    iconColor: string;
  }[] = [
    {
      id: 'satisfaction',
      title: '1. ระบบความพึงพอใจ',
      desc: 'ประเมินคะแนน 1–5 (16 ข้อ) กราฟแท่งเปรียบเทียบรายเดือน และแนบรูปภาพ',
      meta: `${satisfactionEntries.length} แบบประเมิน`,
      icon: HeartHandshake,
      iconBg: 'bg-[#FFE1EB]',
      iconColor: 'text-[#C8446C]',
    },
    {
      id: 'indicators',
      title: '2. รายงานตัวชี้วัด',
      desc: 'บันทึกผลตัวชี้วัดคุณภาพรายเดือน คำนวณผลรวม-ค่าเฉลี่ย และส่งออก Excel',
      meta: `${indicators.length} ตัวชี้วัด`,
      icon: BarChart3,
      iconBg: 'bg-[#DCF5EC]',
      iconColor: 'text-[#1E7A5B]',
    },
    {
      id: 'meetings',
      title: '3. รายงานการประชุม',
      desc: 'จดบันทึกรายงานการประชุม แนบรูปภาพ/ไฟล์เอกสาร และคลิกเปิดดูได้ทันที',
      meta: `${documents.filter((d) => d.category === 'meetings').length} รายการ`,
      icon: Users,
      iconBg: 'bg-[#E1ECFF]',
      iconColor: 'text-[#3162B8]',
    },
    {
      id: 'supervision',
      title: '4. การนิเทศงาน',
      desc: 'จัดเก็บบันทึกการนิเทศงานทางการพยาบาล พร้อมแนบไฟล์และรูปภาพประกอบ',
      meta: `${documents.filter((d) => d.category === 'supervision').length} รายการ`,
      icon: ClipboardCheck,
      iconBg: 'bg-[#FFF2D6]',
      iconColor: 'text-[#A66E12]',
    },
    {
      id: 'knowledge',
      title: '5. ความรู้วิชาการ',
      desc: 'แนบไฟล์ PDF และรูปภาพวิชาการ สามารถเปิดอ่านเนื้อหาและดาวน์โหลดได้',
      meta: `${documents.filter((d) => d.category === 'knowledge').length} เอกสาร`,
      icon: BookOpen,
      iconBg: 'bg-[#EFE3FF]',
      iconColor: 'text-[#6A41B5]',
    },
    {
      id: 'risk',
      title: '6. การบริหารจัดการความเสี่ยง',
      desc: 'บันทึกความเสี่ยง ระดับความรุนแรง และแนบไฟล์แบบประเมินความเสี่ยง',
      meta: `${documents.filter((d) => d.category === 'risk').length} รายการ`,
      icon: ShieldAlert,
      iconBg: 'bg-[#FFE6DB]',
      iconColor: 'text-[#B84B24]',
    },
    {
      id: 'nursing-excel',
      title: '7. การบันทึกกิจกรรมการพยาบาล',
      desc: 'จำลองรูปแบบ Excel ครบทุกหมวด คำนวณสูตร =SUM รายวันและซิงค์ Google Sheets',
      meta: 'ตาราง Excel 9 หมวด',
      icon: FileSpreadsheet,
      iconBg: 'bg-[#DDF5E5]',
      iconColor: 'text-[#1F7546]',
    },
    {
      id: 'shift-roster',
      title: '8. ตารางเวรปฏิบัติงาน',
      desc: 'จัดตารางเวร เช้า-บ่าย-ดึก ของเจ้าหน้าที่รายเดือน พร้อมบันทึกและปริ้นขนาด A4',
      meta: `${Object.keys(shiftRosterStore).length || 1} เดือน`,
      icon: CalendarDays,
      iconBg: 'bg-[#E5E8FF]',
      iconColor: 'text-[#4452B8]',
    },
    {
      id: 'staff-directory',
      title: '9. บุคลากรหอผู้ป่วย',
      desc: 'รูปถ่าย (เปลี่ยนได้ตลอด) ชื่อ-สกุล ชื่อเล่น วันเกิด เบอร์โทร และใบประกอบวิชาชีพ',
      meta: `${personnel.length} คน`,
      icon: ContactRound,
      iconBg: 'bg-[#FFE5EC]',
      iconColor: 'text-[#B83E59]',
    },
  ];

  return (
    <div className="min-h-screen pastel-polka-canvas relative flex flex-col">
      <FloatingBackgroundDecor />
      <TopicLaunchBurst burst={topicBurst} />

      {/* Clean 3-Zone Top Bar (Cosmos #FADCDC frosted iOS 26 glass) */}
      <header className="no-print sticky top-0 z-30 glass-ios-header">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Emblem + Title */}
          <div className="flex items-center gap-3 text-left min-w-0">
            <HospitalEmblem
              customSrc={customEmblem}
              onUploadEmblem={(src) => setCustomEmblem(src)}
              onClickEmblem={() => navigateWithBurst('dashboard', 'หน้าหลักหอผู้ป่วย')}
              size="sm"
              editable
            />
            <button
              type="button"
              onClick={() => navigateWithBurst('dashboard', 'หน้าหลักหอผู้ป่วย')}
              className="font-cute font-bold text-sm sm:text-base lg:text-lg text-[#3D2428] hover:text-[#B83E59] truncate text-left transition-colors cursor-pointer"
            >
              หอผู้ป่วยกุมารเวชกรรม โรงพยาบาลสมเด็จพระยุพราชเวียงสระ
            </button>
          </div>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav className="hidden xl:flex items-center gap-5 text-sm font-medium text-[#5A393E]">
            {[
              { id: 'dashboard' as ModuleId, label: 'หน้าหลัก' },
              { id: 'satisfaction' as ModuleId, label: 'ความพึงพอใจ' },
              { id: 'nursing-excel' as ModuleId, label: 'กิจกรรมการพยาบาล' },
              { id: 'shift-roster' as ModuleId, label: 'ตารางเวร' },
              { id: 'staff-directory' as ModuleId, label: 'บุคลากร' },
            ].map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => navigateWithBurst(nav.id, nav.label)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  activeModule === nav.id
                    ? 'border-[#D95D78] text-[#B83E59] font-semibold'
                    : 'border-transparent hover:text-[#B83E59]'
                }`}
              >
                {nav.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Primary Action (Google Sheets Connection) */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setSheetsModalOpen(true)}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-sm transition-colors cursor-pointer ${
                isSheetConnected
                  ? 'bg-[#1F7546] hover:bg-[#175B36] text-white'
                  : 'bg-white/90 hover:bg-white text-[#3D2428] border border-[#F2C9CE]'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>
                {isSheetConnected ? 'Google Sheets พร้อมใช้งาน' : 'เชื่อมต่อ Google Sheets'}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Toast Notice */}
        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-[70] rounded-full px-5 py-3 text-sm font-semibold shadow-lg inline-flex items-center gap-2 ${
              toast.type === 'success'
                ? 'bg-[#DCF5EC] text-[#145535] border border-[#9AD6B6]'
                : 'bg-[#FFE4E8] text-[#9B223C] border border-[#F5B7C2]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast.text}</span>
          </div>
        )}

        {/* Breadcrumb / Back button when inside a sub-module */}
        {activeModule !== 'dashboard' && (
          <div className="no-print flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveModule('dashboard')}
              className="px-4 py-2 rounded-full bg-white/85 hover:bg-white text-[#3D2428] text-sm font-semibold inline-flex items-center gap-2 shadow-sm border border-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#D95D78]" />
              กลับหน้าหลัก Dashboard
            </button>

            <div className="flex flex-wrap gap-1.5">
              {dashboardTopics.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => navigateWithBurst(t.id, t.title)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    activeModule === t.id
                      ? 'bg-[#D95D78] text-white'
                      : 'bg-white/75 hover:bg-white text-[#5A393E]'
                  }`}
                >
                  {t.title}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* PAGE 1: DASHBOARD */}
        {activeModule === 'dashboard' && (
          <div className="space-y-8">
            {/* Hero Team Card */}
            <section className="glass-ios rounded-3xl p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
              <div className="lg:col-span-7 relative rounded-2xl overflow-hidden bg-[#FADCDC]/60 min-h-[240px] luxury-champagne-frame">
                {!teamImgFailed ? (
                  <img
                    src={customTeamPhoto || DEFAULT_TEAM_IMAGE}
                    alt="ทีมพยาบาลและผู้ช่วยพยาบาล หอผู้ป่วยกุมารเวชกรรม โรงพยาบาลสมเด็จพระยุพราชเวียงสระ"
                    referrerPolicy="no-referrer"
                    onError={() => setTeamImgFailed(true)}
                    className="w-full h-full object-cover min-h-[240px] max-h-[360px]"
                  />
                ) : (
                  <div className="w-full h-full min-h-[240px] flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#FADCDC] to-[#FAE0D8]">
                    <Users className="w-12 h-12 text-[#B83E59] mb-2" />
                    <p className="font-cute font-bold text-[#3D2428]">
                      ทีมพยาบาลและผู้ช่วยพยาบาล หอผู้ป่วยกุมารเวชกรรม
                    </p>
                  </div>
                )}

                <label className="absolute bottom-3 right-3 px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-white text-[#3D2428] text-xs font-semibold inline-flex items-center gap-1.5 shadow cursor-pointer transition-colors">
                  <Camera className="w-3.5 h-3.5 text-[#D95D78]" />
                  <span>เปลี่ยนรูปรวมทีม</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleTeamPhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="lg:col-span-5 flex flex-col justify-between gap-5 py-1">
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <HospitalEmblem
                      customSrc={customEmblem}
                      onUploadEmblem={(src) => setCustomEmblem(src)}
                      size="lg"
                      editable
                    />
                    <div>
                      <p className="text-xs font-semibold text-[#B83E59]">
                        โรงพยาบาลสมเด็จพระยุพราชเวียงสระ
                      </p>
                      <h1 className="font-cute text-2xl sm:text-3xl font-bold text-[#3D2428] leading-snug text-balance">
                        หอผู้ป่วยกุมารเวชกรรม
                      </h1>
                    </div>
                  </div>

                  <div className="h-px w-full bg-gradient-to-r from-[#D4B082]/55 via-[#FADCDC] to-transparent" />

                  <p className="text-sm sm:text-base text-[#5A393E] leading-relaxed">
                    ทีมพยาบาลและผู้ช่วยพยาบาลหอผู้ป่วยกุมารเวชกรรม พร้อมดูแลน้องๆ หนูๆ ด้วยหัวใจที่อบอุ่น อ่อนโยน เป็นกันเอง และปลอดภัยตลอด 24 ชั่วโมง
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      navigateWithBurst('nursing-excel', 'บันทึกกิจกรรมการพยาบาล')
                    }
                    className="luxury-btn-primary px-4 py-3 rounded-full text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    ลงข้อมูล Excel
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigateWithBurst('satisfaction', 'ระบบความพึงพอใจ')
                    }
                    className="px-4 py-3 rounded-full bg-white/92 hover:bg-white text-[#3A2026] border border-[#D4B082]/45 text-sm font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                  >
                    <HeartHandshake className="w-4 h-4 text-[#D1536F]" />
                    ประเมินความพึงพอใจ
                  </button>
                </div>
              </div>
            </section>

            {/* Important Alerts: License Renewal within 30 Days */}
            <LicenseRenewalAlert
              personnel={personnel}
              onNavigate={navigateWithBurst}
            />

            {/* Auto-Computed Pediatric Ward Patient Stats & Patient Types (1-4) */}
            <PatientStatsSummary
              nursingGrid={nursingGrid}
              onNavigateToExcel={navigateWithBurst}
            />

            {/* Recharts Monthly Overview & KPI Trends */}
            <DashboardCharts
              satisfactionEntries={satisfactionEntries}
              indicators={indicators}
              indicatorYear={indicatorYear}
              nursingGrid={nursingGrid}
              shiftRosterStore={shiftRosterStore}
              onNavigate={navigateWithBurst}
            />

            {/* 8 Topic Boxes */}
            <section className="space-y-4">
              <div>
                <h2 className="font-cute text-xl font-bold text-[#3D2428]">
                  เมนูระบบงานหอผู้ป่วยกุมารเวชกรรม
                </h2>
                <p className="text-sm text-[#6E4A50]">
                  เลือกหัวข้อที่ต้องการบันทึกหรือตรวจสอบข้อมูล
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {dashboardTopics.map((topic) => {
                  const Icon = topic.icon;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => navigateWithBurst(topic.id, topic.title)}
                      className="glass-ios glass-ios-card-hover rounded-3xl p-5 text-left flex flex-col justify-between gap-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D95D78]"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div
                            className={`w-12 h-12 rounded-2xl ${topic.iconBg} ${topic.iconColor} ring-1 ring-[#D4B082]/30 flex items-center justify-center shadow-inner`}
                          >
                            <Icon className="w-6 h-6" />
                          </div>
                          <span className="text-xs font-medium text-[#745058] font-mono-nums">
                            {topic.meta}
                          </span>
                        </div>

                        <h3 className="font-cute text-lg font-bold text-[#3A2026]">
                          {topic.title}
                        </h3>
                        <p className="text-sm text-[#5A393E] leading-relaxed">
                          {topic.desc}
                        </p>
                      </div>

                      <div className="text-xs font-semibold text-[#A93550] pt-2.5 border-t border-[#D4B082]/20 flex items-center justify-between">
                        <span>เปิดดูและบันทึกข้อมูล</span>
                        <span aria-hidden="true">→</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* SUB-MODULES */}
        {activeModule === 'satisfaction' && (
          <SatisfactionModule
            entries={satisfactionEntries}
            onAddEntry={(entry) =>
              setSatisfactionEntries((prev) => [entry, ...prev])
            }
            onDeleteEntry={(id) =>
              setSatisfactionEntries((prev) => prev.filter((e) => e.id !== id))
            }
            onSyncToSheets={handleSyncSatisfaction}
            isSheetConnected={isSheetConnected}
          />
        )}

        {activeModule === 'indicators' && (
          <IndicatorsModule
            rows={indicators}
            year={indicatorYear}
            onChangeYear={setIndicatorYear}
            onChangeRows={setIndicators}
            onSyncToSheets={handleSyncIndicators}
            isSheetConnected={isSheetConnected}
          />
        )}

        {(activeModule === 'meetings' ||
          activeModule === 'supervision' ||
          activeModule === 'knowledge' ||
          activeModule === 'risk') && (
          <DocumentModule
            category={activeModule}
            items={documents}
            onAddItem={(item) => setDocuments((prev) => [item, ...prev])}
            onDeleteItem={(id) =>
              setDocuments((prev) => prev.filter((d) => d.id !== id))
            }
            onSyncToSheets={handleSyncDocuments}
            isSheetConnected={isSheetConnected}
          />
        )}

        {activeModule === 'nursing-excel' && (
          <NursingExcelModule
            gridData={nursingGrid}
            onUpdateGrid={setNursingGrid}
            onSyncToSheets={handleSyncNursingExcel}
            isSheetConnected={isSheetConnected}
          />
        )}

        {activeModule === 'shift-roster' && (
          <ShiftRosterModule
            rosterStore={shiftRosterStore}
            onUpdateStore={setShiftRosterStore}
            onSyncToSheets={handleSyncShiftRoster}
            isSheetConnected={isSheetConnected}
          />
        )}

        {activeModule === 'staff-directory' && (
          <PersonnelModule
            records={personnel}
            onChangeRecords={setPersonnel}
            onSyncToSheets={handleSyncPersonnel}
            isSheetConnected={isSheetConnected}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="no-print relative z-10 py-5 px-4 text-center text-xs text-[#6E4A50]">
        หอผู้ป่วยกุมารเวชกรรม โรงพยาบาลสมเด็จพระยุพราชเวียงสระ · ระบบสารสนเทศทางการพยาบาลและเชื่อมโยง Google Sheets
      </footer>

      {/* Google Sheets Setup Modal */}
      <GoogleSheetsModal
        open={sheetsModalOpen}
        onClose={() => setSheetsModalOpen(false)}
        user={googleUser}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleGoogleSignOut}
        isLoggingIn={isLoggingIn}
        sheetTarget={sheetTarget}
        onSelectSheetTarget={(t) => setSheetTarget(t)}
      />

      {/* Mandatory Confirmation Dialog for Google Sheets Writes */}
      <SheetConfirmModal
        pending={pendingWrite}
        sheetTarget={sheetTarget}
        onCancel={() => setPendingWrite(null)}
      />
    </div>
  );
}
