/* LOBIYOGO – GLOBAL SOCIAL LEAGUE Frontend Module */

window.LOBI_TR_PROVINCES = [
  'Adana','Adıyaman','Afyonkarahisar','Ağrı','Amasya','Ankara','Antalya','Artvin','Aydın','Balıkesir',
  'Bilecik','Bingöl','Bitlis','Bolu','Burdur','Bursa','Çanakkale','Çankırı','Çorum','Denizli',
  'Diyarbakır','Edirne','Elazığ','Erzincan','Erzurum','Eskişehir','Gaziantep','Giresun','Gümüşhane','Hakkâri',
  'Hatay','Isparta','Mersin','İstanbul','İzmir','Kars','Kastamonu','Kayseri','Kırklareli','Kırşehir',
  'Kocaeli','Konya','Kütahya','Malatya','Manisa','Kahramanmaraş','Mardin','Muğla','Muş','Nevşehir',
  'Niğde','Ordu','Rize','Sakarya','Samsun','Siirt','Sinop','Sivas','Tekirdağ','Tokat',
  'Trabzon','Tunceli','Şanlıurfa','Uşak','Van','Yozgat','Zonguldak','Aksaray','Bayburt','Karaman',
  'Kırıkkale','Batman','Şırnak','Bartın','Ardahan','Iğdır','Yalova','Karabük','Kilis','Osmaniye','Düzce'
];

window.LOBI_LEAGUE_PERIODS = [
  { id: 'today', label: 'Bugün' }, { id: 'yesterday', label: 'Dün' },
  { id: 'last_7d', label: 'Son 7 gün' }, { id: 'last_week', label: 'Geçen hafta' },
  { id: 'this_month', label: 'Bu ay' }, { id: 'last_month', label: 'Geçen ay' },
  { id: 'last_30d', label: 'Son 30 gün' }, { id: 'last_90d', label: 'Son 3 ay' },
  { id: 'last_180d', label: 'Son 6 ay' }, { id: 'this_year', label: 'Bu yıl' },
  { id: 'last_year', label: 'Geçen yıl' }, { id: 'all_time', label: 'Tüm zamanlar' }
];

window.LOBI_LEAGUE_TIERS = [
  { name: 'Çaylak Lig', min: 0, icon: '🌱' }, { name: 'Bronz Lig', min: 500, icon: '🥉' },
  { name: 'Gümüş Lig', min: 1500, icon: '🥈' }, { name: 'Altın Lig', min: 3000, icon: '🥇' },
  { name: 'Platin Lig', min: 5000, icon: '🔷' }, { name: 'Elmas Lig', min: 8000, icon: '💎' },
  { name: 'Efsane Lig', min: 12000, icon: '🔥' }, { name: 'Şampiyonlar Ligi', min: 18000, icon: '🏆' },
  { name: 'Global Yıldızlar', min: 25000, icon: '⭐' }, { name: 'Dünya Efsaneleri', min: 40000, icon: '🌍' }
];

window.LOBI_BADGES_15 = [
  { id: 'district_champ', name: 'İlçe Şampiyonu', icon: '🏅' }, { id: 'city_champ', name: 'Şehir Şampiyonu', icon: '🏙️' },
  { id: 'country_champ', name: 'Ülke Şampiyonu', icon: '🇹🇷' }, { id: 'global_champ', name: 'Global Şampiyon', icon: '🌍' },
  { id: 'star_day', name: 'Günün Yıldızı', icon: '✨' }, { id: 'star_week', name: 'Haftanın Yıldızı', icon: '🌟' },
  { id: 'star_month', name: 'Ayın Yıldızı', icon: '🌙' }, { id: 'star_year', name: 'Yılın Yıldızı', icon: '👑' },
  { id: 'chat_master', name: 'Sohbet Ustası', icon: '💬' }, { id: 'social_butterfly', name: 'Sosyal Kelebek', icon: '🦋' },
  { id: 'loyal_friend', name: 'Sadık Dost', icon: '🤝' }, { id: 'community_leader', name: 'Topluluk Lideri', icon: '🛡️' },
  { id: 'rising_star', name: 'Yükselen Yıldız', icon: '🚀' }, { id: 'legend_user', name: 'Efsane Kullanıcı', icon: '🔥' },
  { id: 'world_ambassador', name: 'Dünya Elçisi', icon: '🌐' }
];

window.LOBI_EVENTS = [
  { title: 'Günün Sohbet Maratonu', cat: 'Aktiflik', reward: 'Sohbet Ustası Rozeti', end: 'Bugün 23:59' },
  { title: 'Haftanın Sosyal Yıldızı', cat: 'Popülerlik', reward: 'Haftanın Yıldızı Rozeti', end: 'Pazar 23:59' },
  { title: 'Yükselen Yıldızlar Yarışması', cat: 'Yükselen Yıldız', reward: 'Yükselen Yıldız Rozeti', end: 'Ay sonu' },
  { title: 'Global Arkadaşlık Haftası', cat: 'Global', reward: 'Dünya Elçisi Çerçevesi', end: '1 Ocak' }
];

window.getLeagueTierForScore = function(score = 0) {
  let out = window.LOBI_LEAGUE_TIERS[0];
  for (const t of window.LOBI_LEAGUE_TIERS) if (score >= t.min) out = t;
  return out;
};

window.createLocalClub = function() {
  const name = (document.getElementById('sl-club-name')?.value || '').trim();
  if (!name) { window.showToast('Kulüp adı gerekli'); return; }
  window.state.socialClubs = Array.isArray(window.state.socialClubs) ? window.state.socialClubs : [];
  window.state.socialClubs.unshift({
    id: 'cl_' + Date.now(),
    name: name.slice(0, 40),
    owner: window.getMe().name,
    members: 1,
    level: 1,
    score: 0
  });
  window.vibrateTap?.(12);
  window.renderOverlays();
  window.showToast(`🛡️ ${name} kulübü kuruldu!`);
};

window.renderSocialLeagueModal = function() {
  const view = window.ui.slView || 'rankings'; // rankings | me | clubs | events
  const cat = window.ui.slCat || 'popularity'; // popularity | activity | rising
  const geo = window.ui.slGeo || 'global'; // district | city | country | global
  const period = window.ui.lbPeriod || 'today';
  const city = window.ui.slCity || '';
  const me = window.getMe();
  const visibleOpt = me.visibleInRankings !== false;

  const multMap = { today: 1, yesterday: 1.08, last_7d: 2.2, last_week: 2.0, this_month: 3.4, last_month: 3.1, last_30d: 3.5, last_90d: 5.0, last_180d: 6.5, this_year: 8.0, last_year: 7.4, all_time: 10 };
  const mult = multMap[period] || 1;

  // Honest scoring: gifts/VIP do NOT inflate general popularity score directly
  const calcUserScore = (u) => {
    const base = cat === 'activity' ? ((u.level || 1) * 280 + (u.followers || 0) * 0.4)
      : cat === 'rising' ? ((u.popularity || 500) * 0.45 + (u.level || 1) * 220)
      : (typeof window.getUserAura === 'function' ? window.getUserAura(u) : ((u.popularity || 500) + (u.protection || 200)));
    return Math.round(base * mult);
  };

  let pool = window.state.users.filter(u => u.visibleInRankings !== false).map(u => ({
    id: u.id, user: u, name: u.name, flag: '🇹🇷', city: u.city || 'İstanbul', district: u.district || 'Kadıköy', score: calcUserScore(u)
  }));
  if ((geo === 'city' || geo === 'district') && city) {
    pool = pool.filter(u => u.city.toLowerCase() === city.toLowerCase());
  }
  pool.sort((a, b) => b.score - a.score);

  const clubs = window.state.socialClubs || [];
  const myScore = calcUserScore(me);
  const myTier = window.getLeagueTierForScore(myScore);

  return `
    <div class="sheet-header">
      <div class="sheet-title">🏆 LOBIYOGO Global Social League</div>
      <button class="icon-btn" aria-label="Kapat" onclick="window.closeModal()">${window.VEXONA_ICONS.close}</button>
    </div>
    <div class="pill-tabs" style="margin-bottom:6px;">
      <button class="pill-tab ${view==='rankings'?'active':''}" onclick="window.ui.slView='rankings';window.renderOverlays();">Sıralama</button>
      <button class="pill-tab ${view==='me'?'active':''}" onclick="window.ui.slView='me';window.renderOverlays();">Benim Panelim</button>
      <button class="pill-tab ${view==='clubs'?'active':''}" onclick="window.ui.slView='clubs';window.renderOverlays();">Kulüpler</button>
      <button class="pill-tab ${view==='events'?'active':''}" onclick="window.ui.slView='events';window.renderOverlays();">Etkinlikler</button>
    </div>
    ${view === 'rankings' ? `
      <div class="pill-tabs" style="margin-bottom:6px;">
        <button class="pill-tab ${cat==='popularity'?'active':''}" onclick="window.ui.slCat='popularity';window.renderOverlays();">✨ Aura</button>
        <button class="pill-tab ${cat==='activity'?'active':''}" onclick="window.ui.slCat='activity';window.renderOverlays();">Aktiflik</button>
        <button class="pill-tab ${cat==='rising'?'active':''}" onclick="window.ui.slCat='rising';window.renderOverlays();">Yükselen Yıldız</button>
      </div>
      <div style="display:flex;gap:6px;margin-bottom:6px;">
        <select onchange="window.ui.slGeo=this.value;window.renderOverlays();" style="flex:1;padding:6px 8px;border-radius:10px;background:var(--bg-card);border:1px solid var(--border-subtle);color:#fff;font-size:11.5px;">
          <option value="global" ${geo==='global'?'selected':''}>🌍 Global</option>
          <option value="country" ${geo==='country'?'selected':''}>🇹🇷 Ülke (Türkiye)</option>
          <option value="city" ${geo==='city'?'selected':''}>🏙️ İl / Şehir (81 İl)</option>
          <option value="district" ${geo==='district'?'selected':''}>📍 İlçe</option>
        </select>
        <select onchange="window.ui.lbPeriod=this.value;window.renderOverlays();" style="flex:1;padding:6px 8px;border-radius:10px;background:var(--bg-card);border:1px solid var(--border-subtle);color:#fff;font-size:11.5px;">
          ${window.LOBI_LEAGUE_PERIODS.map(p => `<option value="${p.id}" ${period===p.id?'selected':''}>${window.esc(p.label)}</option>`).join('')}
        </select>
      </div>
      ${(geo === 'city' || geo === 'district') ? `
        <select onchange="window.ui.slCity=this.value;window.renderOverlays();" style="width:100%;margin-bottom:6px;padding:6px 8px;border-radius:10px;background:var(--bg-card);border:1px solid var(--border-subtle);color:#fff;font-size:11.5px;">
          <option value="">Tüm İller (81 İl Seç)</option>
          ${window.LOBI_TR_PROVINCES.map(p => `<option value="${p}" ${city===p?'selected':''}>${p}</option>`).join('')}
        </select>` : ''}
      ${!pool.length ? `
        <div class="list-card" style="text-align:center;flex-direction:column;gap:5px;padding:18px;">
          <div style="font-size:26px;">📍</div>
          <div style="font-size:12.5px;font-weight:700;">Bu bölgede henüz yeterli gerçek kullanıcı verisi yok.</div>
          <div style="font-size:11px;color:var(--text-secondary);">Adil sıralama gereği veri olmayan bölgeler için sahte kullanıcı üretilmez.</div>
        </div>
      ` : `
        <div class="lb-podium">
          ${[pool[1], pool[0], pool[2]].map((it, i) => {
            const rk = i === 1 ? 1 : i === 0 ? 2 : 3;
            if (!it) return '<div></div>';
            const t = window.getLeagueTierForScore(it.score);
            return `<div class="lb-podium-col p${rk}" onclick="window.openUserProfileModal('${it.id}')">
              <div class="lb-pod-crown">${rk===1?'👑':rk===2?'🥈':'🥉'}</div>
              <div class="lb-pod-av-wrap">${window.renderUserAvatar(it.user, rk===1?50:42, false)}<span class="lb-pod-flag">${it.flag}</span></div>
              <div class="lb-pod-name" style="display:flex;align-items:center;justify-content:center;gap:2px;">${window.esc(it.name)}${window.renderGenderBadge(it.user)}</div>
              <div style="font-size:9px;color:var(--text-secondary);">${t.icon} ${window.esc(t.name)}</div>
              <div class="lb-pod-score">⭐ ${it.score.toLocaleString('tr-TR')}</div>
              <div class="lb-pod-bar">#${rk}</div>
            </div>`;
          }).join('')}
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;max-height:30vh;overflow-y:auto;margin-top:6px;">
          ${pool.slice(3).map((it, idx) => `<div class="list-card lb-row" onclick="window.openUserProfileModal('${it.id}')" style="cursor:pointer;">
            <div class="list-card-left"><span class="lb-rank-num">#${idx+4}</span>${window.renderUserAvatar(it.user, 32, false)}<div><div class="list-card-title" style="font-size:12px;">${it.flag} ${window.esc(it.name)}${window.renderGenderBadge(it.user)}</div><div class="list-card-sub" style="font-size:10px;">${window.getLeagueTierForScore(it.score).icon} ${window.esc(it.city)}</div></div></div>
            <span class="lb-row-score">⭐ ${it.score.toLocaleString('tr-TR')}</span>
          </div>`).join('')}
        </div>
        <p style="font-size:10px;color:var(--text-muted);text-align:center;">Adil puanlama: Hediye/VIP harcamaları genel popülerlik puanını artırmaz. Canlı sıralama için backend DB bağlantısı gerekir.</p>`}
    ` : view === 'me' ? `
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-num">${myTier.icon}</div><div class="kpi-lbl">${window.esc(myTier.name)}</div></div>
        <div class="kpi-card"><div class="kpi-num">${myScore.toLocaleString('tr-TR')}</div><div class="kpi-lbl">Lig Puanı</div></div>
        <div class="kpi-card"><div class="kpi-num">#${Math.max(1, pool.findIndex(x=>x.id===me.id)+1)}</div><div class="kpi-lbl">Mevcut Sıra</div></div>
        <div class="kpi-card"><div class="kpi-num">${visibleOpt?'Açık':'Gizli'}</div><div class="kpi-lbl">Görünürlük</div></div>
      </div>
      <div class="list-card" style="padding:8px 11px;">
        <span style="font-size:12px;">Sıralamalarda Görünürlük</span>
        <button class="btn-secondary" style="padding:4px 10px;font-size:11px;" onclick="window.getMe().visibleInRankings=${!visibleOpt};window.saveVexonaState();window.renderOverlays();">${visibleOpt?'Gizle':'Göster'}</button>
      </div>
      <div style="font-size:11.5px;font-weight:700;color:var(--text-secondary);">Başarı Rozetleri (15)</div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;max-height:24vh;overflow-y:auto;">
        ${window.LOBI_BADGES_15.map(b => `<span class="badge-pill" style="font-size:10px;">${b.icon} ${window.esc(b.name)}</span>`).join('')}
      </div>
    ` : view === 'clubs' ? `
      <div style="display:flex;gap:6px;">
        <input id="sl-club-name" type="text" placeholder="Yeni kulüp / hayran kulübü adı..." style="flex:1;padding:7px 10px;border-radius:10px;background:var(--bg-card);border:1px solid var(--border-subtle);color:#fff;font-size:12px;" />
        <button class="btn-primary" style="padding:7px 12px;font-size:11.5px;" onclick="window.createLocalClub()">Kur</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:7px;max-height:36vh;overflow-y:auto;">
        ${clubs.length ? clubs.map(c => `<div class="list-card"><div><div class="list-card-title" style="font-size:12.5px;">🛡️ ${window.esc(c.name)}</div><div class="list-card-sub">Kurucu: ${window.esc(c.owner)} • Sv.${c.level} • ${c.members} üye</div></div><span class="badge-pill emerald">Aktif</span></div>`).join('') : `<div class="list-card" style="font-size:12px;color:var(--text-secondary);">Henüz kulüp yok. İlk topluluğunu hemen kur!</div>`}
      </div>
    ` : `
      <div style="display:flex;flex-direction:column;gap:7px;">
        ${window.LOBI_EVENTS.map(e => `<div class="list-card"><div><div class="list-card-title" style="font-size:12.5px;">🏆 ${window.esc(e.title)}</div><div class="list-card-sub">${window.esc(e.cat)} • Ödül: ${window.esc(e.reward)} • Bitiş: ${window.esc(e.end)}</div></div><span class="badge-pill amber">Canlı</span></div>`).join('')}
      </div>
    `}
  `;
};
