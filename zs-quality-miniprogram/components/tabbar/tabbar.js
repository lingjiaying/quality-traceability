Component({
  properties: {
    active: { type: String, value: 'entry' }
  },
  methods: {
    nav(e) {
      const key = e.currentTarget.dataset.key
      const pages = {
        entry: '/pages/index/index',
        camera: '/pages/camera/camera',
        records: '/pages/records/records',
        settings: '/pages/settings/settings'
      }
      if (key === this.data.active) return
      wx.reLaunch({ url: pages[key] })
    }
  }
})
