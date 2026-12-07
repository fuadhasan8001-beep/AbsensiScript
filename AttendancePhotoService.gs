const AttendancePhotoService = {
  folder_() {
    const props = PropertiesService.getScriptProperties();
    const folderId = props.getProperty('ATTENDANCE_PHOTO_FOLDER_ID');
    if (folderId) {
      try { return DriveApp.getFolderById(folderId); } catch (error) { /* Recreate a missing folder. */ }
    }
    const folder = DriveApp.createFolder('Absensi - Foto Kehadiran');
    props.setProperty('ATTENDANCE_PHOTO_FOLDER_ID', folder.getId());
    return folder;
  },

  save(dataUrl, attendanceId, employeeId, date, kind) {
    const prefix = 'data:image/jpeg;base64,';
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith(prefix)) {
      throw new Error('Ambil foto langsung dari kamera sebelum mengirim absensi.');
    }
    const encoded = dataUrl.slice(prefix.length);
    if (!encoded || encoded.length > 1200000) throw new Error('Ukuran foto terlalu besar. Ambil ulang foto.');
    const bytes = Utilities.base64Decode(encoded);
    if (bytes.length < 4 || (bytes[0] + 256) % 256 !== 255 || (bytes[1] + 256) % 256 !== 216) {
      throw new Error('Format foto tidak valid. Ambil foto ulang dari kamera.');
    }

    const photoId = Utils.id('photo');
    const filename = [attendanceId, kind, Date.now()].join('_') + '.jpg';
    const file = this.folder_().createFile(Utilities.newBlob(bytes, 'image/jpeg', filename));
    const record = {
      photoId, attendanceId, employeeId, date, kind,
      driveFileId:file.getId(), mimeType:'image/jpeg', createdAt:Utils.iso(Utils.now())
    };
    try {
      DB.append('ATTENDANCE_PHOTOS', record);
    } catch (error) {
      file.setTrashed(true);
      throw error;
    }
    return record;
  }
};

function initializeAttendancePhotoStorage() {
  assertProjectOwner_();
  const folder = AttendancePhotoService.folder_();
  DB.sheet('ATTENDANCE_PHOTOS');
  return { folderName:folder.getName(), ready:true };
}
