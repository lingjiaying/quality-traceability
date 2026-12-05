const C = require('../../utils/criteria')
const settings = require('../../utils/settings')
const { photoStore, savePhoto, nowText } = require('../../utils/store')

const fs = wx.getFileSystemManager()

Page({
  data: {
    steps: [],
    stepNames: [],
    stepIndex: 0,
    sn: '',
    operator: '',
    note: '',
    photos: [],
    keepPhotos: 30,
    uploading: false,
    errorMsg: '',
    loaded: false
  },

  onLoad() {
    const s = settings.get()
    const steps = (C.steps || []).map((x) => ({ code: x.code, name: x.name }))
    this.setData({
      steps: steps,
      stepNames: steps.map((x) => x.code + ' · ' + x.name),
      sn: 'SN-' + this.todayTag() + '-001',
      operator: s.operator,
      keepPhotos: Number(s.keepPhotos) || 30
    })
  },

  onShow() {
    this.loadPhotos()
  },

  todayTag() {
    const d = new Date()
    const p = (n) => (n < 10 ? '0' : '') + n
    return '' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate())
  },

  onInput(e) {
    const patch = {}
    patch[e.currentTarget.dataset.field] = e.detail.value
    this.setData(patch)
  },

  onStepChange(e) {
    this.setData({ stepIndex: Number(e.detail.value) })
  },

  loadPhotos() {
    const self = this
    photoStore.list().then((res) => {
      self.setData({ loaded: true })
      if (res.error) {
        self.setData({ errorMsg: res.error.message || '照片加载失败' })
        return
      }
      const rows = (res.data || []).slice(-60).reverse().map((r) => ({
        id: r.id,
        op: r.op_code,
        note: r.note || '',
        time: r.photo_time || '',
        url: r.image_url || ''
      }))
      self.setData({ photos: rows, errorMsg: '' })
    }).catch((err) => {
      self.setData({ loaded: true, errorMsg: (err && err.message) || '照片加载失败' })
    })
  },

  takePhoto() {
    const self = this
    if (this.data.uploading) return
    const s = settings.get()
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['camera', 'album'],
      success(res) {
        const file = res.tempFiles && res.tempFiles[0]
        if (!file) return
        self.uploadOne(file.tempFilePath, s)
      },
      fail(err) {
        if (err && err.errMsg && err.errMsg.indexOf('cancel') >= 0) return
        self.setData({ errorMsg: '拍照取消或失败' })
      }
    })
  },

  uploadOne(tempPath, cfg) {
    const self = this
    this.setData({ uploading: true, errorMsg: '' })
    wx.showLoading({ title: '压缩上传中…', mask: true })

    const doRead = function (path) {
      fs.readFile({
        filePath: path,
        encoding: 'base64',
        success(r) {
          const ext = (path.split('.').pop() || 'jpg').toLowerCase()
          const mime = ext === 'png' ? 'image/png' : 'image/jpeg'
          const dataUrl = 'data:' + mime + ';base64,' + r.data
          self.persist(dataUrl, cfg)
        },
        fail() {
          wx.hideLoading()
          self.setData({ uploading: false, errorMsg: '读取照片失败' })
        }
      })
    }

    wx.compressImage({
      src: tempPath,
      quality: Number(cfg.quality) || 70,
      success(r) { doRead(r.tempFilePath) },
      fail() { doRead(tempPath) }
    })
  },

  persist(dataUrl, cfg) {
    const self = this
    const step = this.data.steps[this.data.stepIndex] || { code: 'OP01', name: '' }
    const payload = {
      op_code: step.code,
      op_name: step.name,
      note: (this.data.note || '').trim() || '过程记录',
      photo_time: nowText(),
      storage_path: 'qc/' + step.code + '/' + Date.now() + '.jpg',
      image_url: dataUrl,
      sn: (this.data.sn || '').trim(),
      operator: (this.data.operator || '').trim() || '录入员'
    }

    savePhoto(payload).then((res) => {
      wx.hideLoading()
      self.setData({ uploading: false })
      if (res.error) {
        self.setData({ errorMsg: res.error.message || '上传失败' })
        return
      }
      self.trimOld(step.code, cfg.keepPhotos || 30)
      wx.showToast({ title: '已同步大屏', icon: 'success' })
      self.setData({ note: '' })
      self.loadPhotos()
    }).catch((err) => {
      wx.hideLoading()
      self.setData({ uploading: false, errorMsg: (err && err.message) || '上传失败' })
    })
  },

  trimOld(opCode, keep) {
    // 云端保留策略：超出 keep 张时删除最早的记录（异步，不阻塞主流程）
    photoStore.list().then((res) => {
      if (res.error || !res.data) return
      const rows = res.data.filter((r) => r.op_code === opCode)
      if (rows.length <= keep) return
      const toDelete = rows.slice(0, rows.length - keep)
      toDelete.forEach((r) => {
        photoStore.remove(r.id).catch(function () {})
      })
    }).catch(function () {})
  },

  preview(e) {
    const url = e.currentTarget.dataset.url
    if (!url) return
    wx.previewImage({ urls: [url], current: url })
  }
})
