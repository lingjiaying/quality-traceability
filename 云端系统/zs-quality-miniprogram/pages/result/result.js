function decode(value, fallback) {
  if (!value) return fallback || ''
  try { return decodeURIComponent(value) } catch (e) { return value }
}

Page({
  data: {
    ok: true,
    title: '',
    subtitle: '',
    code: '',
    criterion: '',
    measured: '',
    unit: '',
    range: '',
    dev: '',
    sn: '',
    op: ''
  },

  onLoad(query) {
    const ok = query.status === 'ok'
    const data = {
      ok: ok,
      title: ok ? '合格 · 已同步大屏' : '超差 · 已同步大屏',
      subtitle: ok
        ? '该检测项在标准区间内，数据已写入云端。'
        : '该检测项超出标准区间，数据已进入大屏预警闭环，请安排返修或复检。',
      code: decode(query.code, '—'),
      criterion: decode(query.criterion, '—'),
      measured: decode(query.measured, '—'),
      unit: decode(query.unit, ''),
      range: decode(query.range, '—'),
      dev: decode(query.dev, '—'),
      sn: decode(query.sn, '—'),
      op: decode(query.op, '—')
    }
    this.setData(data)
    if (!ok) wx.vibrateShort({ type: 'heavy', fail() {} })
  },

  again() {
    wx.reLaunch({ url: '/pages/index/index' })
  },

  goRecords() {
    wx.redirectTo({ url: '/pages/records/records' })
  }
})
