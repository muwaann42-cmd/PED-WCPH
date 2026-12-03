export type ModuleId =
  | 'dashboard'
  | 'satisfaction'
  | 'indicators'
  | 'meetings'
  | 'supervision'
  | 'knowledge'
  | 'risk'
  | 'nursing-excel'
  | 'shift-roster'
  | 'staff-directory';

export interface PersonnelRecord {
  id: string;
  photoDataUrl?: string;
  fullName: string;
  nickname: string;
  role: string;
  birthDate: string; // YYYY-MM-DD
  phone: string;
  licenseNumber: string;
  licenseRenewalDate: string; // YYYY-MM-DD
}

export type ShiftCode =
  | ''
  | 'ช'
  | 'บ'
  | 'ด'
  | 'ช*'
  | 'บ*'
  | 'ช/บ*'
  | 'ช*/บ'
  | 'ด/บ'
  | 'ด/บ*'
  | 'O'
  | 'V'
  | 'ป'
  | 'ก';

export interface StaffMember {
  id: string;
  name: string;
  role: string;
}

export interface ShiftRosterMonth {
  staff: StaffMember[];
  shifts: Record<string, Record<string, ShiftCode>>; // staffId -> day("1".."31") -> ShiftCode
  note?: string;
}

export type ShiftRosterStore = Record<string, ShiftRosterMonth>; // "YYYY-MM" -> ShiftRosterMonth

export interface SatisfactionAttachment {
  id: string;
  name: string;
  dataUrl: string;
}

export interface SatisfactionEntry {
  id: string;
  date: string; // YYYY-MM-DD
  evaluatorName: string;
  scores: Record<string, number>; // key "1.1".."1.16" -> 1..5
  suggestion: string;
  attachments: SatisfactionAttachment[];
  createdAt: string;
}

export interface IndicatorRow {
  id: string;
  code: string;
  name: string;
  unit: string;
  target: string;
  months: Record<string, string>; // "01".."12"
}

export interface WardDocumentItem {
  id: string;
  category: 'meetings' | 'supervision' | 'knowledge' | 'risk';
  title: string;
  date: string;
  author: string;
  summary: string;
  riskLevel?: 'ต่ำ' | 'ปานกลาง' | 'สูง' | 'วิกฤต';
  fileId?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  createdAt: string;
}

export type ExcelRowType = 'section' | 'subsection' | 'item' | 'formula';

export interface NursingExcelRow {
  id: string;
  rowNo: string;
  label: string;
  sectionId: string;
  type: ExcelRowType;
  formulaType?: 'sum_children' | 'sepsis_death_rate' | 'sum_patient_types' | 'sum_activities';
  childIds?: string[];
  unit?: string;
}

// Monthly key "YYYY-MM" -> rowId -> day ("1".."31") -> number
export type NursingMonthlyGrid = Record<string, Record<string, Record<string, number>>>;

export interface SheetSyncTarget {
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
}

export interface PendingSheetWrite {
  title: string;
  description: string;
  tabName: string;
  rowCount: number;
  onConfirm: () => Promise<void>;
}
