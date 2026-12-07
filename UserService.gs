const UserService = {
  bootstrap(c) {
    const user = DB.by('USERS', 'userId', c.id);
    const employee = (c.employeeId && DB.by('EMPLOYEES', 'employeeId', c.employeeId)) ||
      DB.rows('EMPLOYEES').find(e => Utils.email(e.email) === Utils.email(c.email)) || null;
    return { user, employee, app:{ name:APP.NAME, version:APP.VERSION }, today:Utils.dateKey(Utils.now()) };
  },

  profile(c) { return this.bootstrap(c); },

  settings(c) {
    Access.requireRole(c, ['SUPER_ADMIN','ADMIN_KECAMATAN','ADMIN_DESA']);
    return {
      app:{ name:APP.NAME, version:APP.VERSION, timezone:APP.TZ, maxGpsAccuracy:APP.MAX_GPS_ACCURACY_M },
      attendance:{ gpsEnforced:gpsEnforced_() },
      counts:Object.fromEntries(Object.keys(TABLES).map(n => [n, DB.sheet(n).getLastRow() - 1]))
    };
  },

  settingsSave(c, p) {
    Access.requireRole(c, ['SUPER_ADMIN','ADMIN_KECAMATAN','ADMIN_DESA']);
    if (typeof p.gpsEnforced !== 'boolean') throw new Error('Status validasi lokasi tidak valid.');
    const properties = PropertiesService.getScriptProperties();
    const previous = gpsEnforced_();
    properties.setProperty('ATTENDANCE_GPS_ENFORCED', String(p.gpsEnforced));
    AuditService.log(c, 'ATTENDANCE_GPS_SETTING', 'SETTINGS', 'ATTENDANCE_GPS_ENFORCED', {
      previous, current:p.gpsEnforced
    });
    return { gpsEnforced:p.gpsEnforced };
  },

  userList(c) {
    Access.requireRole(c, ['SUPER_ADMIN']);
    return DB.rows('USERS');
  },

  userSave(c, p) {
    Access.requireRole(c, ['SUPER_ADMIN']);
    const d = p.user || {}, email = Utils.email(d.email), roles = ['PEGAWAI', 'ADMIN_DESA'];
    if (!email || !email.includes('@') || !roles.includes(d.role)) {
      throw new Error('Email atau role akun tidak valid. Super Admin diberikan melalui proses bootstrap pemilik.');
    }
    const fixed = fixedOrganization_();
    const districtId = fixed.district.districtId, villageId = fixed.village.villageId;

    const existing = DB.rows('USERS').find(u => Utils.email(u.email) === email);
    const status = d.status || existing?.status || 'ACTIVE';
    let employee = null;
    if (d.employeeId) {
      employee = DB.by('EMPLOYEES', 'employeeId', d.employeeId);
      if (!employee) throw new Error('Data pegawai terkait tidak ditemukan.');
      if (Utils.email(employee.email) !== email) throw new Error('Email akun harus sama dengan email pada profil pegawai yang ditautkan.');
    } else {
      const matches = DB.rows('EMPLOYEES').filter(e => Utils.email(e.email) === email);
      if (matches.length === 1) {
        const candidate = matches[0], office = DB.by('OFFICES', 'officeId', candidate.primaryOfficeId);
        const activePlacement = String(candidate.status).toUpperCase() === 'ACTIVE' &&
          office && String(office.status).toUpperCase() === 'ACTIVE';
        const officeMatchesRole = d.role === 'ADMIN_KECAMATAN' ? String(office?.districtId) === String(districtId) :
          d.role === 'ADMIN_DESA' ? String(office?.villageId) === String(villageId) : true;
        if (activePlacement && officeMatchesRole) employee = candidate;
      }
    }

    if (d.employeeId && status === 'ACTIVE') {
      const office = DB.by('OFFICES', 'officeId', employee.primaryOfficeId);
      if (!office || String(office.status).toUpperCase() !== 'ACTIVE' || String(employee.status).toUpperCase() !== 'ACTIVE') {
        throw new Error('Profil pegawai atau kantor penempatannya belum aktif. Aktifkan keduanya sebelum menautkan profil.');
      }
      if (d.role === 'ADMIN_KECAMATAN' && String(office.districtId) !== String(districtId)) {
        throw new Error('Kantor profil admin tidak sesuai dengan wilayah tetap aplikasi.');
      }
      if (d.role === 'ADMIN_DESA' && String(office.villageId) !== String(villageId)) {
        throw new Error('Kantor profil admin tidak sesuai dengan wilayah tetap aplikasi.');
      }
    }

    const id = existing?.userId || Utils.id('usr');
    const user = {
      userId:id, email, role:d.role, status, employeeId:employee?.employeeId || '',
      districtId, villageId,
      createdAt:existing?.createdAt || Utils.iso(Utils.now()), updatedAt:Utils.iso(Utils.now())
    };
    if (existing) DB.update('USERS', 'userId', id, user);
    else DB.append('USERS', user);
    AuditService.log(c, 'USER_ROLE_SAVE', 'USERS', id, { role:user.role, status:user.status });
    return user;
  }
};
