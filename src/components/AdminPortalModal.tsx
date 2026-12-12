import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  Clock,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Bell,
  Sparkles,
  Calendar,
  Layers,
  ChevronRight,
  Info,
  BookOpen,
  Image as ImageIcon,
  Plus,
  Trash2,
  Edit2,
  Upload,
  ExternalLink,
  Check,
  User,
  MapPin,
  Tag,
  Video,
  Tv,
  PlayCircle,
  Radio,
  Film,
  Play,
  Globe,
  Cloud,
  RefreshCw,
  Compass,
  Moon,
  BarChart3,
  Smartphone,
  Megaphone,
  LogOut,
  CalendarDays,
  GraduationCap,
  HandHeart,
  MessageSquare,
  Phone,
} from 'lucide-react';
import { getAccurateHijriDate } from '../services/astronomyService';
import { getKarachiDateKey } from '../utils/karachiTime';
import {
  Language,
  AdminPrayerSettings,
  DarseQuranProgram,
  AnnouncementItem,
  MosqueVideoItem,
  MosqueEventItem,
  MadrasahInfo,
  DonationOfficeInfo,
  DonationCategoryConfig,
  VisitorInquiryItem,
} from '../types';
import {
  PRAYER_CALCULATION_METHODS,
} from '../data/prayerMethodsData';
import {
  DEFAULT_ADMIN_SETTINGS,
  DEFAULT_DARS_PROGRAMS,
  DEFAULT_MEDIA_SETTINGS,
  CURATED_IMAGE_PRESETS,
  CURATED_VIDEO_PRESETS,
  getEmbedVideoUrl,
  getStoredAdminSettings,
  saveAdminSettings,
  resetAdminSettings,
  fetchPublishedAdminSettings,
  publishAdminSettingsPermanently,
  uploadRamadanDuaAudio,
  resetRamadanExperienceOnServer,
} from '../services/prayerService';
import {
  ANNOUNCEMENTS,
  DEFAULT_MADRASAH_INFO,
  DEFAULT_DONATION_OFFICE_INFO,
} from '../data/mockData';
import { VisitorAnalyticsPanel } from './admin/VisitorAnalyticsPanel';
import { PWAManagementPanel } from './admin/PWAManagementPanel';
import { EmergencyAnnouncementsPanel } from './admin/EmergencyAnnouncementsPanel';

interface AdminPortalModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  onSettingsSaved: (newSettings: AdminPrayerSettings) => void;
  initialAuthToken?: string | null;
  onAuthTokenChange?: (token: string | null) => void;
  onAuthSessionChange?: (isAuthenticated: boolean) => void;
  onUnsavedChangesChange?: (dirty: boolean) => void;
  onPreviewRamadanWelcome?: (audioUrl?: string, audioTitle?: string) => void;
  isAppInstalled?: boolean;
  canTriggerInstall?: boolean;
  onTriggerInstall?: () => void;
}

export const AdminPortalModal: React.FC<AdminPortalModalProps> = ({
  isOpen,
  onClose,
  language,
  onSettingsSaved,
  initialAuthToken = null,
  onAuthTokenChange,
  onAuthSessionChange,
  onUnsavedChangesChange,
  onPreviewRamadanWelcome,
  isAppInstalled = false,
  canTriggerInstall = false,
  onTriggerInstall = () => {},
}) => {
  const [authToken, setAuthToken] = useState<string | null>(initialAuthToken);
  const isAuthenticated = Boolean(authToken);
  const [authNeedsSetup, setAuthNeedsSetup] = useState(false);
  const [authChecking, setAuthChecking] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [authErrorMsg, setAuthErrorMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const [settings, setSettings] = useState<AdminPrayerSettings>(DEFAULT_ADMIN_SETTINGS);
  const [baselineSerialized, setBaselineSerialized] = useState<string>('');
  const [savedToast, setSavedToast] = useState(false);
  const [activeTab, setActiveTab] = useState<
    | 'timings'
    | 'ramadan'
    | 'analytics'
    | 'emergency'
    | 'pwa'
    | 'events'
    | 'madrasah'
    | 'donations'
    | 'inquiries'
    | 'video'
    | 'dars'
    | 'announcements'
    | 'media'
    | 'presets'
    | 'banner'
  >('timings');

  // Inline confirmation states (replacing window.confirm)
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDeleteDarsId, setConfirmDeleteDarsId] = useState<string | null>(null);
  const [confirmDeleteAnnId, setConfirmDeleteAnnId] = useState<string | null>(null);
  const [confirmDeleteEventId, setConfirmDeleteEventId] = useState<string | null>(null);
  const [confirmDeleteInquiryId, setConfirmDeleteInquiryId] = useState<string | null>(null);
  const [ramadanAudioUploading, setRamadanAudioUploading] = useState(false);
  const [ramadanAudioMsg, setRamadanAudioMsg] = useState<string | null>(null);
  const [confirmResetRamadan, setConfirmResetRamadan] = useState(false);
  const [ramadanResetBusy, setRamadanResetBusy] = useState(false);

  // Upcoming Events editing sub-state
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventForm, setEventForm] = useState<Partial<MosqueEventItem>>({});
  const [isAddingNewEvent, setIsAddingNewEvent] = useState(false);

  // Madrasah & Donation add helpers
  const [newMadrasahProg, setNewMadrasahProg] = useState({
    titleEn: '',
    titleUr: '',
    scheduleEn: '',
    scheduleUr: '',
    instructorEn: '',
    instructorUr: '',
  });
  const [newDonationCat, setNewDonationCat] = useState({
    titleEn: '',
    titleUr: '',
    descriptionEn: '',
    descriptionUr: '',
  });

  // Visitor Inquiries sub-state
  const [inquiries, setInquiries] = useState<VisitorInquiryItem[]>([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);
  const [inquiriesError, setInquiriesError] = useState<string | null>(null);
  const [inquiryNotesDraft, setInquiryNotesDraft] = useState<Record<string, string>>({});

  // Video editing sub-state
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [videoForm, setVideoForm] = useState<Partial<MosqueVideoItem>>({});
  const [isAddingNewVideo, setIsAddingNewVideo] = useState(false);

  // Dars-e-Quran editing sub-state
  const [editingDarsId, setEditingDarsId] = useState<string | null>(null);
  const [darsForm, setDarsForm] = useState<Partial<DarseQuranProgram>>({});
  const [isAddingNewDars, setIsAddingNewDars] = useState(false);

  // Announcement editing sub-state
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [annForm, setAnnForm] = useState<Partial<AnnouncementItem>>({});
  const [isAddingNewAnn, setIsAddingNewAnn] = useState(false);

  // Image Picker target state
  const [imagePickerTarget, setImagePickerTarget] = useState<{
    type: 'hero' | 'dars_poster' | 'darulquran' | 'dars_item' | 'ann_item';
    darsId?: string;
    annId?: string;
  } | null>(null);
  const [customImageUrl, setCustomImageUrl] = useState('');

  const [isPublishing, setIsPublishing] = useState(false);
  const [publishSuccessMsg, setPublishSuccessMsg] = useState<string | null>(null);
  const [isSyncingWithServer, setIsSyncingWithServer] = useState(false);

  const isUrdu = language === 'ur';

  useEffect(() => {
    if (initialAuthToken && !authToken) {
      setAuthToken(initialAuthToken);
    }
  }, [initialAuthToken, authToken]);

  useEffect(() => {
    onAuthSessionChange?.(isAuthenticated);
  }, [isAuthenticated, onAuthSessionChange]);

  useEffect(() => {
    if (!baselineSerialized || !isAuthenticated) {
      onUnsavedChangesChange?.(false);
      return;
    }
    const dirty = JSON.stringify(settings) !== baselineSerialized;
    onUnsavedChangesChange?.(dirty);
  }, [settings, baselineSerialized, isAuthenticated, onUnsavedChangesChange]);

  const loadInquiries = async (tokenOverride?: string | null) => {
    const token = tokenOverride ?? authToken;
    if (!token) return;
    setInquiriesLoading(true);
    setInquiriesError(null);
    try {
      const res = await fetch('/api/admin/inquiries', {
        credentials: 'same-origin',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setInquiriesError(data?.error || 'Failed to load inquiries');
        return;
      }
      const list: VisitorInquiryItem[] = Array.isArray(data.inquiries) ? data.inquiries : [];
      setInquiries(list);
      const drafts: Record<string, string> = {};
      list.forEach((item) => {
        drafts[item.id] = item.adminNotes || '';
      });
      setInquiryNotesDraft(drafts);
    } catch {
      setInquiriesError(isUrdu ? 'پیغامات لوڈ نہ ہو سکے۔' : 'Could not load visitor inquiries.');
    } finally {
      setInquiriesLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && isAuthenticated && activeTab === 'inquiries') {
      loadInquiries();
    }
  }, [isOpen, isAuthenticated, activeTab]);

  // Load stored settings & check server auth configuration / session cookie on open
  useEffect(() => {
    if (isOpen) {
      const current = getStoredAdminSettings();
      if (!current.darsPrograms || current.darsPrograms.length === 0) {
        current.darsPrograms = DEFAULT_DARS_PROGRAMS;
      }
      if (!current.mediaSettings) {
        current.mediaSettings = DEFAULT_MEDIA_SETTINGS;
      }
      if (!Array.isArray(current.customAnnouncements)) {
        current.customAnnouncements = ANNOUNCEMENTS;
      }
      if (!Array.isArray(current.upcomingEvents)) {
        current.upcomingEvents = [];
      }
      if (!current.madrasahInfo) {
        current.madrasahInfo = DEFAULT_MADRASAH_INFO;
      }
      if (!current.donationInfo) {
        current.donationInfo = DEFAULT_DONATION_OFFICE_INFO;
      }
      setSettings(current);
      setBaselineSerialized(JSON.stringify(current));
      setSavedToast(false);
      setAuthErrorMsg(null);
      setPublishSuccessMsg(null);
      setConfirmReset(false);
      setConfirmDeleteDarsId(null);
      setConfirmDeleteAnnId(null);
      setConfirmDeleteEventId(null);
      setConfirmDeleteInquiryId(null);

      fetch('/api/admin/auth/status', {
        credentials: 'same-origin',
        cache: 'no-store',
      })
        .then(async (r) => {
          const text = await r.text();
          try {
            return JSON.parse(text);
          } catch {
            return null;
          }
        })
        .then((st) => {
          if (st?.success) {
            setAuthNeedsSetup(!st.configured);
            if (st.isAuthenticated && typeof st.token === 'string') {
              setAuthToken(st.token);
              onAuthTokenChange?.(st.token);
            } else if (!st.isAuthenticated && authToken) {
              setAuthToken(null);
              onAuthTokenChange?.(null);
            }
          }
        })
        .catch(() => {});

      fetchPublishedAdminSettings().then((serverSettings) => {
        if (serverSettings) {
          setSettings((prev) => {
            const merged = {
              ...prev,
              ...serverSettings,
              darsPrograms: serverSettings.darsPrograms?.length ? serverSettings.darsPrograms : prev.darsPrograms,
              customAnnouncements: Array.isArray(serverSettings.customAnnouncements)
                ? serverSettings.customAnnouncements
                : prev.customAnnouncements,
              upcomingEvents: Array.isArray(serverSettings.upcomingEvents)
                ? serverSettings.upcomingEvents
                : prev.upcomingEvents,
              madrasahInfo: serverSettings.madrasahInfo || prev.madrasahInfo || DEFAULT_MADRASAH_INFO,
              donationInfo: serverSettings.donationInfo || prev.donationInfo || DEFAULT_DONATION_OFFICE_INFO,
            };
            setBaselineSerialized(JSON.stringify(merged));
            return merged;
          });
        }
      });
    } else {
      setPinInput('');
      setConfirmPinInput('');
      setAuthErrorMsg(null);
      setShowPassword(false);
      setEditingDarsId(null);
      setIsAddingNewDars(false);
      setEditingAnnId(null);
      setIsAddingNewAnn(false);
      setEditingEventId(null);
      setIsAddingNewEvent(false);
      setConfirmReset(false);
      setConfirmDeleteDarsId(null);
      setConfirmDeleteAnnId(null);
      setConfirmDeleteEventId(null);
      setConfirmDeleteInquiryId(null);
      setImagePickerTarget(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthErrorMsg(null);

    if (!pinInput.trim()) {
      setAuthErrorMsg(
        isUrdu ? 'براہِ کرم ایڈمن پاس ورڈ درج کریں۔' : 'Please enter the admin passcode.'
      );
      return;
    }

    if (authNeedsSetup) {
      if (pinInput.trim().length < 8) {
        setAuthErrorMsg(
          isUrdu ? 'پاس کوڈ کم از کم 8 حروف کا ہونا چاہیے۔' : 'Passcode must be at least 8 characters.'
        );
        return;
      }
      if (pinInput !== confirmPinInput) {
        setAuthErrorMsg(
          isUrdu ? 'پاس کوڈ آپس میں مطابقت نہیں رکھتے۔' : 'Passcodes do not match.'
        );
        return;
      }
    }

    setAuthChecking(true);
    try {
      const endpoint = authNeedsSetup ? '/api/admin/auth/setup' : '/api/admin/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ passcode: pinInput }),
      });

      const rawText = await res.text();
      let data: any = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        data = null;
      }

      if (!data) {
        setAuthErrorMsg(
          isUrdu
            ? `تصدیقی سرور غیر متوقع جواب دے رہا ہے (HTTP ${res.status})۔`
            : `Authentication backend returned an unexpected response (HTTP ${res.status}).`
        );
        return;
      }

      if (!res.ok || !data.token) {
        if (data.needsSetup) setAuthNeedsSetup(true);
        if (res.status === 401) {
          setAuthErrorMsg(
            isUrdu
              ? 'غلط پاس ورڈ! براہِ کرم درست ایڈمن پاس ورڈ درج کریں۔'
              : data.error || 'Invalid admin passcode! Please check your password and try again.'
          );
        } else {
          setAuthErrorMsg(
            data.error ||
              (isUrdu ? 'پورٹل لاگ ان ناکام رہا۔' : `Portal login failed (HTTP ${res.status}).`)
          );
        }
        return;
      }

      setAuthToken(data.token);
      onAuthTokenChange?.(data.token);
      setAuthNeedsSetup(false);
      setPinInput('');
      setConfirmPinInput('');
    } catch {
      setAuthErrorMsg(
        isUrdu ? 'سرور سے رابطہ نہ ہو سکا۔' : 'Could not reach authentication server.'
      );
    } finally {
      setAuthChecking(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
    } catch {
      // Proceed to clear local session state regardless of network failure
    }
    setAuthToken(null);
    onAuthTokenChange?.(null);
    setPinInput('');
    setConfirmPinInput('');
    setAuthErrorMsg(null);
  };

  // Pull fresh settings from server on demand
  const handleSyncWithServer = async () => {
    setIsSyncingWithServer(true);
    try {
      const fresh = await fetchPublishedAdminSettings();
      if (fresh) {
        setSettings(fresh);
        setBaselineSerialized(JSON.stringify(fresh));
        onSettingsSaved(fresh);
        setPublishSuccessMsg(
          isUrdu
            ? 'سرور سے تازہ ترین مستقل اوقات کامیابی سے ڈاؤن لوڈ ہو گئے۔'
            : 'Latest published settings synced from server successfully!'
        );
        setSavedToast(true);
        setTimeout(() => {
          setSavedToast(false);
          setPublishSuccessMsg(null);
        }, 3500);
      }
    } finally {
      setIsSyncingWithServer(false);
    }
  };

  const handleSave = async () => {
    setIsPublishing(true);
    try {
      const res = await publishAdminSettingsPermanently(settings, authToken);
      if (!res.success) {
        if (res.authExpired) {
          setAuthToken(null);
          onAuthTokenChange?.(null);
        }
        setAuthErrorMsg(res.message || 'Authorization error. Please sign in again.');
        return;
      }
      const targetSettings = res.settings || settings;
      setSettings(targetSettings);
      setBaselineSerialized(JSON.stringify(targetSettings));
      onSettingsSaved(targetSettings);
      setPublishSuccessMsg(
        isUrdu
          ? 'تبدیلیاں سرور پر مستقل محفوظ و پبلش ہو گئیں! تمام نمازیوں، موبائلز اور ڈیوائسز پر نیا شیڈول لائیو ہے۔'
          : 'Permanently published to server! All devices and visitors now see this updated timetable.'
      );
      setSavedToast(true);
      setTimeout(() => {
        setSavedToast(false);
        setPublishSuccessMsg(null);
      }, 4500);
    } catch (err) {
      console.error('Error publishing settings:', err);
      saveAdminSettings(settings, authToken);
      onSettingsSaved(settings);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3500);
    } finally {
      setIsPublishing(false);
    }
  };

  const handleResetConfirmed = async () => {
    setConfirmReset(false);
    setIsPublishing(true);
    try {
      const def = resetAdminSettings(authToken);
      setSettings(def);
      setBaselineSerialized(JSON.stringify(def));
      onSettingsSaved(def);
      setPublishSuccessMsg(
        isUrdu
          ? 'اوقات کو کامیابی کے ساتھ ڈیفالٹ پر ری سیٹ کر دیا گیا۔'
          : 'Timings reset to defaults successfully.'
      );
      setSavedToast(true);
      setTimeout(() => {
        setSavedToast(false);
        setPublishSuccessMsg(null);
      }, 3500);
    } finally {
      setIsPublishing(false);
    }
  };

  // Preset Applier
  const applyPreset = (presetName: 'current' | 'winter' | 'summer' | 'ramadan') => {
    let preset: Partial<AdminPrayerSettings> = {};
    if (presetName === 'current') {
      preset = {
        fajrJamaat: '06:35 AM',
        dhuhrJamaat: '01:30 PM',
        asrJamaat: '04:30 PM',
        maghribJamaat: '+5 mins after Azan',
        ishaJamaat: '07:45 PM',
        jummaAzan: '12:50 PM',
        jummaAzan2: '01:40 PM',
        jummaBayan: '01:10 PM',
        jummaKhutbah: '01:45 PM',
        jummaJamaat: '01:50 PM',
        jummaKhateebUr: 'حضرت مولانا یونس منصوری صاحب (خطیب جامع مسجد)',
        jummaKhateebEn: 'Maulana Younus Mansori (Khateeb-e-Masjid)',
        ishraqTime: '+12 mins after Tuloo',
      };
    } else if (presetName === 'winter') {
      preset = {
        fajrJamaat: '06:35 AM',
        dhuhrJamaat: '01:15 PM',
        asrJamaat: '04:30 PM',
        maghribJamaat: '+5 mins after Azan',
        ishaJamaat: '07:45 PM',
        jummaAzan: '12:45 PM',
        jummaAzan2: '01:15 PM',
        jummaBayan: '12:45 PM',
        jummaKhutbah: '01:20 PM',
        jummaJamaat: '01:30 PM',
        jummaKhateebUr: 'حضرت مولانا یونس منصوری صاحب (خطیب جامع مسجد)',
        jummaKhateebEn: 'Maulana Younus Mansori (Khateeb-e-Masjid)',
        ishraqTime: '+15 mins after Tuloo',
      };
    } else if (presetName === 'summer') {
      preset = {
        fajrJamaat: '05:15 AM',
        dhuhrJamaat: '01:30 PM',
        asrJamaat: '05:30 PM',
        maghribJamaat: '+5 mins after Azan',
        ishaJamaat: '09:00 PM',
        jummaAzan: '01:00 PM',
        jummaAzan2: '01:30 PM',
        jummaBayan: '01:00 PM',
        jummaKhutbah: '01:35 PM',
        jummaJamaat: '01:45 PM',
        jummaKhateebUr: 'حضرت مولانا یونس منصوری صاحب (خطیب جامع مسجد)',
        jummaKhateebEn: 'Maulana Younus Mansori (Khateeb-e-Masjid)',
        ishraqTime: '+12 mins after Tuloo',
      };
    } else if (presetName === 'ramadan') {
      preset = {
        fajrJamaat: '05:10 AM',
        dhuhrJamaat: '01:30 PM',
        asrJamaat: '05:00 PM',
        maghribJamaat: '+5 mins after Iftar',
        ishaJamaat: '08:45 PM (Taraweeh 09:00 PM)',
        jummaAzan: '01:00 PM',
        jummaAzan2: '01:30 PM',
        jummaBayan: '01:00 PM',
        jummaKhutbah: '01:35 PM',
        jummaJamaat: '01:45 PM',
        jummaKhateebUr: 'حضرت مولانا یونس منصوری صاحب (خطیب جامع مسجد)',
        jummaKhateebEn: 'Maulana Younus Mansori (Khateeb-e-Masjid)',
        ishraqTime: '+12 mins after Tuloo',
        showAlertBanner: true,
        alertBannerEn:
          'Ramadan Mubarak: Daily Taraweeh starts after Isha 8:45 PM. Sehri ends 10 mins before Fajr.',
        alertBannerUr:
          'رمضان المبارک: روزانہ نماز تراویح بعد نماز عشاء 8:45 پر ادا کی جائے گی۔',
      };
    }

    const updated = { ...settings, ...preset };
    setSettings(updated);
    saveAdminSettings(updated, authToken);
    onSettingsSaved(updated);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3500);
  };

  // Image Selection Handler
  const handleSelectImagePreset = (url: string) => {
    if (!imagePickerTarget) return;

    if (imagePickerTarget.type === 'hero') {
      setSettings((prev) => ({
        ...prev,
        mediaSettings: {
          ...prev.mediaSettings,
          heroBannerImage: url,
        },
      }));
    } else if (imagePickerTarget.type === 'dars_poster') {
      setSettings((prev) => ({
        ...prev,
        mediaSettings: {
          ...prev.mediaSettings,
          darsPosterImage: url,
        },
      }));
    } else if (imagePickerTarget.type === 'darulquran') {
      setSettings((prev) => ({
        ...prev,
        mediaSettings: {
          ...prev.mediaSettings,
          darulQuranImage: url,
        },
      }));
    } else if (imagePickerTarget.type === 'dars_item') {
      setDarsForm((prev) => ({ ...prev, imageUrl: url }));
      if (imagePickerTarget.darsId) {
        setSettings((prev) => ({
          ...prev,
          darsPrograms: (prev.darsPrograms || []).map((item) =>
            item.id === imagePickerTarget.darsId ? { ...item, imageUrl: url } : item
          ),
        }));
      }
    } else if (imagePickerTarget.type === 'ann_item') {
      setAnnForm((prev) => ({ ...prev, imageUrl: url }));
      if (imagePickerTarget.annId) {
        setSettings((prev) => ({
          ...prev,
          customAnnouncements: (prev.customAnnouncements || []).map((item) =>
            item.id === imagePickerTarget.annId ? { ...item, imageUrl: url } : item
          ),
        }));
      }
    }

    setImagePickerTarget(null);
    setCustomImageUrl('');
  };

  // Local File Upload Handler
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          handleSelectImagePreset(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Dars-e-Quran management
  const handleSaveDars = () => {
    if (!darsForm.titleUr && !darsForm.titleEn) return;

    if (isAddingNewDars) {
      const newDars: DarseQuranProgram = {
        id: `dars-${Date.now()}`,
        titleEn: darsForm.titleEn || 'Special Dars-e-Quran',
        titleUr: darsForm.titleUr || 'درسِ قرآن و فہم دین',
        speakerEn: darsForm.speakerEn || 'Maulana Younus Mansori',
        speakerUr: darsForm.speakerUr || 'مولانا یونس منصوری صاحب',
        timingEn: darsForm.timingEn || 'After Fajr (15-20 mins)',
        timingUr: darsForm.timingUr || 'بعد نمازِ فجر (15 منٹ)',
        frequencyEn: darsForm.frequencyEn || 'Daily',
        frequencyUr: darsForm.frequencyUr || 'روزانہ',
        topicEn: darsForm.topicEn || 'Tafseer & Masnoon Duas',
        topicUr: darsForm.topicUr || 'تفسیر قرآن و احادیث مبارکہ',
        locationEn: darsForm.locationEn || 'Main Prayer Hall',
        locationUr: darsForm.locationUr || 'مرکزی نماز ہال',
        imageUrl: darsForm.imageUrl || '/images/dars_quran_manuscript.jpg',
        active: true,
        notesEn: darsForm.notesEn || '',
        notesUr: darsForm.notesUr || '',
      };
      setSettings((prev) => ({
        ...prev,
        darsPrograms: [...(prev.darsPrograms || []), newDars],
      }));
    } else if (editingDarsId) {
      setSettings((prev) => ({
        ...prev,
        darsPrograms: (prev.darsPrograms || []).map((item) =>
          item.id === editingDarsId ? ({ ...item, ...darsForm } as DarseQuranProgram) : item
        ),
      }));
    }

    setEditingDarsId(null);
    setIsAddingNewDars(false);
    setDarsForm({});
  };

  const handleDeleteDarsConfirmed = (id: string) => {
    setConfirmDeleteDarsId(null);
    setSettings((prev) => ({
      ...prev,
      darsPrograms: (prev.darsPrograms || []).filter((item) => item.id !== id),
    }));
  };

  const handleToggleDarsActive = (id: string) => {
    setSettings((prev) => ({
      ...prev,
      darsPrograms: (prev.darsPrograms || []).map((item) =>
        item.id === id ? { ...item, active: !item.active } : item
      ),
    }));
  };

  // Announcements management
  const handleSaveAnn = () => {
    if (!annForm.titleUr && !annForm.titleEn) return;

    if (isAddingNewAnn) {
      const newAnn: AnnouncementItem = {
        id: `ann-${Date.now()}`,
        titleEn: annForm.titleEn || 'New Mosque Announcement',
        titleUr: annForm.titleUr || 'جامع مسجد کا نیا اعلان',
        category: annForm.category || 'general',
        date: annForm.date || getKarachiDateKey(),
        hijriDate: annForm.hijriDate || getAccurateHijriDate(new Date(), settings.hijriDateAdjustment || 0).formattedUr,
        contentEn: annForm.contentEn || '',
        contentUr: annForm.contentUr || '',
        speakerEn: annForm.speakerEn || '',
        speakerUr: annForm.speakerUr || '',
        time: annForm.time || '',
        badgeEn: annForm.badgeEn || 'Notice',
        badgeUr: annForm.badgeUr || 'اہم اعلان',
        imageUrl: annForm.imageUrl,
        important: annForm.important || false,
      };
      setSettings((prev) => ({
        ...prev,
        customAnnouncements: [newAnn, ...(prev.customAnnouncements || [])],
      }));
    } else if (editingAnnId) {
      setSettings((prev) => ({
        ...prev,
        customAnnouncements: (prev.customAnnouncements || []).map((item) =>
          item.id === editingAnnId ? ({ ...item, ...annForm } as AnnouncementItem) : item
        ),
      }));
    }

    setEditingAnnId(null);
    setIsAddingNewAnn(false);
    setAnnForm({});
  };

  const handleDeleteAnnConfirmed = (id: string) => {
    setConfirmDeleteAnnId(null);
    setSettings((prev) => ({
      ...prev,
      customAnnouncements: (prev.customAnnouncements || []).filter((item) => item.id !== id),
    }));
  };

  // Upcoming Events CRUD
  const handleSaveEvent = () => {
    if (!eventForm.titleUr && !eventForm.titleEn) return;
    if (isAddingNewEvent) {
      const newEv: MosqueEventItem = {
        id: `evt-${Date.now()}`,
        titleEn: eventForm.titleEn || eventForm.titleUr || 'Mosque Event',
        titleUr: eventForm.titleUr || eventForm.titleEn || 'مسجد پروگرام',
        date: eventForm.date || getKarachiDateKey(),
        hijriDate: eventForm.hijriDate || getAccurateHijriDate(new Date(), settings.hijriDateAdjustment || 0).formattedUr,
        time: eventForm.time || 'After Maghrib',
        locationEn: eventForm.locationEn || 'Main Prayer Hall',
        locationUr: eventForm.locationUr || 'مرکزی نماز ہال',
        speakerEn: eventForm.speakerEn || '',
        speakerUr: eventForm.speakerUr || '',
        category: eventForm.category || 'bayan',
        descriptionEn: eventForm.descriptionEn || '',
        descriptionUr: eventForm.descriptionUr || '',
        imageUrl: eventForm.imageUrl || '/images/jumma_minbar_bayan.jpg',
        active: eventForm.active !== false,
      };
      setSettings((prev) => ({
        ...prev,
        upcomingEvents: [newEv, ...(prev.upcomingEvents || [])],
      }));
    } else if (editingEventId) {
      setSettings((prev) => ({
        ...prev,
        upcomingEvents: (prev.upcomingEvents || []).map((ev) =>
          ev.id === editingEventId ? ({ ...ev, ...eventForm } as MosqueEventItem) : ev
        ),
      }));
    }
    setIsAddingNewEvent(false);
    setEditingEventId(null);
    setEventForm({});
  };

  const handleDeleteEventConfirmed = (id: string) => {
    setConfirmDeleteEventId(null);
    setSettings((prev) => ({
      ...prev,
      upcomingEvents: (prev.upcomingEvents || []).filter((ev) => ev.id !== id),
    }));
  };

  // Inquiry status/delete handlers
  const handleUpdateInquiry = async (
    id: string,
    status: VisitorInquiryItem['status'],
    adminNotes?: string
  ) => {
    if (!authToken) return;
    try {
      const res = await fetch(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ status, adminNotes }),
      });
      const data = await res.json();
      if (res.ok && data?.success && data.inquiry) {
        setInquiries((prev) => prev.map((it) => (it.id === id ? data.inquiry : it)));
      }
    } catch {}
  };

  const handleDeleteInquiryConfirmed = async (id: string) => {
    setConfirmDeleteInquiryId(null);
    if (!authToken) return;
    try {
      const res = await fetch(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      if (res.ok) {
        setInquiries((prev) => prev.filter((it) => it.id !== id));
      }
    } catch {}
  };

  const madrasahData: MadrasahInfo = {
    ...DEFAULT_MADRASAH_INFO,
    ...(settings.madrasahInfo || {}),
    programs: Array.isArray(settings.madrasahInfo?.programs)
      ? settings.madrasahInfo.programs
      : DEFAULT_MADRASAH_INFO.programs,
  };
  const donationData: DonationOfficeInfo = {
    ...DEFAULT_DONATION_OFFICE_INFO,
    ...(settings.donationInfo || {}),
    categories: Array.isArray(settings.donationInfo?.categories)
      ? settings.donationInfo.categories
      : DEFAULT_DONATION_OFFICE_INFO.categories,
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md overflow-y-auto">
      <div
        id="admin-portal-modal"
        className="relative w-full max-w-6xl bg-[#0B1220] border border-[#D4AF6E]/35 rounded-2xl shadow-2xl shadow-black/80 overflow-hidden my-auto max-h-[92vh] flex flex-col"
      >
        {/* Header bar */}
        <div className="bg-gradient-to-r from-[#070D17] via-[#101A2C] to-[#070D17] border-b border-slate-800 p-3 sm:p-5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
              <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <h3 className="text-sm sm:text-lg font-bold text-white tracking-tight truncate">
                  {isUrdu ? 'انتظامی کنٹرول پورٹل - جامع مسجد عثمانِ غنی' : 'Mosque Admin Portal - Management'}
                </h3>
                <span className="text-[9px] sm:text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-[#0B1220] text-[#D4AF6E] border border-[#D4AF6E]/40 shrink-0">
                  {isUrdu ? 'سیکٹر 5-اے/1' : 'Sector 5-A/1'}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                {isUrdu
                  ? 'اوقاتِ نماز، وزیٹر اینالیٹکس، ہنگامی اعلانات، پش الرٹس و PWA کنٹرول'
                  : 'Prayer timings, Visitor Analytics, PWA control, Emergency Alerts & Push Notifications'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAuthenticated && (
              <button
                type="button"
                onClick={handleLogout}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-red-950/70 text-slate-300 hover:text-red-300 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                title={isUrdu ? 'لاگ آؤٹ' : 'Lock / Logout'}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isUrdu ? 'لاگ آؤٹ' : 'Logout'}</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 sm:p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Authentication screen if locked */}
        {!isAuthenticated ? (
          <div className="p-6 sm:p-8 text-center space-y-6">
            <div className="max-w-md mx-auto space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-[#D4AF6E]/10 border border-[#D4AF6E]/40 text-[#D4AF6E] flex items-center justify-center mx-auto">
                <Lock className="w-8 h-8" />
              </div>

              <div>
                <h4 className="text-base font-bold text-white">
                  {authNeedsSetup
                    ? isUrdu
                      ? 'پہلی بار ایڈمن پاس کوڈ سیٹ کریں'
                      : 'Initial Admin Passcode Setup'
                    : isUrdu
                    ? 'انتظامیہ پاس ورڈ درج کریں'
                    : 'Mosque Committee Access Required'}
                </h4>
                <p className="text-xs text-slate-400 mt-1">
                  {authNeedsSetup
                    ? isUrdu
                      ? 'ایڈمن پورٹل کو محفوظ بنانے کے لیے کم از کم 8 حروف کا پاس کوڈ منتخب کریں۔'
                      : 'No server passcode is configured yet. Create an 8+ character passcode to secure the Admin Portal.'
                    : isUrdu
                    ? 'اوقات، اینالیٹکس، ہنگامی اعلانات اور ترتیبات صرف مجاز انتظامی کمیٹی کے لیے ہیں۔'
                    : 'Sign in with the server admin passcode to manage timings, analytics, PWA, and emergency alerts.'}
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-3">
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value);
                      setAuthErrorMsg(null);
                    }}
                    placeholder={
                      authNeedsSetup
                        ? isUrdu
                          ? 'نیا پاس کوڈ (کم از کم 8 حروف)'
                          : 'Create Passcode (min 8 chars)'
                        : isUrdu
                        ? 'پاس ورڈ درج کریں'
                        : 'Enter Admin Passcode'
                    }
                    className="w-full text-center px-10 py-3 bg-[#0B1220] border border-slate-700 rounded-xl text-white font-mono text-base tracking-wider focus:outline-none focus:border-emerald-500"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 p-1.5 text-slate-400 hover:text-slate-200 transition-colors"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {authNeedsSetup && (
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPinInput}
                    onChange={(e) => {
                      setConfirmPinInput(e.target.value);
                      setAuthErrorMsg(null);
                    }}
                    placeholder={isUrdu ? 'پاس کوڈ کی تصدیق کریں' : 'Confirm Admin Passcode'}
                    className="w-full text-center px-10 py-3 bg-[#0B1220] border border-slate-700 rounded-xl text-white font-mono text-base tracking-wider focus:outline-none focus:border-emerald-500"
                  />
                )}

                {authErrorMsg && (
                  <p className="text-xs text-rose-400 flex items-center justify-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{authErrorMsg}</span>
                  </p>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={authChecking}
                    className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold rounded-xl text-sm transition-colors flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/40 disabled:opacity-60"
                  >
                    <Unlock className="w-4 h-4" />
                    <span>
                      {authChecking
                        ? isUrdu
                          ? 'تصدیق ہو رہی ہے...'
                          : 'Verifying...'
                        : authNeedsSetup
                        ? isUrdu
                          ? 'پاس کوڈ سیٹ کریں اور کھولیں'
                          : 'Set Passcode & Unlock'
                        : isUrdu
                        ? 'پورٹل کھولیں'
                        : 'Unlock Portal'}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        ) : (
          /* Authenticated Admin Management Layout (Responsive Sidebar + Content) */
          <div className="flex flex-col lg:flex-row flex-1 overflow-hidden">
            {/* Sidebar Navigation on Desktop / Horizontal Scroll Bar on Mobile */}
            <aside className="lg:w-60 shrink-0 bg-[#070D17] border-b lg:border-b-0 lg:border-r border-slate-800 p-2 sm:p-3 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-y-auto scrollbar-none">
              {[
                { id: 'timings', icon: Clock, ur: 'اوقاتِ نماز و جمعہ', en: 'Namaz & Jumma' },
                { id: 'ramadan', icon: Moon, ur: 'رمضان مینجمنٹ', en: 'Ramadan Management' },
                { id: 'analytics', icon: BarChart3, ur: 'وزیٹر اینالیٹکس', en: 'Visitor Analytics' },
                { id: 'emergency', icon: Megaphone, ur: 'ہنگامی اعلانات و پش', en: 'Emergency Alerts' },
                { id: 'pwa', icon: Smartphone, ur: 'PWA موبائل ایپ', en: 'PWA Management' },
                { id: 'announcements', icon: Bell, ur: 'اعلانات و نوٹسز', en: 'Announcements' },
                { id: 'events', icon: CalendarDays, ur: 'آئندہ پروگرامز', en: 'Upcoming Events' },
                { id: 'madrasah', icon: GraduationCap, ur: 'دارالقرآن و کتب خانہ', en: 'Dar-ul-Quran' },
                { id: 'donations', icon: HandHeart, ur: 'عطیات و مسجد آفس', en: 'Masjid Donations' },
                { id: 'inquiries', icon: MessageSquare, ur: 'عوام کے پیغامات', en: 'Visitor Inquiries' },
                { id: 'video', icon: Video, ur: 'ویڈیوز و لائیو', en: 'Videos & Live' },
                { id: 'dars', icon: BookOpen, ur: 'درسِ قرآن و بیانات', en: 'Dars-e-Quran' },
                { id: 'media', icon: ImageIcon, ur: 'تصاویر و پوسٹرز', en: 'Pictures & Media' },
                { id: 'presets', icon: Layers, ur: 'موسمی پری سیٹس', en: 'Seasonal Presets' },
                { id: 'banner', icon: Sparkles, ur: 'الرٹ بینر', en: 'Alert Banner' },
              ].map((navItem) => {
                const Icon = navItem.icon;
                const active = activeTab === navItem.id;
                return (
                  <button
                    key={navItem.id}
                    type="button"
                    onClick={() => setActiveTab(navItem.id as any)}
                    className={`px-3 py-2.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-2 shrink-0 text-left ${
                      active
                        ? 'bg-[#101A2C] text-[#D4AF6E] border border-[#D4AF6E]/50 shadow-sm'
                        : 'text-slate-400 hover:text-white hover:bg-[#0B1220] border border-transparent'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#D4AF6E]' : 'text-emerald-400/80'}`} />
                    <span className="truncate">{isUrdu ? navItem.ur : navItem.en}</span>
                  </button>
                );
              })}
            </aside>

            {/* Main Content Pane */}
            <div className="p-3 sm:p-5 space-y-4 flex-1 overflow-y-auto">
              {/* Notification Toast */}
              {savedToast && (
                <div className="p-3.5 bg-emerald-950/95 border border-emerald-400/80 rounded-xl text-emerald-100 text-xs flex items-center justify-between shadow-lg shadow-emerald-950/60">
                  <div className="flex items-center gap-2.5">
                    <div className="w-6 h-6 rounded-full bg-emerald-500/20 border border-emerald-400 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                    </div>
                    <div>
                      <p className="font-semibold text-white">
                        {publishSuccessMsg ||
                          (isUrdu
                            ? 'تمام تبدیلیاں کامیابی کے ساتھ مستقل طور پر پبلش ہو گئیں!'
                            : 'All changes permanently published to the server!')}
                      </p>
                      <p className="text-[11px] text-emerald-300/80 font-mono mt-0.5">
                        {isUrdu
                          ? 'یہ اوقات اور ترتیبات اب تمام موبائلز اور نمازیوں کے لیے مستقل تبدیل ہو چکے ہیں۔'
                          : 'Updated timings are now permanently live across all devices and visitors.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 bg-emerald-900/80 border border-emerald-600/60 px-2.5 py-1 rounded-lg">
                    <Cloud className="w-3 h-3 text-emerald-300" />
                    <span className="text-[10px] text-emerald-200 font-mono font-bold uppercase">
                      CLOUD SYNC
                    </span>
                  </div>
                </div>
              )}

              {activeTab === 'analytics' && authToken && (
                <VisitorAnalyticsPanel language={language} authToken={authToken} />
              )}

              {activeTab === 'emergency' && authToken && (
                <EmergencyAnnouncementsPanel language={language} authToken={authToken} />
              )}

              {activeTab === 'pwa' && authToken && (
                <PWAManagementPanel
                  language={language}
                  authToken={authToken}
                  isAppInstalled={isAppInstalled}
                  canTriggerInstall={canTriggerInstall}
                  onTriggerInstall={onTriggerInstall}
                />
              )}

              {/* TAB: RAMADAN MANAGEMENT (Countdown, Moon Sighting, Welcome Screen & Dua Audio) */}
              {activeTab === 'ramadan' && (
                <div className="space-y-4 max-h-[58vh] overflow-y-auto pr-1">
                  <div className="p-4 rounded-xl bg-gradient-to-r from-[#0d192b] via-[#0d1f18] to-[#0b1220] border border-amber-500/40 space-y-1.5">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h4 className="text-sm sm:text-base font-extrabold text-amber-300 tracking-wide flex items-center gap-2 uppercase">
                        <Moon className="w-4 h-4 text-amber-400" />
                        <span>RAMADAN MANAGEMENT</span>
                      </h4>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          settings.ramadanModeEnabled || settings.ramadanMoonSightingStatus === 'confirmed'
                            ? 'bg-emerald-950 text-emerald-300 border-emerald-500/50'
                            : 'bg-amber-950/70 text-amber-300 border-amber-500/40'
                        }`}
                      >
                        {settings.ramadanModeEnabled || settings.ramadanMoonSightingStatus === 'confirmed'
                          ? isUrdu
                            ? 'رمضان المبارک فعال ہے'
                            : 'Ramadan Active'
                          : isUrdu
                          ? 'قبل از رمضان کاؤنٹ ڈاؤن'
                          : 'Pre-Ramadan Countdown'}
                      </span>
                    </div>
                    <p className="text-xs text-stone-300">
                      {isUrdu
                        ? 'رمضان کاؤنٹ ڈاؤن، متوقع تاریخ، رویتِ ہلال کی باضابطہ تصدیق، استقبالیہ اسکرین اور دعائے رمضان کی آڈیو کنٹرول کریں۔ تبدیلیاں محفوظ کرنے کے لیے نیچے Publish بٹن دبائیں۔'
                        : 'Configure Ramadan Countdown, expected provisional date, official moon sighting activation, Welcome Screen, and Dua audio. Remember to click Publish Live Permanently to apply changes for all visitors.'}
                    </p>
                  </div>

                  {/* 1. Ramadan Countdown — Enable / Disable & 2. Expected Ramadan Date */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div className="p-4 rounded-xl bg-stone-950/90 border border-stone-800 flex items-center justify-between gap-3">
                      <div>
                        <h5 className="text-xs sm:text-sm font-bold text-white">
                          1. {isUrdu ? 'رمضان کاؤنٹ ڈاؤن' : 'Ramadan Countdown'}
                        </h5>
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          {isUrdu
                            ? 'ہوم پیج پر رمضان کا لائیو کاؤنٹ ڈاؤن دکھائیں یا چھپائیں'
                            : 'Enable or disable the live pre-Ramadan countdown section'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSettings((prev) => ({
                            ...prev,
                            ramadanCountdownEnabled: prev.ramadanCountdownEnabled === false ? true : false,
                          }))
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors shrink-0 ${
                          settings.ramadanCountdownEnabled !== false
                            ? 'bg-emerald-600 text-stone-950 border-emerald-400'
                            : 'bg-stone-800 text-stone-300 border-stone-700'
                        }`}
                      >
                        {settings.ramadanCountdownEnabled !== false
                          ? isUrdu
                            ? 'فعال (Enabled)'
                            : 'Enabled'
                          : isUrdu
                          ? 'غیر فعال (Disabled)'
                          : 'Disabled'}
                      </button>
                    </div>

                    <div className="p-4 rounded-xl bg-stone-950/90 border border-stone-800 space-y-2">
                      <label htmlFor="admin-ramadan-expected-date" className="block text-xs sm:text-sm font-bold text-white">
                        2. {isUrdu ? 'متوقع آغازِ رمضان تاریخ' : 'Expected Ramadan Date (Editable)'}
                      </label>
                      <input
                        id="admin-ramadan-expected-date"
                        type="date"
                        value={settings.ramadanExpectedDate || '2027-02-08'}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            ramadanExpectedDate: e.target.value || '2027-02-08',
                          }))
                        }
                        className="w-full px-3 py-2 bg-stone-900 border border-amber-500/40 rounded-lg text-white text-xs font-mono focus:outline-none focus:border-amber-400"
                      />
                      <p className="text-[10px] text-amber-300/80">
                        {isUrdu
                          ? 'ابتدائی متوقع تاریخ: 8 فروری 2027 (چاند نظر آنے سے مشروط)'
                          : 'Default: 2027-02-08 (Always displayed as provisional, subject to moon sighting)'}
                      </p>
                    </div>
                  </div>

                  {/* 3. Ramadan Mode — Enable / Disable & 4. Moon Sighting Status */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div className="p-4 rounded-xl bg-stone-950/90 border border-stone-800 flex items-center justify-between gap-3">
                      <div>
                        <h5 className="text-xs sm:text-sm font-bold text-white">
                          3. {isUrdu ? 'رمضان موڈ' : 'Ramadan Mode'}
                        </h5>
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          {isUrdu
                            ? 'فعال کرنے پر کاؤنٹ ڈاؤن رک جاتا ہے اور سحری/افطار شیڈول ظاہر ہوتا ہے'
                            : 'Enable or disable official Ramadan mode (stops countdown when active)'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSettings((prev) => {
                            const nextMode = !prev.ramadanModeEnabled;
                            return {
                              ...prev,
                              ramadanModeEnabled: nextMode,
                              ramadanExperienceId: nextMode
                                ? `ramadan-1448-${Date.now()}`
                                : prev.ramadanExperienceId,
                            };
                          })
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors shrink-0 ${
                          settings.ramadanModeEnabled
                            ? 'bg-amber-500 text-stone-950 border-amber-300'
                            : 'bg-stone-800 text-stone-300 border-stone-700'
                        }`}
                      >
                        {settings.ramadanModeEnabled
                          ? isUrdu
                            ? 'فعال (Enabled)'
                            : 'Enabled'
                          : isUrdu
                          ? 'غیر فعال (Disabled)'
                          : 'Disabled'}
                      </button>
                    </div>

                    <div className="p-4 rounded-xl bg-stone-950/90 border border-stone-800 space-y-2.5">
                      <div>
                        <h5 className="text-xs sm:text-sm font-bold text-white">
                          4. {isUrdu ? 'رویتِ ہلال کی کیفیت (چاند کی تصدیق)' : 'Moon Sighting Status'}
                        </h5>
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          {isUrdu
                            ? 'چاند نظر آنے کی باضابطہ تصدیق پر رمضان استقبالیہ شروع ہو گا'
                            : 'Set to Officially Confirmed when crescent moon is announced'}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setSettings((prev) => ({
                              ...prev,
                              ramadanMoonSightingStatus: 'not_confirmed',
                            }))
                          }
                          className={`py-2 px-2.5 rounded-lg text-xs font-bold border transition-colors ${
                            (settings.ramadanMoonSightingStatus || 'not_confirmed') === 'not_confirmed'
                              ? 'bg-stone-800 text-amber-200 border-amber-400/60'
                              : 'bg-stone-900 text-stone-400 border-stone-800 hover:text-stone-200'
                          }`}
                        >
                          {isUrdu ? 'تصدیق نہیں ہوئی' : 'Not Confirmed'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSettings((prev) => ({
                              ...prev,
                              ramadanMoonSightingStatus: 'confirmed',
                              ramadanModeEnabled: true,
                              ramadanExperienceId: `ramadan-1448-confirmed-${Date.now()}`,
                            }))
                          }
                          className={`py-2 px-2.5 rounded-lg text-xs font-bold border transition-colors ${
                            settings.ramadanMoonSightingStatus === 'confirmed'
                              ? 'bg-emerald-600 text-stone-950 border-emerald-400'
                              : 'bg-stone-900 text-stone-400 border-stone-800 hover:text-emerald-300'
                          }`}
                        >
                          {isUrdu ? 'باضابطہ تصدیق شدہ' : 'Officially Confirmed'}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 5. Ramadan Welcome Screen & 6. Ramadan Dua Audio */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div className="p-4 rounded-xl bg-stone-950/90 border border-stone-800 flex items-center justify-between gap-3">
                      <div>
                        <h5 className="text-xs sm:text-sm font-bold text-white">
                          5. {isUrdu ? 'رمضان استقبالیہ اسکرین' : 'Ramadan Welcome Screen'}
                        </h5>
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          {isUrdu
                            ? 'رمضان کی تصدیق پر فل اسکرین استقبالیہ پیغام دکھائیں'
                            : 'Show full-screen Welcome overlay once Ramadan is officially confirmed'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setSettings((prev) => ({
                            ...prev,
                            ramadanWelcomeEnabled: prev.ramadanWelcomeEnabled === false ? true : false,
                          }))
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors shrink-0 ${
                          settings.ramadanWelcomeEnabled !== false
                            ? 'bg-emerald-600 text-stone-950 border-emerald-400'
                            : 'bg-stone-800 text-stone-300 border-stone-700'
                        }`}
                      >
                        {settings.ramadanWelcomeEnabled !== false
                          ? isUrdu
                            ? 'فعال (Enabled)'
                            : 'Enabled'
                          : isUrdu
                          ? 'غیر فعال (Disabled)'
                          : 'Disabled'}
                      </button>
                    </div>

                    <div className="p-4 rounded-xl bg-stone-950/90 border border-stone-800 space-y-2.5">
                      <div>
                        <h5 className="text-xs sm:text-sm font-bold text-white">
                          6. {isUrdu ? 'دعائے رمضان آڈیو اپ لوڈ / تبدیل کریں' : 'Ramadan Dua Audio — Upload / Replace'}
                        </h5>
                        <p className="text-[11px] text-emerald-300 truncate mt-0.5">
                          {settings.ramadanDuaAudioName || 'Abdul Rahman Al-Sudais — Ramadan Dua'}
                        </p>
                      </div>

                      <audio
                        controls
                        src={settings.ramadanDuaAudioUrl || '/audio/ramadan-dua.mp3'}
                        className="w-full h-9"
                      />

                      <div className="flex flex-wrap items-center gap-2">
                        <label className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs cursor-pointer inline-flex items-center gap-1.5 transition-colors">
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {ramadanAudioUploading
                              ? isUrdu
                                ? 'اپ لوڈ ہو رہا ہے...'
                                : 'Uploading...'
                              : isUrdu
                              ? 'نئی آڈیو اپ لوڈ کریں'
                              : 'Upload / Replace Audio'}
                          </span>
                          <input
                            type="file"
                            accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.webm"
                            disabled={ramadanAudioUploading}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              setRamadanAudioUploading(true);
                              setRamadanAudioMsg(null);
                              const result = await uploadRamadanDuaAudio(file, authToken);
                              setRamadanAudioUploading(false);
                              if (result.success && result.settings) {
                                setSettings(result.settings);
                                setBaselineSerialized(JSON.stringify(result.settings));
                                onSettingsSaved(result.settings);
                                setRamadanAudioMsg(
                                  isUrdu
                                    ? 'نئی دعائے رمضان آڈیو کامیابی سے محفوظ ہو گئی!'
                                    : 'New Ramadan Dua audio uploaded & activated!'
                                );
                              } else {
                                setRamadanAudioMsg(result.error || 'Upload failed.');
                              }
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {ramadanAudioMsg && (
                        <p className="text-[11px] text-amber-300">{ramadanAudioMsg}</p>
                      )}
                    </div>
                  </div>

                  {/* 7. Preview Ramadan Welcome Screen & 8. Reset Ramadan Experience */}
                  <div className="p-4 rounded-xl bg-stone-950/90 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      id="btn-admin-preview-ramadan-welcome"
                      onClick={() => {
                        onPreviewRamadanWelcome?.(
                          settings.ramadanDuaAudioUrl || '/audio/ramadan-dua.mp3',
                          settings.ramadanDuaAudioName || 'Abdul Rahman Al-Sudais — Ramadan Dua'
                        );
                      }}
                      className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-stone-950 font-extrabold text-xs sm:text-sm flex items-center gap-2 shadow-lg transition-all"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>7. {isUrdu ? 'استقبالیہ اسکرین کا پیش نظارہ' : 'Preview Ramadan Welcome Screen'}</span>
                    </button>

                    {confirmResetRamadan ? (
                      <div className="flex items-center gap-2 bg-rose-950/80 border border-rose-500/50 rounded-xl px-3 py-1.5">
                        <span className="text-xs text-rose-200 font-semibold">
                          {isUrdu ? 'تصدیق کریں؟' : 'Confirm reset?'}
                        </span>
                        <button
                          type="button"
                          disabled={ramadanResetBusy}
                          onClick={async () => {
                            setRamadanResetBusy(true);
                            const res = await resetRamadanExperienceOnServer(authToken);
                            setRamadanResetBusy(false);
                            setConfirmResetRamadan(false);
                            if (res.success && res.settings) {
                              try {
                                localStorage.removeItem('masjid_ramadan_welcome_dismissed_id');
                              } catch {}
                              setSettings(res.settings);
                              setBaselineSerialized(JSON.stringify(res.settings));
                              onSettingsSaved(res.settings);
                              setRamadanAudioMsg(
                                isUrdu
                                  ? 'رمضان تجربہ اور اصل آڈیو ڈیفالٹ پر بحال ہو گئے۔'
                                  : 'Ramadan Experience reset cleanly to defaults.'
                              );
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs"
                        >
                          {ramadanResetBusy ? '...' : isUrdu ? 'ہاں، ری سیٹ' : 'Yes, Reset'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetRamadan(false)}
                          className="px-2.5 py-1 rounded-lg bg-stone-800 text-stone-300 text-xs"
                        >
                          {isUrdu ? 'نہیں' : 'Cancel'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        id="btn-admin-reset-ramadan-experience"
                        onClick={() => setConfirmResetRamadan(true)}
                        className="px-4 py-2.5 rounded-xl bg-stone-800 hover:bg-rose-950/70 text-stone-200 hover:text-rose-200 border border-stone-700 hover:border-rose-600/60 text-xs sm:text-sm font-bold flex items-center gap-2 transition-colors"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>8. {isUrdu ? 'رمضان تجربہ ری سیٹ کریں' : 'Reset Ramadan Experience'}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

            {/* TAB 1: ALL NAMAZ & JUMMA EDIT FORM */}
            {activeTab === 'timings' && (
              <div className="space-y-4 max-h-[58vh] overflow-y-auto pr-1">
                <div className="p-3 rounded-xl bg-stone-950/80 border border-stone-800 text-xs text-stone-300 flex items-start gap-2">
                  <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <p>
                    {isUrdu
                      ? 'تمام نمازوں کے اوقات اور جمعۃ المبارک کی اذانِ اول، اذانِ ثانی، بیان اور خطبہ و جماعت کے اوقات یہاں سے تبدیل کریں۔'
                      : 'Edit prayer and Friday Jumma timings (1st Azan, Bayan, 2nd Azan, Khutbah & Jamaat). Updates immediately across the website.'}
                  </p>
                </div>

                {/* Prayer Calculation Method & Fiqh Standard */}
                <div className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-950/70 to-stone-950 border border-emerald-700/50 space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <Compass className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-bold text-white uppercase tracking-wide">
                        {isUrdu
                          ? 'طریقۂ حساب اوقاتِ نماز (Calculation Method)'
                          : 'Prayer Calculation Method & Fiqh Standard'}
                      </span>
                    </div>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-900/80 text-emerald-300 border border-emerald-700 font-mono font-bold">
                      {PRAYER_CALCULATION_METHODS[settings.calculationMethod || 'Karachi']?.fajr_angle || '18°'} Fajr / {PRAYER_CALCULATION_METHODS[settings.calculationMethod || 'Karachi']?.isha_angle || '18°'} Isha
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-stone-300 mb-1">
                        {isUrdu ? 'حساب کا باضابطہ معیار منتخب کریں:' : 'Select Standard Method:'}
                      </label>
                      <select
                        value={settings.calculationMethod || 'Karachi'}
                        onChange={(e) =>
                          setSettings({ ...settings, calculationMethod: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-stone-900 border border-emerald-600/60 rounded-lg text-white text-xs focus:outline-none focus:border-emerald-400"
                      >
                        {Object.values(PRAYER_CALCULATION_METHODS).map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.isOfficialForMasjid ? '★ ' : ''}
                            {isUrdu ? m.nameUr : m.name} ({m.fajr_angle || '18°'})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-stone-300 mb-1">
                        {isUrdu ? 'فقہی مکتبِ فکر برائے عصر (Madhab):' : 'Asr Juristic Calculation (Madhab):'}
                      </label>
                      <select
                        value={settings.madhab || 'Hanafi'}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            madhab: e.target.value as 'Hanafi' | 'Shafi',
                          })
                        }
                        className="w-full px-3 py-2 bg-stone-900 border border-emerald-600/60 rounded-lg text-white text-xs focus:outline-none focus:border-emerald-400"
                      >
                        <option value="Hanafi">
                          {isUrdu ? 'فقہ حنفی (عصر وقت سایہ مثلین / 2x Shadow)' : 'Hanafi (2x Shadow - مثلین)'}
                        </option>
                        <option value="Shafi">
                          {isUrdu ? 'فقہ شافعی / مالکی / حنبلی (سایہ مثلِ اول / 1x Shadow)' : 'Shafi / Maliki / Hanbali (1x Shadow - مثل اول)'}
                        </option>
                      </select>
                    </div>
                  </div>

                  <p className="text-[11px] text-emerald-300/80 leading-relaxed">
                    {isUrdu
                      ? 'جامع مسجد عثمان غنی میں فجر و عشاء کے 18° زاویے اور عصر میں حنفی ضابطہ (مثلین) مستعمل ہے۔'
                      : 'Jamia Masjid Usman-e-Ghani follows the University of Islamic Sciences, Karachi (18° Fajr & 18° Isha with Hanafi 2x Asr shadow).'}
                  </p>
                </div>

                {/* Automatic Islamic Hijri Date System & Ruet-e-Hilal Adjustment Card */}
                <div className="p-3.5 rounded-xl bg-gradient-to-r from-amber-950/60 to-stone-950 border border-amber-700/50 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <Moon className="w-4 h-4 text-amber-400" />
                      <span className="text-xs font-bold text-amber-200 uppercase tracking-wide">
                        {isUrdu ? 'خودکار اسلامی ہجری کیلنڈر و رویتِ ہلال تاریخ (Automatic Hijri Date System)' : 'Automatic Islamic Hijri Date System (Karachi Ruet-e-Hilal)'}
                      </span>
                    </div>
                    <span className="text-[11px] px-2 py-0.5 rounded bg-amber-900/80 text-amber-300 border border-amber-700 font-bold">
                      {getAccurateHijriDate(new Date(), settings.hijriDateAdjustment || 0).formattedUr}
                    </span>
                  </div>

                  <p className="text-[11px] text-stone-300 leading-relaxed">
                    {isUrdu
                      ? 'اسلامی تاریخ شریعت کے مطابق روزانہ نمازِ مغرب (غروبِ آفتاب) کے وقت خودکار طریقے سے اگلے دن پر منتقل ہو جاتی ہے۔ مقامی رویتِ ہلال کے سرکاری اعلان کے مطابق آپ یہاں سے تاریخ میں +1 یا -1 دن کی تصحیح کر سکتے ہیں۔'
                      : 'The Islamic date automatically advances every evening at Maghrib (sunset in Karachi). In case of official local moon-sighting authority announcements, you can adjust the date by +1 or -1 day below.'}
                  </p>

                  <div className="flex items-center gap-2 flex-wrap pt-1">
                    <label className="text-xs text-stone-300 font-medium">
                      {isUrdu ? 'رویتِ ہلال تاریخ کی تصحیح (Date Adjustment):' : 'Local Sighting Adjustment:'}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, hijriDateAdjustment: -1 })}
                        className={`px-2.5 py-1 text-xs rounded border transition-colors ${
                          (settings.hijriDateAdjustment || 0) === -1
                            ? 'bg-amber-600 text-stone-950 font-bold border-amber-400'
                            : 'bg-stone-900 text-stone-300 border-stone-700 hover:border-amber-500'
                        }`}
                      >
                        -1 {isUrdu ? 'دن (پچھلا دن)' : 'Day'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, hijriDateAdjustment: 0 })}
                        className={`px-2.5 py-1 text-xs rounded border transition-colors ${
                          (settings.hijriDateAdjustment || 0) === 0
                            ? 'bg-emerald-600 text-stone-950 font-bold border-emerald-400'
                            : 'bg-stone-900 text-stone-300 border-stone-700 hover:border-emerald-500'
                        }`}
                      >
                        {isUrdu ? 'معیاری خودکار (0 Default)' : 'Standard Auto (0)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettings({ ...settings, hijriDateAdjustment: 1 })}
                        className={`px-2.5 py-1 text-xs rounded border transition-colors ${
                          (settings.hijriDateAdjustment || 0) === 1
                            ? 'bg-amber-600 text-stone-950 font-bold border-amber-400'
                            : 'bg-stone-900 text-stone-300 border-stone-700 hover:border-amber-500'
                        }`}
                      >
                        +1 {isUrdu ? 'دن (اگلا دن)' : 'Day'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Fajr Card */}
                  <div className="p-3.5 rounded-xl bg-stone-950/90 border border-sky-900/40 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-sky-300 uppercase tracking-wide">
                        {isUrdu ? 'نمازِ فجر' : 'Fajr Prayer'}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-sky-950 text-sky-400 border border-sky-800">
                        {isUrdu ? 'صبح' : 'Morning'}
                      </span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-stone-400 mb-1">
                        {isUrdu ? 'فجر جماعت کا وقت (Jamaat Time)' : 'Fajr Jamaat Time:'}
                      </label>
                      <input
                        type="text"
                        value={settings.fajrJamaat}
                        onChange={(e) => setSettings({ ...settings, fajrJamaat: e.target.value })}
                        placeholder="06:35 AM"
                        className="w-full px-3 py-2 bg-stone-900 border border-sky-700/60 rounded-lg text-white font-mono text-sm focus:outline-none focus:border-sky-400"
                      />
                    </div>
                  </div>

                  {/* Sunrise & Ishraq Card */}
                  {/* Ishraq Card */}
                  <div className="p-3.5 rounded-xl bg-stone-950/90 border border-amber-900/40 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-300 uppercase tracking-wide">
                        {isUrdu ? 'طلوع آفتاب و اشراق' : 'Sunrise & Ishraq'}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-amber-950 text-amber-400 border border-amber-800">
                        {isUrdu ? 'اشراق' : 'Ishraq'}
                      </span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-stone-400 mb-1">
                        {isUrdu ? 'اشراق کا وقت (Ishraq Time / Offset):' : 'Ishraq Time / Offset:'}
                      </label>
                      <input
                        type="text"
                        value={settings.ishraqTime}
                        onChange={(e) => setSettings({ ...settings, ishraqTime: e.target.value })}
                        placeholder="+12 mins after Tuloo"
                        className="w-full px-3 py-2 bg-stone-900 border border-amber-700/60 rounded-lg text-white font-mono text-sm focus:outline-none focus:border-amber-400"
                      />
                    </div>
                  </div>

                  {/* Chasht (Duha) Card */}
                  <div className="p-3.5 rounded-xl bg-stone-950/90 border border-teal-900/40 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-teal-300 uppercase tracking-wide">
                        {isUrdu ? 'صلوٰۃ الضحیٰ (چاشت)' : 'Chasht (Duha) Prayer'}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-teal-950 text-teal-400 border border-teal-800">
                        {isUrdu ? 'نفل' : 'Duha'}
                      </span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-stone-400 mb-1">
                        {isUrdu ? 'چاشت کا وقت (Chasht Timing Range):' : 'Chasht Timing Range:'}
                      </label>
                      <input
                        type="text"
                        value={settings.chashtTime || '08:45 AM - 11:30 AM'}
                        onChange={(e) => setSettings({ ...settings, chashtTime: e.target.value })}
                        placeholder="08:45 AM - 11:30 AM"
                        className="w-full px-3 py-2 bg-stone-900 border border-teal-700/60 rounded-lg text-white font-mono text-sm focus:outline-none focus:border-teal-400"
                      />
                    </div>
                  </div>

                  {/* Zawal Prohibited Window Card (Daily Dynamic Calculation) */}
                  <div className="p-3.5 rounded-xl bg-stone-950/90 border border-rose-900/40 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-rose-300 uppercase tracking-wide flex items-center gap-1.5">
                        <span>{isUrdu ? 'روزانہ وقتِ زوال (مکروہ وقت برائے نماز)' : 'Daily Zawal Time (Prohibited Window)'}</span>
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 font-medium">
                        {isUrdu ? 'روزانہ خودکار تبدیلی' : 'Daily Dynamic'}
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[11px] font-medium text-stone-400">
                          {isUrdu ? 'وقتِ زوال (مکروہ وقت):' : 'Zawal Prohibited Window:'}
                        </label>
                        {settings.zawalTime && settings.zawalTime.trim() !== '' && (
                          <button
                            type="button"
                            onClick={() => setSettings({ ...settings, zawalTime: '' })}
                            className="text-[10px] text-emerald-400 hover:text-emerald-300 underline font-semibold"
                          >
                            {isUrdu ? 'خودکار روزانہ حساب پر واپس کریں' : 'Reset to Daily Auto'}
                          </button>
                        )}
                      </div>
                      <input
                        type="text"
                        value={settings.zawalTime || ''}
                        onChange={(e) => setSettings({ ...settings, zawalTime: e.target.value })}
                        placeholder={isUrdu ? 'خودکار روزانہ حساب (تجویز کردہ)' : 'Auto Daily Calculation (Recommended)'}
                        className="w-full px-3 py-2 bg-stone-900 border border-rose-700/60 rounded-lg text-white font-mono text-sm focus:outline-none focus:border-rose-400 placeholder:text-emerald-400/70"
                      />
                      <p className="text-[10px] text-stone-400 mt-1">
                        {isUrdu
                          ? 'خالی رکھنے پر روزانہ آفتاب کے استواء و ظہر کے حساب سے وقتِ زوال اور نصف النہار شرعی خودکار تبدیل ہوتا رہے گا۔'
                          : 'Leave empty for automatic daily recalculation based on astronomical solar noon.'}
                      </p>
                    </div>
                  </div>

                  {/* Dhuhr Card */}
                  <div className="p-3.5 rounded-xl bg-stone-950/90 border border-emerald-900/40 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-300 uppercase tracking-wide">
                        {isUrdu ? 'نمازِ ظہر' : 'Dhuhr Prayer'}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800">
                        {isUrdu ? 'دوپہر' : 'Noon'}
                      </span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-stone-400 mb-1">
                        {isUrdu ? 'ظہر جماعت کا وقت (Jamaat Time):' : 'Dhuhr Jamaat Time:'}
                      </label>
                      <input
                        type="text"
                        value={settings.dhuhrJamaat}
                        onChange={(e) => setSettings({ ...settings, dhuhrJamaat: e.target.value })}
                        placeholder="01:30 PM"
                        className="w-full px-3 py-2 bg-stone-900 border border-emerald-700/60 rounded-lg text-white font-mono text-sm focus:outline-none focus:border-emerald-400"
                      />
                    </div>
                  </div>

                  {/* Asr Card */}
                  <div className="p-3.5 rounded-xl bg-stone-950/90 border border-orange-900/40 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-orange-300 uppercase tracking-wide">
                        {isUrdu ? 'نمازِ عصر (حنفی)' : 'Asr Prayer (Hanafi)'}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-orange-950 text-orange-400 border border-orange-800">
                        {isUrdu ? 'شام' : 'Afternoon'}
                      </span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-stone-400 mb-1">
                        {isUrdu ? 'عصر جماعت کا وقت (Jamaat Time):' : 'Asr Jamaat Time:'}
                      </label>
                      <input
                        type="text"
                        value={settings.asrJamaat}
                        onChange={(e) => setSettings({ ...settings, asrJamaat: e.target.value })}
                        placeholder="04:30 PM"
                        className="w-full px-3 py-2 bg-stone-900 border border-orange-700/60 rounded-lg text-white font-mono text-sm focus:outline-none focus:border-orange-400"
                      />
                    </div>
                  </div>

                  {/* Maghrib Card */}
                  <div className="p-3.5 rounded-xl bg-stone-950/90 border border-rose-900/40 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-rose-300 uppercase tracking-wide">
                        {isUrdu ? 'نمازِ مغرب / افطار' : 'Maghrib & Iftar'}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-rose-950 text-rose-400 border border-rose-800">
                        {isUrdu ? 'غروب' : 'Sunset'}
                      </span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-stone-400 mb-1">
                        {isUrdu ? 'مغرب جماعت کا وقت (Jamaat Time / Offset):' : 'Maghrib Jamaat:'}
                      </label>
                      <input
                        type="text"
                        value={settings.maghribJamaat}
                        onChange={(e) => setSettings({ ...settings, maghribJamaat: e.target.value })}
                        placeholder="+5 mins after Azan"
                        className="w-full px-3 py-2 bg-stone-900 border border-rose-700/60 rounded-lg text-white font-mono text-sm focus:outline-none focus:border-rose-400"
                      />
                    </div>
                  </div>

                  {/* Isha Card */}
                  <div className="p-3.5 rounded-xl bg-stone-950/90 border border-indigo-900/40 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-indigo-300 uppercase tracking-wide">
                        {isUrdu ? 'نمازِ عشاء' : 'Isha Prayer'}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-indigo-950 text-indigo-400 border border-indigo-800">
                        {isUrdu ? 'رات' : 'Night'}
                      </span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-stone-400 mb-1">
                        {isUrdu ? 'عشاء جماعت کا وقت (Jamaat Time):' : 'Isha Jamaat Time:'}
                      </label>
                      <input
                        type="text"
                        value={settings.ishaJamaat}
                        onChange={(e) => setSettings({ ...settings, ishaJamaat: e.target.value })}
                        placeholder="07:45 PM"
                        className="w-full px-3 py-2 bg-stone-900 border border-indigo-700/60 rounded-lg text-white font-mono text-sm focus:outline-none focus:border-indigo-400"
                      />
                    </div>
                  </div>

                  {/* Jumma Card with 1st Azan, Bayan, 2nd Azan, Khutbah, Jamaat & Khateeb */}
                  <div className="p-4 rounded-xl bg-stone-950/90 border border-teal-800/70 space-y-3 sm:col-span-2 shadow-sm">
                    <div className="flex items-center justify-between border-b border-stone-800 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-teal-400" />
                        <span className="text-xs font-bold text-teal-300 uppercase tracking-wide">
                          {isUrdu ? 'نمازِ جمعۃ المبارک کا مکمل شیڈول' : 'Friday Jumma Congregation Full Schedule'}
                        </span>
                      </div>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-teal-950 text-teal-300 border border-teal-800 font-bold">
                        {isUrdu ? 'جمعہ اذان و جماعت سیٹنگز' : 'Jumma Azan & Jamaat Settings'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {/* Jumma 1st Azan Timing Setting */}
                      <div className="p-2.5 rounded-lg bg-stone-900/60 border border-stone-800">
                        <label className="block text-[11px] font-bold text-teal-300 mb-1 flex items-center justify-between">
                          <span>{isUrdu ? '1. اذانِ اول کا وقت (1st Azan):' : '1. 1st Azan Time:'}</span>
                          <span className="text-[10px] text-stone-400 font-normal">Azan 1</span>
                        </label>
                        <input
                          type="text"
                          value={settings.jummaAzan || '12:50 PM'}
                          onChange={(e) => setSettings({ ...settings, jummaAzan: e.target.value })}
                          placeholder="12:50 PM"
                          className="w-full px-3 py-2 bg-stone-950 border border-teal-700/80 rounded-lg text-white font-mono text-sm focus:outline-none focus:border-teal-400 ring-1 ring-teal-900/40"
                        />
                      </div>

                      {/* Jumma Bayan Timing Setting */}
                      <div className="p-2.5 rounded-lg bg-stone-900/60 border border-stone-800">
                        <label className="block text-[11px] font-medium text-stone-300 mb-1 flex items-center justify-between">
                          <span>{isUrdu ? '2. اردو بیان کا وقت (Urdu Bayan):' : '2. Urdu Bayan Time:'}</span>
                          <span className="text-[10px] text-amber-400 font-normal">Bayan</span>
                        </label>
                        <input
                          type="text"
                          value={settings.jummaBayan || '01:10 PM'}
                          onChange={(e) => setSettings({ ...settings, jummaBayan: e.target.value })}
                          placeholder="01:10 PM"
                          className="w-full px-3 py-2 bg-stone-950 border border-stone-700 rounded-lg text-white font-mono text-sm focus:outline-none focus:border-teal-400"
                        />
                      </div>

                      {/* Jumma 2nd Azan Timing Setting */}
                      <div className="p-2.5 rounded-lg bg-stone-900/60 border border-stone-800">
                        <label className="block text-[11px] font-bold text-amber-300 mb-1 flex items-center justify-between">
                          <span>{isUrdu ? '3. اذانِ ثانی کا وقت (2nd Azan):' : '3. 2nd Azan Time:'}</span>
                          <span className="text-[10px] text-stone-400 font-normal">Azan 2</span>
                        </label>
                        <input
                          type="text"
                          value={settings.jummaAzan2 || '01:40 PM'}
                          onChange={(e) => setSettings({ ...settings, jummaAzan2: e.target.value })}
                          placeholder="01:40 PM"
                          className="w-full px-3 py-2 bg-stone-950 border border-amber-700/80 rounded-lg text-white font-mono text-sm focus:outline-none focus:border-amber-400 ring-1 ring-amber-900/40"
                        />
                      </div>

                      {/* Jumma Arabic Khutbah Timing */}
                      <div className="p-2.5 rounded-lg bg-stone-900/60 border border-stone-800">
                        <label className="block text-[11px] font-medium text-stone-300 mb-1 flex items-center justify-between">
                          <span>{isUrdu ? '4. عربی خطبہ کا وقت (Khutbah):' : '4. Arabic Khutbah:'}</span>
                          <span className="text-[10px] text-stone-400 font-normal">Khutbah</span>
                        </label>
                        <input
                          type="text"
                          value={settings.jummaKhutbah || '01:45 PM'}
                          onChange={(e) => setSettings({ ...settings, jummaKhutbah: e.target.value })}
                          placeholder="01:45 PM"
                          className="w-full px-3 py-2 bg-stone-950 border border-stone-700 rounded-lg text-white font-mono text-sm focus:outline-none focus:border-teal-400"
                        />
                      </div>

                      {/* Jumma Jamaat Timing Setting */}
                      <div className="p-2.5 rounded-lg bg-emerald-950/40 border border-emerald-800/60">
                        <label className="block text-[11px] font-extrabold text-emerald-300 mb-1 flex items-center justify-between">
                          <span>{isUrdu ? '5. جمعہ جماعت کا وقت (Jamaat):' : '5. Friday Jamaat Time:'}</span>
                          <span className="text-[10px] text-emerald-400 font-bold">Iqamah</span>
                        </label>
                        <input
                          type="text"
                          value={settings.jummaJamaat || '01:50 PM'}
                          onChange={(e) => setSettings({ ...settings, jummaJamaat: e.target.value })}
                          placeholder="01:50 PM"
                          className="w-full px-3 py-2 bg-stone-950 border border-emerald-500 rounded-lg text-white font-mono text-sm font-bold focus:outline-none focus:border-emerald-400 ring-1 ring-emerald-500/50"
                        />
                      </div>

                      {/* Khateeb Name */}
                      <div className="p-2.5 rounded-lg bg-stone-900/60 border border-stone-800">
                        <label className="block text-[11px] font-medium text-stone-300 mb-1 flex items-center justify-between">
                          <span>{isUrdu ? '6. خطیبِ مسجد کا نام (Khateeb):' : '6. Khateeb Name:'}</span>
                          <span className="text-[10px] text-stone-400 font-normal">Scholar</span>
                        </label>
                        <input
                          type="text"
                          value={settings.jummaKhateebUr || ''}
                          onChange={(e) => setSettings({ ...settings, jummaKhateebUr: e.target.value, jummaKhateebEn: e.target.value })}
                          placeholder="حضرت مولانا یونس منصوری صاحب"
                          className="w-full px-3 py-2 bg-stone-950 border border-stone-700 rounded-lg text-white text-sm focus:outline-none focus:border-teal-400"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: VIDEOS & LIVE STREAM PORTAL SETTINGS ("add portal vedio video option") */}
            {activeTab === 'video' && (
              <div className="space-y-5 max-h-[58vh] overflow-y-auto pr-1">
                {/* Intro banner */}
                <div className="p-3.5 rounded-xl bg-stone-950/90 border border-rose-900/40 text-xs text-stone-300 flex items-start gap-2.5">
                  <Tv className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-white block mb-0.5">
                      {isUrdu ? 'جامع مسجد عثمانِ غنی ویڈیو پورٹل و لائیو نشریات' : 'Mosque Video Portal & Live Stream Settings'}
                    </span>
                    <p className="text-[11px] text-stone-400 leading-relaxed">
                      {isUrdu
                        ? 'جمعۃ المبارک کے خطبات، درسِ قرآن کے ویڈیو لنکس، یوٹیوب لائیو نشریات اور مسجد کی ویڈیو گیلری کا مکمل انتظام کریں۔'
                        : 'Configure Friday sermons, daily Dars-e-Quran YouTube/MP4 videos, 24/7 live streams, and manage the mosque video playlist.'}
                    </p>
                  </div>
                </div>

                {/* Section Visibility & Live Mode Toggles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-stone-950 border border-stone-800 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-white block">
                        {isUrdu ? 'ہوم پیج پر ویڈیو سیکشن دکھائیں' : 'Show Video Section on Home Page'}
                      </span>
                      <span className="text-[10px] text-stone-400">
                        {isUrdu ? 'پورٹل پر ویڈیو سیکشن کو آن یا آف کریں' : 'Enable / disable video player on homepage'}
                      </span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.mediaSettings?.showVideoSection !== false}
                        onChange={(e) => {
                          setSettings((prev) => ({
                            ...prev,
                            mediaSettings: {
                              ...prev.mediaSettings,
                              showVideoSection: e.target.checked,
                            },
                          }));
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                    </label>
                  </div>

                  <div className="p-3.5 rounded-xl bg-stone-950 border border-stone-800 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-red-500" />
                        <span className="text-xs font-bold text-white block">
                          {isUrdu ? 'براہِ راست لائیو نشریات موڈ (Live Stream)' : 'Live Broadcast Stream Mode'}
                        </span>
                      </div>
                      <span className="text-[10px] text-stone-400">
                        {isUrdu ? 'ویڈیو پر "🔴 LIVE" لائیو کا سرخ بیج دکھائے گا' : 'Displays pulsing red LIVE badge on portal'}
                      </span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(settings.mediaSettings?.isLiveStream)}
                        onChange={(e) => {
                          setSettings((prev) => ({
                            ...prev,
                            mediaSettings: {
                              ...prev.mediaSettings,
                              isLiveStream: e.target.checked,
                            },
                          }));
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-600"></div>
                    </label>
                  </div>
                </div>

                {/* FEATURED VIDEO URL & DETAILS */}
                <div className="p-4 rounded-xl bg-stone-950 border border-rose-800/50 space-y-4">
                  <div className="flex items-center justify-between border-b border-stone-800 pb-2">
                    <div className="flex items-center gap-2">
                      <Film className="w-4 h-4 text-rose-400" />
                      <span className="text-xs font-bold text-white">
                        {isUrdu ? 'مرکزی نمایاں ویڈیو کی ترتیبات (Featured Video)' : 'Featured Video Settings'}
                      </span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800 font-mono">
                      Main Video Player
                    </span>
                  </div>

                  {/* Video URL Input */}
                  <div>
                    <label className="block text-[11px] font-semibold text-rose-300 mb-1">
                      {isUrdu ? 'ویڈیو یا یوٹیوب لنک (YouTube / Video URL):' : 'YouTube / Video Stream URL:'}
                    </label>
                    <input
                      type="text"
                      value={settings.mediaSettings?.featuredVideoUrl || ''}
                      onChange={(e) => {
                        const url = e.target.value;
                        setSettings((prev) => ({
                          ...prev,
                          mediaSettings: {
                            ...prev.mediaSettings,
                            featuredVideoUrl: url,
                          },
                        }));
                      }}
                      placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                      className="w-full px-3 py-2 bg-stone-900 border border-rose-700/60 rounded-lg text-white text-xs font-mono focus:outline-none focus:border-rose-400"
                    />
                    <span className="text-[10px] text-stone-400 mt-1 block">
                      {isUrdu
                        ? 'یوٹیوب، لائیو اسٹریم، یا ڈائریکٹ MP4 ویڈیو کا کوئی بھی لنک درج کریں'
                        : 'Supports YouTube watch links, youtu.be, shorts, YouTube Live, or direct MP4 files.'}
                    </span>
                  </div>

                  {/* Metadata fields */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-stone-400 mb-1">
                        {isUrdu ? 'ویڈیو کا عنوان اردو (Title Urdu):' : 'Video Title (Urdu):'}
                      </label>
                      <input
                        type="text"
                        value={settings.mediaSettings?.featuredVideoTitleUr || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSettings((prev) => ({
                            ...prev,
                            mediaSettings: {
                              ...prev.mediaSettings,
                              featuredVideoTitleUr: val,
                            },
                          }));
                        }}
                        placeholder="جمعۃ المبارک کا روح پرور خطاب"
                        className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs focus:outline-none focus:border-rose-400"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-stone-400 mb-1">
                        {isUrdu ? 'ویڈیو کا عنوان انگریزی (Title English):' : 'Video Title (English):'}
                      </label>
                      <input
                        type="text"
                        value={settings.mediaSettings?.featuredVideoTitleEn || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSettings((prev) => ({
                            ...prev,
                            mediaSettings: {
                              ...prev.mediaSettings,
                              featuredVideoTitleEn: val,
                            },
                          }));
                        }}
                        placeholder="Friday Juma Bayan & Khutbah"
                        className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs focus:outline-none focus:border-rose-400"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-stone-400 mb-1">
                        {isUrdu ? 'مقرر / خطیب کا نام (Speaker / Scholar):' : 'Speaker / Scholar:'}
                      </label>
                      <input
                        type="text"
                        value={settings.mediaSettings?.featuredVideoSpeakerUr || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSettings((prev) => ({
                            ...prev,
                            mediaSettings: {
                              ...prev.mediaSettings,
                              featuredVideoSpeakerUr: val,
                              featuredVideoSpeakerEn: val,
                            },
                          }));
                        }}
                        placeholder="حضرت مولانا یونس منصوری صاحب (خطیب جامع مسجد)"
                        className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs focus:outline-none focus:border-rose-400"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-stone-400 mb-1">
                        {isUrdu ? 'ویڈیو کیٹیگری (Category):' : 'Video Category:'}
                      </label>
                      <select
                        value={settings.mediaSettings?.featuredVideoCategory || 'juma'}
                        onChange={(e) => {
                          const val = e.target.value as any;
                          setSettings((prev) => ({
                            ...prev,
                            mediaSettings: {
                              ...prev.mediaSettings,
                              featuredVideoCategory: val,
                            },
                          }));
                        }}
                        className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs focus:outline-none focus:border-rose-400"
                      >
                        <option value="juma">جمعۃ المبارک کے بیانات (Friday Sermons)</option>
                        <option value="dars">درسِ قرآن و حدیث (Dars-e-Quran)</option>
                        <option value="tilawat">تلاوتِ کلام پاک (Quran Recitation)</option>
                        <option value="live">براہِ راست نشریات (Live Broadcast)</option>
                        <option value="tour">مسجد کا تعارف و خدمات (Mosque Profile)</option>
                      </select>
                    </div>
                  </div>

                  {/* Instant Video Test Preview Box */}
                  {settings.mediaSettings?.featuredVideoUrl && (
                    <div className="space-y-2 pt-2 border-t border-stone-800">
                      <span className="text-[11px] font-bold text-stone-300 flex items-center gap-1.5">
                        <Play className="w-3 h-3 text-emerald-400" />
                        <span>{isUrdu ? 'فوری ویڈیو لائیو پری ویو (Instant Preview Test):' : 'Instant Video Player Preview:'}</span>
                      </span>
                      <div className="relative aspect-video max-w-md rounded-xl overflow-hidden bg-black border border-stone-800 shadow-lg">
                        {getEmbedVideoUrl(settings.mediaSettings.featuredVideoUrl).embedUrl ? (
                          getEmbedVideoUrl(settings.mediaSettings.featuredVideoUrl).isDirectVideo ? (
                            <video
                              src={getEmbedVideoUrl(settings.mediaSettings.featuredVideoUrl).embedUrl}
                              controls
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <iframe
                              src={getEmbedVideoUrl(settings.mediaSettings.featuredVideoUrl).embedUrl}
                              title="Preview"
                              className="w-full h-full border-0"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            />
                          )
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-stone-500">
                            Invalid URL
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* 1-CLICK CURATED ISLAMIC VIDEO PRESETS */}
                <div className="p-4 rounded-xl bg-stone-950 border border-stone-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-bold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      <span>{isUrdu ? 'اسلامی و مسجد ویڈیو پری سیٹس (1-Click Ready Presets)' : 'Curated Islamic Video Presets'}</span>
                    </h5>
                    <span className="text-[10px] text-stone-400">Click to set instantly</span>
                  </div>
                  <p className="text-[11px] text-stone-400">
                    {isUrdu
                      ? 'کسی بھی ویڈیو پر کلک کر کے فوری طور پر مرکزی نمایاں ویڈیو بنا دیں:'
                      : 'Click any ready video below to immediately set as Featured Video:'}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {CURATED_VIDEO_PRESETS.map((vid) => (
                      <div
                        key={vid.id}
                        onClick={() => {
                          setSettings((prev) => ({
                            ...prev,
                            mediaSettings: {
                              ...prev.mediaSettings,
                              featuredVideoUrl: vid.videoUrl,
                              featuredVideoTitleUr: vid.titleUr,
                              featuredVideoTitleEn: vid.titleEn,
                              featuredVideoSpeakerUr: vid.speakerUr,
                              featuredVideoSpeakerEn: vid.speakerEn,
                              featuredVideoCategory: vid.category,
                              isLiveStream: Boolean(vid.isLive),
                            },
                          }));
                          setSavedToast(true);
                          setTimeout(() => setSavedToast(false), 2500);
                        }}
                        className="group cursor-pointer p-2 rounded-xl bg-stone-900 hover:bg-stone-850 border border-stone-800 hover:border-amber-500/60 transition-all flex flex-col justify-between"
                      >
                        <div className="relative aspect-video rounded-lg overflow-hidden bg-black mb-2">
                          <img
                            src={vid.thumbnailUrl || '/images/usman_ghani_masjid_interior.jpg'}
                            alt={vid.titleEn}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                            <Play className="w-5 h-5 text-white/90 fill-current" />
                          </div>
                          {vid.duration && (
                            <span className="absolute bottom-1 right-1 px-1 rounded bg-black/80 text-[9px] text-white font-mono">
                              {vid.duration}
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-stone-800 text-amber-300 font-bold uppercase mb-1 inline-block">
                            {vid.category}
                          </span>
                          <h6 className="text-[11px] font-bold text-stone-200 line-clamp-2 group-hover:text-white">
                            {isUrdu ? vid.titleUr : vid.titleEn}
                          </h6>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* VIDEO PLAYLIST MANAGER (ADD / EDIT / DELETE) */}
                <div className="p-4 rounded-xl bg-stone-950 border border-stone-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-bold text-white flex items-center gap-2">
                      <Layers className="w-4 h-4 text-emerald-400" />
                      <span>{isUrdu ? 'مسجد ویڈیو پلے لسٹ مینیجر (Video Playlist Manager)' : 'Mosque Video Playlist Manager'}</span>
                    </h5>

                    {!isAddingNewVideo && !editingVideoId && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingNewVideo(true);
                          setVideoForm({
                            titleUr: '',
                            titleEn: '',
                            speakerUr: 'حضرت مولانا یونس منصوری صاحب',
                            speakerEn: 'Maulana Younus Mansori',
                            category: 'juma',
                            videoUrl: '',
                            duration: '30:00',
                            date: new Date().toLocaleDateString(),
                            isLive: false,
                            thumbnailUrl: '/images/usman_ghani_masjid_interior.jpg',
                          });
                        }}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-stone-950 font-bold rounded-lg text-xs flex items-center gap-1.5 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{isUrdu ? 'نئی ویڈیو شامل کریں' : 'Add Video'}</span>
                      </button>
                    )}
                  </div>

                  {/* Add / Edit Video Inline Form */}
                  {(isAddingNewVideo || editingVideoId) && (
                    <div className="p-3.5 rounded-xl bg-stone-900 border border-emerald-600/60 space-y-3 animate-in fade-in">
                      <span className="text-xs font-bold text-emerald-300 block border-b border-stone-800 pb-1.5">
                        {isAddingNewVideo
                          ? (isUrdu ? 'نئی ویڈیو شامل کریں' : 'Add New Video to Playlist')
                          : (isUrdu ? 'ویڈیو میں ترمیم کریں' : 'Edit Video Item')}
                      </span>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-bold text-stone-300 mb-1">
                            {isUrdu ? 'ویڈیو یا یوٹیوب لنک (Video URL):' : 'Video URL:'}
                          </label>
                          <input
                            type="text"
                            value={videoForm.videoUrl || ''}
                            onChange={(e) => setVideoForm({ ...videoForm, videoUrl: e.target.value })}
                            placeholder="https://www.youtube.com/watch?v=..."
                            className="w-full px-3 py-1.5 bg-stone-950 border border-stone-700 rounded text-white text-xs font-mono"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-medium text-stone-400 mb-1">
                            {isUrdu ? 'عنوان اردو (Title Urdu):' : 'Title (Urdu):'}
                          </label>
                          <input
                            type="text"
                            value={videoForm.titleUr || ''}
                            onChange={(e) => setVideoForm({ ...videoForm, titleUr: e.target.value })}
                            placeholder="جمعہ کا تفسیری خطاب"
                            className="w-full px-3 py-1.5 bg-stone-950 border border-stone-700 rounded text-white text-xs"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-medium text-stone-400 mb-1">
                            {isUrdu ? 'عنوان انگریزی (Title English):' : 'Title (English):'}
                          </label>
                          <input
                            type="text"
                            value={videoForm.titleEn || ''}
                            onChange={(e) => setVideoForm({ ...videoForm, titleEn: e.target.value })}
                            placeholder="Friday Sermon Topic"
                            className="w-full px-3 py-1.5 bg-stone-950 border border-stone-700 rounded text-white text-xs"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-medium text-stone-400 mb-1">
                            {isUrdu ? 'مقرر / خطیب (Speaker):' : 'Speaker:'}
                          </label>
                          <input
                            type="text"
                            value={videoForm.speakerUr || ''}
                            onChange={(e) => setVideoForm({ ...videoForm, speakerUr: e.target.value, speakerEn: e.target.value })}
                            placeholder="حضرت مولانا یونس منصوری صاحب"
                            className="w-full px-3 py-1.5 bg-stone-950 border border-stone-700 rounded text-white text-xs"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] font-medium text-stone-400 mb-1">
                            {isUrdu ? 'کیٹیگری (Category):' : 'Category:'}
                          </label>
                          <select
                            value={videoForm.category || 'juma'}
                            onChange={(e) => setVideoForm({ ...videoForm, category: e.target.value as any })}
                            className="w-full px-3 py-1.5 bg-stone-950 border border-stone-700 rounded text-white text-xs"
                          >
                            <option value="juma">جمعۃ المبارک کے بیانات</option>
                            <option value="dars">درسِ قرآن و حدیث</option>
                            <option value="tilawat">تلاوتِ کلام پاک</option>
                            <option value="live">براہِ راست نشریات</option>
                            <option value="tour">مسجد تعارف</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-2 border-t border-stone-800">
                        <button
                          type="button"
                          onClick={() => {
                            setIsAddingNewVideo(false);
                            setEditingVideoId(null);
                            setVideoForm({});
                          }}
                          className="px-3 py-1 rounded text-stone-400 hover:text-white text-xs"
                        >
                          {isUrdu ? 'منسوخ کریں' : 'Cancel'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!videoForm.titleUr && !videoForm.titleEn) return;
                            const currentList = settings.mediaSettings?.videoList || CURATED_VIDEO_PRESETS;
                            let updatedList: MosqueVideoItem[];

                            if (isAddingNewVideo) {
                              const newItem: MosqueVideoItem = {
                                id: `vid-${Date.now()}`,
                                titleUr: videoForm.titleUr || videoForm.titleEn || 'ویڈیو',
                                titleEn: videoForm.titleEn || videoForm.titleUr || 'Video',
                                speakerUr: videoForm.speakerUr,
                                speakerEn: videoForm.speakerEn,
                                category: videoForm.category || 'juma',
                                videoUrl: videoForm.videoUrl || '',
                                duration: videoForm.duration || '25:00',
                                date: videoForm.date || 'Recent',
                                isLive: Boolean(videoForm.isLive),
                                thumbnailUrl: videoForm.thumbnailUrl || '/images/usman_ghani_masjid_interior.jpg',
                              };
                              updatedList = [newItem, ...currentList];
                            } else {
                              updatedList = currentList.map((item) =>
                                item.id === editingVideoId
                                  ? ({ ...item, ...videoForm } as MosqueVideoItem)
                                  : item
                              );
                            }

                            setSettings((prev) => ({
                              ...prev,
                              mediaSettings: {
                                ...prev.mediaSettings,
                                videoList: updatedList,
                              },
                            }));
                            setIsAddingNewVideo(false);
                            setEditingVideoId(null);
                            setVideoForm({});
                            setSavedToast(true);
                            setTimeout(() => setSavedToast(false), 2500);
                          }}
                          className="px-3 py-1 rounded bg-emerald-600 text-stone-950 font-bold text-xs"
                        >
                          {isUrdu ? 'محفوظ کریں' : 'Save Video'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* List of current videos */}
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {(settings.mediaSettings?.videoList || CURATED_VIDEO_PRESETS).map((video) => (
                      <div
                        key={video.id}
                        className="p-2.5 rounded-xl bg-stone-900 border border-stone-800 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-10 h-7 rounded overflow-hidden bg-black shrink-0">
                            <img
                              src={video.thumbnailUrl || '/images/usman_ghani_masjid_interior.jpg'}
                              alt={video.titleEn}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-stone-200 block truncate">
                              {isUrdu ? video.titleUr : video.titleEn}
                            </span>
                            <span className="text-[10px] text-stone-400">
                              {video.category} • {video.duration || 'Video'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingVideoId(video.id);
                              setVideoForm({ ...video });
                              setIsAddingNewVideo(false);
                            }}
                            className="p-1.5 rounded hover:bg-stone-800 text-stone-400 hover:text-white"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const currentList = settings.mediaSettings?.videoList || CURATED_VIDEO_PRESETS;
                              const updatedList = currentList.filter((v) => v.id !== video.id);
                              setSettings((prev) => ({
                                ...prev,
                                mediaSettings: {
                                  ...prev.mediaSettings,
                                  videoList: updatedList,
                                },
                              }));
                            }}
                            className="p-1.5 rounded hover:bg-red-950 text-stone-400 hover:text-red-400"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: DARS-E-QURAN & PROGRAMS MANAGEMENT */}
            {activeTab === 'dars' && (
              <div className="space-y-4 max-h-[58vh] overflow-y-auto pr-1">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-amber-400" />
                      <span>{isUrdu ? 'درسِ قرآن و بیانات کا انتظام' : 'Dars-e-Quran & Weekly Programs'}</span>
                    </h4>
                    <p className="text-xs text-stone-400 mt-0.5">
                      {isUrdu
                        ? 'روزانہ درس، ہفتہ وار مجالس، خطیب و قاری کا نام، اوقات، اور پوسٹر تصاویر تبدیل کریں'
                        : 'Manage daily Tafseer, weekly lectures, speakers, topics, and poster pictures'}
                    </p>
                  </div>

                  {!isAddingNewDars && !editingDarsId && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingNewDars(true);
                        setDarsForm({
                          titleUr: '',
                          titleEn: '',
                          speakerUr: 'حضرت مولانا یونس منصوری صاحب',
                          speakerEn: 'Maulana Younus Mansori',
                          timingUr: 'روزانہ بعد نمازِ فجر',
                          timingEn: 'Daily after Fajr',
                          topicUr: 'تفسیر قرآن و مسنون دعائیں',
                          topicEn: 'Tafseer-ul-Quran & Masnoon Duas',
                          locationUr: 'مرکزی نماز ہال',
                          locationEn: 'Main Prayer Hall',
                          imageUrl: CURATED_IMAGE_PRESETS[0].url,
                          active: true,
                        });
                      }}
                      className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold rounded-lg text-xs flex items-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isUrdu ? 'نیا درس پروگرام شامل کریں' : 'Add New Dars'}</span>
                    </button>
                  )}
                </div>

                {/* Form to Add or Edit Dars */}
                {(isAddingNewDars || editingDarsId) && (
                  <div className="p-4 rounded-xl bg-stone-950 border border-amber-700/60 space-y-3.5 animate-in fade-in">
                    <div className="flex items-center justify-between border-b border-stone-800 pb-2">
                      <span className="text-xs font-bold text-amber-300">
                        {isAddingNewDars
                          ? isUrdu ? 'نیا درس پروگرام' : 'New Dars Program'
                          : isUrdu ? 'درس پروگرام میں ترمیم' : 'Edit Dars Program'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingNewDars(false);
                          setEditingDarsId(null);
                          setDarsForm({});
                        }}
                        className="text-stone-400 hover:text-white text-xs"
                      >
                        ✕ {isUrdu ? 'منسوخ کریں' : 'Cancel'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-stone-300 mb-1">
                          {isUrdu ? 'عنوان (اردو):' : 'Title (Urdu):'}
                        </label>
                        <input
                          type="text"
                          value={darsForm.titleUr || ''}
                          onChange={(e) => setDarsForm({ ...darsForm, titleUr: e.target.value })}
                          placeholder="روزانہ بعد نماز فجر درسِ قرآن و تفسیر"
                          className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs font-urdu text-right focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-stone-300 mb-1">
                          {isUrdu ? 'عنوان (English):' : 'Title (English):'}
                        </label>
                        <input
                          type="text"
                          value={darsForm.titleEn || ''}
                          onChange={(e) => setDarsForm({ ...darsForm, titleEn: e.target.value })}
                          placeholder="Daily Morning Dars-e-Quran & Tafseer"
                          className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-stone-300 mb-1">
                          {isUrdu ? 'مقرر / استاد (اردو):' : 'Speaker / Scholar (Urdu):'}
                        </label>
                        <input
                          type="text"
                          value={darsForm.speakerUr || ''}
                          onChange={(e) => setDarsForm({ ...darsForm, speakerUr: e.target.value })}
                          placeholder="حضرت مولانا یونس منصوری صاحب"
                          className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs font-urdu text-right focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-stone-300 mb-1">
                          {isUrdu ? 'مقرر / استاد (English):' : 'Speaker / Scholar (English):'}
                        </label>
                        <input
                          type="text"
                          value={darsForm.speakerEn || ''}
                          onChange={(e) => setDarsForm({ ...darsForm, speakerEn: e.target.value })}
                          placeholder="Maulana Younus Mansori (Khateeb)"
                          className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-stone-300 mb-1">
                          {isUrdu ? 'اوقات و دن (اردو):' : 'Timing & Days (Urdu):'}
                        </label>
                        <input
                          type="text"
                          value={darsForm.timingUr || ''}
                          onChange={(e) => setDarsForm({ ...darsForm, timingUr: e.target.value })}
                          placeholder="روزانہ بعد نمازِ فجر (15 منٹ)"
                          className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs font-urdu text-right focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-stone-300 mb-1">
                          {isUrdu ? 'اوقات و دن (English):' : 'Timing & Days (English):'}
                        </label>
                        <input
                          type="text"
                          value={darsForm.timingEn || ''}
                          onChange={(e) => setDarsForm({ ...darsForm, timingEn: e.target.value })}
                          placeholder="Daily immediately after Fajr (15 mins)"
                          className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-medium text-stone-300 mb-1">
                          {isUrdu ? 'موضوع و تفصیل (اردو):' : 'Topic / Surah Subject (Urdu):'}
                        </label>
                        <input
                          type="text"
                          value={darsForm.topicUr || ''}
                          onChange={(e) => setDarsForm({ ...darsForm, topicUr: e.target.value })}
                          placeholder="تفسیر سورۃ البقرہ، آسان ترجمہ و فہم قرآن مع روزمرہ کی مسنون دعائیں"
                          className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs font-urdu text-right focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      {/* Picture & Poster Selector */}
                      <div className="sm:col-span-2 p-3 rounded-xl bg-stone-900 border border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                        <div className="flex items-center gap-3 w-full sm:w-auto">
                          <img
                            src={darsForm.imageUrl || CURATED_IMAGE_PRESETS[0].url}
                            alt="Poster Preview"
                            className="w-14 h-14 rounded-lg object-cover border border-amber-500/50 shadow-md shrink-0"
                          />
                          <div>
                            <span className="text-xs font-bold text-white block">
                              {isUrdu ? 'درسِ قرآن کا پوسٹر / تصویر' : 'Dars Poster Picture'}
                            </span>
                            <span className="text-[10px] text-stone-400 line-clamp-1 max-w-xs">
                              {darsForm.imageUrl || 'Default Islamic Quran Image'}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setImagePickerTarget({
                              type: 'dars_item',
                              darsId: editingDarsId || undefined,
                            });
                          }}
                          className="w-full sm:w-auto px-3.5 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>{isUrdu ? 'تصویر منتخب کریں' : 'Change Picture'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-stone-800">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingNewDars(false);
                          setEditingDarsId(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs"
                      >
                        {isUrdu ? 'منسوخ' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveDars}
                        className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold text-xs"
                      >
                        {isUrdu ? 'محفوظ کریں' : 'Save Program'}
                      </button>
                    </div>
                  </div>
                )}

                {/* List of active Dars programs */}
                <div className="space-y-3">
                  {(settings.darsPrograms || []).map((prog) => (
                    <div
                      key={prog.id}
                      className="p-3.5 rounded-xl bg-stone-950/90 border border-stone-800 hover:border-amber-700/50 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3.5">
                        <img
                          src={prog.imageUrl || CURATED_IMAGE_PRESETS[0].url}
                          alt={prog.titleEn}
                          className="w-14 h-14 rounded-xl object-cover border border-stone-700 shrink-0"
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <h5 className="text-sm font-bold text-white">
                              {isUrdu ? prog.titleUr : prog.titleEn}
                            </h5>
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                                prog.active
                                  ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                                  : 'bg-stone-800 text-stone-500'
                              }`}
                            >
                              {prog.active ? (isUrdu ? 'فعال' : 'Active') : isUrdu ? 'غیر فعال' : 'Inactive'}
                            </span>
                          </div>

                          <p className="text-xs text-amber-300 font-medium mt-0.5">
                            {isUrdu ? prog.speakerUr : prog.speakerEn}
                          </p>
                          <p className="text-[11px] text-stone-400 mt-0.5">
                            ⏰ {isUrdu ? prog.timingUr : prog.timingEn} | 📍 {isUrdu ? prog.locationUr : prog.locationEn}
                          </p>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-2 w-full sm:w-auto justify-end border-t sm:border-t-0 pt-2 sm:pt-0 border-stone-800">
                        <button
                          type="button"
                          onClick={() => handleToggleDarsActive(prog.id)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                            prog.active
                              ? 'bg-stone-800 hover:bg-stone-700 text-stone-300'
                              : 'bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-800'
                          }`}
                        >
                          {prog.active ? (isUrdu ? 'بند کریں' : 'Disable') : isUrdu ? 'فعال کریں' : 'Enable'}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingDarsId(prog.id);
                            setIsAddingNewDars(false);
                            setDarsForm(prog);
                          }}
                          className="p-1.5 rounded-lg bg-stone-800 hover:bg-amber-950 hover:text-amber-300 text-stone-300 transition-colors"
                          title="Edit Dars"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>

                        {confirmDeleteDarsId === prog.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteDarsConfirmed(prog.id)}
                              className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold"
                            >
                              {isUrdu ? 'تصدیق' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteDarsId(null)}
                              className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 text-[11px]"
                            >
                              {isUrdu ? 'نہیں' : 'No'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteDarsId(prog.id)}
                            className="p-1.5 rounded-lg bg-stone-800 hover:bg-rose-950 hover:text-rose-300 text-stone-300 transition-colors"
                            title="Delete Dars"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 3: PICTURES & MEDIA CHANGER ("picture change and get more") */}
            {activeTab === 'media' && (
              <div className="space-y-4 max-h-[58vh] overflow-y-auto pr-1">
                <div className="p-3 rounded-xl bg-stone-950/80 border border-stone-800 text-xs text-stone-300 flex items-start gap-2">
                  <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <p>
                    {isUrdu
                      ? 'یہاں سے آپ ہوم پیج وال پیپر، درسِ قرآن کے پوسٹرز، اور دارالقرآن کی تصاویر تبدیل کر سکتے ہیں یا نئی تصاویر منتخب کر سکتے ہیں۔'
                      : 'Customize background photos, Dars-e-Quran posters, and education pictures. Choose from presets, paste URL, or upload.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Hero Wallpaper Card */}
                  <div className="p-4 rounded-xl bg-stone-950 border border-stone-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">
                        {isUrdu ? '1. ہوم پیج مرکزی تصویر (Hero Mosque Photo)' : '1. Hero Mosque Photo'}
                      </span>
                      <span className="text-[10px] text-emerald-400 font-mono">Main Wallpaper</span>
                    </div>

                    <div className="relative rounded-xl overflow-hidden aspect-video border border-stone-800 group">
                      <img
                        src={settings.mediaSettings?.heroBannerImage || DEFAULT_MEDIA_SETTINGS.heroBannerImage}
                        alt="Hero Wallpaper"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <button
                          type="button"
                          onClick={() => setImagePickerTarget({ type: 'hero' })}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold shadow-lg"
                        >
                          {isUrdu ? 'تصویر تبدیل کریں' : 'Change Image'}
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setImagePickerTarget({ type: 'hero' })}
                      className="w-full py-2 bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-white rounded-lg text-xs font-semibold border border-stone-700 flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{isUrdu ? 'ہوم پیج تصویر تبدیل کریں' : 'Change Hero Picture'}</span>
                    </button>
                  </div>

                  {/* Dars-e-Quran Poster Card */}
                  <div className="p-4 rounded-xl bg-stone-950 border border-stone-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">
                        {isUrdu ? '2. درسِ قرآن و تفسیر پوسٹر (Dars Poster)' : '2. Dars-e-Quran Poster'}
                      </span>
                      <span className="text-[10px] text-amber-400 font-mono">Quran Lecture</span>
                    </div>

                    <div className="relative rounded-xl overflow-hidden aspect-video border border-stone-800 group">
                      <img
                        src={settings.mediaSettings?.darsPosterImage || DEFAULT_MEDIA_SETTINGS.darsPosterImage}
                        alt="Dars Poster"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <button
                          type="button"
                          onClick={() => setImagePickerTarget({ type: 'dars_poster' })}
                          className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold shadow-lg"
                        >
                          {isUrdu ? 'پوسٹر تبدیل کریں' : 'Change Poster'}
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setImagePickerTarget({ type: 'dars_poster' })}
                      className="w-full py-2 bg-stone-900 hover:bg-stone-800 text-stone-300 hover:text-white rounded-lg text-xs font-semibold border border-stone-700 flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isUrdu ? 'درسِ قرآن پوسٹر تبدیل کریں' : 'Change Dars Poster'}</span>
                    </button>
                  </div>
                </div>

                {/* Islamic Photo Presets Quick Preview Gallery */}
                <div className="p-4 rounded-xl bg-stone-950 border border-stone-800 space-y-3">
                  <h5 className="text-xs font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>{isUrdu ? 'اسلامی و مساجد تصاویر کا ذخیرہ (Curated Islamic Library)' : 'Curated Islamic & Mosque Library'}</span>
                  </h5>
                  <p className="text-[11px] text-stone-400">
                    {isUrdu
                      ? 'کسی بھی تصویر پر کلک کر کے فوری طور پر ہوم وال پیپر یا درس کے پوسٹر کے لیے منتخب کریں:'
                      : 'Click any photo below to instantly set as Hero Wallpaper or Dars Poster:'}
                  </p>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                    {CURATED_IMAGE_PRESETS.map((item) => (
                      <div
                        key={item.id}
                        className="group relative rounded-xl overflow-hidden border border-stone-800 bg-stone-900 aspect-video"
                      >
                        <img
                          src={item.url}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity p-2 flex flex-col justify-between text-center">
                          <span className="text-[10px] text-white font-medium line-clamp-2">
                            {item.title}
                          </span>
                          <div className="flex gap-1 justify-center">
                            <button
                              type="button"
                              onClick={() => {
                                setSettings((prev) => ({
                                  ...prev,
                                  mediaSettings: { ...prev.mediaSettings, heroBannerImage: item.url },
                                }));
                                setSavedToast(true);
                                setTimeout(() => setSavedToast(false), 2500);
                              }}
                              className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold"
                              title="Set as Hero Wallpaper"
                            >
                              Set Hero
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSettings((prev) => ({
                                  ...prev,
                                  mediaSettings: { ...prev.mediaSettings, darsPosterImage: item.url },
                                }));
                                setSavedToast(true);
                                setTimeout(() => setSavedToast(false), 2500);
                              }}
                              className="px-1.5 py-0.5 rounded bg-amber-600 text-white text-[9px] font-bold"
                              title="Set as Dars Poster"
                            >
                              Set Dars
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: ANNOUNCEMENTS MANAGEMENT */}
            {activeTab === 'announcements' && (
              <div className="space-y-4 max-h-[58vh] overflow-y-auto pr-1">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <Bell className="w-4 h-4 text-emerald-400" />
                      <span>{isUrdu ? 'اعلانات و نوٹس بورڈ کا انتظام' : 'Notice Board & Announcements'}</span>
                    </h4>
                    <p className="text-xs text-stone-400 mt-0.5">
                      {isUrdu
                        ? 'جمعہ کے بیانات، دینی تعلیم، مسجد کے منصوبے یا نمازِ جنازہ کے اعلانات شامل و ایڈٹ کریں'
                        : 'Add or edit Friday topics, Quran learning, and community notices'}
                    </p>
                  </div>

                  {!isAddingNewAnn && !editingAnnId && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingNewAnn(true);
                        setAnnForm({
                          titleUr: '',
                          titleEn: '',
                          category: 'general',
                          date: getKarachiDateKey(),
                          hijriDate: getAccurateHijriDate(new Date(), settings.hijriDateAdjustment || 0).formattedUr,
                          contentUr: '',
                          contentEn: '',
                          badgeUr: 'اہم اعلان',
                          badgeEn: 'Notice',
                          important: false,
                        });
                      }}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-stone-950 font-bold rounded-lg text-xs flex items-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isUrdu ? 'نیا اعلان شامل کریں' : 'Add Notice'}</span>
                    </button>
                  )}
                </div>

                {/* Form to Add / Edit Announcement */}
                {(isAddingNewAnn || editingAnnId) && (
                  <div className="p-4 rounded-xl bg-stone-950 border border-emerald-700/60 space-y-3.5 animate-in fade-in">
                    <div className="flex items-center justify-between border-b border-stone-800 pb-2">
                      <span className="text-xs font-bold text-emerald-300">
                        {isAddingNewAnn
                          ? isUrdu ? 'نیا اعلان' : 'New Notice'
                          : isUrdu ? 'اعلان میں ترمیم' : 'Edit Notice'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingNewAnn(false);
                          setEditingAnnId(null);
                          setAnnForm({});
                        }}
                        className="text-stone-400 hover:text-white text-xs"
                      >
                        ✕ {isUrdu ? 'منسوخ کریں' : 'Cancel'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-stone-300 mb-1">
                          {isUrdu ? 'اعلان کا عنوان (اردو):' : 'Title (Urdu):'}
                        </label>
                        <input
                          type="text"
                          value={annForm.titleUr || ''}
                          onChange={(e) => setAnnForm({ ...annForm, titleUr: e.target.value })}
                          placeholder="عنوان اردو میں درج کریں"
                          className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs font-urdu text-right focus:border-emerald-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-stone-300 mb-1">
                          {isUrdu ? 'اعلان کا عنوان (English):' : 'Title (English):'}
                        </label>
                        <input
                          type="text"
                          value={annForm.titleEn || ''}
                          onChange={(e) => setAnnForm({ ...annForm, titleEn: e.target.value })}
                          placeholder="Notice title in English"
                          className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs focus:border-emerald-400 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-stone-300 mb-1">
                          {isUrdu ? 'کیٹیگری:' : 'Category:'}
                        </label>
                        <select
                          value={annForm.category || 'general'}
                          onChange={(e) =>
                            setAnnForm({ ...annForm, category: e.target.value as any })
                          }
                          className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs focus:border-emerald-400 focus:outline-none"
                        >
                          <option value="juma">Juma Khutbah (خطبات جمعہ)</option>
                          <option value="education">Education & Quran (تعلیم و ناظرہ)</option>
                          <option value="construction">Solar & Masjid (مسجد منصوبے)</option>
                          <option value="welfare">Community Support (مسجد معاونت)</option>
                          <option value="janazah">Janazah Services (نمازِ جنازہ)</option>
                          <option value="general">General (عام اعلان)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-stone-300 mb-1">
                          {isUrdu ? 'تاریخ:' : 'Date:'}
                        </label>
                        <input
                          type="date"
                          value={annForm.date || ''}
                          onChange={(e) => setAnnForm({ ...annForm, date: e.target.value })}
                          className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs focus:border-emerald-400 focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-medium text-stone-300 mb-1">
                          {isUrdu ? 'اعلان کی تفصیل (اردو):' : 'Full Content (Urdu):'}
                        </label>
                        <textarea
                          rows={2}
                          value={annForm.contentUr || ''}
                          onChange={(e) => setAnnForm({ ...annForm, contentUr: e.target.value })}
                          placeholder="مکمل تفصیلات اردو میں..."
                          className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs font-urdu text-right focus:border-emerald-400 focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-medium text-stone-300 mb-1">
                          {isUrdu ? 'اعلان کی تفصیل (English):' : 'Full Content (English):'}
                        </label>
                        <textarea
                          rows={2}
                          value={annForm.contentEn || ''}
                          onChange={(e) => setAnnForm({ ...annForm, contentEn: e.target.value })}
                          placeholder="Full details in English..."
                          className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs focus:border-emerald-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-stone-800">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingNewAnn(false);
                          setEditingAnnId(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs"
                      >
                        {isUrdu ? 'منسوخ' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveAnn}
                        className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-stone-950 font-bold text-xs"
                      >
                        {isUrdu ? 'محفوظ کریں' : 'Save Notice'}
                      </button>
                    </div>
                  </div>
                )}

                {/* List of custom announcements */}
                <div className="space-y-2.5">
                  {(settings.customAnnouncements || []).length === 0 ? (
                    <div className="p-5 rounded-xl bg-[#070D17] border border-slate-800 text-center space-y-3">
                      <p className="text-xs text-slate-400">
                        {isUrdu
                          ? 'اس وقت کوئی اعلان درج نہیں ہے۔ آپ نیا اعلان شامل کر سکتے ہیں یا نمونے کے اعلانات لوڈ کر سکتے ہیں۔'
                          : 'No notices currently published. Add a new notice above or load sample notices.'}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setSettings((prev) => ({
                            ...prev,
                            customAnnouncements: ANNOUNCEMENTS,
                          }))
                        }
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 text-xs font-semibold"
                      >
                        {isUrdu ? 'نمونہ اعلانات لوڈ کریں' : 'Load Sample Notices'}
                      </button>
                    </div>
                  ) : (
                    (settings.customAnnouncements || []).map((ann) => (
                      <div
                        key={ann.id}
                        className="p-3 rounded-xl bg-stone-950/90 border border-stone-800 hover:border-emerald-700/50 transition-all flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-white">
                              {isUrdu ? ann.titleUr : ann.titleEn}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-800 text-amber-300">
                              {ann.category}
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-400 mt-0.5 line-clamp-1">
                            {isUrdu ? ann.contentUr : ann.contentEn}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAnnId(ann.id);
                              setIsAddingNewAnn(false);
                              setAnnForm(ann);
                            }}
                            className="p-1.5 rounded-lg bg-stone-800 hover:bg-emerald-950 hover:text-emerald-300 text-stone-300 transition-colors"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteAnnId === ann.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteAnnConfirmed(ann.id)}
                                className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold"
                              >
                                {isUrdu ? 'تصدیق' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteAnnId(null)}
                                className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 text-[11px]"
                              >
                                {isUrdu ? 'نہیں' : 'No'}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAnnId(ann.id)}
                              className="p-1.5 rounded-lg bg-stone-800 hover:bg-rose-950 hover:text-rose-300 text-stone-300 transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB 5: SEASONAL PRESETS */}
            {activeTab === 'presets' && (
              <div className="space-y-3.5 max-h-[58vh] overflow-y-auto pr-1">
                <div className="p-3.5 rounded-xl bg-stone-950 border border-stone-800 space-y-3">
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>{isUrdu ? 'ایک کلک سے شیڈول تبدیل کریں' : 'One-Click Seasonal Timetable Presets'}</span>
                  </h4>
                  <p className="text-xs text-stone-400">
                    {isUrdu
                      ? 'موسم یا خاص مواقع کے مطابق ایک کلک سے تمام اوقات خودکار طور پر سیٹ کریں۔'
                      : 'Instantly apply pre-configured schedules for seasonal time changes or Ramadan.'}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {/* Current Standard */}
                    <div className="p-3.5 rounded-xl bg-stone-900/90 border border-emerald-700/60 hover:border-emerald-500 transition-all flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-sm text-emerald-300">
                            {isUrdu ? 'موجودہ شیڈول (نارتھ کراچی)' : 'Current Standard (North Karachi)'}
                          </span>
                          <span className="text-[10px] bg-emerald-950 text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-800">
                            Active
                          </span>
                        </div>
                        <p className="text-xs text-stone-400">
                          Fajr 06:35 AM • Dhuhr 01:30 PM • Asr 04:30 PM • Isha 07:45 PM • Jumma 01:50 PM
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => applyPreset('current')}
                        className="mt-3 w-full py-1.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-stone-950 font-bold rounded-lg text-xs transition-colors"
                      >
                        {isUrdu ? 'یہ شیڈول لاگو کریں' : 'Apply Standard'}
                      </button>
                    </div>

                    {/* Winter Standard */}
                    <div className="p-3.5 rounded-xl bg-stone-900/90 border border-sky-700/60 hover:border-sky-500 transition-all flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-sm text-sky-300">
                            {isUrdu ? 'موسم سرما شیڈول (Winter)' : 'Winter Schedule'}
                          </span>
                        </div>
                        <p className="text-xs text-stone-400">
                          Fajr 06:35 AM • Dhuhr 01:15 PM • Asr 04:30 PM • Isha 07:45 PM • Jumma 01:30 PM
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => applyPreset('winter')}
                        className="mt-3 w-full py-1.5 px-3 bg-sky-600 hover:bg-sky-500 text-stone-950 font-bold rounded-lg text-xs transition-colors"
                      >
                        {isUrdu ? 'موسم سرما شیڈول لگائیں' : 'Apply Winter'}
                      </button>
                    </div>

                    {/* Summer Standard */}
                    <div className="p-3.5 rounded-xl bg-stone-900/90 border border-amber-700/60 hover:border-amber-500 transition-all flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-sm text-amber-300">
                            {isUrdu ? 'موسم گرما شیڈول (Summer)' : 'Summer Schedule'}
                          </span>
                        </div>
                        <p className="text-xs text-stone-400">
                          Fajr 05:15 AM • Dhuhr 01:30 PM • Asr 05:30 PM • Isha 09:00 PM • Jumma 01:45 PM
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => applyPreset('summer')}
                        className="mt-3 w-full py-1.5 px-3 bg-amber-600 hover:bg-amber-500 text-stone-950 font-bold rounded-lg text-xs transition-colors"
                      >
                        {isUrdu ? 'موسم گرما شیڈول لگائیں' : 'Apply Summer'}
                      </button>
                    </div>

                    {/* Ramadan Special */}
                    <div className="p-3.5 rounded-xl bg-stone-900/90 border border-teal-700/60 hover:border-teal-500 transition-all flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-sm text-teal-300">
                            {isUrdu ? 'رمضان المبارک و تراویح' : 'Ramadan & Taraweeh'}
                          </span>
                        </div>
                        <p className="text-xs text-stone-400">
                          Fajr 05:10 AM • Asr 05:00 PM • Isha 08:45 PM • Taraweeh 09:00 PM
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => applyPreset('ramadan')}
                        className="mt-3 w-full py-1.5 px-3 bg-teal-600 hover:bg-teal-500 text-stone-950 font-bold rounded-lg text-xs transition-colors"
                      >
                        {isUrdu ? 'رمضان شیڈول لگائیں' : 'Apply Ramadan'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: NOTICE & ALERT BANNER */}
            {activeTab === 'banner' && (
              <div className="space-y-4 max-h-[58vh] overflow-y-auto pr-1">
                <div className="p-4 rounded-xl bg-stone-950 border border-stone-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-white">
                        {isUrdu ? 'ہوم پیج الرٹ بینر دکھائیں' : 'Show Live Announcement Banner'}
                      </h4>
                      <p className="text-xs text-stone-400 mt-0.5">
                        {isUrdu
                          ? 'نمازیوں کے لیے اہم اعلان (جیسے نمازِ جنازہ، وقت میں تبدیلی یا رمضان کا پیغام)'
                          : 'Displays a prominent header notice across the top of the mosque application'}
                      </p>
                    </div>

                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.showAlertBanner || false}
                        onChange={(e) =>
                          setSettings({ ...settings, showAlertBanner: e.target.checked })
                        }
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-stone-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
                    </label>
                  </div>

                  <div className="space-y-3 pt-2">
                    <div>
                      <label className="block text-xs font-medium text-stone-300 mb-1">
                        {isUrdu ? 'اعلان کا متن (English):' : 'Notice Text (English):'}
                      </label>
                      <input
                        type="text"
                        value={settings.alertBannerEn || ''}
                        onChange={(e) =>
                          setSettings({ ...settings, alertBannerEn: e.target.value })
                        }
                        placeholder="e.g. Fajr Jamaat is now at 05:45 AM. Please arrive on time."
                        className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-300 mb-1">
                        {isUrdu ? 'اعلان کا متن (Urdu):' : 'Notice Text (Urdu):'}
                      </label>
                      <input
                        type="text"
                        value={settings.alertBannerUr || ''}
                        onChange={(e) =>
                          setSettings({ ...settings, alertBannerUr: e.target.value })
                        }
                        placeholder="مثال: فجر کی نماز باجماعت اب 05:40 پر ادا کی جائے گی۔"
                        className="w-full px-3 py-2 bg-stone-900 border border-stone-700 rounded-lg text-white text-xs font-urdu text-right focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB: UPCOMING EVENTS MANAGEMENT */}
            {activeTab === 'events' && (
              <div className="space-y-4 max-h-[58vh] overflow-y-auto pr-1">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <CalendarDays className="w-4 h-4 text-[#D4AF6E]" />
                      <span>{isUrdu ? 'آئندہ مساجد پروگرامز و بیانات' : 'Upcoming Mosque Events & Programs'}</span>
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {isUrdu
                        ? 'خصوصی بیانات، جمعہ پروگرام اور رمضان یا عید کے اجتماعات شامل یا ایڈٹ کریں۔'
                        : 'Add or manage upcoming mosque lectures, Ramadan nights, and special community events.'}
                    </p>
                  </div>
                  {!isAddingNewEvent && !editingEventId && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingNewEvent(true);
                        setEventForm({
                          titleUr: '',
                          titleEn: '',
                          date: getKarachiDateKey(),
                          hijriDate: getAccurateHijriDate(new Date(), settings.hijriDateAdjustment || 0).formattedUr,
                          time: 'After Maghrib',
                          locationUr: 'مرکزی نماز ہال',
                          locationEn: 'Main Prayer Hall',
                          speakerUr: 'حضرت مولانا یونس منصوری صاحب',
                          speakerEn: 'Maulana Younus Mansori',
                          category: 'bayan',
                          descriptionUr: '',
                          descriptionEn: '',
                          imageUrl: '/images/jumma_minbar_bayan.jpg',
                          active: true,
                        });
                      }}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold rounded-lg text-xs flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isUrdu ? 'نیا پروگرام شامل کریں' : 'Add Event'}</span>
                    </button>
                  )}
                </div>

                {(isAddingNewEvent || editingEventId) && (
                  <div className="p-4 rounded-xl bg-[#070D17] border border-[#D4AF6E]/40 space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="text-xs font-bold text-[#D4AF6E]">
                        {isAddingNewEvent
                          ? isUrdu ? 'نیا پروگرام' : 'New Event'
                          : isUrdu ? 'پروگرام میں ترمیم' : 'Edit Event'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingNewEvent(false);
                          setEditingEventId(null);
                          setEventForm({});
                        }}
                        className="text-slate-400 hover:text-white text-xs"
                      >
                        ✕ {isUrdu ? 'منسوخ' : 'Cancel'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">Title (Urdu):</label>
                        <input
                          type="text"
                          value={eventForm.titleUr || ''}
                          onChange={(e) => setEventForm({ ...eventForm, titleUr: e.target.value })}
                          placeholder="خصوصی بیانِ سیرت النبی ﷺ"
                          className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white font-urdu text-right"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">Title (English):</label>
                        <input
                          type="text"
                          value={eventForm.titleEn || ''}
                          onChange={(e) => setEventForm({ ...eventForm, titleEn: e.target.value })}
                          placeholder="Special Seerah Lecture"
                          className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">Date:</label>
                        <input
                          type="date"
                          value={eventForm.date || ''}
                          onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })}
                          className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">Time:</label>
                        <input
                          type="text"
                          value={eventForm.time || ''}
                          onChange={(e) => setEventForm({ ...eventForm, time: e.target.value })}
                          placeholder="After Isha (08:30 PM)"
                          className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">Speaker (Urdu):</label>
                        <input
                          type="text"
                          value={eventForm.speakerUr || ''}
                          onChange={(e) => setEventForm({ ...eventForm, speakerUr: e.target.value })}
                          className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white font-urdu text-right"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">Speaker (English):</label>
                        <input
                          type="text"
                          value={eventForm.speakerEn || ''}
                          onChange={(e) => setEventForm({ ...eventForm, speakerEn: e.target.value })}
                          className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">Location (Urdu):</label>
                        <input
                          type="text"
                          value={eventForm.locationUr || ''}
                          onChange={(e) => setEventForm({ ...eventForm, locationUr: e.target.value })}
                          className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white font-urdu text-right"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-300 mb-1">Category:</label>
                        <select
                          value={eventForm.category || 'bayan'}
                          onChange={(e) => setEventForm({ ...eventForm, category: e.target.value as MosqueEventItem['category'] })}
                          className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white"
                        >
                          <option value="bayan">Bayan / Lecture</option>
                          <option value="dars">Dars-e-Quran</option>
                          <option value="ramadan">Ramadan Program</option>
                          <option value="jumma">Jumma Special</option>
                          <option value="community">Community Gathering</option>
                          <option value="general">General</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-slate-300 mb-1">Description (Urdu):</label>
                        <textarea
                          rows={2}
                          value={eventForm.descriptionUr || ''}
                          onChange={(e) => setEventForm({ ...eventForm, descriptionUr: e.target.value })}
                          className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white font-urdu text-right"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] text-slate-300 mb-1">Description (English):</label>
                        <textarea
                          rows={2}
                          value={eventForm.descriptionEn || ''}
                          onChange={(e) => setEventForm({ ...eventForm, descriptionEn: e.target.value })}
                          className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAddingNewEvent(false);
                          setEditingEventId(null);
                          setEventForm({});
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs"
                      >
                        {isUrdu ? 'منسوخ' : 'Cancel'}
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveEvent}
                        className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs"
                      >
                        {isUrdu ? 'محفوظ کریں' : 'Save Event'}
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  {(settings.upcomingEvents || []).length === 0 ? (
                    <div className="p-5 rounded-xl bg-[#070D17] border border-slate-800 text-center text-xs text-slate-400">
                      {isUrdu ? 'کوئی آئندہ پروگرام درج نہیں ہے۔' : 'No upcoming events scheduled yet.'}
                    </div>
                  ) : (
                    (settings.upcomingEvents || []).map((ev) => (
                      <div
                        key={ev.id}
                        className="p-3 rounded-xl bg-[#070D17] border border-slate-800 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-white">
                              {isUrdu ? ev.titleUr : ev.titleEn}
                            </span>
                            <span className="text-[10px] px-2 py-0.5 rounded bg-[#101A2C] text-[#D4AF6E] border border-[#D4AF6E]/30 font-mono">
                              {ev.date} • {ev.time}
                            </span>
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                                ev.active ? 'bg-emerald-950 text-emerald-300' : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {ev.active ? (isUrdu ? 'فعال' : 'Active') : (isUrdu ? 'بند' : 'Hidden')}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">
                            {isUrdu ? ev.descriptionUr : ev.descriptionEn}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setSettings((prev) => ({
                                ...prev,
                                upcomingEvents: (prev.upcomingEvents || []).map((item) =>
                                  item.id === ev.id ? { ...item, active: !item.active } : item
                                ),
                              }))
                            }
                            className="px-2 py-1 rounded bg-slate-800 text-slate-300 text-[11px]"
                          >
                            {ev.active ? (isUrdu ? 'چھپائیں' : 'Hide') : (isUrdu ? 'دکھائیں' : 'Show')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingEventId(ev.id);
                              setIsAddingNewEvent(false);
                              setEventForm(ev);
                            }}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-emerald-950 text-slate-300 hover:text-emerald-300"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {confirmDeleteEventId === ev.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteEventConfirmed(ev.id)}
                                className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                              >
                                {isUrdu ? 'تصدیق' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteEventId(null)}
                                className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 text-[11px]"
                              >
                                {isUrdu ? 'نہیں' : 'No'}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteEventId(ev.id)}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 text-slate-300 hover:text-rose-300"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* TAB: DAR-UL-QURAN & MADRASAH MANAGEMENT */}
            {activeTab === 'madrasah' && (
              <div className="space-y-4 max-h-[58vh] overflow-y-auto pr-1 text-xs">
                <div className="p-3.5 rounded-xl bg-[#070D17] border border-emerald-800/40 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-emerald-400" />
                      <span>{isUrdu ? 'دارالقرآن و اسلامی کتب خانہ کی تفصیلات' : 'Dar-ul-Quran & Islamic Library Settings'}</span>
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">Title (English):</label>
                      <input
                        type="text"
                        value={madrasahData.titleEn}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            madrasahInfo: { ...madrasahData, titleEn: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">Title (Urdu):</label>
                      <input
                        type="text"
                        value={madrasahData.titleUr}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            madrasahInfo: { ...madrasahData, titleUr: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white font-urdu text-right"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">Timings (English):</label>
                      <input
                        type="text"
                        value={madrasahData.timingsEn}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            madrasahInfo: { ...madrasahData, timingsEn: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">Timings (Urdu):</label>
                      <input
                        type="text"
                        value={madrasahData.timingsUr}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            madrasahInfo: { ...madrasahData, timingsUr: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white font-urdu text-right"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">Library Hours (English):</label>
                      <input
                        type="text"
                        value={madrasahData.libraryHoursEn}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            madrasahInfo: { ...madrasahData, libraryHoursEn: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">Library Books Count & Contact:</label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={madrasahData.libraryBooksCount}
                          onChange={(e) =>
                            setSettings((prev) => ({
                              ...prev,
                              madrasahInfo: { ...madrasahData, libraryBooksCount: e.target.value },
                            }))
                          }
                          placeholder="2,500+"
                          className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white font-mono"
                        />
                        <input
                          type="text"
                          value={madrasahData.contactPhone}
                          onChange={(e) =>
                            setSettings((prev) => ({
                              ...prev,
                              madrasahInfo: { ...madrasahData, contactPhone: e.target.value },
                            }))
                          }
                          placeholder="03233469424"
                          className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white font-mono"
                        />
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-slate-300 mb-1">Admission Note (Urdu):</label>
                      <textarea
                        rows={2}
                        value={madrasahData.admissionNoteUr}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            madrasahInfo: { ...madrasahData, admissionNoteUr: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white font-urdu text-right"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-slate-300 mb-1">Admission Note (English):</label>
                      <textarea
                        rows={2}
                        value={madrasahData.admissionNoteEn}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            madrasahInfo: { ...madrasahData, admissionNoteEn: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Madrasah Programs List */}
                <div className="p-3.5 rounded-xl bg-[#070D17] border border-slate-800 space-y-3">
                  <h5 className="font-bold text-white text-xs">
                    {isUrdu ? 'تعلیمی شعبہ جات (ناظرہ، تجوید، تفسیر)' : 'Active Curriculum Programs'}
                  </h5>
                  <div className="space-y-2">
                    {madrasahData.programs.map((prog) => (
                      <div
                        key={prog.id}
                        className="p-2.5 rounded-lg bg-[#101A2C] border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-white block truncate">
                            {isUrdu ? prog.titleUr : prog.titleEn}
                          </span>
                          <span className="text-[11px] text-slate-400 block truncate">
                            {isUrdu ? prog.scheduleUr : prog.scheduleEn} • {isUrdu ? prog.instructorUr : prog.instructorEn}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setSettings((prev) => ({
                                ...prev,
                                madrasahInfo: {
                                  ...madrasahData,
                                  programs: madrasahData.programs.map((p) =>
                                    p.id === prog.id ? { ...p, active: !p.active } : p
                                  ),
                                },
                              }))
                            }
                            className={`px-2 py-1 rounded text-[11px] font-bold ${
                              prog.active ? 'bg-emerald-950 text-emerald-300' : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {prog.active ? (isUrdu ? 'فعال' : 'Active') : (isUrdu ? 'بند' : 'Off')}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setSettings((prev) => ({
                                ...prev,
                                madrasahInfo: {
                                  ...madrasahData,
                                  programs: madrasahData.programs.filter((p) => p.id !== prog.id),
                                },
                              }))
                            }
                            className="p-1.5 rounded bg-slate-800 hover:bg-rose-950 text-slate-300 hover:text-rose-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Quick Add Program */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800">
                    <input
                      type="text"
                      placeholder="Program Title (En)"
                      value={newMadrasahProg.titleEn}
                      onChange={(e) => setNewMadrasahProg({ ...newMadrasahProg, titleEn: e.target.value })}
                      className="px-2.5 py-1.5 bg-[#101A2C] border border-slate-700 rounded-lg text-white"
                    />
                    <input
                      type="text"
                      placeholder="عنوان اردو"
                      value={newMadrasahProg.titleUr}
                      onChange={(e) => setNewMadrasahProg({ ...newMadrasahProg, titleUr: e.target.value })}
                      className="px-2.5 py-1.5 bg-[#101A2C] border border-slate-700 rounded-lg text-white font-urdu text-right"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newMadrasahProg.titleEn && !newMadrasahProg.titleUr) return;
                        setSettings((prev) => ({
                          ...prev,
                          madrasahInfo: {
                            ...madrasahData,
                            programs: [
                              ...madrasahData.programs,
                              {
                                id: `prog-${Date.now()}`,
                                titleEn: newMadrasahProg.titleEn || newMadrasahProg.titleUr,
                                titleUr: newMadrasahProg.titleUr || newMadrasahProg.titleEn,
                                scheduleEn: newMadrasahProg.scheduleEn || 'Daily Schedule',
                                scheduleUr: newMadrasahProg.scheduleUr || 'روزانہ شیڈول',
                                instructorEn: newMadrasahProg.instructorEn || 'Dar-ul-Quran Faculty',
                                instructorUr: newMadrasahProg.instructorUr || 'اساتذہ دارالقرآن',
                                active: true,
                              },
                            ],
                          },
                        }));
                        setNewMadrasahProg({
                          titleEn: '',
                          titleUr: '',
                          scheduleEn: '',
                          scheduleUr: '',
                          instructorEn: '',
                          instructorUr: '',
                        });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isUrdu ? 'پروگرام شامل کریں' : 'Add Program'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB: MASJID DONATIONS OFFICE SETTINGS */}
            {activeTab === 'donations' && (
              <div className="space-y-4 max-h-[58vh] overflow-y-auto pr-1 text-xs">
                <div className="p-3.5 rounded-xl bg-[#070D17] border border-[#D4AF6E]/40 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <HandHeart className="w-4 h-4 text-[#D4AF6E]" />
                      <span>{isUrdu ? 'عطیات و مسجد آفس کی تفصیلات' : 'Masjid Office Donations Configuration'}</span>
                    </h4>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-700/60 font-mono">
                      Masjid Office Only
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">Office Title (English):</label>
                      <input
                        type="text"
                        value={donationData.officeTitleEn}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            donationInfo: { ...donationData, officeTitleEn: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">Office Title (Urdu):</label>
                      <input
                        type="text"
                        value={donationData.officeTitleUr}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            donationInfo: { ...donationData, officeTitleUr: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white font-urdu text-right"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">Office Hours (English):</label>
                      <input
                        type="text"
                        value={donationData.officeHoursEn}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            donationInfo: { ...donationData, officeHoursEn: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-300 mb-1">Donation Helpline Number:</label>
                      <input
                        type="text"
                        value={donationData.helplineNumber}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            donationInfo: { ...donationData, helplineNumber: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white font-mono"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-slate-300 mb-1">Transparency Policy Note (Urdu):</label>
                      <textarea
                        rows={2}
                        value={donationData.policyNoteUr}
                        onChange={(e) =>
                          setSettings((prev) => ({
                            ...prev,
                            donationInfo: { ...donationData, policyNoteUr: e.target.value },
                          }))
                        }
                        className="w-full px-3 py-2 bg-[#101A2C] border border-slate-700 rounded-lg text-white font-urdu text-right"
                      />
                    </div>
                  </div>
                </div>

                {/* Official Donation Categories */}
                <div className="p-3.5 rounded-xl bg-[#070D17] border border-slate-800 space-y-3">
                  <h5 className="font-bold text-white text-xs">
                    {isUrdu ? 'عطیات کے مستند شعبہ جات' : 'Official Donation Categories'}
                  </h5>
                  <div className="space-y-2">
                    {donationData.categories.map((cat: DonationCategoryConfig) => (
                      <div
                        key={cat.id}
                        className="p-2.5 rounded-lg bg-[#101A2C] border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-white block truncate">
                            {isUrdu ? cat.titleUr : cat.titleEn}
                          </span>
                          <span className="text-[11px] text-slate-400 block truncate">
                            {isUrdu ? cat.descriptionUr : cat.descriptionEn}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setSettings((prev) => ({
                              ...prev,
                              donationInfo: {
                                ...donationData,
                                categories: donationData.categories.map((c) =>
                                  c.id === cat.id ? { ...c, active: !c.active } : c
                                ),
                              },
                            }))
                          }
                          className={`px-2.5 py-1 rounded text-[11px] font-bold shrink-0 ${
                            cat.active ? 'bg-emerald-950 text-emerald-300' : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {cat.active ? (isUrdu ? 'فعال' : 'Active') : (isUrdu ? 'غیر فعال' : 'Off')}
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800">
                    <input
                      type="text"
                      placeholder="Category (En)"
                      value={newDonationCat.titleEn}
                      onChange={(e) => setNewDonationCat({ ...newDonationCat, titleEn: e.target.value })}
                      className="px-2.5 py-1.5 bg-[#101A2C] border border-slate-700 rounded-lg text-white"
                    />
                    <input
                      type="text"
                      placeholder="شعبہ عنوان اردو"
                      value={newDonationCat.titleUr}
                      onChange={(e) => setNewDonationCat({ ...newDonationCat, titleUr: e.target.value })}
                      className="px-2.5 py-1.5 bg-[#101A2C] border border-slate-700 rounded-lg text-white font-urdu text-right"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newDonationCat.titleEn && !newDonationCat.titleUr) return;
                        setSettings((prev) => ({
                          ...prev,
                          donationInfo: {
                            ...donationData,
                            categories: [
                              ...donationData.categories,
                              {
                                id: `cat-${Date.now()}`,
                                titleEn: newDonationCat.titleEn || newDonationCat.titleUr,
                                titleUr: newDonationCat.titleUr || newDonationCat.titleEn,
                                descriptionEn: newDonationCat.descriptionEn || 'Official Masjid Office contribution category.',
                                descriptionUr: newDonationCat.descriptionUr || 'مسجد کے دفتر میں باقاعدہ رسید کے ساتھ جمع کرایا جانے والا شعبہ۔',
                                active: true,
                              },
                            ],
                          },
                        }));
                        setNewDonationCat({ titleEn: '', titleUr: '', descriptionEn: '', descriptionUr: '' });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isUrdu ? 'شعبہ شامل کریں' : 'Add Category'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB: VISITOR INQUIRIES (SQLite persisted) */}
            {activeTab === 'inquiries' && (
              <div className="space-y-4 max-h-[58vh] overflow-y-auto pr-1 text-xs">
                <div className="p-3.5 rounded-xl bg-[#070D17] border border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-[#D4AF6E]" />
                      <span>{isUrdu ? 'وزیٹر پیغامات اور استفسارات' : 'Visitor Inquiries & Feedback'}</span>
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {isUrdu
                        ? 'ویب سائٹ کے رابطہ فارم سے موصول ہونے والے تمام پیغامات'
                        : 'Messages submitted from the mosque contact & inquiry desk'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => loadInquiries()}
                    className="px-3 py-1.5 rounded-lg bg-[#101A2C] hover:bg-slate-800 text-slate-200 border border-slate-700 flex items-center gap-1.5 font-semibold"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${inquiriesLoading ? 'animate-spin text-emerald-400' : ''}`} />
                    <span>{isUrdu ? 'ریفریش' : 'Refresh'}</span>
                  </button>
                </div>

                {inquiriesError && (
                  <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-700/60 text-rose-200">
                    {inquiriesError}
                  </div>
                )}

                {inquiriesLoading && inquiries.length === 0 ? (
                  <div className="p-8 text-center text-slate-400">
                    {isUrdu ? 'پیغامات لوڈ ہو رہے ہیں...' : 'Loading inquiries...'}
                  </div>
                ) : inquiries.length === 0 ? (
                  <div className="p-8 rounded-xl bg-[#070D17] border border-slate-800 text-center text-slate-400">
                    {isUrdu ? 'ابھی تک کوئی پیغام موصول نہیں ہوا۔' : 'No visitor inquiries received yet.'}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {inquiries.map((inq) => (
                      <div
                        key={inq.id}
                        className="p-3.5 rounded-xl bg-[#070D17] border border-slate-800 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-white text-sm">{inq.name}</span>
                              {inq.phone && (
                                <span className="text-[11px] text-emerald-300 font-mono flex items-center gap-1">
                                  <Phone className="w-3 h-3" />
                                  {inq.phone}
                                </span>
                              )}
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold uppercase ${
                                  inq.status === 'resolved'
                                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60'
                                    : inq.status === 'reviewed'
                                    ? 'bg-amber-950 text-amber-300 border border-amber-700/60'
                                    : 'bg-sky-950 text-sky-300 border border-sky-700/60'
                                }`}
                              >
                                {inq.status}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#D4AF6E] font-semibold mt-0.5">
                              {inq.subject}
                            </div>
                          </div>
                          <span className="text-[10px] text-slate-500 font-mono">
                            {new Date(inq.createdAt).toLocaleString()}
                          </span>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line bg-[#101A2C]/60 p-2.5 rounded-lg border border-slate-800/80">
                          {inq.message}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {(['new', 'reviewed', 'resolved'] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() =>
                                  handleUpdateInquiry(inq.id, st, inquiryNotesDraft[inq.id])
                                }
                                className={`px-2.5 py-1 rounded text-[11px] font-semibold capitalize ${
                                  inq.status === st
                                    ? 'bg-emerald-600 text-slate-950 font-bold'
                                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>

                          <div className="flex items-center gap-1.5 flex-1 min-w-[200px] max-w-md">
                            <input
                              type="text"
                              value={inquiryNotesDraft[inq.id] ?? ''}
                              onChange={(e) =>
                                setInquiryNotesDraft((prev) => ({
                                  ...prev,
                                  [inq.id]: e.target.value,
                                }))
                              }
                              placeholder={isUrdu ? 'انتظامی نوٹ...' : 'Admin note...'}
                              className="flex-1 px-2.5 py-1 bg-[#101A2C] border border-slate-700 rounded text-white text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateInquiry(inq.id, inq.status, inquiryNotesDraft[inq.id])
                              }
                              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-emerald-900 text-emerald-300 text-[11px] font-semibold"
                            >
                              {isUrdu ? 'محفوظ' : 'Save'}
                            </button>
                            {confirmDeleteInquiryId === inq.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteInquiryConfirmed(inq.id)}
                                  className="px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-bold"
                                >
                                  {isUrdu ? 'تصدیق' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteInquiryId(null)}
                                  className="px-2 py-1 rounded bg-slate-800 text-slate-300 text-[11px]"
                                >
                                  {isUrdu ? 'نہیں' : 'No'}
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteInquiryId(inq.id)}
                                className="p-1.5 rounded bg-slate-800 hover:bg-rose-950 text-slate-300 hover:text-rose-300"
                                title="Delete Inquiry"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Bottom Action Footer (for site settings tabs) */}
            {activeTab !== 'analytics' &&
              activeTab !== 'pwa' &&
              activeTab !== 'emergency' &&
              activeTab !== 'inquiries' && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-800">
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {confirmReset ? (
                    <div className="flex items-center gap-1.5 bg-rose-950/70 border border-rose-700/70 px-2.5 py-1.5 rounded-xl">
                      <span className="text-[11px] text-rose-200 font-semibold">
                        {isUrdu ? 'ری سیٹ کی تصدیق؟' : 'Reset all to defaults?'}
                      </span>
                      <button
                        type="button"
                        disabled={isPublishing}
                        onClick={handleResetConfirmed}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold"
                      >
                        {isUrdu ? 'جی ہاں' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 text-[11px]"
                      >
                        {isUrdu ? 'نہیں' : 'Cancel'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isPublishing}
                      onClick={() => setConfirmReset(true)}
                      className="px-3 py-2 bg-stone-800 hover:bg-rose-950/80 hover:text-rose-300 text-stone-300 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 border border-stone-700 hover:border-rose-800 disabled:opacity-50"
                      title="Reset timings to mosque defaults"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{isUrdu ? 'ڈیفالٹ پر ری سیٹ' : 'Reset Defaults'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isSyncingWithServer || isPublishing}
                    onClick={handleSyncWithServer}
                    className="px-3 py-2 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 border border-stone-700 disabled:opacity-50"
                    title="Fetch latest published schedule from server"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSyncingWithServer ? 'animate-spin text-emerald-400' : ''}`} />
                    <span>{isUrdu ? 'سرور سے سنک' : 'Sync Server'}</span>
                  </button>
                </div>

                {/* Cloud Sync Indicator */}
                <div className="hidden md:flex items-center gap-1.5 text-[11px] text-emerald-400 font-mono bg-stone-950 px-3 py-1.5 rounded-lg border border-emerald-900/50">
                  <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{isUrdu ? 'مستقل کلاؤڈ لائیو' : 'Permanent Cloud'}</span>
                  {settings.lastSavedTimestamp && (
                    <span className="text-stone-400 text-[10px]">
                      • {new Date(settings.lastSavedTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 sm:flex-initial px-4 py-2.5 bg-stone-800 hover:bg-stone-700 text-stone-300 rounded-xl text-xs font-semibold transition-colors"
                  >
                    {isUrdu ? 'بند کریں' : 'Close'}
                  </button>

                  <button
                    type="button"
                    disabled={isPublishing}
                    onClick={handleSave}
                    className="flex-1 sm:flex-initial px-6 py-2.5 bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-stone-950 font-bold rounded-xl text-xs shadow-lg shadow-emerald-950/60 transition-all flex items-center justify-center gap-2 disabled:opacity-75"
                  >
                    {isPublishing ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin text-stone-950" />
                        <span>{isUrdu ? 'سرور پر پبلش ہو رہا ہے...' : 'Publishing to Cloud...'}</span>
                      </>
                    ) : (
                      <>
                        <Globe className="w-4 h-4 text-stone-950" />
                        <span>{isUrdu ? 'تمام نمازیوں کے لیے پبلش کریں (مستقل لاگو)' : 'Publish Live Permanently (All Devices)'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
            </div>
          </div>
        )}
      </div>

      {/* POPUP IMAGE SELECTOR DIALOG (For picking presets, pasting URL, or uploading) */}
      {imagePickerTarget && (
        <div className="fixed inset-0 z-60 bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
          <div className="bg-stone-900 border border-amber-500/60 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl p-5 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-amber-400" />
                <h4 className="text-base font-bold text-white">
                  {isUrdu ? 'تصویر تبدیل کریں یا منتخب کریں' : 'Select or Change Picture'}
                </h4>
              </div>
              <button
                onClick={() => setImagePickerTarget(null)}
                className="text-stone-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Option A: Paste Image URL */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-stone-300">
                {isUrdu ? 'طریقہ 1: انٹرنیٹ سے تصویر کا لنک (Image URL) درج کریں:' : 'Option 1: Enter direct Image URL:'}
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={customImageUrl}
                  onChange={(e) => setCustomImageUrl(e.target.value)}
                  placeholder="/images/hero_masjid_sanctuary.jpg or direct image URL"
                  className="flex-1 px-3 py-2 bg-stone-950 border border-stone-700 rounded-lg text-white text-xs focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!customImageUrl.trim()}
                  onClick={() => handleSelectImagePreset(customImageUrl.trim())}
                  className="px-4 py-2 bg-emerald-600 disabled:bg-stone-800 disabled:text-stone-600 hover:bg-emerald-500 text-stone-950 font-bold rounded-lg text-xs transition-colors"
                >
                  {isUrdu ? 'لاگو کریں' : 'Apply'}
                </button>
              </div>
            </div>

            {/* Option B: Local File Upload */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-stone-300">
                {isUrdu ? 'طریقہ 2: موبائل یا کمپیوٹر سے تصویر منتخب کریں:' : 'Option 2: Upload picture from device:'}
              </label>
              <label className="flex items-center justify-center gap-2 p-3 border-2 border-dashed border-stone-700 hover:border-amber-400 rounded-xl bg-stone-950/60 cursor-pointer text-stone-300 hover:text-white text-xs transition-colors">
                <Upload className="w-4 h-4 text-amber-400" />
                <span>{isUrdu ? 'ڈیوائس سے تصویر منتخب کریں (Click to browse)' : 'Click to browse & upload image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {/* Option C: Curated Library */}
            <div className="space-y-2 pt-2 border-t border-stone-800">
              <label className="block text-xs font-semibold text-stone-300">
                {isUrdu ? 'طریقہ 3: ہمارے اسلامی ذخیرے سے تصویر منتخب کریں (ایک کلک):' : 'Option 3: Choose from Curated Islamic Library:'}
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-48 overflow-y-auto pr-1">
                {CURATED_IMAGE_PRESETS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectImagePreset(item.url)}
                    className="group relative rounded-xl overflow-hidden border border-stone-700 hover:border-amber-400 aspect-video text-left transition-all"
                  >
                    <img
                      src={item.url}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="px-2 py-1 bg-amber-600 text-stone-950 font-bold text-[10px] rounded shadow">
                        {isUrdu ? 'منتخب کریں' : 'Select'}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-stone-800">
              <button
                type="button"
                onClick={() => setImagePickerTarget(null)}
                className="px-4 py-2 rounded-lg bg-stone-800 text-stone-300 hover:text-white text-xs"
              >
                {isUrdu ? 'بند کریں' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
