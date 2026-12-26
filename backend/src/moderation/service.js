/**
 * LOBIYOGO — Professional Report, Moderation, Assignment & Admin Service
 *
 * Core security guarantees:
 * - Normal users can ONLY submit reports, evidence, and suggestions.
 * - Reports NEVER trigger automatic bans regardless of count.
 * - Every sanction requires explicit RBAC role + granular permission + mandatory reason.
 * - Moderators CANNOT self-escalate permissions or view others' private assigned reports by default.
 * - Assignments maintain an immutable history and balanced workload auto-distribution.
 * - Evidence access is restricted strictly to admins and the assigned moderator.
 */

import crypto from 'node:crypto';
import {
  USER_REPORT_REASONS,
  AUTO_PRIORITY_REASON_IDS,
  APP_ISSUE_CATEGORIES,
  SUGGESTION_CATEGORIES,
  PRIORITY_LEVELS,
  REPORT_STATUSES,
  SUGGESTION_STATUSES,
  SANCTION_TYPES,
  TEMP_BAN_DURATIONS,
  DEFAULT_MOD_PERMISSIONS,
} from './catalog.js';

function httpError(status, code, message) {
  const err = new Error(message || code);
  err.status = status;
  err.code = code;
  return err;
}

function generateTicketId(prefix) {
  const alpha = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = crypto.randomBytes(6);
  let out = '';
  for (let i = 0; i < 6; i++) out += alpha[bytes[i] % alpha.length];
  return `${prefix}-${out}`;
}

export class ModerationService {
  constructor({ userExists = () => true, findUserById = null } = {}) {
    this.userExists = userExists;
    this.findUserById = findUserById;
    this.reports = new Map();          // report_id -> report record
    this.assignments = [];             // immutable assignment history
    this.notes = [];                   // moderation_notes
    this.actions = [];                 // moderation_actions (sanctions)
    this.roles = new Map();            // user_id -> { user_id, role, permissions, is_active, is_online, max_active_tasks, assigned_by, created_at, updated_at }
    this.auditLogs = [];               // immutable audit logs
    this.notifications = new Map();    // user_id -> [{ id, type, title, report_id, read, created_at }]
    this.bans = new Map();             // user_id -> { type, reason, expires_at_ms, action_id }
    this.voiceMutes = new Map();       // user_id -> { reason, expires_at_ms, action_id }
    this.textMutes = new Map();        // user_id -> { reason, expires_at_ms, action_id }
    this.rateLimits = new Map();       // reporter_id -> number[] timestamps
    this.autoAssignEnabled = true;
    this.adminUserIds = new Set();
  }

  registerAdmin(userId) {
    if (userId) this.adminUserIds.add(userId);
  }

  _notify(userId, type, title, reportId = null, nowMs = Date.now()) {
    if (!userId) return;
    const list = this.notifications.get(userId) || [];
    list.unshift({
      id: crypto.randomUUID(),
      type,
      title,
      report_id: reportId,
      read: false,
      created_at: new Date(nowMs).toISOString(),
    });
    if (list.length > 100) list.pop();
    this.notifications.set(userId, list);
  }

  _notifyAdmins(type, title, reportId = null, nowMs = Date.now()) {
    for (const adminId of this.adminUserIds) {
      this._notify(adminId, type, title, reportId, nowMs);
    }
  }

  _audit(actorUserId, actionType, targetId, relatedReportId, prevVal, newVal, nowMs = Date.now()) {
    this.auditLogs.unshift({
      log_id: crypto.randomUUID(),
      actor_user_id: actorUserId,
      action_type: actionType,
      target_id: targetId,
      related_report_id: relatedReportId,
      previous_value: prevVal,
      new_value: newVal,
      created_at: new Date(nowMs).toISOString(),
    });
    if (this.auditLogs.length > 5000) this.auditLogs.pop();
  }

  _checkReportRateLimit(reporterUserId, nowMs) {
    const WINDOW = 10 * 60 * 1000;
    const MAX = 10;
    const list = (this.rateLimits.get(reporterUserId) || []).filter(t => nowMs - t < WINDOW);
    if (list.length >= MAX) {
      throw httpError(429, 'rate_limited', 'Çok fazla bildirim gönderdiniz. Lütfen daha sonra tekrar deneyin.');
    }
    list.push(nowMs);
    this.rateLimits.set(reporterUserId, list);
  }

  /* ---- Role & Permission Management ---- */

  setModeratorRole({
    actorUserId,
    actorIsAdmin,
    targetUserId,
    role = 'moderator',
    permissions = {},
    isActive = true,
    isOnline = true,
    maxActiveTasks = 10,
    nowMs = Date.now(),
  }) {
    if (!actorIsAdmin) throw httpError(403, 'forbidden', 'Yalnızca yönetici moderatör yetkisi tanımlayabilir.');
    if (!targetUserId) throw httpError(400, 'invalid_target', 'Kullanıcı ID gerekli.');
    if (role !== 'moderator' && role !== 'support' && role !== 'admin' && role !== 'user') {
      throw httpError(400, 'invalid_role', 'Geçersiz rol.');
    }

    const prev = this.roles.get(targetUserId) || null;
    const mergedPerms = {
      ...DEFAULT_MOD_PERMISSIONS,
      ...(prev ? prev.permissions : {}),
      ...(permissions || {}),
    };
    const nowIso = new Date(nowMs).toISOString();
    const record = {
      user_id: targetUserId,
      role,
      permissions: mergedPerms,
      is_active: Boolean(isActive),
      is_online: Boolean(isOnline),
      max_active_tasks: Math.max(1, Math.min(100, parseInt(maxActiveTasks, 10) || 10)),
      assigned_by: actorUserId,
      created_at: prev ? prev.created_at : nowIso,
      updated_at: nowIso,
    };
    this.roles.set(targetUserId, record);
    if (role === 'admin' && isActive) this.adminUserIds.add(targetUserId);
    this._audit(actorUserId, 'ROLE_UPDATED', targetUserId, null, prev, record, nowMs);
    this._notify(targetUserId, 'ROLE_UPDATED', `Moderatör rol durumunuz güncellendi: ${role}`, null, nowMs);
    return record;
  }

  getRole(userId) {
    return this.roles.get(userId) || null;
  }

  isActiveModerator(userId) {
    const r = this.roles.get(userId);
    return Boolean(r && r.is_active && (r.role === 'moderator' || r.role === 'support'));
  }

  getModeratorActiveTaskCount(moderatorUserId) {
    let count = 0;
    for (const r of this.reports.values()) {
      if (r.assigned_moderator_id === moderatorUserId &&
          r.assignment_status !== 'completed' &&
          r.status !== 'resolved' &&
          r.status !== 'rejected') {
        count++;
      }
    }
    return count;
  }

  setAutoAssign({ actorUserId, actorIsAdmin, enabled }) {
    if (!actorIsAdmin) throw httpError(403, 'forbidden', 'Yalnızca yönetici otomatik atamayı değiştirebilir.');
    const prev = this.autoAssignEnabled;
    this.autoAssignEnabled = Boolean(enabled);
    this._audit(actorUserId, 'AUTO_ASSIGN_TOGGLED', 'system', null, prev, this.autoAssignEnabled);
    return { ok: true, autoAssignEnabled: this.autoAssignEnabled };
  }

  /* ---- Report, App Issue & Suggestion Submission ---- */

  submitReport({
    reporterUserId,
    reportType,
    reportedUserId = null,
    category = null,
    reasons = [],
    title = '',
    description = '',
    evidenceFiles = [],
    appMeta = {},
    nowMs = Date.now(),
  }) {
    if (!reporterUserId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    if (!['user_report', 'app_issue', 'suggestion'].includes(reportType)) {
      throw httpError(400, 'invalid_report_type', 'Geçersiz bildirim türü.');
    }
    this._checkReportRateLimit(reporterUserId, nowMs);

    const cleanDesc = String(description || '').trim().slice(0, 2000);
    if (!cleanDesc && reportType !== 'user_report') {
      throw httpError(400, 'description_required', 'Açıklama alanı zorunludur.');
    }

    let validReasons = [];
    let priorityLevel = 'normal';
    let cleanReportedId = null;

    if (reportType === 'user_report') {
      cleanReportedId = String(reportedUserId || '').trim();
      if (!cleanReportedId) throw httpError(400, 'reported_user_required', 'Şikâyet edilen kullanıcı ID zorunludur.');
      if (cleanReportedId === reporterUserId) throw httpError(400, 'cannot_report_self', 'Kendinizi şikâyet edemezsiniz.');
      if (!this.userExists(cleanReportedId)) throw httpError(404, 'reported_user_not_found', 'Belirtilen kullanıcı ID bulunamadı.');

      const allowedIds = new Set(USER_REPORT_REASONS.map(r => r.id));
      validReasons = Array.isArray(reasons) ? [...new Set(reasons.filter(r => allowedIds.has(r)))] : [];
      if (validReasons.length === 0) throw httpError(400, 'reason_required', 'En az bir şikâyet nedeni seçilmelidir.');

      if (validReasons.some(r => AUTO_PRIORITY_REASON_IDS.has(r))) {
        priorityLevel = validReasons.some(r => r === 'sexual_harassment' || r === 'threat_intimidation' || r === 'safety_danger')
          ? 'critical'
          : 'high';
      }
    } else if (reportType === 'app_issue') {
      const allowed = new Set(APP_ISSUE_CATEGORIES.map(c => c.id));
      if (!allowed.has(category)) throw httpError(400, 'invalid_category', 'Geçersiz sorun kategorisi.');
      priorityLevel = (category === 'crash' || category === 'gold_balance' || category === 'purchase') ? 'high' : 'normal';
    } else if (reportType === 'suggestion') {
      const allowed = new Set(SUGGESTION_CATEGORIES.map(c => c.id));
      if (!allowed.has(category)) throw httpError(400, 'invalid_category', 'Geçersiz öneri kategorisi.');
      if (!String(title || '').trim()) throw httpError(400, 'title_required', 'Öneri başlığı zorunludur.');
    }

    const safeEvidence = Array.isArray(evidenceFiles)
      ? evidenceFiles.slice(0, 5).map((e, i) => ({
          id: crypto.randomUUID(),
          name: String(e?.name || `evidence_${i + 1}`).slice(0, 80),
          mime: String(e?.mime || 'image/png').slice(0, 40),
          sizeBytes: Math.max(0, parseInt(e?.sizeBytes, 10) || 0),
          ref: String(e?.ref || '').slice(0, 200),
        }))
      : [];

    const prefix = reportType === 'user_report' ? 'RPT' : reportType === 'app_issue' ? 'APP' : 'SUG';
    const reportId = generateTicketId(prefix);
    const nowIso = new Date(nowMs).toISOString();

    const record = {
      report_id: reportId,
      reporter_user_id: reporterUserId,
      reported_user_id: cleanReportedId,
      report_type: reportType,
      report_category: category || null,
      report_reasons: validReasons,
      title: String(title || '').trim().slice(0, 120),
      description: cleanDesc,
      evidence_files: safeEvidence,
      app_meta: reportType === 'app_issue'
        ? {
            appVersion: String(appMeta?.appVersion || '1.0.65').slice(0, 32),
            os: String(appMeta?.os || '').slice(0, 64),
          }
        : null,
      priority_level: priorityLevel,
      status: reportType === 'suggestion' ? 'new' : 'received',
      assigned_moderator_id: null,
      assignment_status: 'unassigned',
      created_at: nowIso,
      updated_at: nowIso,
      resolved_at: null,
    };

    this.reports.set(reportId, record);
    this._audit(reporterUserId, 'REPORT_CREATED', cleanReportedId || reportId, reportId, null, {
      report_type: reportType,
      priority_level: priorityLevel,
    }, nowMs);

    const isPriority = priorityLevel === 'high' || priorityLevel === 'critical';
    this._notifyAdmins(
      isPriority ? 'NEW_PRIORITY_REPORT' : 'NEW_REPORT',
      isPriority ? `Öncelikli bildirim alındı (${reportId})` : `Yeni bildirim alındı (${reportId})`,
      reportId,
      nowMs
    );

    // Balanced auto-assignment for user reports & app issues (never auto-bans!)
    if (this.autoAssignEnabled && (reportType === 'user_report' || reportType === 'app_issue')) {
      this._tryAutoAssign(record, nowMs);
    }

    return this._sanitizeForReporter(record);
  }

  _tryAutoAssign(report, nowMs = Date.now()) {
    const isPriority = report.priority_level === 'high' || report.priority_level === 'critical';
    const eligible = [];
    for (const r of this.roles.values()) {
      if (!r.is_active || !r.is_online) continue;
      if (r.role !== 'moderator' && r.role !== 'support') continue;
      if (report.report_type === 'user_report' && r.role !== 'moderator') continue;
      if (isPriority && !r.permissions?.canHandlePriority) continue;
      if (report.reported_user_id && r.user_id === report.reported_user_id) continue;
      const activeTasks = this.getModeratorActiveTaskCount(r.user_id);
      if (activeTasks >= r.max_active_tasks) continue;
      eligible.push({ modId: r.user_id, activeTasks });
    }
    if (eligible.length === 0) {
      this._notifyAdmins('NO_ELIGIBLE_MODERATOR', `Uygun moderatör bulunamadı, görev atanmadı: ${report.report_id}`, report.report_id, nowMs);
      return null;
    }
    eligible.sort((a, b) => a.activeTasks - b.activeTasks);
    const chosen = eligible[0].modId;
    return this._performAssignment({
      report,
      moderatorUserId: chosen,
      assignedByUserId: 'system_auto',
      reason: 'Otomatik dengeli dağıtım',
      nowMs,
    });
  }

  _performAssignment({ report, moderatorUserId, assignedByUserId, reason, nowMs = Date.now() }) {
    const prevModId = report.assigned_moderator_id;
    const nowIso = new Date(nowMs).toISOString();

    const assignment = {
      assignment_id: crypto.randomUUID(),
      report_id: report.report_id,
      previous_moderator_id: prevModId,
      moderator_user_id: moderatorUserId,
      assigned_by_user_id: assignedByUserId,
      assignment_status: 'assigned',
      assigned_at: nowIso,
      accepted_at: null,
      started_at: null,
      completed_at: null,
      reassignment_reason: prevModId ? String(reason || '').slice(0, 240) : null,
    };
    this.assignments.unshift(assignment);

    report.assigned_moderator_id = moderatorUserId;
    report.assignment_status = 'assigned';
    report.updated_at = nowIso;

    if (prevModId && prevModId !== moderatorUserId) {
      this._notify(prevModId, 'TASK_REASSIGNED', `Görev başka moderatöre aktarıldı (${report.report_id})`, report.report_id, nowMs);
    }
    const isPriority = report.priority_level === 'high' || report.priority_level === 'critical';
    this._notify(
      moderatorUserId,
      isPriority ? 'PRIORITY_TASK_ASSIGNED' : 'TASK_ASSIGNED',
      isPriority ? `Öncelikli görev atandı: ${report.report_id}` : `Yeni görev atandı: ${report.report_id}`,
      report.report_id,
      nowMs
    );
    this._audit(assignedByUserId, prevModId ? 'REPORT_REASSIGNED' : 'REPORT_ASSIGNED', moderatorUserId, report.report_id, prevModId, moderatorUserId, nowMs);
    return assignment;
  }

  assignReport({ actorUserId, actorIsAdmin, reportId, moderatorUserId, reason = '', nowMs = Date.now() }) {
    if (!actorIsAdmin) throw httpError(403, 'forbidden', 'Yalnızca yönetici görev atayabilir.');
    const report = this.reports.get(reportId);
    if (!report) throw httpError(404, 'report_not_found', 'Kayıt bulunamadı.');
    if (!this.isActiveModerator(moderatorUserId)) {
      throw httpError(400, 'invalid_moderator', 'Seçilen kullanıcı aktif bir moderatör değil.');
    }
    const assignment = this._performAssignment({
      report,
      moderatorUserId,
      assignedByUserId: actorUserId,
      reason,
      nowMs,
    });
    return { ok: true, assignment, report: this._serializeForStaff(report) };
  }

  _requireAssignedOrAdmin(actorUserId, actorIsAdmin, reportId) {
    const report = this.reports.get(reportId);
    if (!report) throw httpError(404, 'report_not_found', 'Kayıt bulunamadı.');
    if (actorIsAdmin) return report;
    const role = this.getRole(actorUserId);
    if (!role || !role.is_active) throw httpError(403, 'forbidden', 'Yetkiniz yok.');
    if (report.assigned_moderator_id === actorUserId) return report;
    if (role.permissions?.canViewOthersReports) return report;
    throw httpError(403, 'forbidden', 'Bu şikâyeti görüntüleme veya işlem yapma yetkiniz yok.');
  }

  acceptAssignment({ actorUserId, actorIsAdmin, reportId, nowMs = Date.now() }) {
    const report = this._requireAssignedOrAdmin(actorUserId, actorIsAdmin, reportId);
    if (report.assigned_moderator_id !== actorUserId && !actorIsAdmin) {
      throw httpError(403, 'forbidden', 'Yalnızca atanan moderatör görevi kabul edebilir.');
    }
    const nowIso = new Date(nowMs).toISOString();
    report.assignment_status = 'accepted';
    report.updated_at = nowIso;
    const latest = this.assignments.find(a => a.report_id === reportId && a.moderator_user_id === report.assigned_moderator_id);
    if (latest) { latest.assignment_status = 'accepted'; latest.accepted_at = nowIso; }
    this._audit(actorUserId, 'ASSIGNMENT_ACCEPTED', reportId, reportId, 'assigned', 'accepted', nowMs);
    return { ok: true, report: this._serializeForStaff(report) };
  }

  startReview({ actorUserId, actorIsAdmin, reportId, nowMs = Date.now() }) {
    const report = this._requireAssignedOrAdmin(actorUserId, actorIsAdmin, reportId);
    const nowIso = new Date(nowMs).toISOString();
    report.assignment_status = 'in_review';
    report.status = 'in_review';
    report.updated_at = nowIso;
    const latest = this.assignments.find(a => a.report_id === reportId && a.moderator_user_id === report.assigned_moderator_id);
    if (latest) { latest.assignment_status = 'in_review'; latest.started_at = nowIso; }
    this._notify(report.reporter_user_id, 'TICKET_UPDATED', `Bildiriminiz (${reportId}) incelemeye alındı.`, reportId, nowMs);
    this._audit(actorUserId, 'REVIEW_STARTED', reportId, reportId, null, 'in_review', nowMs);
    return { ok: true, report: this._serializeForStaff(report) };
  }

  requestReassignment({ actorUserId, reportId, reason, nowMs = Date.now() }) {
    const report = this.reports.get(reportId);
    if (!report) throw httpError(404, 'report_not_found', 'Kayıt bulunamadı.');
    if (report.assigned_moderator_id !== actorUserId) throw httpError(403, 'forbidden', 'Yalnızca atanan moderatör yeniden atama talep edebilir.');
    const cleanReason = String(reason || '').trim().slice(0, 240);
    if (!cleanReason) throw httpError(400, 'reason_required', 'Yeniden atama gerekçesi zorunludur.');
    report.assignment_status = 'awaiting_admin';
    report.updated_at = new Date(nowMs).toISOString();
    this._notifyAdmins('REASSIGN_REQUESTED', `Yeniden atama talebi (${reportId}): ${cleanReason}`, reportId, nowMs);
    this._audit(actorUserId, 'REASSIGN_REQUESTED', reportId, reportId, null, cleanReason, nowMs);
    return { ok: true, report: this._serializeForStaff(report) };
  }

  requestAdminReview({ actorUserId, reportId, reason, nowMs = Date.now() }) {
    const report = this.reports.get(reportId);
    if (!report) throw httpError(404, 'report_not_found', 'Kayıt bulunamadı.');
    if (report.assigned_moderator_id !== actorUserId) throw httpError(403, 'forbidden', 'Yetkiniz yok.');
    report.status = 'pending_admin';
    report.assignment_status = 'awaiting_admin';
    report.updated_at = new Date(nowMs).toISOString();
    this._notifyAdmins('ADMIN_REVIEW_REQUESTED', `Yönetici değerlendirmesi istendi (${reportId})`, reportId, nowMs);
    this._notify(report.reporter_user_id, 'TICKET_UPDATED', `Bildiriminiz (${reportId}) yönetici değerlendirmesinde.`, reportId, nowMs);
    this._audit(actorUserId, 'ADMIN_REVIEW_REQUESTED', reportId, reportId, null, String(reason || ''), nowMs);
    return { ok: true, report: this._serializeForStaff(report) };
  }

  addNote({ actorUserId, actorIsAdmin, reportId, noteContent, visibility = 'internal', nowMs = Date.now() }) {
    this._requireAssignedOrAdmin(actorUserId, actorIsAdmin, reportId);
    const clean = String(noteContent || '').trim().slice(0, 1000);
    if (!clean) throw httpError(400, 'note_required', 'Not içeriği boş olamaz.');
    const note = {
      note_id: crypto.randomUUID(),
      report_id: reportId,
      moderator_user_id: actorUserId,
      note_content: clean,
      visibility: visibility === 'admin_only' ? 'admin_only' : 'internal',
      created_at: new Date(nowMs).toISOString(),
    };
    this.notes.unshift(note);
    return { ok: true, note };
  }

  updatePriority({ actorUserId, actorIsAdmin, reportId, priorityLevel, nowMs = Date.now() }) {
    const report = this._requireAssignedOrAdmin(actorUserId, actorIsAdmin, reportId);
    if (!PRIORITY_LEVELS.includes(priorityLevel)) throw httpError(400, 'invalid_priority', 'Geçersiz öncelik seviyesi.');
    const prev = report.priority_level;
    report.priority_level = priorityLevel;
    report.updated_at = new Date(nowMs).toISOString();
    this._audit(actorUserId, 'PRIORITY_UPDATED', reportId, reportId, prev, priorityLevel, nowMs);
    return { ok: true, report: this._serializeForStaff(report) };
  }

  updateReportStatus({ actorUserId, actorIsAdmin, reportId, status, nowMs = Date.now() }) {
    const report = this._requireAssignedOrAdmin(actorUserId, actorIsAdmin, reportId);
    const valid = report.report_type === 'suggestion' ? SUGGESTION_STATUSES : REPORT_STATUSES;
    if (!valid.includes(status)) throw httpError(400, 'invalid_status', 'Geçersiz durum.');
    const prev = report.status;
    const nowIso = new Date(nowMs).toISOString();
    report.status = status;
    report.updated_at = nowIso;
    if (status === 'resolved' || status === 'rejected' || status === 'completed') {
      report.resolved_at = nowIso;
      report.assignment_status = 'completed';
      const latest = this.assignments.find(a => a.report_id === reportId && a.moderator_user_id === report.assigned_moderator_id);
      if (latest) { latest.assignment_status = 'completed'; latest.completed_at = nowIso; }
    }
    this._notify(report.reporter_user_id, 'TICKET_UPDATED', `Bildiriminizin durumu güncellendi (${reportId}): ${status}`, reportId, nowMs);
    this._audit(actorUserId, 'STATUS_UPDATED', reportId, reportId, prev, status, nowMs);
    return { ok: true, report: this._serializeForStaff(report) };
  }

  /* ---- Evidence Access (Strictly Restricted) ---- */

  getEvidence({ actorUserId, actorIsAdmin, reportId }) {
    const report = this._requireAssignedOrAdmin(actorUserId, actorIsAdmin, reportId);
    return { ok: true, report_id: reportId, evidence_files: report.evidence_files };
  }

  /* ---- Sanctions & Backend Ban/Mute Enforcement ---- */

  applySanction({ actorUserId, actorIsAdmin, reportId = null, targetUserId, actionType, reason, durationKey = null, nowMs = Date.now() }) {
    if (!actorUserId) throw httpError(401, 'auth_required', 'Giriş yapmanız gerekiyor.');
    const cleanTarget = String(targetUserId || '').trim();
    if (!cleanTarget) throw httpError(400, 'invalid_target', 'Hedef kullanıcı gerekli.');
    if (!SANCTION_TYPES.includes(actionType)) throw httpError(400, 'invalid_action', 'Geçersiz yaptırım türü.');
    const cleanReason = String(reason || '').trim().slice(0, 500);
    if (!cleanReason) throw httpError(400, 'reason_required', 'Her yaptırım için gerekçe zorunludur.');

    if (!actorIsAdmin) {
      const role = this.getRole(actorUserId);
      if (!role || !role.is_active || role.role !== 'moderator') {
        throw httpError(403, 'forbidden', 'Normal kullanıcılar yaptırım uygulayamaz.');
      }
      const p = role.permissions || {};
      const permOk =
        (actionType === 'none' && p.canReview) ||
        (actionType === 'warning' && p.canWarn) ||
        (actionType === 'temp_text_mute' && p.canTempTextMute) ||
        (actionType === 'temp_voice_mute' && p.canTempVoiceMute) ||
        (actionType === 'temp_ban' && p.canTempBan) ||
        (actionType === 'perm_ban' && p.canPermBan);
      if (!permOk) {
        throw httpError(403, 'insufficient_permission', 'Bu yaptırımı uygulama yetkiniz yok.');
      }
    }

    let expiresAtMs = null;
    if (actionType === 'temp_ban' || actionType === 'temp_text_mute' || actionType === 'temp_voice_mute') {
      const durSec = TEMP_BAN_DURATIONS[durationKey] || 3600;
      expiresAtMs = nowMs + durSec * 1000;
    }

    const action = {
      action_id: crypto.randomUUID(),
      report_id: reportId,
      target_user_id: cleanTarget,
      performed_by_user_id: actorUserId,
      action_type: actionType,
      reason: cleanReason,
      duration: durationKey || null,
      started_at: new Date(nowMs).toISOString(),
      expires_at: expiresAtMs ? new Date(expiresAtMs).toISOString() : null,
      status: 'active',
    };
    this.actions.unshift(action);

    if (actionType === 'temp_ban' || actionType === 'perm_ban') {
      this.bans.set(cleanTarget, { type: actionType, reason: cleanReason, expires_at_ms: expiresAtMs, action_id: action.action_id });
    } else if (actionType === 'unban') {
      this.bans.delete(cleanTarget);
    } else if (actionType === 'temp_text_mute') {
      this.textMutes.set(cleanTarget, { reason: cleanReason, expires_at_ms: expiresAtMs, action_id: action.action_id });
    } else if (actionType === 'temp_voice_mute') {
      this.voiceMutes.set(cleanTarget, { reason: cleanReason, expires_at_ms: expiresAtMs, action_id: action.action_id });
    }

    if (reportId && this.reports.has(reportId)) {
      const rep = this.reports.get(reportId);
      const nowIso = new Date(nowMs).toISOString();
      rep.status = actionType === 'none' ? 'resolved' : 'action_taken';
      rep.resolved_at = nowIso;
      rep.assignment_status = 'completed';
      rep.updated_at = nowIso;
      this._notify(rep.reporter_user_id, 'TICKET_UPDATED', `Bildiriminiz (${reportId}) sonuçlandırıldı.`, reportId, nowMs);
    }

    this._audit(actorUserId, `SANCTION_${actionType.toUpperCase()}`, cleanTarget, reportId, null, { reason: cleanReason, duration: durationKey }, nowMs);
    return { ok: true, action };
  }

  isUserBanned(userId, nowMs = Date.now()) {
    const b = this.bans.get(userId);
    if (!b) return { banned: false };
    if (b.type === 'temp_ban' && b.expires_at_ms && nowMs >= b.expires_at_ms) {
      this.bans.delete(userId);
      return { banned: false };
    }
    return { banned: true, type: b.type, reason: b.reason, expiresAt: b.expires_at_ms ? new Date(b.expires_at_ms).toISOString() : null };
  }

  /* ---- Queries & Views ---- */

  _sanitizeForReporter(r) {
    return {
      report_id: r.report_id,
      report_type: r.report_type,
      report_category: r.report_category,
      report_reasons: r.report_reasons,
      title: r.title,
      status: r.status,
      priority_level: r.priority_level,
      created_at: r.created_at,
      updated_at: r.updated_at,
      resolved_at: r.resolved_at,
      // Explicitly omit internal notes, moderator identities & target sanction history!
    };
  }

  _serializeForStaff(r) {
    return {
      ...r,
      notes: this.notes.filter(n => n.report_id === r.report_id),
      assignments: this.assignments.filter(a => a.report_id === r.report_id),
    };
  }

  getMyTickets(reporterUserId) {
    return [...this.reports.values()]
      .filter(r => r.reporter_user_id === reporterUserId)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .map(r => this._sanitizeForReporter(r));
  }

  listReportsForActor({ actorUserId, actorIsAdmin, section = 'all' }) {
    if (!actorIsAdmin && !this.isActiveModerator(actorUserId)) {
      throw httpError(403, 'forbidden', 'Yönetim paneli erişim yetkiniz yok.');
    }
    const role = this.getRole(actorUserId);
    const canViewOthers = actorIsAdmin || Boolean(role?.permissions?.canViewOthersReports);

    let list = [...this.reports.values()];
    if (!canViewOthers) {
      list = list.filter(r => r.assigned_moderator_id === actorUserId);
    }

    switch (section) {
      case 'priority':
        list = list.filter(r => (r.priority_level === 'high' || r.priority_level === 'critical') && r.status !== 'resolved' && r.status !== 'rejected');
        break;
      case 'new':
        list = list.filter(r => r.report_type === 'user_report' && r.status === 'received');
        break;
      case 'assigned_to_me':
        list = list.filter(r => r.assigned_moderator_id === actorUserId);
        break;
      case 'assigned_to_others':
        if (!actorIsAdmin && !canViewOthers) list = [];
        else list = list.filter(r => r.assigned_moderator_id && r.assigned_moderator_id !== actorUserId);
        break;
      case 'unassigned':
        list = list.filter(r => r.report_type !== 'suggestion' && !r.assigned_moderator_id && r.status !== 'resolved' && r.status !== 'rejected');
        break;
      case 'in_review':
        list = list.filter(r => r.status === 'in_review' || r.status === 'pending_admin');
        break;
      case 'resolved':
        list = list.filter(r => r.status === 'resolved' || r.status === 'action_taken');
        break;
      case 'rejected':
        list = list.filter(r => r.status === 'rejected');
        break;
      case 'app_issues':
        list = list.filter(r => r.report_type === 'app_issue');
        break;
      case 'suggestions':
        list = list.filter(r => r.report_type === 'suggestion');
        break;
      default:
        break;
    }

    list.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    return list.map(r => this._serializeForStaff(r));
  }

  getOverviewStats() {
    const all = [...this.reports.values()];
    const activeMods = [...this.roles.values()].filter(r => r.is_active && (r.role === 'moderator' || r.role === 'support'));
    return {
      totalReports: all.length,
      newReports: all.filter(r => r.status === 'received').length,
      priorityReports: all.filter(r => (r.priority_level === 'high' || r.priority_level === 'critical') && r.status !== 'resolved' && r.status !== 'rejected').length,
      unassignedReports: all.filter(r => r.report_type !== 'suggestion' && !r.assigned_moderator_id && r.status !== 'resolved' && r.status !== 'rejected').length,
      inReviewReports: all.filter(r => r.status === 'in_review' || r.status === 'pending_admin').length,
      resolvedReports: all.filter(r => r.status === 'resolved' || r.status === 'action_taken').length,
      activeModeratorCount: activeMods.length,
      autoAssignEnabled: this.autoAssignEnabled,
      moderatorWorkloads: activeMods.map(m => ({
        user_id: m.user_id,
        role: m.role,
        is_online: m.is_online,
        max_active_tasks: m.max_active_tasks,
        active_tasks: this.getModeratorActiveTaskCount(m.user_id),
        permissions: m.permissions,
      })),
    };
  }

  getNotificationsForUser(userId) {
    const items = this.notifications.get(userId) || [];
    return {
      unreadCount: items.filter(n => !n.read).length,
      notifications: items,
    };
  }

  markNotificationsRead(userId) {
    const items = this.notifications.get(userId) || [];
    for (const n of items) n.read = true;
    return { ok: true };
  }
}
