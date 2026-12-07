const FIXED_DISTRICT_CODE = '3504100';
const FIXED_DISTRICT_NAME = 'BOYOLANGU';
const FIXED_VILLAGE_CODE = '3504100002';
const FIXED_VILLAGE_NAME = 'KENDALBULUR';

/** Ensure the single supported district and village exist in the spreadsheet. */
function fixedOrganization_() {
  let district = DB.rows('KECAMATAN').find(x =>
    String(x.code).trim() === FIXED_DISTRICT_CODE || String(x.name).trim().toUpperCase() === FIXED_DISTRICT_NAME
  );
  if (!district) {
    district = { districtId:FIXED_DISTRICT_CODE, name:FIXED_DISTRICT_NAME, code:FIXED_DISTRICT_CODE, status:'ACTIVE' };
    DB.append('KECAMATAN', district);
  }
  let village = DB.rows('DESA').find(x => String(x.districtId) === String(district.districtId) &&
    (String(x.code).trim() === FIXED_VILLAGE_CODE || String(x.name).trim().toUpperCase() === FIXED_VILLAGE_NAME)
  );
  if (!village) {
    village = { villageId:FIXED_VILLAGE_CODE, districtId:district.districtId, name:FIXED_VILLAGE_NAME, code:FIXED_VILLAGE_CODE, status:'ACTIVE' };
    DB.append('DESA', village);
  }
  return { district, village };
}

const OrganizationService = {
  list(c) {
    Access.requireRole(c, ['SUPER_ADMIN', 'ADMIN_KECAMATAN', 'ADMIN_DESA']);
    const fixed = fixedOrganization_();
    return { districts:[fixed.district], villages:[fixed.village] };
  },

  save(c) {
    Access.requireRole(c, ['SUPER_ADMIN', 'ADMIN_KECAMATAN']);
    throw new Error('Wilayah aplikasi sudah ditetapkan ke Desa Kendalbulur, Kecamatan Boyolangu.');
  }
};
