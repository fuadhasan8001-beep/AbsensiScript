// Absensi dibatasi pada satu titik tetap di Desa Kendalbulur.
const APP = Object.freeze({ NAME: 'Sistem Informasi Absensi Instansi', TZ: 'Asia/Jakarta', VERSION: '0.1.0', MAX_GPS_ACCURACY_M: 100, ENFORCE_GPS: true, ATTENDANCE_LATITUDE: -8.1162913, ATTENDANCE_LONGITUDE: 111.880916, ATTENDANCE_RADIUS_M: 20, WORK_START: '08:00', WORK_END: '15:00', CACHE_SECONDS: 300 });
// Spreadsheet database yang ditentukan pemilik aplikasi.
const DEFAULT_DATABASE_SPREADSHEET_ID = '1zTQKj2_t5F_-yworAyszhjd3p-OXl8Kqd0x2fcLKKLk';
const TABLES = Object.freeze({
  USERS:['userId','email','role','status','employeeId','districtId','villageId','createdAt','updatedAt'],
  ATTENDANCE_AREAS:['areaId','type','districtId','villageId','latitude','longitude','enabled','updatedAt','updatedBy'],
  REGISTRATION_REQUESTS:['requestId','email','name','status','requestedAt','reviewedAt','reviewedBy','decisionNote'],
  ROLES:['roleId','name','description'], KECAMATAN:['districtId','name','code','status'], DESA:['villageId','districtId','name','code','status'],
  OFFICES:['officeId','name','type','districtId','villageId','address','latitude','longitude','radiusM','status'],
  EMPLOYEES:['employeeId','identityNo','name','email','phone','position','unit','primaryOfficeId','status','startDate','createdAt'],
  EMPLOYEE_ASSIGNMENTS:['assignmentId','employeeId','officeId','startDate','endDate','createdBy','createdAt'],
  WORK_SCHEDULES:['scheduleId','officeId','days','checkInStart','checkInEnd','checkOutStart','checkOutEnd','workStart','workEnd','lateToleranceM','status'],
  HOLIDAYS:['holidayId','date','name','type','officeId'],
  DUTY_ASSIGNMENTS:['dutyId','employeeId','officeId','startAt','endAt','reason','requestedBy','status','approvedBy','decidedAt','createdAt'],
  DUTY_ASSIGNMENT_APPROVALS:['approvalId','dutyId','actorId','decision','note','createdAt'],
  ATTENDANCE_ADJUSTMENTS:['adjustmentId','attendanceId','employeeId','date','beforeJson','proposedJson','reason','requestedBy','status','decidedBy','decidedAt','createdAt'],
  ATTENDANCE_PHOTOS:['photoId','attendanceId','employeeId','date','kind','driveFileId','mimeType','createdAt'],
  ATTENDANCES:['attendanceId','employeeId','date','officeId','dutyId','checkInAt','checkInLat','checkInLng','checkInAccuracy','checkInDistanceM','checkOutAt','checkOutLat','checkOutLng','checkOutAccuracy','checkOutDistanceM','lateMinutes','createdAt','earlyLeaveMinutes'],
  AUDIT_LOGS:['auditId','actorId','action','entity','entityId','detailsJson','createdAt']
});
function prop_(key, required=true){const v=PropertiesService.getScriptProperties().getProperty(key);if(required&&!v)throw new Error('Konfigurasi server belum lengkap: '+key);return v;}
function gpsEnforced_(){const value=PropertiesService.getScriptProperties().getProperty('ATTENDANCE_GPS_ENFORCED');return value===null?APP.ENFORCE_GPS:value==='true';}
