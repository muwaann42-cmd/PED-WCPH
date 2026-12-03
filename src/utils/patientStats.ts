import { NursingMonthlyGrid } from '../types/ward';

export interface PatientTypeItem {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  count: number;
  percent: number;
  color: string;
}

export interface SpecialtyGroupItem {
  id: string;
  label: string;
  count: number;
  color: string;
}

export interface DailyPatientPoint {
  day: string;
  census: number;
  admit: number;
  discharge: number;
  type1: number;
  type2: number;
  type3: number;
  type4: number;
  typesTotal: number;
}

export interface MonthlyPatientStats {
  monthKey: string;
  daysInMonth: number;
  activeDaysCount: number;
  hasAnyData: boolean;
  admitNew: number;
  admitTransfer: number;
  admitTotal: number;
  dailyCensusTotal: number;
  avgDailyCensus: number;
  vipCount: number;
  discharged: number;
  referredOut: number;
  referredIn: number;
  sentOR: number;
  deaths: number;
  absconded: number;
  ama: number;
  forensic: number;
  procedures: {
    id: string;
    label: string;
    count: number;
  }[];
  patientTypes: PatientTypeItem[];
  patientTypesTotal: number;
  specialtyGroups: SpecialtyGroupItem[];
  sepsisAdmit: number;
  sepsisDeaths: number;
  appendicitisAdmit: number;
  dailySeries: DailyPatientPoint[];
}

export function getMonthsWithNursingData(grid: NursingMonthlyGrid): string[] {
  return Object.keys(grid)
    .filter((monthKey) => {
      const m = grid[monthKey];
      if (!m) return false;
      return Object.values(m).some((dayMap) =>
        Object.values(dayMap || {}).some((v) => (v || 0) > 0)
      );
    })
    .sort()
    .reverse();
}

export function computeMonthPatientStats(
  grid: NursingMonthlyGrid,
  monthKey: string
): MonthlyPatientStats {
  const [y, m] = monthKey.split('-').map(Number);
  const daysInMonth = y && m ? new Date(y, m, 0).getDate() : 31;
  const monthMap = grid[monthKey] || {};

  const getDayVal = (rowId: string, day: number): number =>
    monthMap[rowId]?.[String(day)] || 0;

  const sumRow = (rowId: string): number => {
    let total = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      total += getDayVal(rowId, d);
    }
    return total;
  };

  let activeDaysCount = 0;
  const dailySeries: DailyPatientPoint[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const census = getDayVal('stat-2', d);
    const admit = getDayVal('stat-1-1', d) + getDayVal('stat-1-2', d);
    const discharge = getDayVal('stat-22', d);
    const type1 = getDayVal('stat-25', d);
    const type2 = getDayVal('stat-26', d);
    const type3 = getDayVal('stat-27', d);
    const type4 = getDayVal('stat-28', d);
    const typesTotal = type1 + type2 + type3 + type4;

    if (census > 0 || admit > 0 || discharge > 0 || typesTotal > 0) {
      activeDaysCount++;
    }

    dailySeries.push({
      day: String(d),
      census,
      admit,
      discharge,
      type1,
      type2,
      type3,
      type4,
      typesTotal,
    });
  }

  const admitNew = sumRow('stat-1-1');
  const admitTransfer = sumRow('stat-1-2');
  const admitTotal = admitNew + admitTransfer;
  const dailyCensusTotal = sumRow('stat-2');
  const avgDailyCensus =
    activeDaysCount > 0 ? Number((dailyCensusTotal / activeDaysCount).toFixed(1)) : 0;

  const vipCount = sumRow('stat-3');
  const discharged = sumRow('stat-22');
  const referredOut = sumRow('stat-14');
  const referredIn = sumRow('stat-15');
  const sentOR = sumRow('stat-12');
  const deaths = sumRow('stat-13');
  const absconded = sumRow('stat-23');
  const ama = sumRow('stat-24');
  const forensic = sumRow('stat-16');

  const t1 = sumRow('stat-25');
  const t2 = sumRow('stat-26');
  const t3 = sumRow('stat-27');
  const t4 = sumRow('stat-28');
  const patientTypesTotal = t1 + t2 + t3 + t4;

  const calcPct = (val: number, total: number) =>
    total > 0 ? Number(((val / total) * 100).toFixed(1)) : 0;

  const patientTypes: PatientTypeItem[] = [
    {
      id: 'stat-25',
      label: 'ผู้ป่วยประเภท 1',
      shortLabel: 'ประเภท 1',
      description: 'ดูแลใกล้ชิด / สังเกตอาการต่อเนื่อง',
      count: t1,
      percent: calcPct(t1, patientTypesTotal),
      color: '#5CA4E8',
    },
    {
      id: 'stat-26',
      label: 'ผู้ป่วยประเภท 2',
      shortLabel: 'ประเภท 2',
      description: 'ต้องการการช่วยเหลือปานกลาง',
      count: t2,
      percent: calcPct(t2, patientTypesTotal),
      color: '#48B58F',
    },
    {
      id: 'stat-27',
      label: 'ผู้ป่วยประเภท 3',
      shortLabel: 'ประเภท 3',
      description: 'กึ่งวิกฤต / ต้องการการพยาบาลซับซ้อน',
      count: t3,
      percent: calcPct(t3, patientTypesTotal),
      color: '#E5A13B',
    },
    {
      id: 'stat-28',
      label: 'ผู้ป่วยประเภท 4',
      shortLabel: 'ประเภท 4',
      description: 'วิกฤต / เฝ้าระวังสูงพิเศษ',
      count: t4,
      percent: calcPct(t4, patientTypesTotal),
      color: '#D95D78',
    },
  ];

  const specialtyGroups: SpecialtyGroupItem[] = [
    { id: 'stat-7', label: 'กุมารอายุรกรรม', count: sumRow('stat-7'), color: '#D95D78' },
    { id: 'stat-4', label: 'อายุรกรรม', count: sumRow('stat-4'), color: '#5CA4E8' },
    { id: 'stat-5', label: 'ศัลยกรรมทั่วไป', count: sumRow('stat-5'), color: '#48B58F' },
    { id: 'stat-6', label: 'ศัลยกรรมกระดูก', count: sumRow('stat-6'), color: '#E5A13B' },
    { id: 'stat-11', label: 'ผู้ป่วยโรคติดต่อ', count: sumRow('stat-11'), color: '#8E6CE6' },
    { id: 'stat-8', label: 'ตา', count: sumRow('stat-8'), color: '#49B6C9' },
    { id: 'stat-9', label: 'หู คอ จมูก', count: sumRow('stat-9'), color: '#E87E64' },
    { id: 'stat-10', label: 'ทันตกรรม', count: sumRow('stat-10'), color: '#94A3B8' },
  ];

  const procedures = [
    { id: 'stat-17', label: 'เจาะท้อง', count: sumRow('stat-17') },
    { id: 'stat-18', label: 'เจาะปอด', count: sumRow('stat-18') },
    { id: 'stat-19', label: 'เจาะหลัง', count: sumRow('stat-19') },
    { id: 'stat-20', label: 'ให้เลือด', count: sumRow('stat-20') },
    { id: 'stat-21', label: 'พิษงูและซีรั่ม', count: sumRow('stat-21') },
  ];

  const sepsisAdmit = sumRow('sep-1');
  const sepsisDeaths = sumRow('sep-2');
  const appendicitisAdmit = sumRow('app-1-1') + sumRow('app-1-2') + sumRow('app-1-3');

  const hasAnyData =
    admitTotal > 0 ||
    dailyCensusTotal > 0 ||
    vipCount > 0 ||
    discharged > 0 ||
    patientTypesTotal > 0 ||
    specialtyGroups.some((g) => g.count > 0) ||
    procedures.some((p) => p.count > 0) ||
    sepsisAdmit > 0 ||
    appendicitisAdmit > 0;

  return {
    monthKey,
    daysInMonth,
    activeDaysCount,
    hasAnyData,
    admitNew,
    admitTransfer,
    admitTotal,
    dailyCensusTotal,
    avgDailyCensus,
    vipCount,
    discharged,
    referredOut,
    referredIn,
    sentOR,
    deaths,
    absconded,
    ama,
    forensic,
    procedures,
    patientTypes,
    patientTypesTotal,
    specialtyGroups,
    sepsisAdmit,
    sepsisDeaths,
    appendicitisAdmit,
    dailySeries,
  };
}

export function formatThaiMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
}
