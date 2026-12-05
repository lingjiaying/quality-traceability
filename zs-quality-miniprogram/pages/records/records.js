const { recordStore } = require('../../utils/store')

Page({
  data: {
    list: [],
    loading: true,
    errorMsg: '',
    total: 0,
    okCount: 0,
    ngCount: 0
  },

  onShow() {
    this.load()
  },

  load() {
    this.setData({ loading: true, errorMsg: '' })
    const self = this
    recordStore.list().then((res) => {
      self.setData({ loading: false })
      if (res.error) {
        self.setData({ errorMsg: res.error.message || '加载失败，请重试' })
        return
      }
      const rows = (res.data || []).slice(0, 80).map((r) => ({
        id: r.id,
        code: r.trace_code,
        sn: r.sn || '—',
        op: r.op_code,
        criterion: r.criterion,
        measured: r.measured,
        unit: r.unit || '',
        range: r.lower_limit + ' ~ ' + r.upper_limit,
        time: r.collected_at,
        ok: r.result === '合格',
        result: r.result
      }))
      const okCount = rows.filter((r) => r.ok).length
      self.setData({
        list: rows,
        total: rows.length,
        okCount: okCount,
        ngCount: rows.length - okCount
      })
    }).catch((err) => {
      self.setData({ loading: false, errorMsg: (err && err.message) || '加载失败，请重试' })
    })
  },

  goEntry() {
    wx.reLaunch({ url: '/pages/index/index' })
  }
})
