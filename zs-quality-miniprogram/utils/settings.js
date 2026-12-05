/* 基础设置：本地持久化，供各页面读取 */
const KEY = 'qc_settings_v1'

const DEFAULTS = {
  systemName: '机电设备质量管控系统',
  station: 'WS-042-A',
  device: 'THMDTK-1',
  operator: '录入员',
  keepPhotos: 30,
  maxWidth: 720,
  quality: 70
}

function get() {
  try {
    const saved = wx.getStorageSync(KEY)
    if (saved && typeof saved === 'object') return Object.assign({}, DEFAULTS, saved)
  } catch (e) {}
  return Object.assign({}, DEFAULTS)
}

function save(patch) {
  const next = Object.assign(get(), patch || {})
  try { wx.setStorageSync(KEY, next) } catch (e) {}
  return next
}

function reset() {
  try { wx.removeStorageSync(KEY) } catch (e) {}
  return Object.assign({}, DEFAULTS)
}

module.exports = { get, save, reset, DEFAULTS }
