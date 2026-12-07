const AttendanceAreaService = {
  list(c) {
    Access.requireRole(c, ['SUPER_ADMIN','ADMIN_KECAMATAN','ADMIN_DESA']);
    const { district, village } = fixedOrganization_();
    return [{
      areaId:'DESA:'+village.villageId, type:'DESA', districtId:district.districtId,
      villageId:village.villageId, name:village.name,
      latitude:APP.ATTENDANCE_LATITUDE, longitude:APP.ATTENDANCE_LONGITUDE,
      radiusM:APP.ATTENDANCE_RADIUS_M, enabled:true
    }];
  },

  save(c) {
    Access.requireRole(c, ['SUPER_ADMIN','ADMIN_KECAMATAN','ADMIN_DESA']);
    throw new Error('Titik absensi dikunci di Desa Kendalbulur dengan radius 20 meter.');
  },

  forOffice(office) {
    return {
      latitude:APP.ATTENDANCE_LATITUDE,
      longitude:APP.ATTENDANCE_LONGITUDE,
      radiusM:APP.ATTENDANCE_RADIUS_M,
      status:office?.status || 'ACTIVE'
    };
  }
};
