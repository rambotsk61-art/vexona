/* LOBIYOGO — Report, Moderation, Assignment & Admin Management System (Frontend) */

window.MOD_USER_REASONS = [
  { id: 'profanity', label: 'Küfür ve ağır argo', priority: false },
  { id: 'insult', label: 'Hakaret ve aşağılama', priority: false },
  { id: 'threat_intimidation', label: 'Tehdit ve korkutma', priority: true },
  { id: 'sexual_harassment', label: 'Cinsel taciz', priority: true },
  { id: 'obscene_content', label: 'Müstehcen içerik', priority: true },
  { id: 'inappropriate_avatar', label: 'Uygunsuz profil fotoğrafı', priority: false },
  { id: 'fraud', label: 'Dolandırıcılık', priority: true },
  { id: 'spam', label: 'Spam ve rahatsız etme', priority: false },
  { id: 'hate_speech', label: 'Irkçı veya ayrımcı söylem', priority: false },
  { id: 'impersonation', label: 'Sahte hesap veya kimliğe bürünme', priority: false },
  { id: 'copyright_ip', label: 'Telif veya marka hakkı ihlali', priority: true },
  { id: 'other', label: 'Diğer', priority: false },
];

window.MOD_APP_ISSUES = [
  { id: 'freeze', label: 'Uygulama donuyor' },
  { id: 'crash', label: 'Uygulama çöküyor' },
  { id: 'chat_broken', label: 'Sohbet çalışmıyor' },
  { id: 'room_create', label: 'Oda oluşturma sorunu' },
  { id: 'room_join', label: 'Odaya katılma sorunu' },
  { id: 'gold_balance', label: 'Altın bakiyesi sorunu' },
  { id: 'purchase', label: 'Satın alma sorunu' },
  { id: 'profile', label: 'Profil sorunu' },
  { id: 'ui_bug', label: 'Tasarım hatası' },
  { id: 'navigation', label: 'Geri tuşu ve navigasyon sorunu' },
  { id: 'notifications', label: 'Bildirim sorunu' },
  { id: 'other', label: 'Diğer' },
];

window.MOD_SUGGESTIONS = [
  { id: 'new_game_cat', label: 'Yeni oyun kategorisi' },
  { id: 'chat_features', label: 'Sohbet özellikleri' },
  { id: 'room_features', label: 'Oda özellikleri' },
  { id: 'new_backgrounds', label: 'Yeni arka planlar' },
  { id: 'profile_features', label: 'Profil özellikleri' },
  { id: 'events', label: 'Etkinlikler' },
  { id: 'ranking', label: 'Sıralama sistemi' },
  { id: 'new_games', label: 'Yeni oyunlar' },
  { id: 'design', label: 'Tasarım' },
  { id: 'other', label: 'Diğer' },
];

window.MOD_ADMIN_SECTIONS = [
  { id: 'overview', label: 'Genel Bakış' },
  { id: 'priority', label: 'Öncelikli' },
  { id: 'new', label: 'Yeni' },
  { id: 'assigned_to_me', label: 'Bana Atananlar' },
  { id: 'assigned_to_others', label: 'Diğer Moderatörler' },
  { id: 'unassigned', label: 'Atanmamış' },
  { id: 'in_review', label: 'İncelenen' },
  { id: 'resolved', label: 'Sonuçlandırılan' },
  { id: 'rejected', label: 'Reddedilen' },
  { id: 'app_issues', label: 'Uygulama Sorunları' },
  { id: 'suggestions', label: 'Öneriler' },
  { id: 'moderators', label: 'Moderatörler' },
  { id: 'history', label: 'Geçmiş' },
];

window.ensureModState = function() {
  if (!window.state) return;
  if (!Array.isArray(window.state.modReports)) window.state.modReports = [];
  if (!Array.isArray(window.state.modAssignments)) window.state.modAssignments = [];
  if (!Array.isArray(window.state.modActions)) window.state.modActions = [];
  if (!Array.isArray(window.state.modAuditLogs)) window.state.modAuditLogs = [];
  if (typeof window.state.modAutoAssign !== 'boolean') window.state.modAutoAssign = true;
  if (!Array.isArray(window.state.modRoles)) {
    window.state.modRoles = [
      { userId: 'u_selin', name: 'SelinEcho', role: 'moderator', isOnline: true, isActive: true, maxTasks: 10, canPriority: true, canTempBan: false, canPermBan: false },
      { userId: 'u_emir', name: 'EmirPulse', role: 'moderator', isOnline: true, isActive: true, maxTasks: 10, canPriority: false, canTempBan: false, canPermBan: false },
    ];
  }
};

function genTicket(prefix) {
  const alpha = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const buf = new Uint8Array(6);
  window.crypto.getRandomValues(buf);
  let s = '';
  for (let i = 0; i < 6; i++) s += alpha[buf[i] % alpha.length];
  return `${prefix}-${s}`;
}

window.submitUserReport = function() {
  window.ensureModState();
  const me = window.getMe();
  const rawId = (document.getElementById('rep-user-id')?.value || '').trim().toUpperCase();
  if (!rawId) { window.showToast('⚠️ Şikâyet edilen kullanıcı ID zorunludur.'); return; }
  const target = (window.state.users || []).find(u => (u.profileId || '').toUpperCase() === rawId || u.id.toUpperCase() === rawId);
  if (!target) { window.showToast('❌ Belirtilen kullanıcı ID bulunamadı.'); return; }
  if (target.id === me.id) { window.showToast('⚠️ Kendinizi şikâyet edemezsiniz.'); return; }

  const reasons = [...document.querySelectorAll('input[name="rep-reason"]:checked')].map(el => el.value);
  if (!reasons.length) { window.showToast('⚠️ En az bir şikâyet nedeni seçin.'); return; }

  const desc = (document.getElementById('rep-desc')?.value || '').trim();
  const evName = (document.getElementById('rep-evidence')?.files?.[0]?.name) || '';
  const isPrio = reasons.some(rid => window.MOD_USER_REASONS.find(r => r.id === rid)?.priority);
  const ticketId = genTicket('RPT');
  const nowIso = new Date().toISOString();

  const rep = {
    report_id: ticketId,
    reporter_user_id: me.id,
    reported_user_id: target.id,
    reported_profile_id: target.profileId || target.id,
    reported_name: target.name,
    report_type: 'user_report',
    report_reasons: reasons,
    description: desc,
    evidence_files: evName ? [{ name: evName }] : [],
    priority_level: isPrio ? 'critical' : 'normal',
    status: 'received',
    assigned_moderator_id: null,
    assignment_status: 'unassigned',
    created_at: nowIso,
  };

  if (window.state.modAutoAssign) {
    const elig = window.state.modRoles
      .filter(m => m.isActive && m.isOnline && (!isPrio || m.canPriority) && m.userId !== target.id)
      .map(m => ({ m, load: window.state.modReports.filter(r => r.assigned_moderator_id === m.userId && r.status !== 'resolved' && r.status !== 'rejected').length }))
      .filter(x => x.load < x.m.maxTasks)
      .sort((a, b) => a.load - b.load);
    if (elig.length) {
      rep.assigned_moderator_id = elig[0].m.userId;
      rep.assignment_status = 'assigned';
      window.state.modAssignments.unshift({ id: 'as_' + Date.now(), report_id: ticketId, prev: null, next: elig[0].m.userId, by: 'Otomatik Dağıtım', at: nowIso });
    }
  }

  window.state.modReports.unshift(rep);
  window.saveVexonaState();
  window.showToast(`✅ Şikâyetiniz yönetime iletildi. Takip No: ${ticketId}`);
  window.openModal('my_tickets');
};

window.submitAppIssue = function() {
  window.ensureModState();
  const me = window.getMe();
  const category = document.getElementById('app-issue-cat')?.value || 'other';
  const description = (document.getElementById('app-issue-desc')?.value || '').trim();
  if (!description) { window.showToast('⚠️ Lütfen sorunu kısaca açıklayın.'); return; }
  const ticketId = genTicket('APP');
  window.state.modReports.unshift({
    report_id: ticketId,
    reporter_user_id: me.id,
    report_type: 'app_issue',
    report_category: category,
    description,
    app_meta: { version: '1.0.66', ua: navigator.userAgent.slice(0, 64) },
    priority_level: (category === 'crash' || category === 'gold_balance' || category === 'purchase') ? 'high' : 'normal',
    status: 'received',
    assigned_moderator_id: null,
    assignment_status: 'unassigned',
    created_at: new Date().toISOString(),
  });
  window.saveVexonaState();
  window.showToast(`✅ Teknik bildirim alındı. Takip No: ${ticketId}`);
  window.openModal('my_tickets');
};

window.submitSuggestion = function() {
  window.ensureModState();
  const me = window.getMe();
  const category = document.getElementById('sug-cat')?.value || 'other';
  const title = (document.getElementById('sug-title')?.value || '').trim();
  const description = (document.getElementById('sug-desc')?.value || '').trim();
  if (!title || !description) { window.showToast('⚠️ Başlık ve detay zorunludur.'); return; }
  const ticketId = genTicket('SUG');
  window.state.modReports.unshift({
    report_id: ticketId,
    reporter_user_id: me.id,
    report_type: 'suggestion',
    report_category: category,
    title,
    description,
    priority_level: 'normal',
    status: 'new',
    assigned_moderator_id: null,
    assignment_status: 'unassigned',
    created_at: new Date().toISOString(),
  });
  window.saveVexonaState();
  window.showToast(`💡 Öneriniz kaydedildi. Takip No: ${ticketId}`);
  window.openModal('my_tickets');
};

window.setModSection = sec => { window.ui.modSection = sec; window.renderOverlays(); };

window.toggleModAutoAssign = () => {
  window.ensureModState();
  window.state.modAutoAssign = !window.state.modAutoAssign;
  window.saveVexonaState();
  window.renderOverlays();
  window.showToast(window.state.modAutoAssign ? '✅ Otomatik atama açıldı' : '⏸ Otomatik atama durduruldu');
};

window.modAssignReportUI = (reportId, selectId) => {
  window.ensureModState();
  const modId = document.getElementById(selectId)?.value;
  const rep = window.state.modReports.find(r => r.report_id === reportId);
  if (!rep || !modId) return;
  const prev = rep.assigned_moderator_id;
  rep.assigned_moderator_id = modId;
  rep.assignment_status = 'assigned';
  window.state.modAssignments.unshift({ id: 'as_' + Date.now(), report_id: reportId, prev, next: modId, by: 'Yönetici', at: new Date().toISOString() });
  window.saveVexonaState();
  window.renderOverlays();
  window.showToast(`📌 ${reportId} görevi atandı`);
};

window.modSetStatusUI = (reportId, status) => {
  window.ensureModState();
  const rep = window.state.modReports.find(r => r.report_id === reportId);
  if (!rep) return;
  rep.status = status;
  if (status === 'resolved' || status === 'rejected') rep.assignment_status = 'completed';
  window.state.modAuditLogs.unshift({ at: new Date().toISOString(), text: `${reportId} durumu → ${status}` });
  window.saveVexonaState();
  window.renderOverlays();
  window.showToast(`Durum güncellendi: ${status}`);
};

window.renderReportModalBody = function(type) {
  window.ensureModState();
  if (type === 'report_menu') {
    return `
      <div class="sheet-header"><div class="sheet-title">⚠️ Sorun Bildir</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <p style="font-size:12px;color:var(--text-secondary);">Şikâyet ve öneriler yalnızca yönetim ekibi tarafından incelenir. Şikâyetler otomatik ban oluşturmaz.</p>
      <div style="display:flex;flex-direction:column;gap:9px;">
        <button class="list-card" style="cursor:pointer;text-align:left;" onclick="window.openModal('report_user')"><div><div class="list-card-title">👤 Kullanıcı Şikâyeti</div><div class="list-card-sub">ID doğrulamalı şikâyet ve kanıt gönderimi</div></div><span>→</span></button>
        <button class="list-card" style="cursor:pointer;text-align:left;" onclick="window.openModal('report_app')"><div><div class="list-card-title">🛠️ Uygulama Hakkında Şikâyet</div><div class="list-card-sub">Donma, çökme, ses, oda veya bakiye sorunu</div></div><span>→</span></button>
        <button class="list-card" style="cursor:pointer;text-align:left;" onclick="window.openModal('report_suggestion')"><div><div class="list-card-title">💡 Geliştirme Önerisi</div><div class="list-card-sub">Yeni oyun, özellik, tasarım ve etkinlik fikri</div></div><span>→</span></button>
        <button class="btn-secondary" style="padding:10px;width:100%;" onclick="window.openModal('my_tickets')">📋 Taleplerim & Takip</button>
      </div>`;
  }
  if (type === 'report_user') {
    return `
      <div class="sheet-header"><div class="sheet-title">👤 Kullanıcı Şikâyeti</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div class="field"><label>Şikâyet Edilen Kullanıcı ID (Zorunlu)</label><input id="rep-user-id" type="text" placeholder="Örn: VX-100102" style="text-transform:uppercase;" /></div>
      <div class="field"><label>Şikâyet Nedenleri (Birden fazla seçilebilir)</label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;max-height:170px;overflow-y:auto;">
          ${window.MOD_USER_REASONS.map(r => `<label style="display:flex;align-items:center;gap:6px;font-size:11px;padding:6px 8px;border-radius:10px;background:rgba(15,23,42,0.75);border:1px solid var(--border-subtle);cursor:pointer;"><input type="checkbox" name="rep-reason" value="${r.id}" style="width:auto;" /><span>${r.label}${r.priority ? ' <b style="color:#fda4af;">!</b>' : ''}</span></label>`).join('')}
        </div>
      </div>
      <div class="field"><label>Açıklama (İsteğe bağlı ban talebinizi belirtebilirsiniz)</label><textarea id="rep-desc" rows="3" placeholder="Yaşanan olayı kısaca açıklayın..."></textarea></div>
      <div style="font-size:11px;color:var(--text-secondary);">LobyGo metin tabanlıdır; şikâyetlerde fotoğraf veya video yüklenemez.</div>
      <button class="btn-primary" style="width:100%;padding:12px;font-weight:800;" onclick="window.submitUserReport()">YÖNETİME ŞİKÂYET GÖNDER</button>
      <div style="font-size:10px;color:var(--text-muted);text-align:center;margin-top:4px;">Şikâyet verilerinin işlenmesi hakkında: <a href="legal/privacy-policy.html" style="color:#67e8f9;">Gizlilik &amp; KVKK Aydınlatma Metni</a></div>`;
  }
  if (type === 'report_app') {
    return `
      <div class="sheet-header"><div class="sheet-title">🛠️ Uygulama Hakkında Şikâyet</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div class="field"><label>Sorun Kategorisi</label><select id="app-issue-cat">${window.MOD_APP_ISSUES.map(c => `<option value="${c.id}">${c.label}</option>`).join('')}</select></div>
      <div class="field"><label>Açıklama</label><textarea id="app-issue-desc" rows="4" placeholder="Sorunu adım adım anlatın..."></textarea></div>
      <div style="font-size:10.5px;color:var(--text-muted);">Sürüm bilgisi (v1.0.66) ve cihaz türü otomatik eklenir. Parola veya özel mesaj toplanmaz.</div>
      <button class="btn-primary" style="width:100%;padding:12px;" onclick="window.submitAppIssue()">Teknik Bildirim Gönder</button>`;
  }
  if (type === 'report_suggestion') {
    return `
      <div class="sheet-header"><div class="sheet-title">💡 Geliştirme Önerisi</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div class="field"><label>Kategori</label><select id="sug-cat">${window.MOD_SUGGESTIONS.map(c => `<option value="${c.id}">${c.label}</option>`).join('')}</select></div>
      <div class="field"><label>Başlık</label><input id="sug-title" type="text" placeholder="Örn: Tavla oyunu eklensin" /></div>
      <div class="field"><label>Detay</label><textarea id="sug-desc" rows="4" placeholder="Önerinizi detaylandırın..."></textarea></div>
      <button class="btn-primary" style="width:100%;padding:12px;" onclick="window.submitSuggestion()">Öneriyi Gönder</button>`;
  }
  if (type === 'my_tickets') {
    const me = window.getMe();
    const mine = window.state.modReports.filter(r => r.reporter_user_id === me.id);
    return `
      <div class="sheet-header"><div class="sheet-title">📋 Taleplerim (${mine.length})</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div style="display:flex;flex-direction:column;gap:8px;max-height:58vh;overflow-y:auto;">
        ${mine.length ? mine.map(t => `<div class="list-card" style="flex-direction:column;align-items:stretch;gap:4px;">
          <div style="display:flex;justify-content:space-between;align-items:center;"><b style="color:#67e8f9;font-size:12px;">${window.esc(t.report_id)}</b><span class="badge-pill cyan">${window.esc(t.status)}</span></div>
          <div style="font-size:11.5px;color:#e2e8f0;">${window.esc(t.title || (t.report_type === 'user_report' ? 'Kullanıcı Şikâyeti' : t.report_category || 'Bildirim'))}</div>
        </div>`).join('') : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Henüz gönderilmiş bir talebiniz yok.</span></div>`}
      </div>`;
  }
  if (type === 'moderation_center') {
    const sec = window.ui.modSection || 'overview';
    const all = window.state.modReports || [];
    const prioCount = all.filter(r => (r.priority_level === 'high' || r.priority_level === 'critical') && r.status !== 'resolved' && r.status !== 'rejected').length;
    const unassignedCount = all.filter(r => r.report_type !== 'suggestion' && !r.assigned_moderator_id && r.status !== 'resolved').length;
    const mods = window.state.modRoles || [];

    const filtered = all.filter(r => {
      if (sec === 'priority') return r.priority_level === 'high' || r.priority_level === 'critical';
      if (sec === 'new') return r.report_type === 'user_report' && r.status === 'received';
      if (sec === 'assigned_to_me') return r.assigned_moderator_id === window.state.currentUserId;
      if (sec === 'assigned_to_others') return r.assigned_moderator_id && r.assigned_moderator_id !== window.state.currentUserId;
      if (sec === 'unassigned') return r.report_type !== 'suggestion' && !r.assigned_moderator_id;
      if (sec === 'in_review') return r.status === 'in_review' || r.status === 'pending_admin';
      if (sec === 'resolved') return r.status === 'resolved' || r.status === 'action_taken';
      if (sec === 'rejected') return r.status === 'rejected';
      if (sec === 'app_issues') return r.report_type === 'app_issue';
      if (sec === 'suggestions') return r.report_type === 'suggestion';
      return true;
    });

    let content = '';
    if (sec === 'overview') {
      content = `
        <div class="grid-2">
          <div class="list-card" style="flex-direction:column;align-items:flex-start;"><div style="font-size:18px;font-weight:800;color:#fff;">${all.length}</div><div style="font-size:11px;color:var(--text-secondary);">Toplam Bildirim</div></div>
          <div class="list-card" style="flex-direction:column;align-items:flex-start;border-color:rgba(244,63,94,0.45);"><div style="font-size:18px;font-weight:800;color:#fda4af;">${prioCount}</div><div style="font-size:11px;color:#fecdd3;">Öncelikli Şikâyet</div></div>
          <div class="list-card" style="flex-direction:column;align-items:flex-start;"><div style="font-size:18px;font-weight:800;color:#fbbf24;">${unassignedCount}</div><div style="font-size:11px;color:var(--text-secondary);">Atanmamış</div></div>
          <div class="list-card" style="flex-direction:column;align-items:flex-start;"><div style="font-size:18px;font-weight:800;color:#6ee7b7;">${mods.filter(m => m.isActive).length}</div><div style="font-size:11px;color:var(--text-secondary);">Aktif Moderatör</div></div>
        </div>
        <button class="btn-secondary" style="width:100%;padding:9px;" onclick="window.toggleModAutoAssign()">Otomatik Atama: ${window.state.modAutoAssign ? '✅ AÇIK' : '⏸ KAPALI'}</button>`;
    } else if (sec === 'moderators') {
      content = mods.map(m => {
        const load = all.filter(r => r.assigned_moderator_id === m.userId && r.status !== 'resolved' && r.status !== 'rejected').length;
        return `<div class="list-card" style="flex-direction:column;align-items:stretch;gap:4px;">
          <div style="display:flex;justify-content:space-between;"><b>${window.esc(m.name)}</b><span class="badge-pill cyan">${load}/${m.maxTasks} Görev</span></div>
          <div style="font-size:10.5px;color:var(--text-secondary);">Rol: ${m.role} • Öncelik Yetkisi: ${m.canPriority ? 'Evet' : 'Hayır'} • Kalıcı Ban: ${m.canPermBan ? 'Evet' : 'Hayır (Varsayılan)'}</div>
        </div>`;
      }).join('');
    } else if (sec === 'history') {
      content = (window.state.modAssignments || []).slice(0, 20).map(a => `<div class="list-card" style="padding:7px 10px;"><span style="font-size:11px;color:var(--text-secondary);">[${window.esc(a.report_id)}] ${window.esc(a.by)} → ${window.esc(a.next)}</span></div>`).join('') || `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Henüz atama geçmişi yok.</span></div>`;
    } else {
      content = filtered.length ? filtered.map(r => `
        <div class="list-card" style="flex-direction:column;align-items:stretch;gap:6px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <b style="color:${r.priority_level === 'critical' || r.priority_level === 'high' ? '#fda4af' : '#67e8f9'};font-size:12px;">${window.esc(r.report_id)} • ${window.esc(r.priority_level)}</b>
            <span class="badge-pill cyan">${window.esc(r.status)}</span>
          </div>
          <div style="font-size:11.5px;color:#e2e8f0;">${window.esc(r.description || r.title || '')}</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <select id="assign-${r.report_id}" style="flex:1;min-width:110px;padding:4px 6px;border-radius:8px;background:#0f172a;color:#fff;font-size:11px;">
              ${mods.map(m => `<option value="${m.userId}" ${r.assigned_moderator_id === m.userId ? 'selected' : ''}>${window.esc(m.name)}</option>`).join('')}
            </select>
            <button class="btn-primary" style="padding:4px 8px;font-size:10.5px;" onclick="window.modAssignReportUI('${r.report_id}','assign-${r.report_id}')">Ata</button>
            <button class="btn-secondary" style="padding:4px 8px;font-size:10.5px;" onclick="window.modSetStatusUI('${r.report_id}','in_review')">İncele</button>
            <button class="btn-secondary" style="padding:4px 8px;font-size:10.5px;" onclick="window.modSetStatusUI('${r.report_id}','resolved')">Çöz</button>
          </div>
        </div>`).join('') : `<div class="list-card"><span style="font-size:12px;color:var(--text-secondary);">Bu bölümde kayıt yok.</span></div>`;
    }

    return `
      <div class="sheet-header"><div class="sheet-title">🛡️ Şikâyet ve Moderasyon Merkezi</div><button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button></div>
      <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none;">
        ${window.MOD_ADMIN_SECTIONS.map(s => `<button class="pill-tab ${sec === s.id ? 'active' : ''}" style="white-space:nowrap;font-size:11px;" onclick="window.setModSection('${s.id}')">${s.label}${s.id === 'priority' && prioCount ? ` (${prioCount})` : ''}</button>`).join('')}
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;max-height:58vh;overflow-y:auto;">${content}</div>`;
  }
  return '';
};
