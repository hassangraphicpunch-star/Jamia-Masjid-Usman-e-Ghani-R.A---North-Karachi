import React, { useState, useEffect, useCallback } from 'react';
import {
  Megaphone,
  Send,
  Clock,
  Trash2,
  Edit2,
  PowerOff,
  CheckCircle2,
  AlertOctagon,
  RefreshCw,
  Bell,
} from 'lucide-react';
import { Language } from '../../types';

interface EmergencyRow {
  id: number;
  title: string;
  message: string;
  category: string;
  priority: 'Critical' | 'High' | 'Normal';
  language: 'ur' | 'en' | 'both';
  status: 'draft' | 'scheduled' | 'published' | 'expired' | 'deactivated';
  send_push: number;
  banner_only: number;
  starts_at: string;
  expires_at: string | null;
  push_dispatched_at: string | null;
  push_sent_count: number;
  push_failed_count: number;
  created_at: string;
}

interface DeliveryLogRow {
  id: number;
  announcement_id: number;
  announcement_title?: string;
  trigger_type: string;
  total_subscribers: number;
  delivered_count: number;
  failed_count: number;
  expired_removed_count: number;
  status: string;
  notes: string;
  created_at: string;
}

const CATEGORIES = [
  'Emergency',
  'Important Masjid Notice',
  'Prayer Schedule Change',
  'Funeral Announcement',
  'Weather or Safety Alert',
  'Other',
] as const;

interface EmergencyAnnouncementsPanelProps {
  language: Language;
  authToken: string;
}

export const EmergencyAnnouncementsPanel: React.FC<EmergencyAnnouncementsPanelProps> = ({
  language,
  authToken,
}) => {
  const isUrdu = language === 'ur';
  const [announcements, setAnnouncements] = useState<EmergencyRow[]>([]);
  const [logs, setLogs] = useState<DeliveryLogRow[]>([]);
  const [pushStatus, setPushStatus] = useState<{
    vapidConfigured: boolean;
    activeSubscribers: number;
  }>({ vapidConfigured: false, activeSubscribers: 0 });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Form state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<string>('Important Masjid Notice');
  const [priority, setPriority] = useState<'Critical' | 'High' | 'Normal'>('High');
  const [annLang, setAnnLang] = useState<'ur' | 'en' | 'both'>('both');
  const [mode, setMode] = useState<'publish' | 'scheduled' | 'draft'>('publish');
  const [startsAt, setStartsAt] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [deliveryOption, setDeliveryOption] = useState<'push_and_banner' | 'banner_only'>(
    'push_and_banner'
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/emergency/all', {
        credentials: 'same-origin',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      if (res.ok) {
        const data = await res.json();
        setAnnouncements(data.announcements || []);
        setLogs(data.logs || []);
        if (data.pushStatus) setPushStatus(data.pushStatus);
      }
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setMessage('');
    setCategory('Important Masjid Notice');
    setPriority('High');
    setAnnLang('both');
    setMode('publish');
    setStartsAt('');
    setExpiresAt('');
    setDeliveryOption('push_and_banner');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const payload = {
        title: title.trim(),
        message: message.trim(),
        category,
        priority,
        language: annLang,
        mode,
        startsAt: mode === 'scheduled' && startsAt ? new Date(startsAt).toISOString() : undefined,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        bannerOnly: deliveryOption === 'banner_only',
        sendPush: deliveryOption === 'push_and_banner',
        ...(editingId
          ? {
              status:
                mode === 'draft' ? 'draft' : mode === 'scheduled' ? 'scheduled' : 'published',
            }
          : {}),
      };

      const url = editingId ? `/api/admin/emergency/${editingId}` : '/api/admin/emergency';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save emergency announcement');
      }

      const pushNote = data.pushResult ? ` Push status: ${data.pushResult.notes}` : '';
      setFeedback({
        ok: true,
        msg: `${editingId ? 'Announcement updated.' : 'Announcement saved.'}${pushNote}`,
      });
      resetForm();
      await loadData();
      window.dispatchEvent(new Event('jamia_emergency_updated'));
    } catch (err: any) {
      setFeedback({ ok: false, msg: err?.message || 'Error saving announcement' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = (row: EmergencyRow) => {
    setEditingId(row.id);
    setTitle(row.title);
    setMessage(row.message);
    setCategory(row.category);
    setPriority(row.priority);
    setAnnLang(row.language);
    setMode(row.status === 'scheduled' ? 'scheduled' : row.status === 'draft' ? 'draft' : 'publish');
    setStartsAt(row.starts_at ? row.starts_at.slice(0, 16) : '');
    setExpiresAt(row.expires_at ? row.expires_at.slice(0, 16) : '');
    setDeliveryOption(row.banner_only === 1 ? 'banner_only' : 'push_and_banner');
  };

  const handleToggleDeactivate = async (row: EmergencyRow) => {
    const nextStatus = row.status === 'published' ? 'deactivated' : 'published';
    await fetch(`/api/admin/emergency/${row.id}`, {
      method: 'PUT',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ status: nextStatus }),
    });
    await loadData();
    window.dispatchEvent(new Event('jamia_emergency_updated'));
  };

  const handleResendPush = async (id: number) => {
    const res = await fetch(`/api/admin/emergency/${id}/resend`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        Authorization: `Bearer ${authToken}`,
      },
    });
    const data = await res.json();
    if (res.ok && data.pushResult) {
      setFeedback({ ok: true, msg: `Resend complete: ${data.pushResult.notes}` });
    } else {
      setFeedback({ ok: false, msg: data.error || 'Resend failed' });
    }
    await loadData();
  };

  const handleDeleteConfirmed = async (id: number) => {
    setConfirmDeleteId(null);
    await fetch(`/api/admin/emergency/${id}`, {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        Authorization: `Bearer ${authToken}`,
      },
    });
    await loadData();
    window.dispatchEvent(new Event('jamia_emergency_updated'));
  };

  return (
    <div className="space-y-5 max-h-[64vh] overflow-y-auto pr-1" dir={isUrdu ? 'rtl' : 'ltr'}>
      {/* Header */}
      <div className="p-3.5 rounded-xl bg-[#0B1220] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-white flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#D4AF6E]" />
            <span>
              {isUrdu
                ? 'ہنگامی اعلانات اور پش نوٹیفکیشن سسٹم'
                : 'Emergency Announcements & Web Push Alerts'}
            </span>
          </h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Active Push Subscribers:{' '}
            <strong className="text-emerald-300 font-mono">{pushStatus.activeSubscribers}</strong> •{' '}
            VAPID:{' '}
            <strong className={pushStatus.vapidConfigured ? 'text-emerald-400' : 'text-amber-400'}>
              {pushStatus.vapidConfigured ? 'Configured' : 'Not Configured'}
            </strong>
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          className="px-2.5 py-1.5 rounded-lg bg-[#172033] text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
          <span>{isUrdu ? 'ریفریش' : 'Refresh'}</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
            feedback.ok
              ? 'bg-emerald-950/70 border-emerald-600/60 text-emerald-100'
              : 'bg-red-950/70 border-red-600/60 text-red-100'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertOctagon className="w-4 h-4 text-red-400 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Create / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="p-4 rounded-xl bg-[#172033] border border-slate-700/80 space-y-3 text-xs"
      >
        <div className="flex items-center justify-between">
          <h5 className="font-bold text-white text-xs uppercase">
            {editingId
              ? isUrdu
                ? 'اعلان میں ترمیم کریں'
                : `Edit Announcement #${editingId}`
              : isUrdu
              ? 'نیا ہنگامی اعلان بنائیں'
              : 'Create Emergency / Priority Announcement'}
          </h5>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-[11px] text-amber-300 underline"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-slate-300 font-semibold mb-1">
              {isUrdu ? 'عنوان (Title):' : 'Title:'}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Funeral Prayer Notice / Prayer Time Change"
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">
              {isUrdu ? 'زمرہ (Category):' : 'Category:'}
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-slate-300 font-semibold mb-1">
            {isUrdu ? 'پیغام (Message):' : 'Message:'}
          </label>
          <textarea
            required
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write clear announcement details in Urdu, English, or both..."
            className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-slate-300 font-semibold mb-1">Priority:</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as any)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-white"
            >
              <option value="Critical">Critical (Red Alert)</option>
              <option value="High">High (Gold Notice)</option>
              <option value="Normal">Normal (Standard)</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Language:</label>
            <select
              value={annLang}
              onChange={(e) => setAnnLang(e.target.value as any)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-white"
            >
              <option value="both">Both (Urdu & English)</option>
              <option value="ur">Urdu Only</option>
              <option value="en">English Only</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Publish Mode:</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as any)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-white"
            >
              <option value="publish">Publish Immediately</option>
              <option value="scheduled">Schedule Start Time</option>
              <option value="draft">Save as Draft</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-300 font-semibold mb-1">Delivery:</label>
            <select
              value={deliveryOption}
              onChange={(e) => setDeliveryOption(e.target.value as any)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-white"
            >
              <option value="push_and_banner">Website Banner + Web Push</option>
              <option value="banner_only">Website Banner Only</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {mode === 'scheduled' && (
            <div>
              <label className="block text-slate-300 font-semibold mb-1">
                Start Date & Time:
              </label>
              <input
                type="datetime-local"
                required
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-white"
              />
            </div>
          )}

          <div>
            <label className="block text-slate-300 font-semibold mb-1">
              Expiry Date & Time (Optional):
            </label>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B1220] border border-slate-700 text-white"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-slate-950 font-bold flex items-center gap-2 disabled:opacity-60"
          >
            {mode === 'scheduled' ? <Clock className="w-4 h-4" /> : <Send className="w-4 h-4" />}
            <span>
              {submitting
                ? 'Saving...'
                : editingId
                ? 'Update Announcement'
                : mode === 'scheduled'
                ? 'Schedule Announcement'
                : mode === 'draft'
                ? 'Save Draft'
                : 'Publish Announcement'}
            </span>
          </button>
        </div>
      </form>

      {/* Announcements History & Management Table */}
      <div className="p-4 rounded-xl bg-[#0B1220] border border-slate-800 space-y-3">
        <h5 className="text-xs font-bold text-white uppercase">
          {isUrdu ? 'اعلانات کی فہرست و کنٹرول' : 'Announcements History & Status'}
        </h5>
        {announcements.length === 0 ? (
          <p className="text-xs text-slate-400">No emergency announcements created yet.</p>
        ) : (
          <div className="space-y-2.5">
            {announcements.map((row) => (
              <div
                key={row.id}
                className="p-3 rounded-xl bg-[#172033] border border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center flex-wrap gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                        row.priority === 'Critical'
                          ? 'bg-red-600 text-white'
                          : row.priority === 'High'
                          ? 'bg-[#D4AF6E] text-slate-950'
                          : 'bg-emerald-600 text-slate-950'
                      }`}
                    >
                      {row.priority}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#0B1220] text-slate-300 border border-slate-700 text-[10px] uppercase font-mono">
                      {row.status}
                    </span>
                    <span className="text-slate-400 text-[11px]">{row.category}</span>
                  </div>
                  <div className="font-bold text-white truncate">{row.title}</div>
                  <div className="text-slate-300 line-clamp-2">{row.message}</div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    Start: {new Date(row.starts_at).toLocaleString()}
                    {row.expires_at ? ` • Expires: ${new Date(row.expires_at).toLocaleString()}` : ''}
                    {row.push_sent_count > 0 ? ` • Sent: ${row.push_sent_count}` : ''}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEdit(row)}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
                    title="Edit"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleDeactivate(row)}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-amber-950 text-amber-300"
                    title={row.status === 'published' ? 'Deactivate' : 'Publish'}
                  >
                    <PowerOff className="w-3.5 h-3.5" />
                  </button>
                  {row.banner_only === 0 && (
                    <button
                      type="button"
                      onClick={() => handleResendPush(row.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-700/60 flex items-center gap-1 font-semibold"
                      title="Resend Web Push"
                    >
                      <Bell className="w-3 h-3" />
                      <span>Resend</span>
                    </button>
                  )}
                  {confirmDeleteId === row.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDeleteConfirmed(row.id)}
                        className="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold"
                      >
                        {isUrdu ? 'تصدیق' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 text-[11px]"
                      >
                        {isUrdu ? 'نہیں' : 'No'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(row.id)}
                      className="p-2 rounded-lg bg-red-950/60 hover:bg-red-900 text-red-300"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Delivery Logs Table */}
      <div className="p-4 rounded-xl bg-[#0B1220] border border-slate-800 space-y-2.5">
        <h5 className="text-xs font-bold text-white uppercase">
          {isUrdu ? 'پش نوٹیفکیشن ڈیلیوری لاگز' : 'Notification Delivery Logs'}
        </h5>
        {logs.length === 0 ? (
          <p className="text-xs text-slate-400">No push deliveries logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] text-left">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-1.5 pr-3">Announcement</th>
                  <th className="py-1.5 pr-3">Trigger</th>
                  <th className="py-1.5 pr-3">Delivered</th>
                  <th className="py-1.5 pr-3">Status</th>
                  <th className="py-1.5">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-300">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-1.5 pr-3 font-semibold text-white">
                      {log.announcement_title || `#${log.announcement_id}`}
                    </td>
                    <td className="py-1.5 pr-3 font-mono">{log.trigger_type}</td>
                    <td className="py-1.5 pr-3 font-mono text-emerald-300">
                      {log.delivered_count}/{log.total_subscribers}
                    </td>
                    <td className="py-1.5 pr-3 font-mono">{log.status}</td>
                    <td className="py-1.5 text-slate-400">{log.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
