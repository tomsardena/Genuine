import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Database,
  LogOut,
  Lock,
  KeyRound,
  Star,
  Pencil,
  Trash2,
  ExternalLink,
  Check,
  Copy,
  RefreshCw,
  SlidersHorizontal,
  X,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  ShieldCheck,
  Eye,
  EyeOff,
  Inbox,
  Settings,
  Server,
  LayoutGrid,
  Mail,
  Phone,
  MessageCircle,
  Send,
  Calendar,
  Users,
  Save,
  Download,
} from 'lucide-react';
import type { TourItem } from '../data/tours';
import { normalizeWhatsAppDigits } from '../data/siteSettings';
import { useTours } from '../context/ToursContext';
import { useSiteSettings, type LiveSiteSettings } from '../context/SiteSettingsContext';
import { Link } from '../utils/router';
import { AdminTourFormModal } from '../components/AdminTourFormModal';

interface SupabaseStatusInfo {
  configured: boolean;
  connected: boolean;
  storageMode: 'supabase' | 'local';
  keyFormat?: 'sb_secret' | 'service_role_jwt' | 'legacy_secret' | 'none';
  invalidKeyReason?: string;
  supabaseCount: number | null;
  bookingsCount?: number | null;
  siteSettingsSynced?: boolean;
  localCount: number;
  errorMessage?: string;
}

type BookingStatus = 'new' | 'contacted' | 'confirmed' | 'archived';

interface BookingRecord {
  id: string;
  bookingId?: string;
  name: string;
  email: string;
  phone?: string;
  tourTitle?: string;
  tourSlug?: string;
  date?: string;
  travelers?: string;
  notes?: string;
  createdAt: string;
  source?: string;
  status?: BookingStatus;
  emailSent?: boolean;
  emailDetails?: string;
  telegramSent?: boolean;
  telegramDetails?: string;
}

interface NotificationConfigView {
  notificationEmail: string;
  telegramChatId: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpSecure: boolean;
  hasTelegramBotToken: boolean;
  hasSmtpPass: boolean;
}

interface SystemStatusInfo {
  nodeEnv: string;
  geminiConfigured: boolean;
  adminPasswordSecretSet: boolean;
  adminSessionSecretSet: boolean;
  supabaseConfigured: boolean;
  supabaseKeyFormat?: 'sb_secret' | 'service_role_jwt' | 'legacy_secret' | 'none';
  supabaseInvalidReason?: string | null;
  telegramConfigured: boolean;
  smtpConfigured: boolean;
}

type AuthMode = 'loading' | 'unclaimed' | 'claimed' | 'env';
type AdminTab = 'tours' | 'inquiries' | 'settings' | 'system';
type PricingFilter = 'all' | 'priced' | 'custom-quote' | 'featured';

const PAGE_SIZE = 25;

const BOOKING_STATUS_STYLES: Record<BookingStatus, string> = {
  new: 'bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  contacted:
    'bg-blue-100 text-blue-900 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
  confirmed:
    'bg-emerald-100 text-emerald-900 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  archived:
    'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
};

function formatTourPriceSummary(tour: TourItem): string {
  if (tour.vehicleOptions && tour.vehicleOptions.length > 0) {
    const prices = tour.vehicleOptions.map((v) => v.price).filter((p) => p > 0);
    if (prices.length > 0) {
      const min = Math.min(...prices);
      const max = Math.max(...prices);
      return min === max ? `$${min} / vehicle` : `$${min}–$${max} / vehicle`;
    }
  }
  if (tour.price !== null && tour.price !== undefined && tour.price > 0) {
    const unit = tour.priceUnit || (tour.pricingBasis === 'per-vehicle' ? '/ vehicle' : '/ adult');
    return `$${tour.price} ${unit}`;
  }
  return 'Custom Quote';
}

export const AdminPage: React.FC = () => {
  const { setToursFromAdmin, refreshTours } = useTours();
  const { settings: liveSiteSettings, setSettingsFromAdmin } = useSiteSettings();

  // Ephemeral in-memory auth token ONLY (never persisted in browser storage)
  const [token, setToken] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<AuthMode>('loading');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Login / First-run setup form inputs
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Active dashboard tab
  const [activeTab, setActiveTab] = useState<AdminTab>('tours');

  // Catalog state
  const [adminTours, setAdminTours] = useState<TourItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseStatusInfo | null>(null);

  // Inquiries state
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState<'all' | BookingStatus>('all');
  const [deleteBookingTarget, setDeleteBookingTarget] = useState<BookingRecord | null>(null);
  const [deletingBooking, setDeletingBooking] = useState(false);
  const [updatingBookingId, setUpdatingBookingId] = useState<string | null>(null);

  // Site settings state
  const [siteForm, setSiteForm] = useState<LiveSiteSettings>(liveSiteSettings);
  const [savingSiteSettings, setSavingSiteSettings] = useState(false);

  // Notifications settings state
  const [notifForm, setNotifForm] = useState<NotificationConfigView>({
    notificationEmail: 'info@genuineegypte.com, kemethurghada.ag@gmail.com',
    telegramChatId: '',
    smtpHost: '',
    smtpPort: 587,
    smtpUser: '',
    smtpSecure: false,
    hasTelegramBotToken: false,
    hasSmtpPass: false,
  });
  const [sessionTelegramToken, setSessionTelegramToken] = useState('');
  const [sessionSmtpPass, setSessionSmtpPass] = useState('');
  const [savingNotif, setSavingNotif] = useState(false);
  const [testingTelegram, setTestingTelegram] = useState(false);

  // System & Supabase schema / seed state
  const [systemStatus, setSystemStatus] = useState<SystemStatusInfo | null>(null);
  const [schemaSql, setSchemaSql] = useState<string>('');
  const [schemaCopied, setSchemaCopied] = useState(false);
  const [seedSql, setSeedSql] = useState<string>('');
  const [seedBytes, setSeedBytes] = useState<number>(0);
  const [seedLoading, setSeedLoading] = useState(false);
  const [seedCopied, setSeedCopied] = useState(false);
  const [syncingSupabase, setSyncingSupabase] = useState(false);
  const [pullingSupabase, setPullingSupabase] = useState(false);
  const [supabaseModalOpen, setSupabaseModalOpen] = useState(false);

  // Admin password rotation state (claimed mode)
  const [currentPwInput, setCurrentPwInput] = useState('');
  const [newPwInput, setNewPwInput] = useState('');
  const [confirmNewPwInput, setConfirmNewPwInput] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  // Catalog filters & pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedDestination, setSelectedDestination] = useState<string>('ALL');
  const [pricingFilter, setPricingFilter] = useState<PricingFilter>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Tour modals & toast
  const [formOpen, setFormOpen] = useState(false);
  const [editingTour, setEditingTour] = useState<TourItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TourItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToastMsg({ type, text });
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 4500);
    return () => clearTimeout(t);
  }, [toastMsg]);

  useEffect(() => {
    setSiteForm(liveSiteSettings);
  }, [liveSiteSettings]);

  const handleUnauthorized = useCallback(() => {
    setToken(null);
    setAuthError('Your admin session expired. Please sign in again.');
  }, []);

  const checkAuthStatus = useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch('/api/admin/auth/status', { headers, cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setAuthMode(data.mode || 'claimed');
        if (!data.authenticated && token) {
          setToken(null);
        }
      } else {
        setAuthMode('claimed');
      }
    } catch {
      setAuthMode('claimed');
    }
  }, [token]);

  useEffect(() => {
    void checkAuthStatus();
  }, [checkAuthStatus]);

  const loadAdminCatalog = useCallback(
    async (authToken: string) => {
      setCatalogLoading(true);
      setCatalogError(null);
      try {
        const res = await fetch('/api/admin/tours', {
          headers: { Authorization: `Bearer ${authToken}` },
          cache: 'no-store',
        });
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        const data = await res.json();
        if (!res.ok || !data?.success) {
          setCatalogError(data?.error || 'Could not load tours catalog.');
          return;
        }
        const loadedTours = Array.isArray(data.tours) ? (data.tours as TourItem[]) : [];
        setAdminTours(loadedTours);
        setToursFromAdmin(loadedTours);
        if (data.supabaseStatus) {
          setSupabaseStatus(data.supabaseStatus as SupabaseStatusInfo);
        }
      } catch {
        setCatalogError('Network error while loading tours catalog.');
      } finally {
        setCatalogLoading(false);
      }
    },
    [handleUnauthorized, setToursFromAdmin]
  );

  const loadBookings = useCallback(
    async (authToken: string) => {
      setBookingsLoading(true);
      try {
        const res = await fetch('/api/bookings', {
          headers: { Authorization: `Bearer ${authToken}` },
          cache: 'no-store',
        });
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        const data = await res.json();
        if (res.ok && data?.success && Array.isArray(data.bookings)) {
          setBookings(data.bookings as BookingRecord[]);
        }
      } catch {
        // Non-fatal
      } finally {
        setBookingsLoading(false);
      }
    },
    [handleUnauthorized]
  );

  const loadNotificationSettings = useCallback(
    async (authToken: string) => {
      try {
        const res = await fetch('/api/notifications/settings', {
          headers: { Authorization: `Bearer ${authToken}` },
          cache: 'no-store',
        });
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        setNotifForm({
          notificationEmail: String(data.notificationEmail || ''),
          telegramChatId: String(data.telegramChatId || ''),
          smtpHost: String(data.smtpHost || ''),
          smtpPort: Number(data.smtpPort) || 587,
          smtpUser: String(data.smtpUser || ''),
          smtpSecure: Boolean(data.smtpSecure),
          hasTelegramBotToken: Boolean(data.hasTelegramBotToken),
          hasSmtpPass: Boolean(data.hasSmtpPass),
        });
      } catch {
        // Non-fatal
      }
    },
    [handleUnauthorized]
  );

  const loadSystemStatusAndSchema = useCallback(
    async (authToken: string) => {
      try {
        const [statusRes, schemaRes] = await Promise.all([
          fetch('/api/admin/system-status', {
            headers: { Authorization: `Bearer ${authToken}` },
            cache: 'no-store',
          }),
          fetch('/api/admin/supabase-schema', {
            headers: { Authorization: `Bearer ${authToken}` },
            cache: 'no-store',
          }),
        ]);
        if (statusRes.status === 401 || schemaRes.status === 401) {
          handleUnauthorized();
          return;
        }
        if (statusRes.ok) {
          const sData = await statusRes.json();
          if (sData?.success && sData.status) {
            setSystemStatus(sData.status as SystemStatusInfo);
          }
        }
        if (schemaRes.ok) {
          const sqlData = await schemaRes.json();
          if (sqlData?.success && typeof sqlData.sql === 'string') {
            setSchemaSql(sqlData.sql);
          }
        }
      } catch {
        // Non-fatal
      }
    },
    [handleUnauthorized]
  );

  useEffect(() => {
    if (!token) return;
    void loadAdminCatalog(token);
    void loadBookings(token);
    void loadNotificationSettings(token);
    void loadSystemStatusAndSchema(token);
  }, [
    token,
    loadAdminCatalog,
    loadBookings,
    loadNotificationSettings,
    loadSystemStatusAndSchema,
  ]);

  const handleFirstRunClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (passwordInput.trim().length < 8) {
      setAuthError('Please choose a password of at least 8 characters.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('Passwords do not match.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success || !data.token) {
        setAuthError(data?.error || 'Could not set up admin password.');
        await checkAuthStatus();
        return;
      }
      setPasswordInput('');
      setConfirmPasswordInput('');
      setAuthMode('claimed');
      setToken(data.token as string);
    } catch {
      setAuthError('Network error while configuring admin access.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!passwordInput.trim()) {
      setAuthError('Enter your admin password.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success || !data.token) {
        setAuthError(data?.error || 'Invalid password.');
        return;
      }
      setPasswordInput('');
      setToken(data.token as string);
    } catch {
      setAuthError('Network error while signing in.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSignOut = () => {
    setToken(null);
    setAdminTours([]);
    setBookings([]);
    setSystemStatus(null);
    setPasswordInput('');
    setConfirmPasswordInput('');
    setAuthError(null);
  };

  const handleToggleFeatured = async (tour: TourItem) => {
    if (!token) return;
    setTogglingId(tour.id);
    try {
      const res = await fetch(`/api/admin/tours/${encodeURIComponent(tour.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ featured: !tour.featured }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data?.success || !data.tour) {
        showToast('error', data?.error || 'Could not update featured status.');
        return;
      }
      const updatedTour = data.tour as TourItem;
      setAdminTours((prev) => {
        const next = prev.map((t) => (t.id === updatedTour.id ? updatedTour : t));
        setToursFromAdmin(next);
        return next;
      });
      showToast(
        'success',
        updatedTour.featured
          ? `"${updatedTour.title}" is now featured.`
          : `Removed "${updatedTour.title}" from featured.`
      );
    } catch {
      showToast('error', 'Network error updating featured status.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!token || !deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/tours/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setDeleteTarget(null);
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data?.success) {
        showToast('error', data?.error || 'Could not delete tour.');
        return;
      }
      const removedTitle = deleteTarget.title;
      const removedId = deleteTarget.id;
      setAdminTours((prev) => {
        const next = prev.filter((t) => t.id !== removedId);
        setToursFromAdmin(next);
        return next;
      });
      setDeleteTarget(null);
      showToast('success', `Deleted "${removedTitle}" from catalog.`);
    } catch {
      showToast('error', 'Network error deleting tour.');
    } finally {
      setDeleting(false);
    }
  };

  const handleUpdateBookingStatus = async (bookingId: string, nextStatus: BookingStatus) => {
    if (!token) return;
    setUpdatingBookingId(bookingId);
    try {
      const res = await fetch(`/api/admin/bookings/${encodeURIComponent(bookingId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data?.success || !data.booking) {
        showToast('error', data?.error || 'Could not update inquiry status.');
        return;
      }
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? (data.booking as BookingRecord) : b)));
      showToast('success', `Inquiry #${bookingId} marked as ${nextStatus}.`);
    } catch {
      showToast('error', 'Network error updating inquiry.');
    } finally {
      setUpdatingBookingId(null);
    }
  };

  const handleConfirmDeleteBooking = async () => {
    if (!token || !deleteBookingTarget) return;
    setDeletingBooking(true);
    try {
      const res = await fetch(`/api/admin/bookings/${encodeURIComponent(deleteBookingTarget.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setDeleteBookingTarget(null);
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data?.success) {
        showToast('error', data?.error || 'Could not delete booking inquiry.');
        return;
      }
      const removedId = deleteBookingTarget.id;
      setBookings((prev) => prev.filter((b) => b.id !== removedId));
      setDeleteBookingTarget(null);
      showToast('success', `Deleted inquiry #${removedId}.`);
    } catch {
      showToast('error', 'Network error deleting booking inquiry.');
    } finally {
      setDeletingBooking(false);
    }
  };

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingSiteSettings(true);
    try {
      const res = await fetch('/api/admin/site-settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(siteForm),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data?.success || !data.settings) {
        showToast('error', data?.error || 'Could not save website contact settings.');
        return;
      }
      setSettingsFromAdmin(data.settings as LiveSiteSettings);
      showToast('success', 'Website contact & social settings saved live.');
    } catch {
      showToast('error', 'Network error saving website settings.');
    } finally {
      setSavingSiteSettings(false);
    }
  };

  const handleSaveNotifSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingNotif(true);
    try {
      const payload: Record<string, unknown> = {
        notificationEmail: notifForm.notificationEmail,
        telegramChatId: notifForm.telegramChatId,
        smtpHost: notifForm.smtpHost,
        smtpPort: notifForm.smtpPort,
        smtpUser: notifForm.smtpUser,
        smtpSecure: notifForm.smtpSecure,
      };
      if (sessionTelegramToken.trim()) payload.telegramBotToken = sessionTelegramToken.trim();
      if (sessionSmtpPass.trim()) payload.smtpPass = sessionSmtpPass.trim();

      const res = await fetch('/api/notifications/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data?.success || !data.settings) {
        showToast('error', data?.error || 'Could not save notification settings.');
        return;
      }
      setNotifForm(data.settings as NotificationConfigView);
      setSessionTelegramToken('');
      setSessionSmtpPass('');
      void loadSystemStatusAndSchema(token);
      showToast('success', 'Notification dispatch settings updated.');
    } catch {
      showToast('error', 'Network error saving notification settings.');
    } finally {
      setSavingNotif(false);
    }
  };

  const handleTestTelegram = async () => {
    if (!token) return;
    setTestingTelegram(true);
    try {
      const payload: Record<string, string> = {};
      if (notifForm.telegramChatId.trim()) payload.telegramChatId = notifForm.telegramChatId.trim();
      if (sessionTelegramToken.trim()) payload.telegramBotToken = sessionTelegramToken.trim();

      const res = await fetch('/api/notifications/test-telegram', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (res.ok && data?.success) {
        showToast('success', data.message || 'Telegram test message sent!');
      } else {
        showToast('error', data?.message || 'Telegram test failed. Verify token & chat ID.');
      }
    } catch {
      showToast('error', 'Network error sending Telegram test.');
    } finally {
      setTestingTelegram(false);
    }
  };

  const loadSeedSql = useCallback(
    async (authToken: string): Promise<string | null> => {
      if (seedSql) return seedSql;
      setSeedLoading(true);
      try {
        const res = await fetch('/api/admin/supabase-seed', {
          headers: { Authorization: `Bearer ${authToken}` },
          cache: 'no-store',
        });
        if (res.status === 401) {
          handleUnauthorized();
          return null;
        }
        const data = await res.json();
        if (res.ok && data?.success && typeof data.sql === 'string') {
          setSeedSql(data.sql);
          setSeedBytes(Number(data.bytes) || data.sql.length);
          return data.sql as string;
        }
        showToast('error', data?.error || 'Could not load supabase/seed.sql.');
        return null;
      } catch {
        showToast('error', 'Network error loading supabase/seed.sql.');
        return null;
      } finally {
        setSeedLoading(false);
      }
    },
    [handleUnauthorized, seedSql, showToast]
  );

  useEffect(() => {
    if (activeTab === 'system' && token && !seedSql && !seedLoading) {
      void loadSeedSql(token);
    }
  }, [activeTab, token, seedSql, seedLoading, loadSeedSql]);

  const openSupabaseModal = async () => {
    setSupabaseModalOpen(true);
    if (token) {
      if (!schemaSql) void loadSystemStatusAndSchema(token);
      if (!seedSql && !seedLoading) void loadSeedSql(token);
    }
  };

  const handleSyncToSupabase = async () => {
    if (!token) return;
    setSyncingSupabase(true);
    try {
      const res = await fetch('/api/admin/tours/sync-supabase', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data?.success) {
        showToast('error', data?.error || 'Supabase sync failed.');
        return;
      }
      if (data.supabaseStatus) {
        setSupabaseStatus(data.supabaseStatus as SupabaseStatusInfo);
      }
      const syncedBookings = Number(data.syncedBookingsCount) || 0;
      showToast(
        'success',
        syncedBookings > 0
          ? `Synced ${data.syncedCount} tours, ${syncedBookings} inquiries & site settings to Supabase.`
          : `Synced ${data.syncedCount} tours & site settings to Supabase.`
      );
      void refreshTours();
    } catch {
      showToast('error', 'Network error syncing to Supabase.');
    } finally {
      setSyncingSupabase(false);
    }
  };

  const handlePullFromSupabase = async () => {
    if (!token) return;
    setPullingSupabase(true);
    try {
      await Promise.all([
        loadAdminCatalog(token),
        loadBookings(token),
        loadSystemStatusAndSchema(token),
      ]);
      void refreshTours();
      showToast('success', 'Refreshed live tours, inquiries, and settings from database.');
    } catch {
      showToast('error', 'Could not refresh live catalog from Supabase.');
    } finally {
      setPullingSupabase(false);
    }
  };

  const handleDownloadSql = (filename: string, content: string) => {
    if (!content) return;
    const blob = new Blob([content], { type: 'text/sql;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCopySchema = async () => {
    if (!schemaSql) return;
    try {
      await navigator.clipboard.writeText(schemaSql);
      setSchemaCopied(true);
      setTimeout(() => setSchemaCopied(false), 2000);
    } catch {
      showToast('error', 'Could not copy SQL to clipboard.');
    }
  };

  const handleCopySeed = async () => {
    if (!token) return;
    const sql = seedSql || (await loadSeedSql(token));
    if (!sql) return;
    try {
      await navigator.clipboard.writeText(sql);
      setSeedCopied(true);
      setTimeout(() => setSeedCopied(false), 2000);
      showToast('success', 'Copied complete supabase/seed.sql (all tours + defaults).');
    } catch {
      showToast('error', 'Could not copy seed.sql to clipboard.');
    }
  };

  const handleDownloadSeed = async () => {
    if (!token) return;
    const sql = seedSql || (await loadSeedSql(token));
    if (sql) handleDownloadSql('seed.sql', sql);
  };

  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!currentPwInput.trim()) {
      showToast('error', 'Enter your current admin password.');
      return;
    }
    if (newPwInput.trim().length < 8) {
      showToast('error', 'New password must be at least 8 characters.');
      return;
    }
    if (newPwInput !== confirmNewPwInput) {
      showToast('error', 'New passwords do not match.');
      return;
    }
    setChangingPassword(true);
    try {
      const res = await fetch('/api/admin/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword: currentPwInput,
          newPassword: newPwInput,
        }),
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data?.success) {
        showToast('error', data?.error || 'Could not update admin password.');
        return;
      }
      setCurrentPwInput('');
      setNewPwInput('');
      setConfirmNewPwInput('');
      showToast('success', 'Admin password updated and hashed securely.');
    } catch {
      showToast('error', 'Network error updating admin password.');
    } finally {
      setChangingPassword(false);
    }
  };

  // Derived stats & filter lists
  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    adminTours.forEach((t) => {
      counts.set(t.category, (counts.get(t.category) || 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [adminTours]);

  const destinations = useMemo(() => {
    const set = new Set<string>();
    adminTours.forEach((t) => {
      if (t.destination) set.add(t.destination);
    });
    return Array.from(set).sort();
  }, [adminTours]);

  const stats = useMemo(() => {
    let priced = 0;
    let featured = 0;
    adminTours.forEach((t) => {
      const hasVehiclePrices = Boolean(t.vehicleOptions && t.vehicleOptions.some((v) => v.price > 0));
      if ((t.price !== null && t.price !== undefined && t.price > 0) || hasVehiclePrices) {
        priced += 1;
      }
      if (t.featured) featured += 1;
    });
    return {
      total: adminTours.length,
      priced,
      customQuote: adminTours.length - priced,
      featured,
    };
  }, [adminTours]);

  const newBookingsCount = useMemo(
    () => bookings.filter((b) => (b.status || 'new') === 'new').length,
    [bookings]
  );

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      const status = b.status || 'new';
      if (bookingStatusFilter !== 'all' && status !== bookingStatusFilter) return false;
      if (q) {
        const hay = `${b.id} ${b.name} ${b.email} ${b.phone || ''} ${b.tourTitle || ''} ${b.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, bookingSearch, bookingStatusFilter]);

  const filteredTours = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return adminTours.filter((t) => {
      if (selectedCategory !== 'ALL' && t.category !== selectedCategory) return false;
      if (selectedDestination !== 'ALL' && t.destination !== selectedDestination) return false;

      const hasPrice =
        (t.price !== null && t.price !== undefined && t.price > 0) ||
        Boolean(t.vehicleOptions && t.vehicleOptions.some((v) => v.price > 0));
      if (pricingFilter === 'priced' && !hasPrice) return false;
      if (pricingFilter === 'custom-quote' && hasPrice) return false;
      if (pricingFilter === 'featured' && !t.featured) return false;

      if (q) {
        const hay = `${t.title} ${t.slug} ${t.destination} ${t.category} ${t.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [adminTours, selectedCategory, selectedDestination, pricingFilter, searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, selectedDestination, pricingFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredTours.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTours = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredTours.slice(start, start + PAGE_SIZE);
  }, [filteredTours, safePage]);

  // ------------------------------------------------------------------
  // RENDER AUTH GATE WHEN NOT SIGNED IN
  // ------------------------------------------------------------------
  if (!token) {
    return (
      <div className="min-h-[82vh] flex items-center justify-center px-4 py-12 bg-[#FAF8F5] dark:bg-[#121110]">
        <div className="w-full max-w-md rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="space-y-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-amber-700 dark:hover:text-amber-400 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Website</span>
            </Link>
            <div className="flex items-center gap-3 pt-1">
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/60 flex items-center justify-center text-amber-700 dark:text-amber-400">
                {authMode === 'unclaimed' ? <KeyRound className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
              </div>
              <div>
                <h1 className="text-xl font-serif font-bold text-stone-900 dark:text-stone-100">
                  {authMode === 'unclaimed' ? 'First-Run Admin Setup' : 'Agency Admin Sign In'}
                </h1>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Genuine Egypte · Operations &amp; Catalog Hub
                </p>
              </div>
            </div>
          </div>

          {authError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-3 text-xs sm:text-sm text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {authMode === 'loading' ? (
            <div className="py-8 text-center text-sm text-stone-500 dark:text-stone-400">
              Checking admin configuration...
            </div>
          ) : authMode === 'unclaimed' ? (
            <form onSubmit={handleFirstRunClaim} className="space-y-4">
              <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 px-3.5 py-3 text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                Create your administrator password to protect catalog, inquiries, and website settings. You can also configure{' '}
                <code className="font-mono text-amber-800 dark:text-amber-300">ADMIN_PASSWORD</code>{' '}
                in Settings &rarr; Secrets to override this credential at any time.
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                  New Admin Password (min 8 characters)
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter a strong password"
                    className="w-full min-h-[44px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 pl-3.5 pr-11 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                  Confirm Password
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full min-h-[44px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 px-3.5 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full min-h-[44px] rounded-lg bg-amber-700 hover:bg-amber-600 text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {authSubmitting ? 'Securing Admin Portal...' : 'Claim Admin Access'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSignIn} className="space-y-4">
              {authMode === 'env' && (
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/60 px-3.5 py-2.5 text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                  Enter the exact value configured for{' '}
                  <code className="font-mono text-amber-700 dark:text-amber-400">ADMIN_PASSWORD</code>{' '}
                  in Settings &rarr; Secrets (without surrounding quotes). If you just changed Secrets, restart or reload the workspace environment to apply them.
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600 dark:text-stone-400">
                  Admin Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter admin password"
                    autoFocus
                    className="w-full min-h-[44px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 pl-3.5 pr-11 py-2 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full min-h-[44px] rounded-lg bg-amber-700 hover:bg-amber-600 text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {authSubmitting ? 'Signing In...' : 'Sign In to Admin Hub'}
              </button>

              <p className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  {authMode === 'env'
                    ? 'Protected by ADMIN_PASSWORD server secret.'
                    : 'Session token held in memory only for your security.'}
                </span>
              </p>
            </form>
          )}
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // RENDER AUTHENTICATED ADMIN DASHBOARD
  // ------------------------------------------------------------------
  const sidebarContent = (
    <div className="space-y-5">
      <div className="space-y-1">
        <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
          Categories
        </p>
        <button
          type="button"
          onClick={() => {
            setSelectedCategory('ALL');
            setMobileSidebarOpen(false);
          }}
          className={`w-full min-h-[40px] px-2.5 py-1.5 rounded-lg flex items-center justify-between text-xs sm:text-sm transition-colors ${
            selectedCategory === 'ALL'
              ? 'bg-amber-700 text-white font-semibold'
              : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800/70'
          }`}
        >
          <span className="truncate">All Programs</span>
          <span className="tabular-nums text-xs opacity-80">{adminTours.length}</span>
        </button>

        <div className="space-y-0.5 max-h-[54vh] overflow-y-auto pr-1">
          {categoryCounts.map(([cat, count]) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setMobileSidebarOpen(false);
                }}
                className={`w-full min-h-[38px] px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                  active
                    ? 'bg-amber-700 text-white font-semibold'
                    : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800/70'
                }`}
              >
                <span className="truncate">{cat}</span>
                <span className="tabular-nums text-[11px] opacity-80 shrink-0">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="pt-4 border-t border-stone-200 dark:border-stone-800 space-y-2">
        <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
          Database Connection
        </p>
        <button
          type="button"
          onClick={openSupabaseModal}
          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/60 hover:border-amber-600 text-left transition-colors"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-amber-600" />
              <span>Supabase Sync</span>
            </span>
            <span
              className={`w-2 h-2 rounded-full ${
                supabaseStatus?.connected
                  ? 'bg-emerald-500'
                  : supabaseStatus?.configured
                    ? 'bg-amber-500'
                    : 'bg-stone-400'
              }`}
            />
          </div>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
            {supabaseStatus?.connected
              ? `Connected (${supabaseStatus.supabaseCount ?? 0} rows)`
              : supabaseStatus?.configured
                ? 'Configured · Run SQL schema'
                : 'Local store · Connect Supabase'}
          </p>
        </button>

        <Link
          to="/"
          className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-stone-200 dark:border-stone-800 flex items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800/70 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Live Website</span>
        </Link>
      </div>
    </div>
  );

  const secretChecklist: Array<{
    name: string;
    scope: 'Core' | 'Database' | 'Alerts';
    configured: boolean;
    purpose: string;
  }> = [
    {
      name: 'GEMINI_API_KEY',
      scope: 'Core',
      configured: Boolean(systemStatus?.geminiConfigured),
      purpose: 'Enables the Mahmod AI travel concierge backend (/api/chat).',
    },
    {
      name: 'ADMIN_PASSWORD',
      scope: 'Core',
      configured: Boolean(systemStatus?.adminPasswordSecretSet),
      purpose: 'Optional fixed secret password overriding first-run local admin setup.',
    },
    {
      name: 'ADMIN_SESSION_SECRET',
      scope: 'Core',
      configured: Boolean(systemStatus?.adminSessionSecretSet),
      purpose: 'Keeps admin Bearer sessions valid across server restarts.',
    },
    {
      name: 'SUPABASE_URL & SUPABASE_SECRET_KEY',
      scope: 'Database',
      configured: Boolean(systemStatus?.supabaseConfigured),
      purpose:
        'Connects Supabase PostgreSQL using sb_secret_... (or legacy SUPABASE_SERVICE_ROLE_KEY) for tours, bookings & admin settings.',
    },
    {
      name: 'TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID',
      scope: 'Alerts',
      configured: Boolean(systemStatus?.telegramConfigured),
      purpose: 'Sends instant booking & contact inquiry alerts to your Telegram group.',
    },
    {
      name: 'SMTP_HOST, SMTP_USER & SMTP_PASS',
      scope: 'Alerts',
      configured: Boolean(systemStatus?.smtpConfigured),
      purpose: 'Sends automated HTML booking inquiry emails via your mail provider.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#121110] text-stone-900 dark:text-stone-100">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-4 py-3 shadow-lg flex items-center gap-2.5 text-sm">
          {toastMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span className="text-stone-800 dark:text-stone-100">{toastMsg.text}</span>
        </div>
      )}

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Top Breadcrumb + Action Bar */}
        <header className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-stone-200 dark:border-stone-800">
          <div className="space-y-1">
            <nav aria-label="Breadcrumb" className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
              <Link to="/" className="hover:text-amber-700 dark:hover:text-amber-400">
                Genuine Egypte
              </Link>
              <span>/</span>
              <span>Admin Hub</span>
            </nav>
            <h1 className="text-2xl font-serif font-bold text-stone-900 dark:text-stone-100">
              Genuine Egypte Management Hub
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeTab === 'tours' && (
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="lg:hidden min-h-[44px] px-3.5 inline-flex items-center gap-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-800 dark:text-stone-200"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Categories</span>
              </button>
            )}

            <button
              type="button"
              onClick={openSupabaseModal}
              className="min-h-[44px] px-3.5 inline-flex items-center gap-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 hover:border-amber-600 text-xs sm:text-sm font-medium text-stone-800 dark:text-stone-200 transition-colors"
            >
              <Database className="w-4 h-4 text-amber-600" />
              <span>Supabase</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTour(null);
                setFormOpen(true);
              }}
              className="min-h-[44px] px-4 inline-flex items-center gap-2 rounded-lg bg-amber-700 hover:bg-amber-600 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Tour</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="min-h-[44px] px-3.5 inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 hover:text-red-600 text-xs sm:text-sm font-medium text-stone-600 dark:text-stone-300 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        {/* Primary Workspace Tabs */}
        <nav aria-label="Admin sections" className="pt-4 pb-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('tours')}
            className={`min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border transition-colors ${
              activeTab === 'tours'
                ? 'bg-stone-900 dark:bg-amber-700 text-white border-stone-900 dark:border-amber-700'
                : 'bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-800 hover:border-amber-600'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Catalog ({adminTours.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('inquiries')}
            className={`min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border transition-colors ${
              activeTab === 'inquiries'
                ? 'bg-stone-900 dark:bg-amber-700 text-white border-stone-900 dark:border-amber-700'
                : 'bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-800 hover:border-amber-600'
            }`}
          >
            <Inbox className="w-4 h-4" />
            <span>Customer Inquiries ({bookings.length})</span>
            {newBookingsCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500 text-stone-950">
                {newBookingsCount} new
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border transition-colors ${
              activeTab === 'settings'
                ? 'bg-stone-900 dark:bg-amber-700 text-white border-stone-900 dark:border-amber-700'
                : 'bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-800 hover:border-amber-600'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Site &amp; Alerts</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('system')}
            className={`min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 border transition-colors ${
              activeTab === 'system'
                ? 'bg-stone-900 dark:bg-amber-700 text-white border-stone-900 dark:border-amber-700'
                : 'bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-800 hover:border-amber-600'
            }`}
          >
            <Server className="w-4 h-4" />
            <span>Database &amp; Production</span>
          </button>
        </nav>

        {/* TAB 1: CATALOG */}
        {activeTab === 'tours' && (
          <div className="pt-4 grid grid-cols-1 lg:grid-cols-[256px_minmax(0,1fr)] gap-6 items-start">
            {/* Desktop Left Sidebar */}
            <aside className="hidden lg:block sticky top-6 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
              {sidebarContent}
            </aside>

            {/* Mobile Sidebar Drawer */}
            {mobileSidebarOpen && (
              <div className="fixed inset-0 z-50 lg:hidden flex">
                <div className="fixed inset-0 bg-black/50" onClick={() => setMobileSidebarOpen(false)} />
                <div className="relative z-10 w-72 max-w-[85vw] h-full bg-white dark:bg-stone-900 border-r border-stone-200 dark:border-stone-800 p-4 overflow-y-auto">
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-stone-200 dark:border-stone-800">
                    <span className="text-sm font-serif font-bold">Filter Catalog</span>
                    <button
                      type="button"
                      onClick={() => setMobileSidebarOpen(false)}
                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {sidebarContent}
                </div>
              </div>
            )}

            {/* Main Column */}
            <div className="space-y-5 min-w-0">
              {/* Summary Metrics Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
                  <p className="text-xs text-stone-500 dark:text-stone-400">Total Programs</p>
                  <p className="mt-1 text-2xl font-serif font-bold tabular-nums text-stone-900 dark:text-stone-100">
                    {stats.total}
                  </p>
                </div>
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
                  <p className="text-xs text-stone-500 dark:text-stone-400">Fixed / Starting Price</p>
                  <p className="mt-1 text-2xl font-serif font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {stats.priced}
                  </p>
                </div>
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
                  <p className="text-xs text-stone-500 dark:text-stone-400">Custom Quote</p>
                  <p className="mt-1 text-2xl font-serif font-bold tabular-nums text-stone-900 dark:text-stone-100">
                    {stats.customQuote}
                  </p>
                </div>
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
                  <p className="text-xs text-stone-500 dark:text-stone-400">Featured Items</p>
                  <p className="mt-1 text-2xl font-serif font-bold tabular-nums text-amber-700 dark:text-amber-400">
                    {stats.featured}
                  </p>
                </div>
              </div>

              {/* Search & Secondary Filters */}
              <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by title, destination, slug, or ID..."
                    className="w-full min-h-[42px] pl-10 pr-3.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                  />
                </div>

                <select
                  value={selectedDestination}
                  onChange={(e) => setSelectedDestination(e.target.value)}
                  aria-label="Filter by destination"
                  className="min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-xs sm:text-sm text-stone-800 dark:text-stone-200 focus:border-amber-600 focus:outline-none"
                >
                  <option value="ALL">All Destinations</option>
                  {destinations.map((dest) => (
                    <option key={dest} value={dest}>
                      {dest}
                    </option>
                  ))}
                </select>

                <select
                  value={pricingFilter}
                  onChange={(e) => setPricingFilter(e.target.value as PricingFilter)}
                  aria-label="Filter by pricing type"
                  className="min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-xs sm:text-sm text-stone-800 dark:text-stone-200 focus:border-amber-600 focus:outline-none"
                >
                  <option value="all">All Pricing Types</option>
                  <option value="priced">Priced Items</option>
                  <option value="custom-quote">Custom Quote Only</option>
                  <option value="featured">Featured Only</option>
                </select>
              </div>

              {catalogError && (
                <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
                  <span>{catalogError}</span>
                  <button
                    type="button"
                    onClick={() => void loadAdminCatalog(token)}
                    className="text-xs font-semibold underline"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Catalog List Container */}
              <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 overflow-hidden">
                <div className="px-4 py-3 border-b border-stone-200 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
                  <span>
                    Showing{' '}
                    <strong className="text-stone-900 dark:text-stone-100 tabular-nums">
                      {filteredTours.length}
                    </strong>{' '}
                    {filteredTours.length === 1 ? 'program' : 'programs'}
                    {selectedCategory !== 'ALL' ? ` in ${selectedCategory}` : ''}
                  </span>
                  <span className="tabular-nums">
                    Page {safePage} of {totalPages}
                  </span>
                </div>

                {catalogLoading ? (
                  <div className="p-12 text-center text-sm text-stone-500 dark:text-stone-400">
                    Loading tours catalog...
                  </div>
                ) : paginatedTours.length === 0 ? (
                  <div className="p-12 text-center space-y-3">
                    <p className="text-sm text-stone-600 dark:text-stone-400">
                      No tours match your current filters.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedCategory('ALL');
                        setSelectedDestination('ALL');
                        setPricingFilter('all');
                      }}
                      className="min-h-[38px] px-4 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-300"
                    >
                      Clear Filters
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/60 text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                            <th className="py-3 pl-4 pr-3">Tour / Program</th>
                            <th className="py-3 px-3">Destination</th>
                            <th className="py-3 px-3">Price</th>
                            <th className="py-3 px-3 text-center">Featured</th>
                            <th className="py-3 pl-3 pr-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100 dark:divide-stone-800/80 text-sm">
                          {paginatedTours.map((tour) => (
                            <tr
                              key={tour.id}
                              className="hover:bg-stone-50/80 dark:hover:bg-stone-800/30 transition-colors"
                            >
                              <td className="py-3 pl-4 pr-3 max-w-md">
                                <div className="flex items-center gap-3">
                                  <img
                                    src={tour.mainImage || '/images/placeholder-tour.svg'}
                                    alt={tour.title}
                                    loading="lazy"
                                    onError={(e) => {
                                      e.currentTarget.src = '/images/placeholder-tour.svg';
                                    }}
                                    className="w-14 h-11 rounded-lg object-cover border border-stone-200 dark:border-stone-800 shrink-0 bg-stone-100 dark:bg-stone-800"
                                  />
                                  <div className="min-w-0">
                                    <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                                      {tour.title}
                                    </p>
                                    <p className="text-xs text-stone-500 dark:text-stone-400 truncate mt-0.5">
                                      {tour.category} · {tour.duration} · {tour.id}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td className="py-3 px-3 text-xs text-stone-700 dark:text-stone-300 whitespace-nowrap">
                                {tour.destination}
                              </td>

                              <td className="py-3 px-3 whitespace-nowrap tabular-nums text-xs font-semibold">
                                <span
                                  className={
                                    tour.price || (tour.vehicleOptions && tour.vehicleOptions.length > 0)
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-stone-500 dark:text-stone-400 font-normal'
                                  }
                                >
                                  {formatTourPriceSummary(tour)}
                                </span>
                              </td>

                              <td className="py-3 px-3 text-center">
                                <button
                                  type="button"
                                  disabled={togglingId === tour.id}
                                  onClick={() => void handleToggleFeatured(tour)}
                                  aria-label={
                                    tour.featured ? `Unfeature ${tour.title}` : `Feature ${tour.title}`
                                  }
                                  className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors disabled:opacity-50"
                                >
                                  <Star
                                    className={`w-4 h-4 ${
                                      tour.featured
                                        ? 'text-amber-500 fill-amber-500'
                                        : 'text-stone-300 dark:text-stone-600'
                                    }`}
                                  />
                                </button>
                              </td>

                              <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <Link
                                    to={`/booking/${tour.slug}/`}
                                    title="View public page"
                                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:border-amber-600 hover:text-amber-700 dark:hover:text-amber-400 transition-colors"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingTour(tour);
                                      setFormOpen(true);
                                    }}
                                    className="min-h-[36px] px-2.5 inline-flex items-center gap-1 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-amber-600 hover:text-amber-700 dark:hover:text-amber-400 transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(tour)}
                                    aria-label={`Delete ${tour.title}`}
                                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 text-stone-500 hover:border-red-300 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Cards */}
                    <div className="md:hidden divide-y divide-stone-200 dark:divide-stone-800">
                      {paginatedTours.map((tour) => (
                        <div key={tour.id} className="p-4 space-y-3">
                          <div className="flex items-start gap-3">
                            <img
                              src={tour.mainImage || '/images/placeholder-tour.svg'}
                              alt={tour.title}
                              loading="lazy"
                              onError={(e) => {
                                e.currentTarget.src = '/images/placeholder-tour.svg';
                              }}
                              className="w-16 h-14 rounded-lg object-cover border border-stone-200 dark:border-stone-800 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 leading-snug">
                                {tour.title}
                              </p>
                              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                                {tour.category} · {tour.destination} · {tour.duration}
                              </p>
                              <p className="text-xs font-semibold tabular-nums mt-1 text-emerald-700 dark:text-emerald-400">
                                {formatTourPriceSummary(tour)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <button
                              type="button"
                              disabled={togglingId === tour.id}
                              onClick={() => void handleToggleFeatured(tour)}
                              className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-300"
                            >
                              <Star
                                className={`w-3.5 h-3.5 ${
                                  tour.featured ? 'text-amber-500 fill-amber-500' : 'text-stone-400'
                                }`}
                              />
                              <span>{tour.featured ? 'Featured' : 'Standard'}</span>
                            </button>

                            <div className="flex items-center gap-1.5">
                              <Link
                                to={`/booking/${tour.slug}/`}
                                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTour(tour);
                                  setFormOpen(true);
                                }}
                                className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-800 dark:text-stone-200"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(tour)}
                                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 text-red-600 dark:text-red-400"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}

                {/* Pagination Footer */}
                {totalPages > 1 && (
                  <div className="px-4 py-3 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-300 disabled:opacity-40"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Previous</span>
                    </button>
                    <span className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                      Page {safePage} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-300 disabled:opacity-40"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CUSTOMER INQUIRIES */}
        {activeTab === 'inquiries' && (
          <div className="pt-4 space-y-5">
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                  placeholder="Search inquiries by guest name, email, booking ID, or tour..."
                  className="w-full min-h-[42px] pl-10 pr-3.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm text-stone-900 dark:text-stone-100 focus:border-amber-600 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={bookingStatusFilter}
                  onChange={(e) => setBookingStatusFilter(e.target.value as 'all' | BookingStatus)}
                  aria-label="Filter inquiries by status"
                  className="min-h-[42px] rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 px-3 py-2 text-xs sm:text-sm text-stone-800 dark:text-stone-200 focus:border-amber-600 focus:outline-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="new">New</option>
                  <option value="contacted">Contacted</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="archived">Archived</option>
                </select>

                <button
                  type="button"
                  onClick={() => void loadBookings(token)}
                  className="min-h-[42px] px-3.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 text-xs font-semibold inline-flex items-center gap-1.5 hover:border-amber-600"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${bookingsLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {bookingsLoading ? (
              <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-12 text-center text-sm text-stone-500">
                Loading traveler inquiries...
              </div>
            ) : filteredBookings.length === 0 ? (
              <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-12 text-center space-y-2">
                <Inbox className="w-8 h-8 mx-auto text-stone-400" />
                <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                  No matching customer inquiries found
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Inquiries submitted from tour booking modals or the Contact page will appear here immediately.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredBookings.map((booking) => {
                  const status: BookingStatus = booking.status || 'new';
                  const replyWaDigits = booking.phone ? normalizeWhatsAppDigits(booking.phone) : '';
                  return (
                    <div
                      key={booking.id}
                      className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 sm:p-5 space-y-4"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-stone-100 dark:border-stone-800 pb-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-amber-800 dark:text-amber-400">
                              #{booking.id}
                            </span>
                            <span
                              className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border capitalize ${BOOKING_STATUS_STYLES[status]}`}
                            >
                              {status}
                            </span>
                            <span className="text-xs text-stone-500 dark:text-stone-400">
                              {new Date(booking.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <h3 className="text-base font-serif font-bold text-stone-900 dark:text-stone-100">
                            {booking.name} —{' '}
                            <span className="font-sans font-medium text-sm text-stone-700 dark:text-stone-300">
                              {booking.tourTitle || 'Custom Inquiry'}
                            </span>
                          </h3>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <select
                            value={status}
                            disabled={updatingBookingId === booking.id}
                            onChange={(e) =>
                              void handleUpdateBookingStatus(booking.id, e.target.value as BookingStatus)
                            }
                            aria-label={`Status for ${booking.id}`}
                            className="min-h-[38px] rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 px-2.5 text-xs font-medium text-stone-800 dark:text-stone-200"
                          >
                            <option value="new">New</option>
                            <option value="contacted">Contacted</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="archived">Archived</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => setDeleteBookingTarget(booking)}
                            aria-label={`Delete inquiry ${booking.id}`}
                            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700 text-stone-500 hover:border-red-300 hover:text-red-600 dark:hover:text-red-400"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                        <div className="flex items-center gap-2 text-stone-700 dark:text-stone-300">
                          <Mail className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          {booking.email ? (
                            <a href={`mailto:${booking.email}`} className="hover:underline truncate">
                              {booking.email}
                            </a>
                          ) : (
                            <span className="text-stone-400">No email</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-stone-700 dark:text-stone-300">
                          <Phone className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          {booking.phone ? (
                            <a href={`tel:${booking.phone}`} className="hover:underline truncate">
                              {booking.phone}
                            </a>
                          ) : (
                            <span className="text-stone-400">No phone</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-stone-700 dark:text-stone-300">
                          <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>Date: {booking.date || 'Flexible'}</span>
                        </div>
                        <div className="flex items-center gap-2 text-stone-700 dark:text-stone-300">
                          <Users className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>{booking.travelers || '2 Travelers'}</span>
                        </div>
                      </div>

                      {booking.notes && (
                        <div className="rounded-lg bg-stone-50 dark:bg-stone-950/70 border border-stone-200/80 dark:border-stone-800 px-3.5 py-2.5 text-xs text-stone-700 dark:text-stone-300 whitespace-pre-wrap leading-relaxed">
                          {booking.notes}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-stone-500 dark:text-stone-400">
                        <div className="flex flex-wrap items-center gap-3">
                          <span>
                            Email dispatch:{' '}
                            <strong className={booking.emailSent ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'}>
                              {booking.emailSent ? 'OK' : 'Pending / Disabled'}
                            </strong>
                          </span>
                          <span>
                            Telegram dispatch:{' '}
                            <strong className={booking.telegramSent ? 'text-emerald-600 dark:text-emerald-400' : 'text-stone-500'}>
                              {booking.telegramSent ? 'Delivered' : 'Not configured'}
                            </strong>
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {booking.tourSlug && (
                            <Link
                              to={`/booking/${booking.tourSlug}/`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-amber-600"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>View Tour</span>
                            </Link>
                          )}
                          {replyWaDigits && booking.phone && (
                            <a
                              href={`https://wa.me/${replyWaDigits}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>Reply WhatsApp</span>
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SITE SETTINGS & ALERTS */}
        {activeTab === 'settings' && (
          <div className="pt-4 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Agency Contact & Branding */}
            <form
              onSubmit={handleSaveSiteSettings}
              className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-4"
            >
              <div className="border-b border-stone-100 dark:border-stone-800 pb-3">
                <h2 className="text-lg font-serif font-bold text-stone-900 dark:text-stone-100">
                  Agency Contact &amp; Website Details
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  Updates Navbar, Footer, Contact page, and WhatsApp links across the live site.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Company Name
                  </label>
                  <input
                    type="text"
                    value={siteForm.companyName}
                    onChange={(e) => setSiteForm((s) => ({ ...s, companyName: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Working Hours
                  </label>
                  <input
                    type="text"
                    value={siteForm.workingHours}
                    onChange={(e) => setSiteForm((s) => ({ ...s, workingHours: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Primary Phone
                  </label>
                  <input
                    type="text"
                    value={siteForm.primaryPhone}
                    onChange={(e) => setSiteForm((s) => ({ ...s, primaryPhone: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Secondary Phone
                  </label>
                  <input
                    type="text"
                    value={siteForm.secondaryPhone}
                    onChange={(e) => setSiteForm((s) => ({ ...s, secondaryPhone: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    WhatsApp Number
                  </label>
                  <input
                    type="text"
                    value={siteForm.whatsappNumber}
                    onChange={(e) => setSiteForm((s) => ({ ...s, whatsappNumber: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Primary Inquiry Email
                  </label>
                  <input
                    type="email"
                    value={siteForm.primaryEmail}
                    onChange={(e) => setSiteForm((s) => ({ ...s, primaryEmail: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Sales Desk Email
                  </label>
                  <input
                    type="email"
                    value={siteForm.salesEmail}
                    onChange={(e) => setSiteForm((s) => ({ ...s, salesEmail: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Street Address
                  </label>
                  <input
                    type="text"
                    value={siteForm.address}
                    onChange={(e) => setSiteForm((s) => ({ ...s, address: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={siteForm.city}
                    onChange={(e) => setSiteForm((s) => ({ ...s, city: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Country
                  </label>
                  <input
                    type="text"
                    value={siteForm.country}
                    onChange={(e) => setSiteForm((s) => ({ ...s, country: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Tripadvisor URL (https://)
                  </label>
                  <input
                    type="url"
                    value={siteForm.tripAdvisorUrl}
                    onChange={(e) => setSiteForm((s) => ({ ...s, tripAdvisorUrl: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Google Reviews URL (https://)
                  </label>
                  <input
                    type="url"
                    value={siteForm.googleReviewsUrl}
                    onChange={(e) => setSiteForm((s) => ({ ...s, googleReviewsUrl: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingSiteSettings}
                className="min-h-[42px] px-5 rounded-lg bg-amber-700 hover:bg-amber-600 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{savingSiteSettings ? 'Saving...' : 'Save Website Settings'}</span>
              </button>
            </form>

            {/* Email & Telegram Alerts Configuration */}
            <form
              onSubmit={handleSaveNotifSettings}
              className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-4"
            >
              <div className="border-b border-stone-100 dark:border-stone-800 pb-3">
                <h2 className="text-lg font-serif font-bold text-stone-900 dark:text-stone-100">
                  Email &amp; Telegram Dispatch Alerts
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  Secret tokens &amp; SMTP passwords should be set in Settings &rarr; Secrets for production durability; session-only overrides can also be tested below.
                </p>
              </div>

              <div className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Inquiry Notification Emails (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={notifForm.notificationEmail}
                    onChange={(e) =>
                      setNotifForm((s) => ({ ...s, notificationEmail: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      Telegram Chat ID
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. -1001234567890"
                      value={notifForm.telegramChatId}
                      onChange={(e) =>
                        setNotifForm((s) => ({ ...s, telegramChatId: e.target.value }))
                      }
                      className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                    />
                  </div>
                  <div>
                    <label className="flex items-center justify-between font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      <span>Telegram Bot Token</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded ${
                          notifForm.hasTelegramBotToken
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-400'
                        }`}
                      >
                        {notifForm.hasTelegramBotToken ? 'Configured' : 'Not Set'}
                      </span>
                    </label>
                    <input
                      type="password"
                      placeholder={notifForm.hasTelegramBotToken ? 'Leave blank to keep existing' : 'Session override token'}
                      value={sessionTelegramToken}
                      onChange={(e) => setSessionTelegramToken(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-stone-100 dark:border-stone-800">
                  <div>
                    <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      SMTP Host
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. smtp.gmail.com"
                      value={notifForm.smtpHost}
                      onChange={(e) => setNotifForm((s) => ({ ...s, smtpHost: e.target.value }))}
                      className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      SMTP Port
                    </label>
                    <input
                      type="number"
                      value={notifForm.smtpPort}
                      onChange={(e) =>
                        setNotifForm((s) => ({ ...s, smtpPort: Number(e.target.value) || 587 }))
                      }
                      className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      SMTP Username / Sender Email
                    </label>
                    <input
                      type="text"
                      placeholder="info@genuineegypte.com"
                      value={notifForm.smtpUser}
                      onChange={(e) => setNotifForm((s) => ({ ...s, smtpUser: e.target.value }))}
                      className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                    />
                  </div>
                  <div>
                    <label className="flex items-center justify-between font-semibold text-stone-700 dark:text-stone-300 mb-1">
                      <span>SMTP Password / App Password</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded ${
                          notifForm.hasSmtpPass
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-400'
                        }`}
                      >
                        {notifForm.hasSmtpPass ? 'Configured' : 'Not Set'}
                      </span>
                    </label>
                    <input
                      type="password"
                      placeholder={notifForm.hasSmtpPass ? 'Leave blank to keep existing' : 'Session override password'}
                      value={sessionSmtpPass}
                      onChange={(e) => setSessionSmtpPass(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-stone-700 dark:text-stone-300 pt-1">
                  <input
                    type="checkbox"
                    checked={notifForm.smtpSecure}
                    onChange={(e) =>
                      setNotifForm((s) => ({ ...s, smtpSecure: e.target.checked }))
                    }
                    className="rounded border-stone-300 text-amber-700 focus:ring-amber-600"
                  />
                  <span>Use TLS / SSL (port 465)</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={savingNotif}
                  className="min-h-[42px] px-5 rounded-lg bg-amber-700 hover:bg-amber-600 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingNotif ? 'Saving...' : 'Save Alert Settings'}</span>
                </button>

                <button
                  type="button"
                  disabled={testingTelegram}
                  onClick={() => void handleTestTelegram()}
                  className="min-h-[42px] px-4 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-950 hover:border-amber-600 text-xs sm:text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60"
                >
                  <Send className="w-4 h-4 text-sky-600" />
                  <span>{testingTelegram ? 'Sending Ping...' : 'Test Telegram Ping'}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 4: DATABASE & PRODUCTION READINESS */}
        {activeTab === 'system' && (
          <div className="pt-4 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <div className="space-y-6">
              <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-4">
                <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-serif font-bold text-stone-900 dark:text-stone-100">
                      Production Secrets Readiness
                    </h2>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                      Add server variables under Settings &rarr; Secrets (never prefix server secrets with VITE_).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => token && void loadSystemStatusAndSchema(token)}
                    className="min-h-[36px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Recheck</span>
                  </button>
                </div>

                {systemStatus?.supabaseInvalidReason && (
                  <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{systemStatus.supabaseInvalidReason}</span>
                  </div>
                )}

                <div className="divide-y divide-stone-100 dark:divide-stone-800">
                  {secretChecklist.map((item) => (
                    <div key={item.name} className="py-3 flex items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-stone-900 dark:text-stone-100">
                            {item.name}
                          </span>
                          <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400">
                            {item.scope}
                          </span>
                        </div>
                        <p className="text-xs text-stone-500 dark:text-stone-400">{item.purpose}</p>
                      </div>
                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-md text-[11px] font-semibold border ${
                          item.configured
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                            : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60'
                        }`}
                      >
                        {item.configured ? 'Configured' : 'Not Set'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Admin Password Security Card */}
              <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-4">
                <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-serif font-bold text-stone-900 dark:text-stone-100">
                      Admin Access Security
                    </h2>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                      {authMode === 'env'
                        ? 'Authenticated via ADMIN_PASSWORD environment secret (scrypt-verified).'
                        : 'Rotate your claimed admin password (stored as a salted scrypt hash).'}
                    </p>
                  </div>
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                </div>

                {authMode === 'env' ? (
                  <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                    Your dashboard password is currently controlled by the <code className="font-mono text-amber-700 dark:text-amber-400">ADMIN_PASSWORD</code> environment secret. To change it, update <code className="font-mono">ADMIN_PASSWORD</code> in Settings &rarr; Secrets and restart the server.
                  </p>
                ) : (
                  <form onSubmit={(e) => void handleChangeAdminPassword(e)} className="space-y-3 text-xs">
                    <div>
                      <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                        Current Password
                      </label>
                      <input
                        type="password"
                        value={currentPwInput}
                        onChange={(e) => setCurrentPwInput(e.target.value)}
                        autoComplete="current-password"
                        className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                          New Password (min 8 chars)
                        </label>
                        <input
                          type="password"
                          value={newPwInput}
                          onChange={(e) => setNewPwInput(e.target.value)}
                          autoComplete="new-password"
                          className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-stone-700 dark:text-stone-300 mb-1">
                          Confirm New Password
                        </label>
                        <input
                          type="password"
                          value={confirmNewPwInput}
                          onChange={(e) => setConfirmNewPwInput(e.target.value)}
                          autoComplete="new-password"
                          className="w-full min-h-[40px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-sm"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={changingPassword}
                      className="min-h-[40px] px-4 rounded-lg bg-stone-900 hover:bg-stone-800 dark:bg-amber-700 dark:hover:bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-60"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>{changingPassword ? 'Updating...' : 'Update Admin Password'}</span>
                    </button>
                  </form>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 sm:p-6 space-y-5">
              <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-serif font-bold text-stone-900 dark:text-stone-100">
                    Supabase PostgreSQL &amp; Seed Files
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    {supabaseStatus?.connected
                      ? `Connected · ${supabaseStatus.supabaseCount ?? 0} tours · ${supabaseStatus.bookingsCount ?? 0} bookings`
                      : supabaseStatus?.configured
                        ? 'Credentials present — run schema SQL & seed/sync catalog'
                        : 'Using local JSON store fallback'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={pullingSupabase}
                    onClick={() => void handlePullFromSupabase()}
                    className="min-h-[38px] px-3 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-medium inline-flex items-center gap-1.5 hover:border-amber-600 disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${pullingSupabase ? 'animate-spin' : ''}`} />
                    <span>{pullingSupabase ? 'Refreshing...' : 'Pull Live Data'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={syncingSupabase}
                    onClick={() => void handleSyncToSupabase()}
                    className="min-h-[38px] px-3.5 rounded-lg bg-amber-700 hover:bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <Database className="w-3.5 h-3.5" />
                    <span>{syncingSupabase ? 'Syncing...' : `Sync All (${adminTours.length})`}</span>
                  </button>
                </div>
              </div>

              {/* Supabase Live Table Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/60 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-stone-500">Auth Key</p>
                  <p className="font-mono font-semibold text-stone-900 dark:text-stone-100 mt-0.5">
                    {supabaseStatus?.keyFormat === 'sb_secret'
                      ? 'sb_secret_...'
                      : supabaseStatus?.keyFormat === 'service_role_jwt'
                        ? 'service_role JWT'
                        : supabaseStatus?.configured
                          ? 'Configured'
                          : 'Not Set'}
                  </p>
                </div>
                <div className="rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/60 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-stone-500">public.tours</p>
                  <p className="font-semibold tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                    {supabaseStatus?.supabaseCount ?? '—'} rows
                  </p>
                </div>
                <div className="rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/60 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-stone-500">public.bookings</p>
                  <p className="font-semibold tabular-nums text-stone-900 dark:text-stone-100 mt-0.5">
                    {supabaseStatus?.bookingsCount ?? '—'} rows
                  </p>
                </div>
                <div className="rounded-lg border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/60 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-stone-500">site_settings</p>
                  <p className="font-semibold text-stone-900 dark:text-stone-100 mt-0.5">
                    {supabaseStatus?.siteSettingsSynced ? 'Synced' : 'Local Default'}
                  </p>
                </div>
              </div>

              {supabaseStatus?.errorMessage && (
                <div className="rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300">
                  {supabaseStatus.errorMessage}
                </div>
              )}

              {/* Schema SQL */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    1. supabase/schema.sql (Tables, RLS &amp; Indexes)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!schemaSql}
                      onClick={() => handleDownloadSql('schema.sql', schemaSql)}
                      className="min-h-[34px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-amber-600 disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                    <button
                      type="button"
                      disabled={!schemaSql}
                      onClick={() => void handleCopySchema()}
                      className="min-h-[34px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-amber-600 disabled:opacity-50"
                    >
                      {schemaCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{schemaCopied ? 'Copied' : 'Copy SQL'}</span>
                    </button>
                  </div>
                </div>
                <pre className="max-h-56 overflow-auto rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-950 text-stone-200 p-3.5 text-[11px] leading-relaxed font-mono">
                  {schemaSql || 'Loading SQL schema...'}
                </pre>
              </div>

              {/* Complete Seed SQL */}
              <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-stone-500 block">
                      2. supabase/seed.sql (All {adminTours.length} Tours &amp; Config)
                    </span>
                    <span className="text-[11px] text-stone-500">
                      {seedBytes > 0
                        ? `${(seedBytes / (1024 * 1024)).toFixed(2)} MB idempotent PostgreSQL seed`
                        : 'Transactional upsert for SQL Editor or supabase db reset'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={seedLoading}
                      onClick={() => void handleDownloadSeed()}
                      className="min-h-[34px] px-3 inline-flex items-center gap-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 dark:bg-stone-800 dark:hover:bg-stone-700 text-white text-xs font-medium disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download seed.sql</span>
                    </button>
                    <button
                      type="button"
                      disabled={seedLoading}
                      onClick={() => void handleCopySeed()}
                      className="min-h-[34px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-amber-600 disabled:opacity-50"
                    >
                      {seedCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{seedCopied ? 'Copied' : 'Copy Full seed.sql'}</span>
                    </button>
                  </div>
                </div>
                <pre className="max-h-48 overflow-auto rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-950 text-stone-200 p-3.5 text-[11px] leading-relaxed font-mono">
                  {seedLoading
                    ? 'Loading supabase/seed.sql...'
                    : seedSql
                      ? `${seedSql.split('\n').slice(0, 60).join('\n')}\n\n-- ... preview truncated (use Download or Copy Full seed.sql for all ${adminTours.length} tours)`
                      : 'Click Download or Copy Full seed.sql to load.'}
                </pre>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Tour Modal */}
      <AdminTourFormModal
        isOpen={formOpen}
        editingTour={editingTour}
        token={token}
        onClose={() => {
          setFormOpen(false);
          setEditingTour(null);
        }}
        onUnauthorized={handleUnauthorized}
        onSaved={(savedTour, isNew) => {
          setAdminTours((prev) => {
            const next = isNew
              ? [savedTour, ...prev]
              : prev.map((t) => (t.id === savedTour.id ? savedTour : t));
            setToursFromAdmin(next);
            return next;
          });
          showToast(
            'success',
            isNew ? `Created "${savedTour.title}".` : `Updated "${savedTour.title}".`
          );
        }}
      />

      {/* Delete Tour Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-serif font-bold text-stone-900 dark:text-stone-100">
              Delete Tour Record?
            </h3>
            <p className="text-sm text-stone-600 dark:text-stone-300">
              You are about to remove{' '}
              <strong className="text-stone-900 dark:text-stone-100">{deleteTarget.title}</strong>{' '}
              from the live catalog. This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="min-h-[42px] px-4 rounded-lg border border-stone-300 dark:border-stone-700 text-sm font-medium text-stone-700 dark:text-stone-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="min-h-[42px] px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Booking Inquiry Confirmation Modal */}
      {deleteBookingTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-serif font-bold text-stone-900 dark:text-stone-100">
              Delete Customer Inquiry?
            </h3>
            <p className="text-sm text-stone-600 dark:text-stone-300">
              Remove inquiry{' '}
              <strong className="font-mono text-stone-900 dark:text-stone-100">
                #{deleteBookingTarget.id}
              </strong>{' '}
              from <strong>{deleteBookingTarget.name}</strong>? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deletingBooking}
                onClick={() => setDeleteBookingTarget(null)}
                className="min-h-[42px] px-4 rounded-lg border border-stone-300 dark:border-stone-700 text-sm font-medium text-stone-700 dark:text-stone-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingBooking}
                onClick={() => void handleConfirmDeleteBooking()}
                className="min-h-[42px] px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {deletingBooking ? 'Deleting...' : 'Delete Inquiry'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Supabase Setup & Sync Modal */}
      {supabaseModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/60">
              <div className="flex items-center gap-2.5">
                <Database className="w-5 h-5 text-amber-600" />
                <div>
                  <h3 className="text-base font-serif font-bold text-stone-900 dark:text-stone-100">
                    Supabase Persistence &amp; Sync
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Connect your own Supabase PostgreSQL project using server secrets
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSupabaseModalOpen(false)}
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-stone-200 dark:border-stone-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
              <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/60 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Current Storage Mode
                  </span>
                  <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                    {supabaseStatus?.connected
                      ? 'Supabase PostgreSQL (Live)'
                      : 'Local JSON Store (Fallback)'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-400">
                  <span>Catalog items in local store</span>
                  <span className="tabular-nums font-medium">{supabaseStatus?.localCount ?? adminTours.length}</span>
                </div>
                {supabaseStatus?.configured && (
                  <>
                    <div className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-400">
                      <span>Tours in Supabase (public.tours)</span>
                      <span className="tabular-nums font-medium">
                        {supabaseStatus.supabaseCount !== null ? supabaseStatus.supabaseCount : 'Unavailable'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-stone-600 dark:text-stone-400">
                      <span>Inquiries in Supabase (public.bookings)</span>
                      <span className="tabular-nums font-medium">
                        {supabaseStatus.bookingsCount !== null && supabaseStatus.bookingsCount !== undefined
                          ? supabaseStatus.bookingsCount
                          : 'Unavailable'}
                      </span>
                    </div>
                  </>
                )}
                {supabaseStatus?.errorMessage && (
                  <p className="text-xs text-amber-700 dark:text-amber-400 pt-1">
                    Note: {supabaseStatus.errorMessage}
                  </p>
                )}
              </div>

              <div className="space-y-2 text-xs sm:text-sm text-stone-700 dark:text-stone-300">
                <p className="font-semibold text-stone-900 dark:text-stone-100">
                  How to connect your Supabase project:
                </p>
                <ol className="list-decimal list-inside space-y-1.5 text-xs text-stone-600 dark:text-stone-400">
                  <li>
                    Add <code className="font-mono text-amber-700 dark:text-amber-400">SUPABASE_URL</code>,{' '}
                    <code className="font-mono text-amber-700 dark:text-amber-400">SUPABASE_SECRET_KEY</code> (or{' '}
                    <code className="font-mono text-amber-700 dark:text-amber-400">SUPABASE_SERVICE_ROLE_KEY</code>), and{' '}
                    <code className="font-mono text-amber-700 dark:text-amber-400">ADMIN_PASSWORD</code> in AI Studio Settings &rarr; Secrets.
                  </li>
                  <li>
                    Open your Supabase Dashboard &rarr; SQL Editor and run <code className="font-mono">schema.sql</code> to create <code className="font-mono">public.tours</code>, <code className="font-mono">public.bookings</code>, and <code className="font-mono">public.admin_config</code> with RLS enabled.
                  </li>
                  <li>
                    Run <code className="font-mono">seed.sql</code> in SQL Editor OR click <strong>Sync All Data to Supabase</strong> below to seed all {adminTours.length} tours, inquiries, and site settings.
                  </li>
                </ol>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    supabase/schema.sql
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!schemaSql}
                      onClick={() => handleDownloadSql('schema.sql', schemaSql)}
                      className="min-h-[34px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-amber-600 disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>schema.sql</span>
                    </button>
                    <button
                      type="button"
                      disabled={seedLoading}
                      onClick={() => void handleDownloadSeed()}
                      className="min-h-[34px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-amber-600 disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>seed.sql ({adminTours.length})</span>
                    </button>
                    <button
                      type="button"
                      disabled={!schemaSql}
                      onClick={() => void handleCopySchema()}
                      className="min-h-[34px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-300 dark:border-stone-700 text-xs font-medium text-stone-700 dark:text-stone-200 hover:border-amber-600 disabled:opacity-50"
                    >
                      {schemaCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{schemaCopied ? 'Copied' : 'Copy Schema'}</span>
                    </button>
                  </div>
                </div>
                <pre className="max-h-56 overflow-auto rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-950 text-stone-200 p-3.5 text-[11px] leading-relaxed font-mono">
                  {schemaSql || 'Loading SQL schema...'}
                </pre>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-950/60">
              <button
                type="button"
                onClick={() => setSupabaseModalOpen(false)}
                className="min-h-[40px] px-4 rounded-lg border border-stone-300 dark:border-stone-700 text-xs sm:text-sm font-medium text-stone-700 dark:text-stone-300"
              >
                Close
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={pullingSupabase}
                  onClick={() => void handlePullFromSupabase()}
                  className="min-h-[40px] px-3.5 inline-flex items-center gap-2 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs sm:text-sm font-medium text-stone-800 dark:text-stone-200 disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${pullingSupabase ? 'animate-spin' : ''}`} />
                  <span>{pullingSupabase ? 'Pulling...' : 'Pull Live Data'}</span>
                </button>
                <button
                  type="button"
                  disabled={syncingSupabase}
                  onClick={() => void handleSyncToSupabase()}
                  className="min-h-[40px] px-4 inline-flex items-center gap-2 rounded-lg bg-amber-700 hover:bg-amber-600 text-white text-xs sm:text-sm font-semibold disabled:opacity-60"
                >
                  <Database className="w-4 h-4" />
                  <span>
                    {syncingSupabase
                      ? 'Syncing Catalog...'
                      : `Sync All (${adminTours.length} Tours & Bookings)`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
