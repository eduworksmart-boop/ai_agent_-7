/**
 * 觸控／滑鼠手寫畫布元件（支援筆刷、橡皮擦、復原、清空與 localStorage 自動暫存）
 */

export class HandwritingPad {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.draftKey = options.draftKey || null;
    this.onChange = options.onChange || (() => {});

    this.color = "#17212B";
    this.lineWidth = 3.2;
    this.isEraser = false;
    this.isDrawing = false;
    this.hasInk = false;
    this.history = [];
    this.maxHistory = 25;

    this._initDimensions();
    this._bindEvents();
    this.restoreDraft();
  }

  _initDimensions() {
    const width = 1200;
    const height = 680;
    this.canvas.width = width;
    canvasClearWhite(this.ctx, width, height);
    this.canvas.height = height;
    canvasClearWhite(this.ctx, width, height);
    this._saveHistorySnapshot();
  }

  _bindEvents() {
    this.canvas.style.touchAction = "none";

    this.canvas.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      e.preventDefault();
      this.canvas.setPointerCapture(e.pointerId);
      const pt = this._getPoint(e);
      this.isDrawing = true;
      this.ctx.beginPath();
      this.ctx.moveTo(pt.x, pt.y);
      this._drawDot(pt.x, pt.y);
    });

    this.canvas.addEventListener("pointermove", (e) => {
      if (!this.isDrawing) return;
      e.preventDefault();
      const pt = this._getPoint(e);
      this._strokeTo(pt.x, pt.y);
    });

    const endStroke = (e) => {
      if (!this.isDrawing) return;
      this.isDrawing = false;
      this.ctx.closePath();
      this.hasInk = true;
      this._saveHistorySnapshot();
      this.saveDraft();
      this.onChange({ hasInk: true, savedAt: new Date() });
      try {
        if (this.canvas.hasPointerCapture(e.pointerId)) {
          this.canvas.releasePointerCapture(e.pointerId);
        }
      } catch (_) {}
    };

    this.canvas.addEventListener("pointerup", endStroke);
    this.canvas.addEventListener("pointercancel", endStroke);
  }

  _getPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  _applyBrushStyle() {
    this.ctx.lineCap = "round";
    this.ctx.lineJoin = "round";
    if (this.isEraser) {
      this.ctx.strokeStyle = "#FFFFFF";
      this.ctx.fillStyle = "#FFFFFF";
      this.ctx.lineWidth = Math.max(18, this.lineWidth * 5);
    } else {
      this.ctx.strokeStyle = this.color;
      this.ctx.fillStyle = this.color;
      this.ctx.lineWidth = this.lineWidth;
    }
  }

  _drawDot(x, y) {
    this._applyBrushStyle();
    this.ctx.beginPath();
    this.ctx.arc(x, y, this.ctx.lineWidth / 2, 0, Math.PI * 2);
    this.ctx.fill();
    this.ctx.beginPath();
    this.ctx.moveTo(x, y);
  }

  _strokeTo(x, y) {
    this._applyBrushStyle();
    this.ctx.lineTo(x, y);
    this.ctx.stroke();
  }

  setTool({ color, lineWidth, isEraser }) {
    if (color !== undefined) this.color = color;
    if (lineWidth !== undefined) this.lineWidth = lineWidth;
    if (isEraser !== undefined) this.isEraser = isEraser;
  }

  _saveHistorySnapshot() {
    try {
      const snap = this.canvas.toDataURL("image/png");
      this.history.push(snap);
      if (this.history.length > this.maxHistory) {
        this.history.shift();
      }
    } catch (_) {}
  }

  undo() {
    if (this.history.length <= 1) return false;
    this.history.pop();
    const prev = this.history[this.history.length - 1];
    this._loadDataUrl(prev).then(() => {
      this.hasInk = this.history.length > 1;
      this.saveDraft();
      this.onChange({ hasInk: this.hasInk, savedAt: new Date() });
    });
    return true;
  }

  clear() {
    canvasClearWhite(this.ctx, this.canvas.width, this.canvas.height);
    this.hasInk = false;
    this._saveHistorySnapshot();
    this.clearDraft();
    this.onChange({ hasInk: false, savedAt: new Date() });
  }

  setDraftKey(newKey) {
    this.draftKey = newKey;
    this.restoreDraft();
  }

  saveDraft() {
    if (!this.draftKey) return;
    try {
      if (!this.hasInk) {
        localStorage.removeItem(this.draftKey);
        return;
      }
      const dataUrl = this.canvas.toDataURL("image/jpeg", 0.72);
      localStorage.setItem(this.draftKey, dataUrl);
    } catch (_) {
      // 若 localStorage 容量滿則略過
    }
  }

  restoreDraft() {
    if (!this.draftKey) return;
    try {
      const saved = localStorage.getItem(this.draftKey);
      if (saved) {
        this._loadDataUrl(saved).then(() => {
          this.hasInk = true;
          this.history = [saved];
          this.onChange({ hasInk: true, restored: true });
        });
      }
    } catch (_) {}
  }

  clearDraft() {
    if (!this.draftKey) return;
    try {
      localStorage.removeItem(this.draftKey);
    } catch (_) {}
  }

  _loadDataUrl(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        canvasClearWhite(this.ctx, this.canvas.width, this.canvas.height);
        this.ctx.drawImage(img, 0, 0, this.canvas.width, this.canvas.height);
        resolve();
      };
      img.onerror = () => resolve();
      img.src = url;
    });
  }
}

function canvasClearWhite(ctx, width, height) {
  ctx.save();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}
