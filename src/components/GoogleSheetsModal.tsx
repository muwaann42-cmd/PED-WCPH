import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  LogOut,
  PlusCircle,
  X,
} from 'lucide-react';
import { PendingSheetWrite, SheetSyncTarget } from '../types/ward';
import {
  createWardSpreadsheet,
  extractSpreadsheetId,
  getAccessToken,
  getSpreadsheetMetadata,
} from '../services/googleSheets';
import firebaseConfig from '../../firebase-applet-config.json';

interface GoogleSheetsModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  isLoggingIn: boolean;
  sheetTarget: SheetSyncTarget | null;
  onSelectSheetTarget: (target: SheetSyncTarget) => void;
}

export const GoogleSignInButton: React.FC<{
  onClick: () => void;
  disabled?: boolean;
}> = ({ onClick, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="gsi-material-button"
  >
    <div className="gsi-material-button-content-wrapper">
      <div className="gsi-material-button-icon">
        <svg
          version="1.1"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 48 48"
          style={{ display: 'block' }}
        >
          <path
            fill="#EA4335"
            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
          />
          <path
            fill="#FBBC05"
            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
          />
          <path fill="none" d="M0 0h48v48H0z" />
        </svg>
      </div>
      <span className="gsi-material-button-contents">Sign in with Google</span>
    </div>
  </button>
);

export const GoogleSheetsModal: React.FC<GoogleSheetsModalProps> = ({
  open,
  onClose,
  user,
  onSignIn,
  onSignOut,
  isLoggingIn,
  sheetTarget,
  onSelectSheetTarget,
}) => {
  const [sheetInput, setSheetInput] = useState('');
  const [newSheetTitle, setNewSheetTitle] = useState(
    'หอผู้ป่วยกุมารเวชกรรม รพร.เวียงสระ - ฐานข้อมูล'
  );
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showAuthHelp, setShowAuthHelp] = useState(false);

  if (!open) return null;

  const handleSignInClick = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await onSignIn();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบ Google ได้'
      );
      setShowAuthHelp(true);
    }
  };

  const handleCreateSheet = async () => {
    const token = getAccessToken();
    if (!token) {
      setErrorMsg('กรุณาเข้าสู่ระบบด้วยบัญชี Google ก่อนสร้างไฟล์ Google Sheets');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const target = await createWardSpreadsheet(token, newSheetTitle.trim() || undefined);
      onSelectSheetTarget(target);
      setSuccessMsg(`สร้างไฟล์ "${target.spreadsheetTitle}" สำเร็จแล้ว`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถสร้างไฟล์ได้');
    } finally {
      setBusy(false);
    }
  };

  const handleConnectExisting = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getAccessToken();
    if (!token) {
      setErrorMsg('กรุณาเข้าสู่ระบบด้วยบัญชี Google ก่อนเชื่อมต่อสเปรดชีต');
      return;
    }
    const id = extractSpreadsheetId(sheetInput);
    if (!id) {
      setErrorMsg('กรุณากรอก URL หรือ Spreadsheet ID ของ Google Sheets');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const meta = await getSpreadsheetMetadata(token, id);
      onSelectSheetTarget({
        spreadsheetId: id,
        spreadsheetTitle: meta.title,
        spreadsheetUrl: meta.url,
      });
      setSuccessMsg(`เชื่อมต่อไฟล์ "${meta.title}" สำเร็จแล้ว`);
      setSheetInput('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'ไม่พบไฟล์หรือไม่มีสิทธิ์เข้าถึง Google Sheets นี้'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3D2428]/35 backdrop-blur-sm">
      <div className="glass-ios w-full max-w-xl rounded-3xl p-6 sm:p-8 relative max-h-[90vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-white/80 hover:bg-white text-[#6E4A50] flex items-center justify-center transition-colors cursor-pointer"
          aria-label="ปิดหน้าต่าง"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 rounded-2xl bg-[#DDF5E5] text-[#1F7546] flex items-center justify-center">
            <FileSpreadsheet className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-cute text-xl font-bold text-[#3D2428]">
              ตั้งค่าจัดเก็บข้อมูล Google Sheets
            </h2>
            <p className="text-sm text-[#6E4A50]">
              เชื่อมต่อบัญชี Google เพื่อบันทึกข้อมูลความพึงพอใจ ตัวชี้วัด และ Excel กิจกรรมการพยาบาล
            </p>
          </div>
        </div>

        {/* Account Section */}
        <div className="rounded-2xl bg-white/75 border border-white p-4 mb-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-[#6E4A50]">บัญชี Google ผู้ใช้งาน</div>
              {user && getAccessToken() ? (
                <div className="text-sm font-semibold text-[#3D2428] mt-0.5">
                  {user.displayName || user.email} ({user.email})
                </div>
              ) : (
                <div className="text-sm text-[#6E4A50] mt-0.5">
                  ยังไม่ได้เข้าสู่ระบบ Google Sheets
                </div>
              )}
            </div>

            {user && getAccessToken() ? (
              <button
                type="button"
                onClick={onSignOut}
                className="px-4 py-2 rounded-full bg-[#FFE6EA] hover:bg-[#FFD4DC] text-[#9E2E47] text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                ออกจากระบบ
              </button>
            ) : (
              <GoogleSignInButton onClick={handleSignInClick} disabled={isLoggingIn} />
            )}
          </div>

          {(!user || !getAccessToken()) && (
            <div className="mt-3 pt-3 border-t border-[#F3E4E6] space-y-2">
              <button
                type="button"
                onClick={() => setShowAuthHelp((prev) => !prev)}
                className="text-xs font-semibold text-[#B83E59] hover:underline cursor-pointer"
              >
                {showAuthHelp
                  ? 'ซ่อนคำแนะนำการแก้ไข Error 403 / สิทธิ์เข้าใช้งาน'
                  : 'พบปัญหา Error 403: access_denied หรือเข้าด้วยบัญชีอื่นไม่ได้? คลิกดูวิธีแก้'}
              </button>

              {showAuthHelp && (
                <div className="rounded-xl bg-[#FFF7F5] border border-[#F3CCD2] p-3 text-xs text-[#5A393E] space-y-1.5 leading-relaxed">
                  <div className="font-bold text-[#3D2428]">
                    สาเหตุ: ระบบเชื่อมต่อ Google อยู่ในสถานะทดสอบ (Testing)
                  </div>
                  <p>
                    บัญชีทั่วไปที่ยังไม่ได้รับอนุญาต (เช่น <span className="font-mono-nums font-semibold">pedwcph@gmail.com</span>) จะถูกบล็อกด้วยข้อความ <span className="font-semibold">Error 403: access_denied</span> สามารถแก้ไขได้ 2 วิธี:
                  </p>
                  <ol className="list-decimal pl-4 space-y-1">
                    <li>
                      <span className="font-semibold text-[#3D2428]">ใช้งานทันที:</span> กดปุ่ม Sign in with Google แล้วเลือกบัญชีผู้พัฒนาที่สร้างแอปนี้ (เช่น <span className="font-mono-nums">muwaaaann@gmail.com</span>)
                    </li>
                    <li>
                      <span className="font-semibold text-[#3D2428]">เปิดสิทธิ์ให้อีเมลหอผู้ป่วยใช้งานได้:</span> เข้า{' '}
                      <a
                        href={`https://console.cloud.google.com/auth/audience?project=${firebaseConfig.projectId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#1E4494] font-semibold underline inline-flex items-center gap-0.5"
                      >
                        Google Cloud Console (Audience / Test users)
                        <ExternalLink className="w-3 h-3" />
                      </a>{' '}
                      แล้วกด <strong>Add users</strong> เพิ่มอีเมลที่ต้องการใช้งานลงใน <strong>Test users</strong> (โปรเจกต์ <span className="font-mono-nums">{firebaseConfig.projectId}</span>)
                    </li>
                  </ol>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Current Sheet Target */}
        {sheetTarget && (
          <div className="rounded-2xl bg-[#E8F8EE]/90 border border-[#BBE7CB] p-4 mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#1F7546] shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-medium text-[#1F7546]">
                  สเปรดชีตที่เชื่อมต่ออยู่
                </div>
                <div className="text-sm font-bold text-[#194B2F]">
                  {sheetTarget.spreadsheetTitle}
                </div>
                <div className="text-xs text-[#2B6E47] font-mono-nums break-all">
                  ID: {sheetTarget.spreadsheetId}
                </div>
              </div>
            </div>
            <a
              href={sheetTarget.spreadsheetUrl}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 rounded-full bg-white text-[#1F7546] text-xs font-semibold border border-[#BBE7CB] hover:bg-[#F5FFF9] inline-flex items-center gap-1.5 shrink-0"
            >
              เปิดใน Google Sheets
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-2xl bg-[#FFE4E8] border border-[#F5B7C2] px-4 py-3 text-sm text-[#9B223C] mb-4">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="rounded-2xl bg-[#E3F7EB] border border-[#B0E4C5] px-4 py-3 text-sm text-[#186039] mb-4">
            {successMsg}
          </div>
        )}

        {/* Option 1: Create new spreadsheet */}
        <div className="rounded-2xl bg-white/70 border border-white p-4 mb-4">
          <h3 className="font-cute font-semibold text-base text-[#3D2428] mb-2 flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-[#D95D78]" />
            สร้างไฟล์ Google Sheets ใหม่ให้อัตโนมัติ
          </h3>
          <p className="text-xs text-[#6E4A50] mb-3">
            ระบบจะสร้างสเปรดชีตพร้อมแท็บแยกสำหรับ ความพึงพอใจ, ตัวชี้วัด, บันทึกกิจกรรมการพยาบาล และเอกสาร
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newSheetTitle}
              onChange={(e) => setNewSheetTitle(e.target.value)}
              placeholder="ชื่อไฟล์ Google Sheets"
              className="flex-1 rounded-full bg-white px-4 py-2 text-sm border border-[#F2C9CE] focus:outline-none focus:ring-2 focus:ring-[#D95D78]"
            />
            <button
              type="button"
              disabled={busy || !getAccessToken()}
              onClick={handleCreateSheet}
              className="px-5 py-2 rounded-full bg-[#D95D78] hover:bg-[#C34964] disabled:opacity-50 text-white text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
            >
              {busy ? 'กำลังสร้าง...' : 'สร้างไฟล์ใหม่'}
            </button>
          </div>
        </div>

        {/* Option 2: Connect existing */}
        <form
          onSubmit={handleConnectExisting}
          className="rounded-2xl bg-white/70 border border-white p-4"
        >
          <h3 className="font-cute font-semibold text-base text-[#3D2428] mb-2 flex items-center gap-2">
            <Link2 className="w-4 h-4 text-[#4E80E2]" />
            หรือเชื่อมต่อไฟล์ Google Sheets ที่มีอยู่แล้ว
          </h3>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={sheetInput}
              onChange={(e) => setSheetInput(e.target.value)}
              placeholder="วาง URL ของ Google Sheets หรือ Spreadsheet ID"
              className="flex-1 rounded-full bg-white px-4 py-2 text-sm border border-[#F2C9CE] focus:outline-none focus:ring-2 focus:ring-[#4E80E2]"
            />
            <button
              type="submit"
              disabled={busy || !getAccessToken()}
              className="px-5 py-2 rounded-full bg-[#4E80E2] hover:bg-[#3A6ACC] disabled:opacity-50 text-white text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
            >
              เชื่อมต่อไฟล์นี้
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface SheetConfirmModalProps {
  pending: PendingSheetWrite | null;
  sheetTarget: SheetSyncTarget | null;
  onCancel: () => void;
}

export const SheetConfirmModal: React.FC<SheetConfirmModalProps> = ({
  pending,
  sheetTarget,
  onCancel,
}) => {
  const [submitting, setSubmitting] = useState(false);

  if (!pending) return null;

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await pending.onConfirm();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#3D2428]/40 backdrop-blur-sm">
      <div className="glass-ios w-full max-w-md rounded-3xl p-6 shadow-2xl">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-11 h-11 rounded-full bg-[#FFF2D6] text-[#A66E12] flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h3 className="font-cute text-lg font-bold text-[#3D2428]">
            {pending.title}
          </h3>
        </div>

        <p className="text-sm text-[#5A393E] leading-relaxed mb-4">
          {pending.description}
        </p>

        <div className="rounded-2xl bg-white/80 border border-white p-3.5 text-xs text-[#5A393E] space-y-1.5 mb-5">
          <div>
            <span className="font-semibold text-[#3D2428]">สเปรดชีตปลายทาง: </span>
            {sheetTarget?.spreadsheetTitle || 'ไม่ระบุ'}
          </div>
          <div>
            <span className="font-semibold text-[#3D2428]">ชื่อแท็บ (Sheet Tab): </span>
            {pending.tabName}
          </div>
          <div>
            <span className="font-semibold text-[#3D2428]">จำนวนรายการที่จะบันทึก/อัปเดต: </span>
            <span className="font-mono-nums">{pending.rowCount}</span> แถว
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="px-5 py-2.5 rounded-full bg-white/85 hover:bg-white text-[#5A393E] text-sm font-semibold border border-[#EED3D6] transition-colors cursor-pointer"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirm}
            className="px-6 py-2.5 rounded-full bg-[#1F7546] hover:bg-[#175B36] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {submitting ? 'กำลังบันทึก...' : 'ยืนยันบันทึกลง Google Sheets'}
          </button>
        </div>
      </div>
    </div>
  );
};
