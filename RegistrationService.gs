const RegistrationService = {
  ensureTable_() {
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const spreadsheet = DB.ss();
      let sheet = spreadsheet.getSheetByName('REGISTRATION_REQUESTS');
      if (!sheet) sheet = spreadsheet.insertSheet('REGISTRATION_REQUESTS');
      if (sheet.getLastRow() === 0) sheet.getRange(1, 1, 1, TABLES.REGISTRATION_REQUESTS.length).setValues([TABLES.REGISTRATION_REQUESTS]);
      return sheet;
    } finally {
      lock.releaseLock();
    }
  },

  status(firebaseUser) {
    this.ensureTable_();
    const email = Utils.email(firebaseUser.email);
    const user = DB.rows('USERS').find(row => Utils.email(row.email) === email);
    if (user && String(user.status).toUpperCase() === 'ACTIVE') return { status: 'ACTIVE' };

    const requests = DB.rows('REGISTRATION_REQUESTS').filter(row => Utils.email(row.email) === email);
    const latest = requests[requests.length - 1];
    return { status: latest?.status || (user ? 'INACTIVE' : 'NEW'), name: latest?.name || firebaseUser.displayName || '' };
  },

  submit(firebaseUser, payload) {
    this.ensureTable_();
    const email = Utils.email(firebaseUser.email);
    const name = Utils.clean(payload.name || firebaseUser.displayName || '', 150);
    if (!email || !name) throw new Error('Nama lengkap wajib diisi untuk mengajukan pendaftaran.');

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const user = DB.rows('USERS').find(row => Utils.email(row.email) === email);
      if (user && String(user.status).toUpperCase() === 'ACTIVE') return { status: 'ACTIVE' };

      const requests = DB.rows('REGISTRATION_REQUESTS').filter(row => Utils.email(row.email) === email);
      const pending = requests.find(row => String(row.status).toUpperCase() === 'PENDING');
      if (pending) return { status: 'PENDING' };

      const request = {
        requestId: Utils.id('reg'), email, name, status: 'PENDING',
        requestedAt: Utils.iso(Utils.now()), reviewedAt: '', reviewedBy: '', decisionNote: ''
      };
      DB.append('REGISTRATION_REQUESTS', request);
      return { status: 'PENDING' };
    } finally {
      lock.releaseLock();
    }
  },

  list(context) {
    Access.requireRole(context, ['SUPER_ADMIN']);
    this.ensureTable_();
    return DB.rows('REGISTRATION_REQUESTS').filter(row => String(row.status).toUpperCase() === 'PENDING');
  },

  approve(context, payload) {
    Access.requireRole(context, ['SUPER_ADMIN']);
    this.ensureTable_();
    const requestId = Utils.clean(payload.requestId, 100);
    const request = DB.by('REGISTRATION_REQUESTS', 'requestId', requestId);
    if (!request || String(request.status).toUpperCase() !== 'PENDING') throw new Error('Permintaan pendaftaran tidak ditemukan atau sudah diproses.');

    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const current = DB.by('REGISTRATION_REQUESTS', 'requestId', requestId);
      if (!current || String(current.status).toUpperCase() !== 'PENDING') throw new Error('Permintaan pendaftaran sudah diproses. Muat ulang daftar.');
      const fixed = fixedOrganization_();
      const email = Utils.email(current.email);
      const existing = DB.rows('USERS').find(row => Utils.email(row.email) === email) || null;
      const employee = DB.rows('EMPLOYEES').find(row => Utils.email(row.email) === email) || null;
      const now = Utils.iso(Utils.now());
      const user = {
        userId: existing?.userId || Utils.id('usr'), email, role: 'PEGAWAI', status: 'ACTIVE',
        employeeId: employee?.employeeId || '', districtId: fixed.district.districtId, villageId: fixed.village.villageId,
        createdAt: existing?.createdAt || now, updatedAt: now
      };
      if (existing) DB.update('USERS', 'userId', user.userId, user);
      else DB.append('USERS', user);
      DB.update('REGISTRATION_REQUESTS', 'requestId', requestId, {
        status: 'APPROVED', reviewedAt: Utils.iso(Utils.now()), reviewedBy: context.id, decisionNote: ''
      });
      AuditService.log(context, 'REGISTRATION_APPROVED', 'REGISTRATION_REQUESTS', requestId, { email, role: user.role });
      return user;
    } finally {
      lock.releaseLock();
    }
  },

  reject(context, payload) {
    Access.requireRole(context, ['SUPER_ADMIN']);
    this.ensureTable_();
    const requestId = Utils.clean(payload.requestId, 100);
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const request = DB.by('REGISTRATION_REQUESTS', 'requestId', requestId);
      if (!request || String(request.status).toUpperCase() !== 'PENDING') throw new Error('Permintaan pendaftaran tidak ditemukan atau sudah diproses.');
      DB.update('REGISTRATION_REQUESTS', 'requestId', requestId, {
        status: 'REJECTED', reviewedAt: Utils.iso(Utils.now()), reviewedBy: context.id,
        decisionNote: Utils.clean(payload.note, 300)
      });
      AuditService.log(context, 'REGISTRATION_REJECTED', 'REGISTRATION_REQUESTS', requestId, { email: request.email });
      return { requestId, status: 'REJECTED' };
    } finally {
      lock.releaseLock();
    }
  }
};
