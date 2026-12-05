const settings = require('../../utils/settings')

Page({
  data: {
    form: {},
    keepRange: [10, 20, 30, 50, 100],
    keepIndex: 2,
    saved: false
  },

  onLoad() {
    const s = settings.get()
    const keepIndex = Math.max(0, this.data.keepRange.indexOf(Number(s.keepPhotos)))
    this.setData({ form: s, keepIndex: keepIndex })
  },

  onInput(e) {
    const key = e.currentTarget.dataset.field
    const patch = {}
    patch['form.' + key] = e.detail.value
    this.setData(patch)
  },

  onKeepChange(e) {
    const idx = Number(e.detail.value)
    this.setData({ keepIndex: idx, 'form.keepPhotos': this.data.keepRange[idx] })
  },

  save() {
    const form = this.data.form
    if (!form.systemName || !form.systemName.trim()) {
      wx.showToast({ title: '请填写系统名称', icon: 'none' })
      return
    }
    settings.save({
      systemName: form.systemName.trim(),
      station: (form.station || '').trim() || 'WS-042-A',
      device: (form.device || '').trim() || 'THMDTK-1',
      operator: (form.operator || '').trim() || '录入员',
      keepPhotos: Number(form.keepPhotos) || 30,
      maxWidth: 720,
      quality: 70
    })
    wx.showToast({ title: '设置已保存', icon: 'success' })
    this.setData({ saved: true })
  },

  reset() {
    const self = this
    wx.showModal({
      title: '恢复默认',
      content: '确定恢复所有默认设置吗？',
      success(res) {
        if (!res.confirm) return
        const s = settings.reset()
        self.setData({ form: s, keepIndex: 2 })
        wx.showToast({ title: '已恢复默认', icon: 'success' })
      }
    })
  }
})
