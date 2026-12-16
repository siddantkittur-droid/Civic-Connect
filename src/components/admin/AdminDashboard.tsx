import React, { useState } from 'react';
import { useCivic } from '../../context/CivicContext';
import {
  Shield,
  Search,
  Filter,
  Download,
  Printer,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowUpRight,
  TrendingUp,
  Building2,
  MapPin,
  X,
  Edit,
  Eye,
  FileSpreadsheet,
  FileText,
  Users,
  Bell,
  Mail,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import type { ComplaintNotificationRecord, UserProfile } from '../../types';
import { AdminComplaintMap } from '../map/AdminComplaintMap';
import { formatCoordinate, isValidCoordinates } from '../../utils/locationLogic';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { Complaint, ComplaintStatus, PriorityLevel } from '../../types';

export const AdminDashboard: React.FC = () => {
  const { complaints, updateComplaintStatus, departments, showToast } = useCivic();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);

  // Modal edit states
  const [modalStatus, setModalStatus] = useState<ComplaintStatus>('In Progress');
  const [modalRemarks, setModalRemarks] = useState('');
  const [modalResolutionPhoto, setModalResolutionPhoto] = useState(
    'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=800&q=80'
  );
  const [modalOfficer, setModalOfficer] = useState('Er. M. Shivakumar (Executive Engineer)');
  const [showUserDirectory, setShowUserDirectory] = useState(false);
  const [managedUsers, setManagedUsers] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [focusedComplaintId, setFocusedComplaintId] = useState<string | null>(null);
  const [complaintNotifications, setComplaintNotifications] = useState<ComplaintNotificationRecord[]>([]);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [retryingNotificationId, setRetryingNotificationId] = useState<string | null>(null);
  const adminMapSectionRef = React.useRef<HTMLDivElement | null>(null);

  const handleFocusOnMap = (complaintId: string) => {
    setFocusedComplaintId(complaintId);
    setSelectedComplaint(null);
    window.setTimeout(() => {
      adminMapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const loadManagedUsers = async () => {
    setLoadingUsers(true);
    try {
      const res = await authFetch('/api/admin/users');
      if (res.ok) {
        const data = (await res.json()) as { users: UserProfile[] };
        setManagedUsers(data.users || []);
      } else {
        showToast('Unable to load user directory.', 'error');
      }
    } catch {
      showToast('Failed to fetch user directory.', 'error');
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleToggleUserRole = async (targetUser: UserProfile) => {
    const nextRole = targetUser.role === 'admin' ? 'citizen' : 'admin';
    try {
      const res = await authFetch(`/api/admin/users/${encodeURIComponent(targetUser.uid)}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role: nextRole }),
      });
      const data = (await res.json()) as { user?: UserProfile; error?: string };
      if (!res.ok || !data.user) {
        showToast(data.error || 'Role update denied.', 'error');
        return;
      }
      setManagedUsers((prev) => prev.map((u) => (u.uid === targetUser.uid ? data.user! : u)));
      showToast(`${data.user.name || 'User'} updated to ${nextRole}`, 'success');
    } catch {
      showToast('Unable to update user role.', 'error');
    }
  };

  // Filter complaints
  const filtered = complaints.filter((c) => {
    if (statusFilter !== 'all' && c.status !== statusFilter) return false;
    if (priorityFilter !== 'all' && c.priority !== priorityFilter) return false;
    if (deptFilter !== 'all' && c.departmentId !== deptFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchId = c.id.toLowerCase().includes(q);
      const matchTitle = c.title.toLowerCase().includes(q);
      const matchWard = c.location.ward.toLowerCase().includes(q);
      if (!matchId && !matchTitle && !matchWard) return false;
    }
    return true;
  });

  // Calculate Metrics
  const totalCount = complaints.length;
  const newCount = complaints.filter((c) => c.status === 'Submitted' || c.status === 'Under Review').length;
  const inProgressCount = complaints.filter((c) => c.status === 'In Progress' || c.status === 'Assigned').length;
  const resolvedCount = complaints.filter((c) => c.status === 'Resolved').length;
  const criticalCount = complaints.filter((c) => c.priority === 'Critical').length;
  const overdueCount = complaints.filter((c) => {
    if (c.status === 'Resolved') return false;
    return new Date(c.slaDeadline).getTime() < Date.now();
  }).length;

  // Chart Data: Monthly trends
  const monthlyData = [
    { month: 'Jun', reported: 840, resolved: 780 },
    { month: 'Jul', reported: 1120, resolved: 990 },
    { month: 'Aug', reported: 1450, resolved: 1290 },
    { month: 'Sep', reported: 1390, resolved: 1240 },
    { month: 'Oct', reported: 1680, resolved: 1510 },
    { month: 'Nov', reported: 1240, resolved: 1080 },
  ];

  // Chart Data: Category breakdown
  const categoryCountMap: Record<string, number> = {};
  complaints.forEach((c) => {
    const key = c.category.replace('_', ' ');
    categoryCountMap[key] = (categoryCountMap[key] || 0) + 1;
  });
  const categoryData = Object.entries(categoryCountMap).map(([name, count]) => ({
    name: name.slice(0, 14),
    value: count,
  }));

  const COLORS = ['#10243A', '#F28C28', '#16A36A', '#3B82F6', '#8B5CF6', '#EC4899'];

  // Handle Export CSV
  const handleExportCSV = () => {
    const headers = ['Complaint ID', 'Title', 'Category', 'Priority', 'Status', 'Ward', 'City', 'Assigned Dept', 'Created Date'];
    const rows = filtered.map((c) => [
      c.id,
      `"${c.title.replace(/"/g, '""')}"`,
      c.category,
      c.priority,
      c.status,
      `"${c.location.ward}"`,
      c.location.city,
      `"${c.departmentName}"`,
      c.createdAt,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Public_Grievance_Civic_Issues_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Complaint data exported to CSV successfully.', 'success');
  };

  // Handle Print/PDF Report
  const handlePrintReport = () => {
    window.print();
  };

  const loadComplaintNotifications = async (complaintId: string) => {
    setLoadingNotifications(true);
    try {
      const res = await authFetch(`/api/admin/complaints/${encodeURIComponent(complaintId)}/notifications`);
      if (res.ok) {
        const data = (await res.json()) as { notifications?: ComplaintNotificationRecord[] };
        setComplaintNotifications(data.notifications || []);
      } else {
        setComplaintNotifications([]);
      }
    } catch {
      setComplaintNotifications([]);
    } finally {
      setLoadingNotifications(false);
    }
  };

  const handleRetryNotification = async (notificationId: string) => {
    setRetryingNotificationId(notificationId);
    try {
      const res = await authFetch(`/api/admin/notifications/${encodeURIComponent(notificationId)}/retry`, {
        method: 'POST',
      });
      const data = (await res.json()) as {
        retried?: boolean;
        message?: string;
        notification?: ComplaintNotificationRecord;
        error?: string;
      };
      if (!res.ok) {
        showToast(data.error || 'Could not retry notification.', 'error');
        return;
      }
      if (data.notification) {
        setComplaintNotifications((prev) =>
          prev.map((n) => (n.id === notificationId ? data.notification! : n))
        );
        showToast(
          data.notification.deliveryStatus === 'Sent'
            ? 'Notification delivered successfully.'
            : data.notification.failureReason || 'Retry attempted; delivery failed.',
          data.notification.deliveryStatus === 'Sent' ? 'success' : 'error'
        );
      }
    } catch {
      showToast('Unable to retry notification right now.', 'error');
    } finally {
      setRetryingNotificationId(null);
    }
  };

  // Open Edit Modal
  const openEditModal = (c: Complaint) => {
    setSelectedComplaint(c);
    setModalStatus(c.status);
    setModalRemarks(c.officialRemarks || '');
    setModalResolutionPhoto(
      c.resolutionPhotoUrl ||
        'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=800&q=80'
    );
    setModalOfficer(c.assignedOfficer || 'Er. M. Shivakumar (Executive Engineer)');
    void loadComplaintNotifications(c.id);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedComplaint) {
      updateComplaintStatus(
        selectedComplaint.id,
        modalStatus,
        modalRemarks,
        modalStatus === 'Resolved' ? modalResolutionPhoto : undefined,
        modalOfficer
      );
      setSelectedComplaint(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB] pt-24 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* Top Official Banner */}
        <div className="bg-[#10243A] text-white rounded-2xl p-6 sm:p-8 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1 rounded bg-[#F28C28] text-white">
                <Shield className="w-4 h-4" />
              </span>
              <span className="text-xs font-mono font-bold text-amber-300 uppercase tracking-wider">
                MUNICIPAL COMMISSIONER & WARD AUDIT PORTAL
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 text-white">
              Civic Operations & Grievance Control Room
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
              Oversee city-wide issue dispatch, department SLA compliance, contractor work orders,
              and verified photographic closures.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                const next = !showUserDirectory;
                setShowUserDirectory(next);
                if (next) void loadManagedUsers();
              }}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 border border-white/15 cursor-pointer"
            >
              <Users className="w-4 h-4 text-amber-300" />
              <span>{showUserDirectory ? 'Hide User Directory' : 'Manage Users & Roles'}</span>
            </button>
            <button
              onClick={handleExportCSV}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 border border-white/15"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#16A36A]" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={handlePrintReport}
              className="px-3.5 py-2 rounded-xl bg-[#F28C28] hover:bg-[#d9771a] text-white text-xs font-bold flex items-center gap-1.5 shadow-md"
            >
              <Printer className="w-4 h-4" />
              <span>Print Audit PDF</span>
            </button>
          </div>
        </div>

        {showUserDirectory && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-[#10243A]">Authorized Users & Role Access Control</h2>
                <p className="text-xs text-slate-500">
                  Manage verified Citizen and Municipal Administrator accounts stored in PostgreSQL.
                </p>
              </div>
              <button
                onClick={() => void loadManagedUsers()}
                className="text-xs font-bold text-[#10243A] hover:text-[#F28C28]"
              >
                {loadingUsers ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Contact</th>
                    <th className="py-2 pr-3">Provider</th>
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {managedUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-4 text-center text-slate-400">
                        {loadingUsers ? 'Loading verified user records...' : 'No registered accounts found yet.'}
                      </td>
                    </tr>
                  ) : (
                    managedUsers.map((u) => (
                      <tr key={u.uid}>
                        <td className="py-2.5 pr-3 font-semibold text-[#10243A]">{u.name || 'Pending Profile'}</td>
                        <td className="py-2.5 pr-3 text-slate-600">{u.email || u.phone || '—'}</td>
                        <td className="py-2.5 pr-3 uppercase font-mono text-[10px]">{u.authProvider}</td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[10px] uppercase ${
                              u.role === 'admin'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            onClick={() => void handleToggleUserRole(u)}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 hover:bg-slate-100 text-[11px] font-semibold text-[#10243A]"
                          >
                            {u.role === 'admin' ? 'Revoke Admin' : 'Grant Admin'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 6 Key Operational KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {[
            { label: 'Total Grievances', val: totalCount, icon: FileText, color: 'text-slate-800', bg: 'bg-white' },
            { label: 'New / Dispatch', val: newCount, icon: Clock, color: 'text-blue-600', bg: 'bg-white' },
            { label: 'In Progress', val: inProgressCount, icon: TrendingUp, color: 'text-amber-600', bg: 'bg-white' },
            { label: 'Resolved (SLA)', val: resolvedCount, icon: CheckCircle2, color: 'text-[#16A36A]', bg: 'bg-white' },
            { label: 'Critical Hazard', val: criticalCount, icon: AlertTriangle, color: 'text-red-600', bg: 'bg-white' },
            { label: 'SLA Escalated', val: overdueCount, icon: Shield, color: 'text-rose-600', bg: 'bg-white' },
          ].map((kpi, idx) => {
            const Icon = kpi.icon;
            return (
              <div
                key={idx}
                className={`${kpi.bg} p-4 rounded-xl border border-slate-200/80 shadow-md hover:shadow-lg transition-all`}
              >
                <div className="flex items-center justify-between text-xs text-slate-500 font-semibold mb-1">
                  <span>{kpi.label}</span>
                  <Icon className={`w-3.5 h-3.5 ${kpi.color}`} />
                </div>
                <div className={`text-2xl font-extrabold ${kpi.color}`}>
                  {kpi.val}
                </div>
                <span className="text-[10px] text-slate-400 mt-0.5 block">Ward Registry</span>
              </div>
            );
          })}
        </div>

        {/* Analytics Graphs (Recharts) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Monthly Influx vs Resolution */}
          <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200 shadow-md">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-[#10243A]">
                  Monthly Grievance Influx vs Resolution Turnaround
                </h3>
                <p className="text-[11px] text-slate-500">
                  Tracking incoming citizen filings against engineering team closures
                </p>
              </div>
              <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">
                Past 6 Months
              </span>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#10243A', borderRadius: 8, color: '#fff', fontSize: 12 }}
                  />
                  <Bar dataKey="reported" fill="#F28C28" name="Reported" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="resolved" fill="#16A36A" name="Resolved" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Category Distribution */}
          <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-md">
            <div className="mb-4">
              <h3 className="text-sm font-bold text-[#10243A]">Category Breakdown</h3>
              <p className="text-[11px] text-slate-500">Ward defect distribution</p>
            </div>

            <div className="h-64 w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={40}
                    outerRadius={68}
                    paddingAngle={3}
                  >
                    {categoryData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#10243A', borderRadius: 8, color: '#fff', fontSize: 12 }} />
                  <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

        </div>

        {/* Geographic Complaint Map (Red / Orange / Green Status Markers) */}
        <div
          ref={adminMapSectionRef}
          className="bg-white rounded-2xl shadow-xl border border-slate-200 p-5 space-y-3"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#10243A] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#F28C28]" />
                <span>Geographic Grievance Operations Map</span>
              </h2>
              <p className="text-xs text-slate-500">
                Inspect saved citizen complaint locations across wards. Click any marker to review its details.
              </p>
            </div>
            {focusedComplaintId && (
              <button
                type="button"
                onClick={() => setFocusedComplaintId(null)}
                className="text-xs font-semibold text-[#10243A] hover:text-[#F28C28] self-start sm:self-auto"
              >
                Show All Locations
              </button>
            )}
          </div>

          <AdminComplaintMap
            complaints={filtered}
            focusedComplaintId={focusedComplaintId}
            onSelectComplaint={(c) => openEditModal(c)}
            heightClassName="h-72 sm:h-96"
            showLegend={true}
          />
        </div>

        {/* Complaint Management & Filterable Table */}
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
          
          {/* Table Controls */}
          <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#10243A]">
                Municipal Grievance Work Orders
              </h2>
              <p className="text-xs text-slate-500">
                Click any row or action icon to update status, append remarks, or upload closure photo proof.
              </p>
            </div>

            {/* Filter controls */}
            <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
              <div className="relative flex-1 sm:w-48">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter ID, ward..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#F28C28]"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-700 focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="Submitted">Submitted</option>
                <option value="Under Review">Under Review</option>
                <option value="Assigned">Assigned</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-700 focus:outline-none"
              >
                <option value="all">All Priorities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Grievance ID</th>
                  <th className="py-3 px-4">Issue Title & Ward</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Assigned Department</th>
                  <th className="py-3 px-4">Target SLA</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-[#10243A]">
                      {item.id}
                    </td>

                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-bold text-slate-900 truncate">{item.title}</div>
                      <div className="text-[11px] text-slate-500 truncate">{item.location.ward}</div>
                    </td>

                    <td className="py-3 px-4 capitalize">
                      {item.category.replace('_', ' ')}
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase ${
                          item.priority === 'Critical'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : item.priority === 'High'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {item.priority}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md border uppercase ${
                          item.status === 'Resolved'
                            ? 'bg-emerald-50 text-[#16A36A] border-emerald-300'
                            : item.status === 'In Progress'
                            ? 'bg-amber-50 text-amber-700 border-amber-300'
                            : 'bg-blue-50 text-blue-700 border-blue-300'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-[11px] text-slate-600">
                      {item.departmentName}
                    </td>

                    <td className="py-3 px-4 text-[11px] font-mono text-slate-500">
                      {item.slaHours}h Target
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleFocusOnMap(item.id)}
                          className="px-2 py-1 rounded border border-slate-300 bg-white text-[#10243A] hover:bg-slate-100 text-[11px] font-semibold inline-flex items-center gap-1"
                          title="View saved location on map"
                        >
                          <MapPin className="w-3 h-3 text-[#F28C28]" />
                          <span>Map</span>
                        </button>
                        <button
                          onClick={() => openEditModal(item)}
                          className="px-2.5 py-1 rounded bg-[#10243A] text-white hover:bg-[#163353] text-[11px] font-bold inline-flex items-center gap-1 shadow-sm"
                        >
                          <Edit className="w-3 h-3 text-[#F28C28]" />
                          <span>Manage</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-4 border-t border-slate-200 bg-slate-50 text-xs text-slate-500 flex items-center justify-between">
            <span>Showing {filtered.length} of {complaints.length} municipal records</span>
            <span className="italic">* Illustrative municipal administration dataset</span>
          </div>
        </div>

      </div>

      {/* Official Management Modal */}
      {selectedComplaint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl border border-slate-200 animate-in zoom-in-95">
            
            <div className="p-4 bg-[#10243A] text-white flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono text-[#F28C28] font-bold">
                  OFFICIAL ACTION DESK
                </span>
                <h3 className="text-base font-bold text-white">
                  Manage Grievance {selectedComplaint.id}
                </h3>
              </div>
              <button
                onClick={() => setSelectedComplaint(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-6 space-y-4 text-xs text-slate-700 max-h-[82vh] overflow-y-auto">
              
              <div>
                <span className="text-slate-400 block font-medium">Issue Title:</span>
                <span className="font-bold text-slate-900 text-sm">{selectedComplaint.title}</span>
              </div>

              {/* Saved Geographical Location & Map Preview */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                      Saved Grievance Location
                    </span>
                    <p className="font-semibold text-[#10243A]">
                      {selectedComplaint.location.formattedAddress || selectedComplaint.location.address}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {[
                        selectedComplaint.location.city,
                        selectedComplaint.location.district,
                        selectedComplaint.location.state,
                        selectedComplaint.location.pincode,
                        selectedComplaint.location.country,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                    <p className="text-[11px] font-mono text-slate-600">
                      Lat/Lng: {formatCoordinate(selectedComplaint.location.lat)},{' '}
                      {formatCoordinate(selectedComplaint.location.lng)} •{' '}
                      {selectedComplaint.location.source === 'gps' ? 'GPS' : 'Manual'}
                      {typeof selectedComplaint.location.accuracyMeters === 'number'
                        ? ` (±${selectedComplaint.location.accuracyMeters}m)`
                        : ''}
                    </p>
                  </div>

                  {isValidCoordinates(selectedComplaint.location.lat, selectedComplaint.location.lng) && (
                    <button
                      type="button"
                      onClick={() => handleFocusOnMap(selectedComplaint.id)}
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-[#10243A] hover:bg-[#163353] text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <MapPin className="w-3 h-3 text-[#F28C28]" />
                      <span>View Location on Map</span>
                    </button>
                  )}
                </div>

                {isValidCoordinates(selectedComplaint.location.lat, selectedComplaint.location.lng) && (
                  <AdminComplaintMap
                    complaints={[selectedComplaint]}
                    focusedComplaintId={selectedComplaint.id}
                    heightClassName="h-40"
                    showLegend={false}
                  />
                )}
              </div>

              {/* Status Selector */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">Update Status:</label>
                <select
                  value={modalStatus}
                  onChange={(e) => setModalStatus(e.target.value as ComplaintStatus)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#F28C28]"
                >
                  <option value="Under Review">Under Review</option>
                  <option value="Assigned">Assigned to Quick Response Team</option>
                  <option value="In Progress">In Progress (Field Work Active)</option>
                  <option value="Resolved">Resolved (Completed with Photo Proof)</option>
                  <option value="Rejected">Rejected (Out of Municipal Scope)</option>
                </select>
              </div>

              {/* Assigned Officer */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">Assigned Ward Engineer / Officer:</label>
                <input
                  type="text"
                  value={modalOfficer}
                  onChange={(e) => setModalOfficer(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none"
                />
              </div>

              {/* Official Remarks */}
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">Official Remarks & Work Log:</label>
                <textarea
                  rows={2}
                  required
                  placeholder="Detail action taken (e.g. 3.4 tonnes cleared, asphalt patch rolled, pipeline sleeve welded)..."
                  value={modalRemarks}
                  onChange={(e) => setModalRemarks(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-[#F28C28]"
                />
              </div>

              {/* Resolution Photo if status is Resolved */}
              {modalStatus === 'Resolved' && (
                <div className="space-y-1 p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                  <label className="font-bold text-emerald-900 block">
                    Upload Resolution Verification Evidence (Photo URL):
                  </label>
                  <input
                    type="text"
                    value={modalResolutionPhoto}
                    onChange={(e) => setModalResolutionPhoto(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-emerald-300 text-xs bg-white"
                  />
                  <span className="text-[10px] text-emerald-700 block">
                    Photographic evidence will be displayed publicly on the citizen tracking portal.
                  </span>
                </div>
              )}

              {/* Resolution Notification Delivery Status */}
              {(selectedComplaint.status === 'Resolved' || complaintNotifications.length > 0 || loadingNotifications) && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Bell className="w-3.5 h-3.5 text-[#10243A]" />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                        Notification Delivery Status
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadComplaintNotifications(selectedComplaint.id)}
                      className="text-[10px] font-semibold text-[#10243A] hover:text-[#F28C28] inline-flex items-center gap-1"
                    >
                      <RefreshCw className={`w-3 h-3 ${loadingNotifications ? 'animate-spin' : ''}`} />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {loadingNotifications ? (
                    <p className="text-[11px] text-slate-500">Loading delivery logs...</p>
                  ) : complaintNotifications.length === 0 ? (
                    <p className="text-[11px] text-slate-500">
                      No resolution notifications dispatched yet for this ticket.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {complaintNotifications.map((n) => (
                        <div
                          key={n.id}
                          className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-start justify-between gap-2"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {n.notificationType === 'email' ? (
                                <Mail className="w-3 h-3 text-blue-600" />
                              ) : n.notificationType === 'sms' ? (
                                <MessageSquare className="w-3 h-3 text-[#F28C28]" />
                              ) : (
                                <Bell className="w-3 h-3 text-[#16A36A]" />
                              )}
                              <span className="font-bold uppercase text-[10px] text-[#10243A]">
                                {n.notificationType === 'in_app' ? 'Portal Inbox' : n.notificationType}
                              </span>
                              <span className="text-[11px] text-slate-600 truncate">
                                ({n.recipientMasked})
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  n.deliveryStatus === 'Sent'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : n.deliveryStatus === 'Failed'
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {n.deliveryStatus}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {n.sentAt
                                ? `Sent: ${new Date(n.sentAt).toLocaleString('en-IN')}`
                                : `Created: ${new Date(n.createdAt).toLocaleString('en-IN')}`}
                              {n.providerName ? ` • ${n.providerName}` : ''}
                            </div>
                            {n.failureReason && (
                              <p className="text-[10px] text-red-600 break-words">
                                Reason: {n.failureReason}
                              </p>
                            )}
                          </div>

                          {n.deliveryStatus === 'Failed' &&
                            (n.notificationType === 'email' || n.notificationType === 'sms') && (
                              <button
                                type="button"
                                disabled={retryingNotificationId === n.id}
                                onClick={() => void handleRetryNotification(n.id)}
                                className="shrink-0 px-2.5 py-1 rounded-lg bg-[#10243A] hover:bg-[#163353] text-white text-[10px] font-bold cursor-pointer disabled:opacity-50"
                              >
                                {retryingNotificationId === n.id ? 'Retrying...' : 'Retry'}
                              </button>
                            )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedComplaint(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-100 font-semibold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#16A36A] hover:bg-[#138d5c] text-white font-bold text-xs shadow-md"
                >
                  Commit Update
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
};
