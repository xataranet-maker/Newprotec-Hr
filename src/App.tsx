import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Sidebar } from './components/common/Sidebar';
import { TopBar, SyncStatusKind } from './components/common/TopBar';
import { Dashboard } from './components/common/Dashboard';
import { Login } from './components/common/Login';
import { PWAPrompt } from './components/common/PWAPrompt';
import { ProductionPlanTab } from './components/common/ProductionPlanTab';
import { ProductionPlanningHub } from './components/common/ProductionPlanningHub';
import { BackupRestore } from './components/common/BackupRestore';
import { DepartmentTimekeepingMatrix } from './components/common/DepartmentTimekeepingMatrix';
import { EmployeeProfile } from './components/hr/EmployeeProfile';
import { AppQRModal } from './components/common/AppQRModal';
import { AppDownloadModal } from './components/common/AppDownloadModal';
import { AttendanceQRKiosk } from './components/common/AttendanceQRKiosk';
import { AdminQRLoginScanner } from './components/common/AdminQRLoginScanner';
import { QrcodeStationLoginGate } from './components/common/QrcodeStationLoginGate';
import { AdminContactFooter } from './components/common/AdminContactFooter';
import { StaffPinGateScreen } from './components/common/StaffPinGateScreen';
import { GlassyWaveBackdrop } from './components/common/GlassyWaveBackdrop';
import { applyPageSeo } from './lib/seo';
import { staffNeedsFirstPinChange } from './lib/staffPin';
import {
  checkIsQrcodeGateUrl,
  QRCODE_STATION_ACCOUNT,
  updateQrcodeGateUrl,
} from './lib/qrLogin';
import { SecurityGateControl } from './components/security/SecurityGateControl';
import { AppCatalogBrochure } from './components/common/AppCatalogBrochure';
import { QrCode, ShieldOff, LogIn, Loader2 } from 'lucide-react';
import {
  parseStaffQrParamsFromUrl,
  setStaffQrParamsInUrl,
  clearStaffQrParamsFromUrl,
  isStaffQrEnabled,
  getStaffQrToken,
} from './lib/staffQr';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './lib/firebase';
import {
  MATRIX_UPDATED_EVENT,
  deleteEmployeeFromAllMatrixStorage,
  getAllStoredMatrixSnapshots,
  migrateLegacyQrPunchesFromMatrices,
  restoreStoredMatrixSnapshots,
  syncLeaveRegistrationToMatrices,
  removeLeaveRegistrationFromMatrices,
} from './lib/matrixTimekeeping';

// --- MULTI AUTO (NHÂN VIÊN & BẢNG CHẤM CÔNG) ---
import { MultiAutoStaff } from './components/multiauto/MultiAutoStaff';

// --- HC & NHÂN SỰ ---
import { HRAnnouncements } from './components/hr/HRAnnouncements';
import { HRStaffManagement } from './components/hr/HRStaffManagement';
import { HRAddStaff } from './components/hr/HRAddStaff';
import { HRContracts } from './components/hr/HRContracts';
import { HRAttendanceDiary } from './components/hr/HRAttendanceDiary';
import { HRTimekeeping } from './components/hr/HRTimekeeping';
import { HROvertime } from './components/hr/HROvertime';
import { HRLeaves } from './components/hr/HRLeaves';
import { HRPayroll } from './components/hr/HRPayroll';
import { HRSalaryTable } from './components/hr/HRSalaryTable';
import { HRSalarySlip } from './components/hr/HRSalarySlip';
import { HRAssets } from './components/hr/HRAssets';
import { HRDocuments } from './components/hr/HRDocuments';
import { HRTraining } from './components/hr/HRTraining';
import { HRAttendanceConfirmation } from './components/hr/HRAttendanceConfirmation';
import {
  LeaveRegistrationWorkbench,
  LEAVE_REGISTRATIONS_STORAGE_KEY,
  migrateLegacyEmployeeLeaves,
} from './components/hr/LeaveFormNPTFM007';

// --- ADMIN ---
import { AdminUserManagement } from './components/admin/AdminUserManagement';

import { ribbonData } from './data/ribbonData';
import {
  StaffRecord,
  UserAccount,
  Language,
  ContractRecord,
  OvertimeRecord,
  PayrollRecord,
  SalarySlipRecord,
  EmployeeSalaryConfig,
  HRAnnouncement,
  TimekeepingRecord,
  AssetRecord,
  TrainingRecord,
  DocumentRecord,
  AttendanceRecord,
  AttendanceCorrectionRequest,
  AttendanceConfirmationRecord,
  ProductionPlan,
  SalarySecurityConfig,
  LeaveRegistrationRecord,
  StaffLockType,
  AttendanceStatus,
  SecurityGateLogRecord,
} from './types';
import {
  SALARY_SECURITY_STORAGE_KEY,
  normalizeSalarySecurityConfig,
  canUserAccessSalarySlip,
} from './lib/salaryConfig';
import { translations } from './data/locales';
import { INITIAL_USERS, INITIAL_STAFF, INITIAL_ANNOUNCEMENTS } from './data/initialData';
import {
  resolveApiUrl,
  isPackagedAppShell,
  getConfiguredApiBaseUrl,
  setConfiguredApiBaseUrl,
} from './lib/apiBase';
import {
  INSTALLER_LINKS_STORAGE_KEY,
  InstallerDownloadLinks,
  normalizeInstallerLinks,
} from './lib/installerLinks';

const MAX_VERCEL_BATCH_BYTES = 1_500_000;
const FIRESTORE_MAX_SAFE_BYTES = 950_000;
const SESSION_USER_STORAGE_KEY = 'app_current_user';
const SESSION_TAB_STORAGE_KEY = 'app_active_tab';
const SESSION_ITEM_STORAGE_KEY = 'app_active_item';
const SESSION_VERIFIED_QR_STORAGE_KEY = 'app_verified_qr_pins';

const sanitizeSessionUser = (user: UserAccount): UserAccount => ({
  username: user.username,
  fullName: user.fullName,
  role: user.role,
  ...(user.employeeId ? { employeeId: user.employeeId } : {}),
  ...(user.department ? { department: user.department } : {}),
});

const getDefaultRouteForUser = (user: UserAccount): { tab: string; item: string } => {
  if (user.role === 'staff') {
    return { tab: 'home', item: 'personal_profile' };
  }
  if (user.role === 'qrcode') {
    return { tab: 'home', item: 'qr_attendance_kiosk' };
  }
  if (user.role === 'security') {
    return { tab: 'security', item: 'security_gate_log' };
  }
  return { tab: 'home', item: 'dashboard_home' };
};

const loadFromStorage = (key: string, defaultValue: any) => {
  try {
    const saved = localStorage.getItem(key);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.error('Storage Load Error', e);
  }
  return defaultValue;
};

const ensureSeededSystemUsers = (list: UserAccount[]): UserAccount[] => {
  let result = [...list];
  const systemUsernames = ['qrcode', 'an ninh'];
  systemUsernames.forEach((sysName) => {
    const exists = result.some((u) => u.username.trim().toLowerCase() === sysName);
    if (!exists) {
      const seed = INITIAL_USERS.find((u) => u.username.trim().toLowerCase() === sysName);
      if (seed) result = [...result, seed];
    }
  });
  return result;
};

const checkIsPublicCatalogUrl = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const catalogParam = (params.get('catalog') || '').toLowerCase();
    const modeParam = (params.get('mode') || '').toLowerCase();
    const hash = (window.location.hash || '').toLowerCase();
    return (
      catalogParam === '1' ||
      catalogParam === 'true' ||
      modeParam === 'catalog' ||
      hash === '#catalog'
    );
  } catch {
    return false;
  }
};

const updatePublicCatalogUrl = (open: boolean) => {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (open) {
      url.searchParams.set('catalog', '1');
      window.history.replaceState({}, '', url.toString());
    } else {
      url.searchParams.delete('catalog');
      if ((url.searchParams.get('mode') || '').toLowerCase() === 'catalog') {
        url.searchParams.delete('mode');
      }
      if (url.hash.toLowerCase() === '#catalog') {
        url.hash = '';
      }
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // ignore URL errors
  }
};

export default function App() {
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatusKind>('idle');
  const [syncDetail, setSyncDetail] = useState<string | null>(null);
  const [showSyncRepairModal, setShowSyncRepairModal] = useState(false);
  const [serverUrlInput, setServerUrlInput] = useState<string>(() => getConfiguredApiBaseUrl());
  const [serverTestFeedback, setServerTestFeedback] = useState<string | null>(null);
  const [isTestingServerUrl, setIsTestingServerUrl] = useState(false);
  const isInitialized = useRef(false);

  const [userAccounts, setUserAccounts] = useState<UserAccount[]>(() => {
    const saved = loadFromStorage('app_users', null);
    if (saved && saved.length > 0) return ensureSeededSystemUsers(saved);
    return INITIAL_USERS;
  });

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    const saved = loadFromStorage(SESSION_USER_STORAGE_KEY, null);
    if (saved && typeof saved === 'object' && typeof saved.username === 'string' && typeof saved.role === 'string') {
      return sanitizeSessionUser(saved as UserAccount);
    }
    return null;
  });
  const [qrRouteParams, setQrRouteParams] = useState<{ employeeId: string; token: string } | null>(() =>
    parseStaffQrParamsFromUrl()
  );
  const [isPublicCatalogOpen, setIsPublicCatalogOpen] = useState<boolean>(() =>
    checkIsPublicCatalogUrl()
  );
  const [isQrcodeGateOpen, setIsQrcodeGateOpen] = useState<boolean>(() =>
    checkIsQrcodeGateUrl()
  );
  const [initialSyncDone, setInitialSyncDone] = useState(false);
  const [viewingProfileStaff, setViewingProfileStaff] = useState<StaffRecord | null>(null);
  const [activeTab, setActiveTab] = useState<string>(() => {
    const savedTab = loadFromStorage(SESSION_TAB_STORAGE_KEY, 'home');
    return typeof savedTab === 'string' && savedTab ? savedTab : 'home';
  });
  const [activeItem, setActiveItem] = useState<string>(() => {
    const savedItem = loadFromStorage(SESSION_ITEM_STORAGE_KEY, 'dashboard_home');
    return typeof savedItem === 'string' && savedItem ? savedItem : 'dashboard_home';
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() =>
    loadFromStorage('app_sidebar_collapsed', false)
  );
  const [showAppQR, setShowAppQR] = useState(false);
  const [showAppDownloadModal, setShowAppDownloadModal] = useState(false);
  const [language, setLanguage] = useState<Language>(() => loadFromStorage('app_lang', 'vi'));
  const [verifiedQrPins, setVerifiedQrPins] = useState<Record<string, boolean>>(() => {
    const saved = loadFromStorage(SESSION_VERIFIED_QR_STORAGE_KEY, {});
    return saved && typeof saved === 'object' ? saved : {};
  });

  // --- PERSISTENT STATES (HOME, MULTI AUTO STAFF/TIMEKEEPING, HC & NS, ADMIN) ---
  const [staffRecords, setStaffRecords] = useState<StaffRecord[]>(() =>
    loadFromStorage('app_staff_records', INITIAL_STAFF.filter((s) => s.department === 'MULTI'))
  );
  const [hrStaff, setHrStaff] = useState<StaffRecord[]>(() =>
    loadFromStorage('app_hr_staff', INITIAL_STAFF.filter((s) => s.department === 'HR'))
  );
  const [attendanceHistory, setAttendanceHistory] = useState<AttendanceRecord[]>(() =>
    loadFromStorage('app_attendance_history', [])
  );
  const [attendanceConfirmations, setAttendanceConfirmations] = useState<AttendanceConfirmationRecord[]>(() =>
    loadFromStorage('app_att_confirmations', [])
  );
  const [contracts, setContracts] = useState<ContractRecord[]>(() => loadFromStorage('app_contracts', []));
  const [overtimeRecords, setOvertimeRecords] = useState<OvertimeRecord[]>(() =>
    loadFromStorage('app_overtime_records', [])
  );
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>(() =>
    loadFromStorage('app_payroll_records', [])
  );
  const [salarySlipRecords, setSalarySlipRecords] = useState<SalarySlipRecord[]>(() =>
    loadFromStorage('app_salary_slips', [])
  );
  const [salaryConfigs, setSalaryConfigs] = useState<EmployeeSalaryConfig[]>(() =>
    loadFromStorage('app_salary_configs', [])
  );
  const [timekeepingRecords, setTimekeepingRecords] = useState<TimekeepingRecord[]>(() =>
    loadFromStorage('app_timekeeping_records', [])
  );
  const [announcements, setAnnouncements] = useState<HRAnnouncement[]>(() =>
    loadFromStorage('app_announcements', INITIAL_ANNOUNCEMENTS)
  );
  const [hrAssets, setHrAssets] = useState<AssetRecord[]>(() => loadFromStorage('app_hr_assets', []));
  const [trainingRecords, setTrainingRecords] = useState<TrainingRecord[]>(() =>
    loadFromStorage('app_training_records', [])
  );
  const [documentRecords, setDocumentRecords] = useState<DocumentRecord[]>(() =>
    loadFromStorage('app_document_records', [])
  );
  const [attendanceRequests, setAttendanceRequests] = useState<AttendanceCorrectionRequest[]>(() =>
    loadFromStorage('app_attendance_requests', [])
  );
  const [productionPlans, setProductionPlans] = useState<ProductionPlan[]>(() =>
    loadFromStorage('app_production_plans', [])
  );
  const [salarySecurity, setSalarySecurity] = useState<SalarySecurityConfig>(() =>
    normalizeSalarySecurityConfig(loadFromStorage(SALARY_SECURITY_STORAGE_KEY, null))
  );
  const [leaveRecords, setLeaveRecords] = useState<LeaveRegistrationRecord[]>(() => {
    const existing = loadFromStorage(LEAVE_REGISTRATIONS_STORAGE_KEY, []) as LeaveRegistrationRecord[];
    const initialMulti = loadFromStorage(
      'app_staff_records',
      INITIAL_STAFF.filter((s) => s.department === 'MULTI')
    ) as StaffRecord[];
    const initialHr = loadFromStorage(
      'app_hr_staff',
      INITIAL_STAFF.filter((s) => s.department === 'HR')
    ) as StaffRecord[];
    return migrateLegacyEmployeeLeaves(
      Array.isArray(existing) ? existing : [],
      [...initialMulti, ...initialHr]
    );
  });
  const [securityLogs, setSecurityLogs] = useState<SecurityGateLogRecord[]>(() =>
    loadFromStorage('app_security_logs', [])
  );
  const [installerLinks, setInstallerLinks] = useState<InstallerDownloadLinks>(() =>
    normalizeInstallerLinks(loadFromStorage(INSTALLER_LINKS_STORAGE_KEY, null))
  );
  const [matrixVersion, setMatrixVersion] = useState(0);

  useEffect(() => {
    const migrated = migrateLegacyQrPunchesFromMatrices(true);
    if (migrated) {
      setMatrixVersion((v) => v + 1);
    }
    const onMatrixUpdated = () => setMatrixVersion((v) => v + 1);
    window.addEventListener(MATRIX_UPDATED_EVENT, onMatrixUpdated);
    return () => window.removeEventListener(MATRIX_UPDATED_EVENT, onMatrixUpdated);
  }, []);

  useEffect(() => {
    if (isPublicCatalogOpen) {
      applyPageSeo({
        title: 'Catalog Phần Mềm Quản Lý Nhân Sự HRM & Chấm Công | Newprotec Vina',
        description:
          'Khám phá hệ thống HR/HRM Newprotec Vina: chấm công QR Code, nhận diện khuôn mặt AI, quản lý hồ sơ nhân sự, hợp đồng, tăng ca, nghỉ phép và tính lương tự động.',
        keywords:
          'catalog phần mềm nhân sự, quản lý nhân sự, HRM, HR, chấm công QR code, chấm công khuôn mặt, tính lương, quản lý tăng ca, Newprotec Vina',
        canonicalSearch: '?catalog=1',
      });
      return;
    }

    if (isQrcodeGateOpen) {
      applyPageSeo({
        title: 'Trạm Chấm Công QRCODE - Newprotec Vina HRM',
        description: 'Cổng kết nối thiết bị chấm công QR Code và khuôn mặt tại xưởng Newprotec Vina.',
        noIndex: true,
      });
      return;
    }

    if (!currentUser) {
      applyPageSeo({
        title: 'Newprotec Vina HRM – Quản Lý Nhân Sự & Chấm Công Thông Minh',
        description:
          'Giải pháp phần mềm HR/HRM Newprotec Vina: quản lý nhân sự, chấm công QR Code và nhận diện khuôn mặt AI, tính công tăng ca, nghỉ phép, bảng lương và vận hành nhà máy.',
        keywords:
          'quản lý nhân sự, phần mềm quản lý nhân sự, chấm công, phần mềm chấm công, chấm công QR code, chấm công khuôn mặt, HR, HRM, hệ thống HRM, nhân sự tiền lương, quản lý tăng ca, xin nghỉ phép, Newprotec Vina',
      });
      return;
    }

    applyPageSeo({
      title: 'Newprotec Vina HRM – Hệ Thống Quản Lý Nhân Sự & Vận Hành',
      description:
        'Nền tảng quản trị nhân sự HRM, chấm công thông minh QR & Khuôn mặt, bảng lương và điều hành sản xuất MES Newprotec Vina.',
      noIndex: true,
    });
  }, [currentUser, isPublicCatalogOpen, isQrcodeGateOpen]);

  // --- AUTOMATIC PERSISTENCE INTO LOCALSTORAGE ---
  useEffect(() => {
    localStorage.setItem('app_users', JSON.stringify(userAccounts));
    localStorage.setItem('app_lang', JSON.stringify(language));
    localStorage.setItem('app_staff_records', JSON.stringify(staffRecords));
    localStorage.setItem('app_hr_staff', JSON.stringify(hrStaff));
    localStorage.setItem('app_attendance_history', JSON.stringify(attendanceHistory));
    localStorage.setItem('app_att_confirmations', JSON.stringify(attendanceConfirmations));
    localStorage.setItem('app_contracts', JSON.stringify(contracts));
    localStorage.setItem('app_overtime_records', JSON.stringify(overtimeRecords));
    localStorage.setItem('app_payroll_records', JSON.stringify(payrollRecords));
    localStorage.setItem('app_salary_slips', JSON.stringify(salarySlipRecords));
    localStorage.setItem('app_salary_configs', JSON.stringify(salaryConfigs));
    localStorage.setItem('app_timekeeping_records', JSON.stringify(timekeepingRecords));
    localStorage.setItem('app_announcements', JSON.stringify(announcements));
    localStorage.setItem('app_hr_assets', JSON.stringify(hrAssets));
    localStorage.setItem('app_training_records', JSON.stringify(trainingRecords));
    localStorage.setItem('app_document_records', JSON.stringify(documentRecords));
    localStorage.setItem('app_attendance_requests', JSON.stringify(attendanceRequests));
    localStorage.setItem('app_production_plans', JSON.stringify(productionPlans));
    localStorage.setItem(SALARY_SECURITY_STORAGE_KEY, JSON.stringify(salarySecurity));
    localStorage.setItem(LEAVE_REGISTRATIONS_STORAGE_KEY, JSON.stringify(leaveRecords));
    localStorage.setItem('app_security_logs', JSON.stringify(securityLogs));
    localStorage.setItem(INSTALLER_LINKS_STORAGE_KEY, JSON.stringify(installerLinks));
  }, [
    userAccounts,
    language,
    staffRecords,
    hrStaff,
    attendanceHistory,
    attendanceConfirmations,
    contracts,
    overtimeRecords,
    payrollRecords,
    salarySlipRecords,
    salaryConfigs,
    timekeepingRecords,
    announcements,
    hrAssets,
    trainingRecords,
    documentRecords,
    attendanceRequests,
    productionPlans,
    salarySecurity,
    leaveRecords,
    securityLogs,
    installerLinks,
  ]);

  const allStaff = useMemo(() => [...staffRecords, ...hrStaff], [staffRecords, hrStaff]);

  const matchedQrStaff = useMemo(() => {
    if (!qrRouteParams) return null;
    const normEmp = qrRouteParams.employeeId.trim().toLowerCase();
    return allStaff.find((s) => s.employeeId.trim().toLowerCase() === normEmp) || null;
  }, [qrRouteParams, allStaff]);

  const isQrAuthorized = useMemo(() => {
    if (!qrRouteParams || !matchedQrStaff) return false;
    return (
      isStaffQrEnabled(matchedQrStaff) &&
      getStaffQrToken(matchedQrStaff) === qrRouteParams.token
    );
  }, [qrRouteParams, matchedQrStaff]);

  const visibleTabs = useMemo(() => {
    return ribbonData
      .filter((tab) => {
        if (currentUser?.role === 'security') return tab.id === 'security';
        const roleAllowed = !tab.allowedRoles || (currentUser && tab.allowedRoles.includes(currentUser.role));
        if (tab.id === 'admin' && currentUser?.username.toLowerCase() === 'admin') return false;
        return roleAllowed;
      })
      .map((tab) => {
        if (currentUser?.role === 'staff' && tab.id === 'home') {
          return {
            ...tab,
            groups: tab.groups.map((grp) => ({
              ...grp,
              items: grp.items.filter((item) => item.id === 'personal_profile' || item.id === 'home_announcements'),
            })),
          };
        }
        if (currentUser?.role === 'qrcode' && tab.id === 'home') {
          return {
            ...tab,
            groups: tab.groups.map((grp) => ({
              ...grp,
              items: grp.items.filter((item) => item.id === 'qr_attendance_kiosk'),
            })),
          };
        }
        return {
          ...tab,
          groups: tab.groups.map((grp) => ({
            ...grp,
            items: grp.items.filter(
              (item) => !item.allowedRoles || (currentUser && item.allowedRoles.includes(currentUser.role))
            ),
          })),
        };
      });
  }, [currentUser]);

  const currentTab = useMemo(() => visibleTabs.find((t) => t.id === activeTab), [visibleTabs, activeTab]);
  const currentItem = useMemo(() => {
    if (!currentTab) return null;
    for (const group of currentTab.groups) {
      const item = group.items.find((i) => i.id === activeItem);
      if (item) return item;
    }
    return null;
  }, [currentTab, activeItem]);

  const handleNavigate = useCallback(
    (itemId: string) => {
      for (const tab of visibleTabs) {
        for (const group of tab.groups) {
          if (group.items.some((i) => i.id === itemId)) {
            setActiveTab(tab.id);
            setActiveItem(itemId);
            return;
          }
        }
      }
      setActiveItem(itemId);
    },
    [visibleTabs]
  );

  const hasPulledInitial = useRef(false);
  const skipNextAutoPush = useRef(false);
  const isSyncingRef = useRef(false);
  const pendingPushRef = useRef(false);

  const buildCurrentState = useCallback(
    () => ({
      userAccounts,
      staffRecords,
      hrStaff,
      attendanceHistory,
      attendanceConfirmations,
      contracts,
      overtimeRecords,
      payrollRecords,
      salarySlipRecords,
      salaryConfigs,
      timekeepingRecords,
      announcements,
      hrAssets,
      trainingRecords,
      documentRecords,
      attendanceRequests,
      productionPlans,
      salarySecurity,
      leaveRecords,
      securityLogs,
      installerLinks,
      matrixSnapshots: getAllStoredMatrixSnapshots(),
      language,
    }),
    [
      userAccounts,
      staffRecords,
      hrStaff,
      attendanceHistory,
      attendanceConfirmations,
      contracts,
      overtimeRecords,
      payrollRecords,
      salarySlipRecords,
      salaryConfigs,
      timekeepingRecords,
      announcements,
      hrAssets,
      trainingRecords,
      documentRecords,
      attendanceRequests,
      productionPlans,
      salarySecurity,
      leaveRecords,
      securityLogs,
      installerLinks,
      matrixVersion,
      language,
    ]
  );

  const latestStateRef = useRef(buildCurrentState());
  useEffect(() => {
    latestStateRef.current = buildCurrentState();
  }, [buildCurrentState]);

  const applySyncedState = useCallback((s: Record<string, any>) => {
    if (!s || typeof s !== 'object') return;
    skipNextAutoPush.current = true;
    if (Array.isArray(s.userAccounts) && s.userAccounts.length > 0) {
      setUserAccounts(ensureSeededSystemUsers(s.userAccounts));
    }
    if (s.language) setLanguage(s.language);
    if (Array.isArray(s.staffRecords)) setStaffRecords(s.staffRecords);
    if (Array.isArray(s.hrStaff)) setHrStaff(s.hrStaff);
    if (Array.isArray(s.attendanceHistory)) setAttendanceHistory(s.attendanceHistory);
    if (Array.isArray(s.attendanceConfirmations)) setAttendanceConfirmations(s.attendanceConfirmations);
    if (Array.isArray(s.contracts)) setContracts(s.contracts);
    if (Array.isArray(s.overtimeRecords)) setOvertimeRecords(s.overtimeRecords);
    if (Array.isArray(s.payrollRecords)) setPayrollRecords(s.payrollRecords);
    if (Array.isArray(s.salarySlipRecords)) setSalarySlipRecords(s.salarySlipRecords);
    if (Array.isArray(s.salaryConfigs)) setSalaryConfigs(s.salaryConfigs);
    if (Array.isArray(s.timekeepingRecords)) setTimekeepingRecords(s.timekeepingRecords);
    if (Array.isArray(s.announcements)) setAnnouncements(s.announcements);
    if (Array.isArray(s.hrAssets)) setHrAssets(s.hrAssets);
    if (Array.isArray(s.trainingRecords)) setTrainingRecords(s.trainingRecords);
    if (Array.isArray(s.documentRecords)) setDocumentRecords(s.documentRecords);
    if (Array.isArray(s.attendanceRequests)) setAttendanceRequests(s.attendanceRequests);
    if (Array.isArray(s.productionPlans)) setProductionPlans(s.productionPlans);
    if (Array.isArray(s.leaveRecords)) setLeaveRecords(s.leaveRecords);
    if (Array.isArray(s.securityLogs)) setSecurityLogs(s.securityLogs);
    if (s.salarySecurity && typeof s.salarySecurity === 'object') {
      setSalarySecurity(normalizeSalarySecurityConfig(s.salarySecurity));
    }
    if (s.installerLinks && typeof s.installerLinks === 'object') {
      setInstallerLinks(normalizeInstallerLinks(s.installerLinks));
    }
    if (s.matrixSnapshots && typeof s.matrixSnapshots === 'object') {
      restoreStoredMatrixSnapshots(s.matrixSnapshots);
    }
  }, []);

  // --- SYNC ENGINE (VERCEL TURSO PRIMARY + FIRESTORE SECONDARY FALLBACK) ---
  const performSync = useCallback(
    async (isPush: boolean, options?: { manual?: boolean }) => {
      if (isSyncingRef.current) {
        if (isPush) {
          pendingPushRef.current = true;
        }
        return;
      }
      isSyncingRef.current = true;
      setIsSyncing(true);
      try {
        const state = latestStateRef.current;
        const actor = currentUser?.fullName || currentUser?.username || 'system';
        const syncApiUrl = resolveApiUrl('/api/sync');
        let tursoSynced = false;
        let firestoreSynced = false;
        let resolvedProvider: 'turso' | 'local-sqlite' | null = null;
        let resolvedHost: string | null = null;
        let tursoErrorMsg = '';
        let firestoreErrorMsg = '';

        const parseJsonSafely = async <T,>(
          res: Response
        ): Promise<{ ok: boolean; data?: T; error?: string }> => {
          const text = await res.text();
          if (!text) {
            return { ok: false, error: `Máy chủ trả về phản hồi trống (HTTP ${res.status})` };
          }
          const trimmed = text.trim();
          if (trimmed.startsWith('<')) {
            return {
              ok: false,
              error:
                'Không tìm thấy API /api/sync trên địa chỉ hiện tại (trả về trang HTML). Nếu đang mở app cài đặt hoặc bản xem trước tĩnh, hãy bấm "Lỗi Cloud" để nhập địa chỉ Web Vercel.',
            };
          }
          try {
            return { ok: true, data: JSON.parse(trimmed) as T };
          } catch {
            return { ok: false, error: `Phản hồi không hợp lệ (HTTP ${res.status})` };
          }
        };

        const parseErrorResponse = async (res: Response): Promise<string> => {
          try {
            const parsed = await parseJsonSafely<{ error?: string }>(res);
            if (parsed.ok && parsed.data?.error) return parsed.data.error;
            if (!parsed.ok && parsed.error) return parsed.error;
            return `HTTP ${res.status}`;
          } catch {
            return `HTTP ${res.status}`;
          }
        };

        const pushStateInBatches = async (
          payloadObj: Record<string, unknown>,
          pushActor: string
        ): Promise<{ ok: boolean; provider?: 'turso' | 'local-sqlite'; databaseHost?: string | null; error?: string }> => {
          const encoder = new TextEncoder();
          const entries = Object.entries(payloadObj).filter(([, v]) => v !== undefined);
          const batches: Record<string, unknown>[] = [];
          let currentBatch: Record<string, unknown> = {};
          let currentBytes = 64;

          for (const [key, value] of entries) {
            const entryBytes = encoder.encode(JSON.stringify({ [key]: value })).length;
            if (Object.keys(currentBatch).length > 0 && currentBytes + entryBytes > MAX_VERCEL_BATCH_BYTES) {
              batches.push(currentBatch);
              currentBatch = { [key]: value };
              currentBytes = 64 + entryBytes;
            } else {
              currentBatch[key] = value;
              currentBytes += entryBytes;
            }
          }
          if (Object.keys(currentBatch).length > 0) {
            batches.push(currentBatch);
          }

          let lastProvider: 'turso' | 'local-sqlite' | undefined;
          let lastHost: string | null | undefined;
          for (const batch of batches) {
            const res = await fetch(syncApiUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'PUSH',
                actor: pushActor,
                data: batch,
              }),
            });
            if (!res.ok) {
              return { ok: false, error: await parseErrorResponse(res) };
            }
            const parsedPush = await parseJsonSafely<{
              success?: boolean;
              provider?: 'turso' | 'local-sqlite';
              databaseHost?: string | null;
              error?: string;
            }>(res);
            if (!parsedPush.ok || !parsedPush.data) {
              return { ok: false, error: parsedPush.error || 'Đồng bộ Turso thất bại' };
            }
            const result = parsedPush.data;
            if (!result?.success) {
              return { ok: false, error: result?.error || 'Đồng bộ Turso thất bại' };
            }
            lastProvider = result.provider;
            lastHost = result.databaseHost;
          }
          return { ok: true, provider: lastProvider, databaseHost: lastHost };
        };

        try {
          if (isPush) {
            const pushRes = await pushStateInBatches(state, actor);
            if (pushRes.ok) {
              tursoSynced = true;
              resolvedProvider = pushRes.provider || 'turso';
              resolvedHost = pushRes.databaseHost || null;
            } else if (pushRes.error) {
              tursoErrorMsg = pushRes.error;
            }
          } else {
            const res = await fetch(syncApiUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'PULL',
                actor,
              }),
            });

            if (res.ok) {
              const parsedPull = await parseJsonSafely<{
                success?: boolean;
                empty?: boolean;
                data?: Record<string, unknown>;
                provider?: 'turso' | 'local-sqlite';
                databaseHost?: string | null;
                error?: string;
              }>(res);
              if (parsedPull.ok && parsedPull.data?.success) {
                const result = parsedPull.data;
                tursoSynced = true;
                resolvedProvider = result.provider || 'turso';
                resolvedHost = result.databaseHost || null;
                if (!result.empty && result.data && Object.keys(result.data).length > 0) {
                  applySyncedState(result.data);
                } else if (result.empty) {
                  await pushStateInBatches(state, 'initial-seed').catch(() => null);
                }
              } else {
                tursoErrorMsg =
                  parsedPull.data?.error || parsedPull.error || 'Không thể tải dữ liệu từ Turso';
              }
            } else {
              tursoErrorMsg = await parseErrorResponse(res);
            }
          }
        } catch (tursoErr) {
          tursoErrorMsg =
            tursoErr instanceof Error ? tursoErr.message : 'Không kết nối được tới API máy chủ';
          console.warn('Turso API sync fallback:', tursoErr);
        }

        if (!tursoSynced) {
          const docRef = doc(db, 'app_state', 'factory_data');
          if (isPush) {
            try {
              const cleanJson = JSON.stringify(state);
              const serializedBytes = new TextEncoder().encode(cleanJson).length;
              if (serializedBytes <= FIRESTORE_MAX_SAFE_BYTES) {
                const sanitizedState = JSON.parse(cleanJson) as Record<string, unknown>;
                await setDoc(docRef, { ...sanitizedState, updatedAt: new Date().toISOString() });
                firestoreSynced = true;
              } else {
                firestoreErrorMsg = 'Dữ liệu vượt giới hạn 1MB của Firestore fallback';
              }
            } catch (fsErr) {
              firestoreErrorMsg =
                fsErr instanceof Error ? fsErr.message : 'Lỗi ghi Firestore fallback';
              console.warn('Firestore write fallback', fsErr);
            }
          } else {
            try {
              const docSnap = await getDoc(docRef);
              if (docSnap) {
                firestoreSynced = true;
                if (docSnap.exists()) {
                  applySyncedState(docSnap.data());
                }
              }
            } catch (fsErr) {
              firestoreErrorMsg =
                fsErr instanceof Error ? fsErr.message : 'Lỗi đọc Firestore fallback';
              console.warn('Firestore get fallback', fsErr);
            }
          }
        }

        if (tursoSynced) {
          hasPulledInitial.current = true;
          setLastSyncTime(new Date().toLocaleTimeString('vi-VN'));
          if (resolvedProvider === 'turso') {
            setSyncStatus('turso');
            setSyncDetail(
              `Đã kết nối Vercel Turso (database-newprotec${resolvedHost ? ` · ${resolvedHost}` : ''})`
            );
          } else {
            setSyncStatus('local');
            setSyncDetail('Đang lưu Local SQLite (chưa cấu hình TURSO_DATABASE_URL)');
          }
        } else if (firestoreSynced) {
          hasPulledInitial.current = true;
          setLastSyncTime(new Date().toLocaleTimeString('vi-VN'));
          setSyncStatus('firestore');
          setSyncDetail(
            `Đang dùng Firestore dự phòng — API Vercel lỗi: ${tursoErrorMsg || 'Không phản hồi'}`
          );
          if (options?.manual) {
            setServerUrlInput(getConfiguredApiBaseUrl());
            setServerTestFeedback(null);
            setShowSyncRepairModal(true);
          }
        } else {
          const combinedErr =
            tursoErrorMsg && firestoreErrorMsg
              ? `${tursoErrorMsg} | Dự phòng Firestore: ${firestoreErrorMsg}`
              : tursoErrorMsg || firestoreErrorMsg || 'Không thể kết nối máy chủ Vercel & Firestore';
          setSyncStatus('error');
          setSyncDetail(`Mất kết nối đồng bộ: ${combinedErr}`);
          if (options?.manual) {
            setServerUrlInput(getConfiguredApiBaseUrl());
            setServerTestFeedback(null);
            setShowSyncRepairModal(true);
          }
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Lỗi đồng bộ không xác định';
        setSyncStatus('error');
        setSyncDetail(`Mất kết nối đồng bộ: ${msg}`);
        console.warn('Sync offline fallback active', e);
      } finally {
        if (!isPush) {
          setInitialSyncDone(true);
        }
        isSyncingRef.current = false;
        setIsSyncing(false);
        if (pendingPushRef.current) {
          pendingPushRef.current = false;
          window.setTimeout(() => {
            performSync(true);
          }, 150);
        }
      }
    },
    [applySyncedState, currentUser]
  );

  useEffect(() => {
    if (!isInitialized.current) {
      isInitialized.current = true;
      performSync(false);
    }
    const fallbackTimer = window.setTimeout(() => {
      setInitialSyncDone(true);
    }, 3500);
    return () => window.clearTimeout(fallbackTimer);
  }, [performSync]);

  // Persist login session, active tab/item, and QR verification state for background/tray resume
  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem(SESSION_USER_STORAGE_KEY, JSON.stringify(sanitizeSessionUser(currentUser)));
        localStorage.setItem(SESSION_TAB_STORAGE_KEY, JSON.stringify(activeTab));
        localStorage.setItem(SESSION_ITEM_STORAGE_KEY, JSON.stringify(activeItem));
      } else {
        localStorage.removeItem(SESSION_USER_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [currentUser, activeTab, activeItem]);

  useEffect(() => {
    try {
      localStorage.setItem(SESSION_VERIFIED_QR_STORAGE_KEY, JSON.stringify(verifiedQrPins));
    } catch {
      // ignore storage errors
    }
  }, [verifiedQrPins]);

  // Keep restored activeTab / activeItem aligned with user permissions
  useEffect(() => {
    if (!currentUser || visibleTabs.length === 0) return;
    const isCurrentValid = visibleTabs.some(
      (t) =>
        t.id === activeTab &&
        t.groups.some((g) => g.items.some((item) => item.id === activeItem))
    );
    if (!isCurrentValid) {
      const def = getDefaultRouteForUser(currentUser);
      setActiveTab(def.tab);
      setActiveItem(def.item);
    }
  }, [currentUser, visibleTabs, activeTab, activeItem]);

  // Refresh data silently when user brings app back from background / system tray
  const lastResumeSyncRef = useRef<number>(0);
  useEffect(() => {
    const handleVisibilityResume = () => {
      if (document.visibilityState !== 'visible') return;
      const nowMs = Date.now();
      if (nowMs - lastResumeSyncRef.current < 30_000) return;
      lastResumeSyncRef.current = nowMs;
      if (hasPulledInitial.current) {
        void performSync(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityResume);
    return () => document.removeEventListener('visibilitychange', handleVisibilityResume);
  }, [performSync]);

  useEffect(() => {
    if (!hasPulledInitial.current || (!currentUser && !isQrAuthorized)) return;
    if (skipNextAutoPush.current) {
      skipNextAutoPush.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      performSync(true);
    }, 2500);

    return () => window.clearTimeout(timer);
  }, [buildCurrentState, currentUser, isQrAuthorized, performSync]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'm' || e.key === 'M') {
        if (window.innerWidth < 768) {
          setIsSidebarOpen((prev) => !prev);
        } else {
          setIsSidebarCollapsed((prev) => !prev);
        }
      } else if (e.key === 'Escape') {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    localStorage.setItem('app_sidebar_collapsed', JSON.stringify(isSidebarCollapsed));
  }, [isSidebarCollapsed]);

  const handleUpdateStaffInfo = useCallback(
    (updatedStaff: StaffRecord) => {
      const targetNorm = updatedStaff.employeeId.trim().toLowerCase();
      const updater = (prev: StaffRecord[]) =>
        prev.map((s) =>
          s.employeeId.trim().toLowerCase() === targetNorm ? { ...s, ...updatedStaff } : s
        );

      setStaffRecords(updater);
      setHrStaff(updater);

      if (updatedStaff.securityPin !== undefined) {
        const nextPin = updatedStaff.securityPin;
        setUserAccounts((prev) =>
          prev.map((u) =>
            u.role === 'staff' && u.username.trim().toLowerCase() === targetNorm
              ? { ...u, password: nextPin }
              : u
          )
        );
        if (staffNeedsFirstPinChange(updatedStaff)) {
          setVerifiedQrPins((prev) => {
            if (!prev[updatedStaff.employeeId]) return prev;
            const copy = { ...prev };
            delete copy[updatedStaff.employeeId];
            return copy;
          });
        }
      }
    },
    []
  );

  const handleRecordSecurityScan = useCallback(
    (staff: StaffRecord, direction: 'IN' | 'OUT'): SecurityGateLogRecord => {
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const d = String(now.getDate()).padStart(2, '0');
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const ss = String(now.getSeconds()).padStart(2, '0');

      const record: SecurityGateLogRecord = {
        id: Date.now(),
        employeeId: staff.employeeId,
        fullName: staff.fullName,
        department: staff.department || 'MULTI',
        position: staff.position || 'Nhân viên',
        direction,
        timestamp: now.toISOString(),
        date: `${y}-${m}-${d}`,
        dateStr: `${d}/${m}/${y}`,
        timeStr: `${hh}:${mm}:${ss}`,
        badgeIssued: Boolean(staff.badgeIssued),
        recordedBy: currentUser?.fullName || currentUser?.username || 'AN NINH',
      };
      setSecurityLogs((prev) => [record, ...prev]);
      return record;
    },
    [currentUser]
  );

  const handleUpdateSecurityDirection = useCallback((logId: number, direction: 'IN' | 'OUT') => {
    setSecurityLogs((prev) =>
      prev.map((item) => (item.id === logId ? { ...item, direction } : item))
    );
  }, []);

  const handleUpdateAvatar = useCallback(
    (newUrl: string) => {
      if (!currentUser?.employeeId) return;
      const staff = allStaff.find((s) => s.employeeId === currentUser.employeeId);
      if (staff) handleUpdateStaffInfo({ ...staff, avatarUrl: newUrl });
    },
    [currentUser, allStaff, handleUpdateStaffInfo]
  );

  const handleDeleteStaffCompletely = useCallback((staff: StaffRecord) => {
    const normId = staff.employeeId.trim().toLowerCase();
    const targetNumericId = staff.id;

    setStaffRecords((prev) =>
      prev.filter((s) => s.employeeId.trim().toLowerCase() !== normId && s.id !== targetNumericId)
    );
    setHrStaff((prev) =>
      prev.filter((s) => s.employeeId.trim().toLowerCase() !== normId && s.id !== targetNumericId)
    );
    setAttendanceHistory((prev) =>
      prev.filter((r) => r.employeeId.trim().toLowerCase() !== normId)
    );
    setOvertimeRecords((prev) =>
      prev.filter((r) => r.employeeId.trim().toLowerCase() !== normId && r.staffId !== targetNumericId)
    );
    setAttendanceConfirmations((prev) =>
      prev.filter((c) => c.employeeId.trim().toLowerCase() !== normId)
    );
    setContracts((prev) =>
      prev.filter((c) => c.employeeId.trim().toLowerCase() !== normId)
    );
    setSalarySlipRecords((prev) =>
      prev.filter((s) => s.employeeId.trim().toLowerCase() !== normId)
    );
    setSalaryConfigs((prev) =>
      prev.filter((c) => c.employeeId.trim().toLowerCase() !== normId)
    );
    setTimekeepingRecords((prev) =>
      prev.filter((t) => t.employeeId.trim().toLowerCase() !== normId)
    );
    setAttendanceRequests((prev) =>
      prev.filter((req) => req.employeeId.trim().toLowerCase() !== normId)
    );
    setLeaveRecords((prev) =>
      prev.filter((r) => r.employeeId.trim().toLowerCase() !== normId)
    );
    try {
      localStorage.removeItem(`app_employee_leaves_${staff.employeeId}`);
    } catch {
      // ignore
    }
    setUserAccounts((prev) =>
      prev.filter(
        (u) =>
          u.username.toLowerCase() === 'admin' ||
          !u.employeeId ||
          u.employeeId.trim().toLowerCase() !== normId
      )
    );
    setViewingProfileStaff((prev) =>
      prev && prev.employeeId.trim().toLowerCase() === normId ? null : prev
    );

    deleteEmployeeFromAllMatrixStorage(staff.employeeId);
  }, []);

  const handleAddLeaveRecord = useCallback(
    (record: LeaveRegistrationRecord) => {
      setLeaveRecords((prev) => [record, ...prev]);
      syncLeaveRegistrationToMatrices(record, allStaff);
    },
    [allStaff]
  );

  const handleDeleteLeaveRecord = useCallback(
    (id: number) => {
      setLeaveRecords((prev) => prev.filter((r) => r.id !== id));
      removeLeaveRegistrationFromMatrices(id, allStaff);
    },
    [allStaff]
  );

  const handleUpdateStaffLockStatus = useCallback(
    (staff: StaffRecord, shouldLock: boolean, lockType: StaffLockType, lockedDay?: number) => {
      const normId = staff.employeeId.trim().toLowerCase();
      const applyUpdate = (list: StaffRecord[]) =>
        list.map((s) => {
          if (s.employeeId.trim().toLowerCase() !== normId) return s;
          return {
            ...s,
            isLocked: shouldLock,
            lockType: shouldLock ? lockType : undefined,
            lockedDay: shouldLock ? lockedDay : undefined,
            attendance: shouldLock
              ? lockType === 'REGIME_LEAVE'
                ? ('Nghỉ chế độ' as AttendanceStatus)
                : ('Đã nghỉ việc' as AttendanceStatus)
              : s.attendance === 'Đã nghỉ việc' ||
                (s.attendance as string) === 'Đã thôi việc' ||
                (s.attendance as string) === 'Nghỉ chế độ'
              ? ('Đúng giờ' as AttendanceStatus)
              : s.attendance,
          };
        });
      setStaffRecords(applyUpdate);
      setHrStaff(applyUpdate);
    },
    []
  );

  const handleLogin = useCallback((user: UserAccount) => {
    const cleanUser = sanitizeSessionUser(user);
    const defaultRoute = getDefaultRouteForUser(cleanUser);
    setViewingProfileStaff(null);
    setCurrentUser(cleanUser);
    setActiveTab(defaultRoute.tab);
    setActiveItem(defaultRoute.item);
    try {
      localStorage.setItem(SESSION_USER_STORAGE_KEY, JSON.stringify(cleanUser));
      localStorage.setItem(SESSION_TAB_STORAGE_KEY, JSON.stringify(defaultRoute.tab));
      localStorage.setItem(SESSION_ITEM_STORAGE_KEY, JSON.stringify(defaultRoute.item));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleLogout = useCallback(() => {
    try {
      localStorage.removeItem(SESSION_USER_STORAGE_KEY);
      localStorage.removeItem(SESSION_TAB_STORAGE_KEY);
      localStorage.removeItem(SESSION_ITEM_STORAGE_KEY);
      localStorage.removeItem(SESSION_VERIFIED_QR_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    setViewingProfileStaff(null);
    setVerifiedQrPins({});
    setCurrentUser(null);
  }, []);

  // Auto-logout locked employee accounts if admin locked them while app was in background
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'staff') return;
    const empKey = (currentUser.employeeId || currentUser.username).trim().toLowerCase();
    const matched = allStaff.find((s) => s.employeeId.trim().toLowerCase() === empKey);
    if (matched?.isLocked) {
      handleLogout();
    }
  }, [currentUser, allStaff, handleLogout]);

  if (!currentUser) {
    if (qrRouteParams) {
      if (!initialSyncDone && !matchedQrStaff) {
        return (
          <div className="min-h-dvh bg-[#020810] text-slate-100 flex items-center justify-center safe-area-page relative overflow-hidden">
            <GlassyWaveBackdrop variant="vivid" />
            <div className="relative z-10 bg-slate-900/85 backdrop-blur-xl border border-slate-800 rounded-2xl p-6 max-w-sm w-full text-center space-y-3 shadow-2xl">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                Đang tải hồ sơ qua Mã QR...
              </h2>
              <p className="text-xs text-slate-400">
                Đang đồng bộ và xác thực quyền truy cập cho mã nhân viên{' '}
                <span className="font-mono text-cyan-300 font-bold">{qrRouteParams.employeeId}</span>.
              </p>
            </div>
          </div>
        );
      }

      if (isQrAuthorized && matchedQrStaff) {
        const needsChange = staffNeedsFirstPinChange(matchedQrStaff);
        const isVerifiedForSession = verifiedQrPins[matchedQrStaff.employeeId];

        if (needsChange || !isVerifiedForSession) {
          return (
            <StaffPinGateScreen
              staff={matchedQrStaff}
              mode={needsChange ? 'force_change' : 'verify'}
              contextLabel="Truy Cập Nhanh Bằng Mã QR"
              onSuccessChangePin={(newPin) => {
                handleUpdateStaffInfo({
                  ...matchedQrStaff,
                  securityPin: newPin,
                  mustChangePin: false,
                  pinUpdatedAt: new Date().toLocaleString('vi-VN'),
                  pinUpdatedBy: matchedQrStaff.employeeId,
                });
                setVerifiedQrPins((prev) => ({
                  ...prev,
                  [matchedQrStaff.employeeId]: true,
                }));
              }}
              onSuccessVerify={() => {
                setVerifiedQrPins((prev) => ({
                  ...prev,
                  [matchedQrStaff.employeeId]: true,
                }));
              }}
              onBackToLogin={() => {
                clearStaffQrParamsFromUrl();
                setQrRouteParams(null);
              }}
            />
          );
        }

        const qrUser: UserAccount = {
          username: matchedQrStaff.employeeId,
          fullName: matchedQrStaff.fullName,
          role: 'staff',
          employeeId: matchedQrStaff.employeeId,
          department: matchedQrStaff.department || 'MULTI',
        };

        return (
          <div className="min-h-dvh bg-[#020810] text-slate-100 flex flex-col safe-area-inset-shell relative overflow-hidden">
            <GlassyWaveBackdrop variant="balanced" />
            <header className="relative z-10 h-14 bg-[#07111e]/80 backdrop-blur-xl border-b border-slate-800/90 px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-400 shrink-0">
                  <QrCode className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white tracking-wider uppercase truncate">
                    NEWPROTEC V2.0 · TRUY CẬP NHANH HỒ SƠ QR
                  </div>
                  <div className="text-[11px] text-cyan-400 font-mono truncate">
                    {matchedQrStaff.fullName} · {matchedQrStaff.employeeId}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  clearStaffQrParamsFromUrl();
                  setQrRouteParams(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
              >
                <LogIn className="w-3.5 h-3.5 text-cyan-400" />
                <span>Đăng Nhập Hệ Thống</span>
              </button>
            </header>

            <main className="relative z-10 flex-1 overflow-y-auto custom-scrollbar">
              <EmployeeProfile
                currentUser={qrUser}
                staffInfo={matchedQrStaff}
                allStaff={allStaff}
                contracts={contracts}
                salarySlips={salarySlipRecords}
                payrollRecords={payrollRecords}
                overtimeRecords={overtimeRecords}
                announcements={announcements}
                timekeepingRecords={timekeepingRecords}
                attendanceRequests={attendanceRequests}
                onRequestCorrection={(req) => setAttendanceRequests([req, ...attendanceRequests])}
                attendanceConfirmations={attendanceConfirmations}
                onUpdateAttendanceConfirmation={setAttendanceConfirmations}
                salaryConfigs={salaryConfigs}
                leaveRecords={leaveRecords}
                onAddLeaveRecord={handleAddLeaveRecord}
                onDeleteLeaveRecord={handleDeleteLeaveRecord}
                onUpdateStaffInfo={handleUpdateStaffInfo}
                onUpdateAvatar={(newUrl) => handleUpdateStaffInfo({ ...matchedQrStaff, avatarUrl: newUrl })}
                viewerHasSalaryAccess={true}
                isQrDirectAccess={true}
                canManageQr={false}
                canManualAttendance={false}
              />
            </main>
            <PWAPrompt installerLinks={installerLinks} />
          </div>
        );
      }

      const deniedReason = !matchedQrStaff
        ? `Không tìm thấy hồ sơ nhân viên với mã "${qrRouteParams.employeeId}".`
        : !isStaffQrEnabled(matchedQrStaff)
        ? `Quyền truy cập nhanh qua Mã QR cho nhân viên ${matchedQrStaff.fullName} (${matchedQrStaff.employeeId}) hiện đang bị TẮT bởi quản trị viên HC & NS.`
        : `Mã QR của nhân viên ${matchedQrStaff.fullName} (${matchedQrStaff.employeeId}) đã hết hạn hoặc đã bị thu hồi để cấp lại mã mới.`;

      return (
        <div className="min-h-dvh bg-[#020810] text-slate-100 flex items-center justify-center safe-area-page relative overflow-hidden">
          <GlassyWaveBackdrop variant="vivid" />
          <div className="relative z-10 bg-slate-900/85 backdrop-blur-xl border border-rose-800/70 rounded-2xl p-6 max-w-md w-full text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-950 border border-rose-700/70 flex items-center justify-center text-rose-400">
              <ShieldOff className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-white">Không Thể Truy Cập Hồ Sơ Qua Mã QR</h2>
              <p className="text-xs text-slate-300 leading-relaxed">{deniedReason}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                clearStaffQrParamsFromUrl();
                setQrRouteParams(null);
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>Quay Về Trang Đăng Nhập</span>
            </button>
          </div>
        </div>
      );
    }

    if (isPublicCatalogOpen) {
      return (
        <div className="min-h-dvh bg-[#020810] text-slate-100 flex flex-col safe-area-inset-shell relative overflow-hidden">
          <GlassyWaveBackdrop variant="balanced" />
          <main className="relative z-10 flex-1 overflow-y-auto custom-scrollbar">
            <AppCatalogBrochure
              isPublicView={true}
              onBackToLogin={() => {
                updatePublicCatalogUrl(false);
                setIsPublicCatalogOpen(false);
              }}
            />
          </main>
          <AdminContactFooter variant="bar" className="relative z-10" />
          <PWAPrompt installerLinks={installerLinks} />
        </div>
      );
    }

    if (isQrcodeGateOpen) {
      return (
        <>
          <QrcodeStationLoginGate
            onApprovedQrcodeLogin={() => {
              updateQrcodeGateUrl(false);
              setIsQrcodeGateOpen(false);
              handleLogin(QRCODE_STATION_ACCOUNT);
            }}
            onBackToLogin={() => {
              updateQrcodeGateUrl(false);
              setIsQrcodeGateOpen(false);
            }}
          />
          <PWAPrompt installerLinks={installerLinks} />
        </>
      );
    }

    return (
      <>
        <Login
          users={userAccounts}
          allStaff={allStaff}
          onLogin={(user) => {
            updatePublicCatalogUrl(false);
            updateQrcodeGateUrl(false);
            setIsPublicCatalogOpen(false);
            setIsQrcodeGateOpen(false);
            handleLogin(user);
          }}
          onQrQuickAccess={({ employeeId, token }) => {
            updatePublicCatalogUrl(false);
            updateQrcodeGateUrl(false);
            setIsPublicCatalogOpen(false);
            setIsQrcodeGateOpen(false);
            setStaffQrParamsInUrl(employeeId, token);
            setQrRouteParams({ employeeId, token });
          }}
          language={language}
          onLanguageChange={setLanguage}
          onOpenCatalog={() => {
            updateQrcodeGateUrl(false);
            setIsQrcodeGateOpen(false);
            updatePublicCatalogUrl(true);
            setIsPublicCatalogOpen(true);
          }}
          onOpenQrcodeGate={() => {
            updatePublicCatalogUrl(false);
            setIsPublicCatalogOpen(false);
            updateQrcodeGateUrl(true);
            setIsQrcodeGateOpen(true);
          }}
          installerLinks={installerLinks}
        />
        <PWAPrompt installerLinks={installerLinks} />
      </>
    );
  }

  const renderContent = () => {
    const id = activeItem.toLowerCase();

    if (currentUser.role === 'qrcode') {
      return (
        <AttendanceQRKiosk
          isStandaloneAccount={true}
          onLogout={handleLogout}
          allStaff={allStaff}
        />
      );
    }

    if (currentUser.role === 'security') {
      return (
        <SecurityGateControl
          allStaff={allStaff}
          logs={securityLogs}
          onRecordScan={handleRecordSecurityScan}
          onUpdateDirection={handleUpdateSecurityDirection}
          recordedByLabel={currentUser.fullName || currentUser.username}
        />
      );
    }

    if (currentUser.role === 'staff' && id !== 'home_announcements') {
      return (
        <EmployeeProfile
          currentUser={currentUser}
          staffInfo={allStaff.find((s) => s.employeeId === currentUser.employeeId)}
          allStaff={allStaff}
          contracts={contracts}
          salarySlips={salarySlipRecords}
          payrollRecords={payrollRecords}
          overtimeRecords={overtimeRecords}
          announcements={announcements}
          timekeepingRecords={timekeepingRecords}
          attendanceRequests={attendanceRequests}
          onRequestCorrection={(req) => setAttendanceRequests([req, ...attendanceRequests])}
          attendanceConfirmations={attendanceConfirmations}
          onUpdateAttendanceConfirmation={setAttendanceConfirmations}
          salaryConfigs={salaryConfigs}
          leaveRecords={leaveRecords}
          onAddLeaveRecord={handleAddLeaveRecord}
          onDeleteLeaveRecord={handleDeleteLeaveRecord}
          onUpdateStaffInfo={handleUpdateStaffInfo}
          onUpdateAvatar={handleUpdateAvatar}
          viewerHasSalaryAccess={true}
          canManualAttendance={false}
          onLogout={handleLogout}
        />
      );
    }

    switch (id) {
      // --- TAB TRANG CHỦ ---
      case 'dashboard_home':
        return (
          <Dashboard
            multiStaff={staffRecords}
            hrStaff={hrStaff}
            allStaffData={allStaff}
            attendanceHistory={attendanceHistory}
            overtimeRecords={overtimeRecords}
            leaveRecords={leaveRecords}
            attendanceRequests={attendanceRequests}
            announcements={announcements}
            onNavigate={handleNavigate}
            onAddPlan={(p) => setProductionPlans([p, ...productionPlans])}
            onViewProfile={setViewingProfileStaff}
            currentUser={currentUser}
          />
        );
      case 'catalog_brochure':
        return <AppCatalogBrochure />;
      case 'personal_profile':
        return (
          <EmployeeProfile
            currentUser={currentUser}
            staffInfo={allStaff.find((s) => s.employeeId === currentUser.employeeId)}
            allStaff={allStaff}
            contracts={contracts}
            salarySlips={salarySlipRecords}
            payrollRecords={payrollRecords}
            overtimeRecords={overtimeRecords}
            announcements={announcements}
            timekeepingRecords={timekeepingRecords}
            attendanceRequests={attendanceRequests}
            onRequestCorrection={(req) => setAttendanceRequests([req, ...attendanceRequests])}
            attendanceConfirmations={attendanceConfirmations}
            onUpdateAttendanceConfirmation={setAttendanceConfirmations}
            salaryConfigs={salaryConfigs}
            leaveRecords={leaveRecords}
            onAddLeaveRecord={handleAddLeaveRecord}
            onDeleteLeaveRecord={handleDeleteLeaveRecord}
            onUpdateStaffInfo={handleUpdateStaffInfo}
            onUpdateAvatar={handleUpdateAvatar}
            viewerHasSalaryAccess={true}
            canManualAttendance={
              currentUser.role === 'admin' ||
              currentUser.role === 'hr' ||
              currentUser.role === 'multiauto'
            }
          />
        );
      case 'planning_hub':
        return (
          <ProductionPlanningHub
            onAddPlan={(p) => setProductionPlans([p, ...productionPlans])}
            currentUser={currentUser}
          />
        );
      case 'qr_attendance_kiosk':
        return (
          <AttendanceQRKiosk
            isStandaloneAccount={false}
            onLogout={handleLogout}
            allStaff={allStaff}
            onUpdateStaff={handleUpdateStaffInfo}
          />
        );
      case 'admin_qr_login_scanner':
        if (currentUser.role !== 'admin') {
          return (
            <div className="p-12 text-center text-rose-400 font-bold text-xs uppercase tracking-wider">
              Chỉ Quản trị viên (Admin) mới có quyền sử dụng tính năng Quét Đăng Nhập.
            </div>
          );
        }
        return <AdminQRLoginScanner currentUser={currentUser} />;
      case 'home_announcements':
        return (
          <HRAnnouncements
            announcements={announcements}
            setAnnouncements={setAnnouncements}
            allStaff={allStaff}
            language={language}
            userRole={currentUser.role}
          />
        );
      case 'production_plans':
        return <ProductionPlanTab plans={productionPlans} departmentId="ALL" />;

      // --- TAB MULTI AUTO (NHÂN VIÊN & BẢNG CHẤM CÔNG) ---
      case 'multi_staff':
        return (
          <MultiAutoStaff
            data={staffRecords}
            onUpdate={setStaffRecords}
            attendanceHistory={attendanceHistory}
            onUpdateAttendanceHistory={setAttendanceHistory}
            overtimeRecords={overtimeRecords}
            onUpdateOvertime={setOvertimeRecords}
            onViewProfile={setViewingProfileStaff}
          />
        );
      case 'multi_matrix_timekeeping':
        return (
          <DepartmentTimekeepingMatrix
            department="MULTI"
            departmentTitle="Multi Auto"
            staffList={staffRecords}
            allStaff={allStaff}
            attendanceHistory={attendanceHistory}
            overtimeRecords={overtimeRecords}
            leaveRecords={leaveRecords}
            onViewProfile={setViewingProfileStaff}
            onUpdateStaffLock={handleUpdateStaffLockStatus}
          />
        );

      // --- TAB HC & NS ---
      case 'staff_list':
        return (
          <HRStaffManagement
            multiStaff={staffRecords}
            setMultiStaff={setStaffRecords}
            hrStaff={hrStaff}
            setHrStaff={setHrStaff}
            attendanceHistory={attendanceHistory}
            onUpdateAttendanceHistory={setAttendanceHistory}
            overtimeRecords={overtimeRecords}
            onUpdateOvertime={setOvertimeRecords}
            contracts={contracts}
            salarySlips={salarySlipRecords}
            payrollRecords={payrollRecords}
            announcements={announcements}
            timekeepingRecords={timekeepingRecords}
            attendanceRequests={attendanceRequests}
            onRequestCorrection={(req) => setAttendanceRequests([req, ...attendanceRequests])}
            attendanceConfirmations={attendanceConfirmations}
            onUpdateAttendanceConfirmation={setAttendanceConfirmations}
            onViewProfile={setViewingProfileStaff}
            onDeleteStaff={handleDeleteStaffCompletely}
            onUpdateStaff={handleUpdateStaffInfo}
          />
        );
      case 'hr_add_staff':
        return (
          <HRAddStaff
            multiStaff={staffRecords}
            setMultiStaff={setStaffRecords}
            hrStaff={hrStaff}
            setHrStaff={setHrStaff}
          />
        );
      case 'hr_contracts':
        return <HRContracts contracts={contracts} setContracts={setContracts} allStaff={allStaff} />;
      case 'hr_diary':
        return (
          <HRAttendanceDiary
            allStaff={allStaff}
            attendanceHistory={attendanceHistory}
            onUpdateHistory={setAttendanceHistory}
          />
        );
      case 'timekeeping':
        return (
          <HRTimekeeping
            data={timekeepingRecords}
            allStaff={allStaff}
            onUpdate={setTimekeepingRecords}
            attendanceRequests={attendanceRequests}
            onUpdateRequest={setAttendanceRequests}
            attendanceHistory={attendanceHistory}
            onViewProfile={setViewingProfileStaff}
          />
        );
      case 'hr_matrix_timekeeping':
        return (
          <DepartmentTimekeepingMatrix
            department="ALL"
            departmentTitle="Toàn Nhà Máy (HC & NS)"
            staffList={allStaff}
            allStaff={allStaff}
            attendanceHistory={attendanceHistory}
            overtimeRecords={overtimeRecords}
            leaveRecords={leaveRecords}
            onViewProfile={setViewingProfileStaff}
            onUpdateStaffLock={handleUpdateStaffLockStatus}
          />
        );
      case 'hr_attendance_confirm':
        return (
          <HRAttendanceConfirmation
            allStaff={allStaff}
            attendanceConfirmations={attendanceConfirmations}
            onUpdateAttendanceConfirmation={setAttendanceConfirmations}
            salarySlips={salarySlipRecords}
            onUpdateSalarySlips={setSalarySlipRecords}
            salaryConfigs={salaryConfigs}
            onViewProfile={setViewingProfileStaff}
            userRole={currentUser?.role}
          />
        );
      case 'hr_overtime':
        return (
          <HROvertime
            allStaff={allStaff}
            overtimeRecords={overtimeRecords}
            onUpdateOvertime={setOvertimeRecords}
          />
        );
      case 'hr_leave_register':
        return (
          <LeaveRegistrationWorkbench
            allStaff={allStaff}
            leaveRecords={leaveRecords}
            onAddLeaveRecord={handleAddLeaveRecord}
            onDeleteLeaveRecord={handleDeleteLeaveRecord}
            createdByLabel="HC & NS"
          />
        );
      case 'hr_leaves':
        return (
          <HRLeaves
            allStaff={allStaff}
            leaveRecords={leaveRecords}
            onUpdateStaffInfo={handleUpdateStaffInfo}
            onNavigateToRegister={() => setActiveItem('hr_leave_register')}
          />
        );
      case 'hr_payroll':
        return (
          <HRPayroll
            payrollRecords={payrollRecords}
            setPayrollRecords={setPayrollRecords}
            allStaff={allStaff}
            onViewProfile={setViewingProfileStaff}
          />
        );
      case 'hr_salary_table':
        return (
          <HRSalaryTable
            salarySlips={salarySlipRecords}
            allStaff={allStaff}
            salaryConfigs={salaryConfigs}
            currentUser={currentUser}
            salarySecurity={salarySecurity}
            onViewProfile={setViewingProfileStaff}
          />
        );
      case 'hr_salary_slip':
        return (
          <HRSalarySlip
            salarySlips={salarySlipRecords}
            setSalarySlips={setSalarySlipRecords}
            allStaff={allStaff}
            salaryConfigs={salaryConfigs}
            setSalaryConfigs={setSalaryConfigs}
            attendanceConfirmations={attendanceConfirmations}
            currentUser={currentUser}
            salarySecurity={salarySecurity}
          />
        );
      case 'hr_assets':
        return <HRAssets data={hrAssets} onUpdate={setHrAssets} />;
      case 'hr_documents':
        return <HRDocuments data={documentRecords} onUpdate={setDocumentRecords} />;
      case 'hr_training':
        return <HRTraining data={trainingRecords} onUpdate={setTrainingRecords} />;
      case 'hr_backup':
        return (
          <BackupRestore
            moduleName="HC & NS"
            language={language}
            staffRecords={staffRecords}
            hrStaff={hrStaff}
            onRestoreStaff={(multi, hr) => {
              setStaffRecords(multi);
              setHrStaff(hr);
            }}
            attendanceHistory={attendanceHistory}
            onRestoreAttendance={setAttendanceHistory}
            leaveRecords={leaveRecords}
            onRestoreLeaves={setLeaveRecords}
            customData={{
              HR_TIMEKEEPING: { data: timekeepingRecords, setter: setTimekeepingRecords },
              HR_ATT_CONFIRM: { data: attendanceConfirmations, setter: setAttendanceConfirmations },
              HR_OVERTIME: { data: overtimeRecords, setter: setOvertimeRecords },
              HR_CONTRACTS: { data: contracts, setter: setContracts },
              HR_PAYROLLS: { data: payrollRecords, setter: setPayrollRecords },
              HR_SLIPS: { data: salarySlipRecords, setter: setSalarySlipRecords },
              HR_SALARY_CONFIGS: { data: salaryConfigs, setter: setSalaryConfigs },
              HR_ANN_GRP: { data: announcements, setter: setAnnouncements },
              HR_ASSETS: { data: hrAssets, setter: setHrAssets },
              HR_TRAINING: { data: trainingRecords, setter: setTrainingRecords },
              HR_DOCS: { data: documentRecords, setter: setDocumentRecords },
              HR_ATT_REQ: { data: attendanceRequests, setter: setAttendanceRequests },
              MULTI_STAFF: { data: staffRecords, setter: setStaffRecords },
              HR_STAFF: { data: hrStaff, setter: setHrStaff },
            }}
          />
        );

      // --- TAB AN NINH ---
      case 'security_gate_log':
        return (
          <SecurityGateControl
            allStaff={allStaff}
            logs={securityLogs}
            onRecordScan={handleRecordSecurityScan}
            onUpdateDirection={handleUpdateSecurityDirection}
            recordedByLabel={currentUser.fullName || currentUser.username}
          />
        );

      // --- TAB ADMIN ---
      case 'users':
      case 'admin_salary_security':
      case 'admin_app_downloads':
        return (
          <AdminUserManagement
            users={userAccounts}
            onUpdateUsers={setUserAccounts}
            currentUser={currentUser}
            salarySecurity={salarySecurity}
            onUpdateSalarySecurity={setSalarySecurity}
            installerLinks={installerLinks}
            onUpdateInstallerLinks={setInstallerLinks}
            initialTab={
              id === 'admin_salary_security'
                ? 'security'
                : id === 'admin_app_downloads'
                ? 'downloads'
                : 'users'
            }
          />
        );

      default:
        return (
          <div className="p-20 text-center text-slate-500 font-bold uppercase tracking-widest text-xs">
            Mô đun {id} đang được thiết lập
          </div>
        );
    }
  };

  if (currentUser.role === 'staff') {
    const loggedStaffRecord = allStaff.find(
      (s) =>
        s.employeeId.trim().toLowerCase() ===
        (currentUser.employeeId || currentUser.username).trim().toLowerCase()
    );
    if (loggedStaffRecord && staffNeedsFirstPinChange(loggedStaffRecord)) {
      return (
        <StaffPinGateScreen
          staff={loggedStaffRecord}
          mode="force_change"
          contextLabel="Đăng Nhập Bằng Mã Nhân Viên"
          onSuccessChangePin={(newPin) => {
            handleUpdateStaffInfo({
              ...loggedStaffRecord,
              securityPin: newPin,
              mustChangePin: false,
              pinUpdatedAt: new Date().toLocaleString('vi-VN'),
              pinUpdatedBy: loggedStaffRecord.employeeId,
            });
          }}
          onBackToLogin={handleLogout}
        />
      );
    }
  }

  const isQrcodeKioskAccount = currentUser.role === 'qrcode';

  return (
    <div className="flex h-dvh bg-[#020810] overflow-hidden text-slate-100 relative safe-area-inset-shell">
      <GlassyWaveBackdrop variant={isQrcodeKioskAccount ? 'vivid' : 'balanced'} />
      {!isQrcodeKioskAccount && (
        <Sidebar
          tabs={visibleTabs}
          activeTabId={activeTab}
          activeItemId={activeItem}
          onTabChange={(id) => {
            setActiveTab(id);
          }}
          onItemClick={(id) => {
            setActiveItem(id);
          }}
          language={language}
          userRole={currentUser?.role}
          isOpen={isSidebarOpen}
          setIsOpen={setIsSidebarOpen}
          isCollapsed={isSidebarCollapsed}
          setIsCollapsed={setIsSidebarCollapsed}
          onOpenDownload={() => setShowAppDownloadModal(true)}
          onLogout={handleLogout}
        />
      )}
      <div className="relative z-10 flex-1 flex flex-col h-full overflow-hidden w-full min-w-0">
        {!isQrcodeKioskAccount && (
          <TopBar
            currentUser={currentUser}
            activeTabLabel={currentTab ? translations[language][currentTab.label] || currentTab.label : ''}
            activeItemLabel={currentItem ? translations[language][currentItem.label] || currentItem.label : ''}
            toggleSidebar={() => {
              if (typeof window !== 'undefined' && window.innerWidth < 768) {
                setIsSidebarOpen((prev) => !prev);
              } else {
                setIsSidebarCollapsed((prev) => !prev);
              }
            }}
            isSidebarOpen={
              typeof window !== 'undefined' && window.innerWidth < 768
                ? isSidebarOpen
                : !isSidebarCollapsed
            }
            isSyncing={isSyncing}
            onSync={() => performSync(true, { manual: true })}
            lastSyncTime={lastSyncTime}
            syncStatus={syncStatus}
            syncDetail={syncDetail}
            onOpenQR={() => setShowAppQR(true)}
            hideOnMobile={currentUser.role === 'staff' && activeItem.toLowerCase() !== 'home_announcements'}
            onLogout={handleLogout}
          />
        )}

        <main className="flex-1 min-w-0 min-h-0 overflow-y-auto overflow-x-hidden relative bg-transparent custom-scrollbar">{renderContent()}</main>
        <AdminContactFooter variant="bar" />
      </div>

      {/* Modal Hồ Sơ Nhân Viên khi nhấn vào nhân viên bất kỳ */}
      {viewingProfileStaff && (() => {
        const resolvedStaff =
          allStaff.find((s) => s.employeeId === viewingProfileStaff.employeeId) || viewingProfileStaff;
        return (
          <EmployeeProfile
            isModal
            onClose={() => setViewingProfileStaff(null)}
            currentUser={{
              username: resolvedStaff.employeeId,
              fullName: resolvedStaff.fullName,
              role: 'staff',
              employeeId: resolvedStaff.employeeId,
              department: resolvedStaff.department || 'MULTI',
            }}
            staffInfo={resolvedStaff}
            allStaff={allStaff}
            contracts={contracts}
            salarySlips={salarySlipRecords}
            payrollRecords={payrollRecords}
            overtimeRecords={overtimeRecords}
            announcements={announcements}
            timekeepingRecords={timekeepingRecords}
            attendanceRequests={attendanceRequests}
            onRequestCorrection={(req) => setAttendanceRequests([req, ...attendanceRequests])}
            attendanceConfirmations={attendanceConfirmations}
            onUpdateAttendanceConfirmation={setAttendanceConfirmations}
            salaryConfigs={salaryConfigs}
            leaveRecords={leaveRecords}
            onAddLeaveRecord={handleAddLeaveRecord}
            onDeleteLeaveRecord={handleDeleteLeaveRecord}
            onUpdateStaffInfo={handleUpdateStaffInfo}
            onUpdateAvatar={(newUrl) => handleUpdateStaffInfo({ ...resolvedStaff, avatarUrl: newUrl })}
            viewerHasSalaryAccess={
              canUserAccessSalarySlip(currentUser, salarySecurity) ||
              Boolean(
                currentUser.employeeId &&
                  currentUser.employeeId.trim().toLowerCase() ===
                    resolvedStaff.employeeId.trim().toLowerCase()
              )
            }
            canManageQr={currentUser.role !== 'staff'}
            canManualAttendance={
              currentUser.role === 'admin' ||
              currentUser.role === 'hr' ||
              currentUser.role === 'multiauto'
            }
          />
        );
      })()}

      <PWAPrompt installerLinks={installerLinks} />
      <AppQRModal isOpen={showAppQR} onClose={() => setShowAppQR(false)} />
      <AppDownloadModal
        isOpen={showAppDownloadModal}
        onClose={() => setShowAppDownloadModal(false)}
        links={installerLinks}
      />

      {showSyncRepairModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-xl bg-slate-900 border border-slate-700 p-5 text-slate-200 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Kiểm tra kết nối Vercel Database (Turso)
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {syncDetail || 'Không thể kết nối tới /api/sync.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSyncRepairModal(false)}
                className="text-slate-400 hover:text-white text-xs px-2 py-1 rounded bg-slate-800 cursor-pointer"
              >
                Đóng
              </button>
            </div>

            <div className="space-y-2 border-t border-slate-800 pt-3">
              <label className="block text-xs font-semibold text-slate-300">
                Địa chỉ Web Vercel của nhà máy (tùy chọn — dùng khi mở qua app cài đặt hoặc link xem trước tĩnh)
              </label>
              <input
                type="url"
                value={serverUrlInput}
                onChange={(e) => setServerUrlInput(e.target.value)}
                placeholder="https://ten-du-an.vercel.app (để trống nếu đang mở trực tiếp trên web chính)"
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
              />
            </div>

            {serverTestFeedback && (
              <p className="text-xs rounded-lg bg-slate-950 border border-slate-800 px-3 py-2 text-cyan-300 leading-relaxed">
                {serverTestFeedback}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isTestingServerUrl}
                onClick={async () => {
                  setIsTestingServerUrl(true);
                  setServerTestFeedback(null);
                  try {
                    setConfiguredApiBaseUrl(serverUrlInput);
                    const healthUrl = resolveApiUrl('/api/health');
                    const res = await fetch(healthUrl, { cache: 'no-store' });
                    const rawText = await res.text();
                    const trimmedText = rawText.trim();
                    if (trimmedText.startsWith('<')) {
                      setServerTestFeedback(
                        'Đường dẫn hiện tại chỉ phục vụ giao diện tĩnh (không có máy chủ API /api/health). Hãy mở bằng link Vercel chính thức hoặc nhập https://ten-du-an.vercel.app vào ô phía trên.'
                      );
                      return;
                    }
                    let data: {
                      ok?: boolean;
                      provider?: string;
                      databaseHost?: string;
                      slicesCount?: number;
                      error?: string;
                    } = {};
                    try {
                      data = trimmedText ? JSON.parse(trimmedText) : {};
                    } catch {
                      data = {};
                    }
                    if (res.ok && data.ok) {
                      setServerTestFeedback(
                        `Kết nối thành công (${data.provider === 'turso' ? 'Vercel Turso' : 'Local SQLite'} · ${data.slicesCount ?? 0} bảng dữ liệu). Đang đồng bộ lại...`
                      );
                      await performSync(false);
                      setShowSyncRepairModal(false);
                    } else {
                      setServerTestFeedback(data.error || `Máy chủ trả về mã ${res.status}`);
                    }
                  } catch (err) {
                    setServerTestFeedback(
                      err instanceof Error ? err.message : 'Không thể kết nối tới máy chủ.'
                    );
                  } finally {
                    setIsTestingServerUrl(false);
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {isTestingServerUrl ? 'Đang kiểm tra...' : 'Kiểm tra & Đồng bộ lại'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
