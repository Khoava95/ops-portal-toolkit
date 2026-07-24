// ==UserScript==
// @name         Ops Portal Toolkit - Tổng Hợp Phím Tắt
// @namespace    https://your-company-portal.com/
// @version      1.0.0
// @description  Tổng hợp 5 thao tác tự động: Duyệt phiếu, Duyệt EF, KPD, Lấy link, Huỷ PKD. Chạy bằng phím tắt, chờ element thật, không lỗi khi mạng lag.
// @author       Khoa Vu
// @match        https://your-portal.example.com/*
// @grant        none
// @run-at       document-end
// ==/UserScript==

(function () {
  'use strict';

  /* ============================================================
   * ⚙️ CẤU HÌNH - SỬA Ở ĐÂY KHI PORTAL ĐỔI GIAO DIỆN
   * ============================================================
   * Cách lấy selector: F12 → chuột phải vào nút → Copy → Copy selector
   * Có thể dùng:
   *   - CSS selector:    'button.btn-approve'
   *   - Theo text:       'text=Duyệt'  (helper bên dưới hỗ trợ)
   *   - ID:              '#btn-confirm'
   * ============================================================
   */
  const SELECTORS = {
    // === DUYỆT PHIẾU (thường) ===
    duyetPhieu: {
      btnDuyet: 'button.btn-approve',          // TODO: thay selector thật
      btnXacNhan: 'button.btn-confirm',        // TODO: thay selector thật
    },

    // === DUYỆT PHIẾU EF ===
    duyetPhieuEF: {
      btnDuyet: 'button.btn-approve-ef',       // TODO
      inputLyDo: 'textarea[name="reason"]',    // TODO
      btnXacNhan: 'button.btn-confirm',        // TODO
      noiDungLyDo: 'Giải trình hợp lệ',
    },

    // === KPD HẰNG NGÀY ===
    kpd: {
      btnTaoPhieu: 'button.btn-create',        // TODO
      inputNoiDung: 'textarea.description',    // TODO
      btnLuu: 'button.btn-save',               // TODO
      noiDungMacDinh: 'Chụp lại nội dung theo tiêu chí được yêu cầu',
    },

    // === HUỶ KHÔNG XỬ LÝ PKD ===
    huyPKD: {
      menuHanhDong: 'button.action-menu',      // TODO
      optHuyKXL: 'li.option-cancel',           // TODO
      inputLyDo: 'textarea[name="reason"]',    // TODO
      btnXacNhan: 'button.btn-confirm',        // TODO
      noiDungLyDo: 'Xác nhận loại trừ',
      soLanLap: 50,
      delayGiuaCacLan: 1000, // ms
    },

    // === LẤY LINK PHIẾU ===
    layLink: {
      inputLink: 'input.link-input',           // TODO
      soLanTab: 4,
    },

    // === CHUNG ===
    common: {
      toastSuccess: '.toast-success, .ant-message-success, .notification-success',
      toastError: '.toast-error, .ant-message-error, .notification-error',
    },
  };

  /* ============================================================
   * 🛠️ HELPERS - Các hàm tiện ích (KHÔNG cần sửa)
   * ============================================================ */

  /**
   * Chờ element xuất hiện trong DOM. Thay cho Sleep cứng.
   * Dù mạng lag bao lâu cũng chờ đến khi element hiện ra.
   */
  function waitForElement(selector, timeout = 10000) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(selector);
      if (existing) return resolve(existing);

      const observer = new MutationObserver(() => {
        const el = document.querySelector(selector);
        if (el) {
          observer.disconnect();
          resolve(el);
        }
      });

      observer.observe(document.body, { childList: true, subtree: true });

      setTimeout(() => {
        observer.disconnect();
        reject(new Error(`⏱️ Timeout: không tìm thấy "${selector}" sau ${timeout}ms`));
      }, timeout);
    });
  }

  /** Chờ element rồi click. Có log để debug. */
  async function clickWhenReady(selector, label = '') {
    const el = await waitForElement(selector);
    el.click();
    log(`✓ Click ${label || selector}`);
  }

  /** Chờ element rồi điền text. Dùng native setter để React/Vue nhận event. */
  async function fillWhenReady(selector, text, label = '') {
    const el = await waitForElement(selector);
    const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
                      || Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set;
    if (nativeSetter) {
      nativeSetter.call(el, text);
    } else {
      el.value = text;
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    log(`✓ Điền "${text}" vào ${label || selector}`);
  }

  /** Đợi N mili giây (dùng khi BẮT BUỘC phải chờ animation). */
  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  /* ============================================================
   * 🎛️ STATE - Trạng thái pause/cancel cho loop dài
   * ============================================================ */
  const state = {
    running: false,
    paused: false,
    cancelled: false,
  };

  /* ============================================================
   * 🎨 UI - Bảng thông báo nổi (góc phải dưới)
   * ============================================================ */
  const ui = createUI();

  function createUI() {
    const box = document.createElement('div');
    box.id = 'ops-toolkit-ui';
    box.style.cssText = `
      position: fixed; bottom: 20px; right: 20px; z-index: 999999;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white; padding: 12px 16px; border-radius: 8px;
      font-family: 'Segoe UI', Tahoma, sans-serif; font-size: 13px;
      box-shadow: 0 8px 24px rgba(0,0,0,0.3); min-width: 280px;
      transition: opacity 0.3s; opacity: 0; pointer-events: none;
    `;
    document.body.appendChild(box);

    return {
      show(html, duration = 3000) {
        box.innerHTML = html;
        box.style.opacity = '1';
        clearTimeout(box._t);
        if (duration > 0) {
          box._t = setTimeout(() => (box.style.opacity = '0'), duration);
        }
      },
      hide() {
        box.style.opacity = '0';
      },
    };
  }

  function log(msg) {
    console.log(`[Ops Toolkit] ${msg}`);
    ui.show(`<div style="font-weight:600;margin-bottom:4px">⚡ Ops Toolkit</div><div>${msg}</div>`);
  }

  function logError(msg) {
    console.error(`[Ops Toolkit] ${msg}`);
    ui.show(`<div style="font-weight:600;margin-bottom:4px;color:#ffd1d1">❌ Lỗi</div><div>${msg}</div>`, 5000);
  }

  function logSuccess(msg) {
    console.log(`[Ops Toolkit] ✅ ${msg}`);
    ui.show(`<div style="font-weight:600;margin-bottom:4px;color:#d1ffd1">✅ Hoàn tất</div><div>${msg}</div>`, 4000);
  }

  /* ============================================================
   * 🎯 5 TÁC VỤ CHÍNH
   * ============================================================ */

  // ① DUYỆT PHIẾU (thường)
  async function duyetPhieu() {
    const s = SELECTORS.duyetPhieu;
    log('Bắt đầu: Duyệt phiếu');
    await clickWhenReady(s.btnDuyet, 'nút Duyệt');
    await clickWhenReady(s.btnXacNhan, 'nút Xác nhận');
    logSuccess('Đã duyệt phiếu');
  }

  // ② DUYỆT PHIẾU EF
  async function duyetPhieuEF() {
    const s = SELECTORS.duyetPhieuEF;
    log('Bắt đầu: Duyệt phiếu EF');
    await clickWhenReady(s.btnDuyet, 'nút Duyệt EF');
    await fillWhenReady(s.inputLyDo, s.noiDungLyDo, 'ô lý do');
    await clickWhenReady(s.btnXacNhan, 'nút Xác nhận');
    logSuccess('Đã duyệt phiếu EF');
  }

  // ③ KPD HẰNG NGÀY
  async function taoKPD() {
    const s = SELECTORS.kpd;
    log('Bắt đầu: Tạo phiếu KPD');
    await clickWhenReady(s.btnTaoPhieu, 'nút Tạo phiếu');

    const clipboardText = await navigator.clipboard.readText().catch(() => '');
    if (clipboardText) {
      await fillWhenReady(s.inputNoiDung, clipboardText, 'ô nội dung (từ clipboard)');
    } else {
      await fillWhenReady(s.inputNoiDung, s.noiDungMacDinh, 'ô nội dung (mặc định)');
    }

    await clickWhenReady(s.btnLuu, 'nút Lưu');
    logSuccess('Đã tạo phiếu KPD');
  }

  // ④ LẤY LINK PHIẾU
  async function layLinkPhieu() {
    const s = SELECTORS.layLink;
    log('Bắt đầu: Lấy link phiếu');
    const link = await navigator.clipboard.readText().catch(() => '');
    if (!link) {
      logError('Clipboard rỗng. Hãy copy link trước.');
      return;
    }
    await fillWhenReady(s.inputLink, link, 'ô link');
    for (let i = 0; i < s.soLanTab; i++) {
      document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', bubbles: true }));
      await sleep(150);
    }
    logSuccess('Đã paste và tab xong');
  }

  // ⑤ HUỶ KXL PKD (loop)
  async function huyPKDHangLoat() {
    const s = SELECTORS.huyPKD;
    if (state.running) {
      logError('Đang có 1 vòng lặp chạy. Nhấn Alt+S để dừng trước.');
      return;
    }

    state.running = true;
    state.paused = false;
    state.cancelled = false;

    log(`Bắt đầu loop ${s.soLanLap} lần. Alt+P để pause, Alt+S để dừng.`);

    let thanhCong = 0;
    let thatBai = 0;

    try {
      for (let i = 0; i < s.soLanLap; i++) {
        if (state.cancelled) {
          log(`Đã dừng tại lần ${i}/${s.soLanLap}`);
          break;
        }
        while (state.paused) await sleep(500);

        ui.show(`<div style="font-weight:600">🔄 Đang xử lý ${i + 1}/${s.soLanLap}</div>
                 <div>✅ ${thanhCong} | ❌ ${thatBai}</div>
                 <div style="font-size:11px;margin-top:4px">Alt+P: Pause | Alt+S: Stop</div>`, 0);

        try {
          await clickWhenReady(s.menuHanhDong, 'menu hành động');
          await clickWhenReady(s.optHuyKXL, 'option Huỷ KXL');
          await fillWhenReady(s.inputLyDo, s.noiDungLyDo, 'ô lý do');
          await clickWhenReady(s.btnXacNhan, 'nút Xác nhận');
          await sleep(s.delayGiuaCacLan);
          thanhCong++;
        } catch (err) {
          thatBai++;
          console.warn(`[Ops Toolkit] Lần ${i + 1} thất bại:`, err.message);
          await sleep(s.delayGiuaCacLan);
        }
      }

      logSuccess(`Loop xong: ${thanhCong} thành công / ${thatBai} thất bại`);
    } finally {
      state.running = false;
      state.paused = false;
      state.cancelled = false;
    }
  }

  /* ============================================================
   * ⌨️ ĐĂNG KÝ PHÍM TẮT
   * ============================================================
   * Alt+1 → Duyệt phiếu (thường)
   * Alt+2 → Duyệt phiếu EF
   * Alt+3 → KPD hằng ngày
   * Alt+4 → Lấy link phiếu
   * Alt+5 → Huỷ KXL PKD (loop 50)
   * Alt+P → Pause/Resume loop
   * Alt+S → Stop loop
   * Alt+H → Hiện danh sách phím tắt
   * ============================================================ */
  document.addEventListener('keydown', async (e) => {
    if (!e.altKey || e.ctrlKey || e.shiftKey) return;

    const handlers = {
      '1': duyetPhieu,
      '2': duyetPhieuEF,
      '3': taoKPD,
      '4': layLinkPhieu,
      '5': huyPKDHangLoat,
      'p': () => {
        if (!state.running) return;
        state.paused = !state.paused;
        log(state.paused ? '⏸ Đã pause' : '▶ Đã tiếp tục');
      },
      's': () => {
        if (!state.running) return;
        state.cancelled = true;
        log('🛑 Đang dừng...');
      },
      'h': showHotkeyList,
    };

    const key = e.key.toLowerCase();
    if (handlers[key]) {
      e.preventDefault();
      try {
        await handlers[key]();
      } catch (err) {
        logError(err.message);
      }
    }
  });

  function showHotkeyList() {
    ui.show(`
      <div style="font-weight:600;margin-bottom:8px;font-size:14px">⌨️ Phím Tắt Ops Toolkit</div>
      <div style="line-height:1.8;font-size:12px">
        <div><kbd>Alt+1</kbd> Duyệt phiếu</div>
        <div><kbd>Alt+2</kbd> Duyệt phiếu EF</div>
        <div><kbd>Alt+3</kbd> KPD hằng ngày</div>
        <div><kbd>Alt+4</kbd> Lấy link phiếu</div>
        <div><kbd>Alt+5</kbd> Huỷ KXL PKD (loop 50)</div>
        <div style="margin-top:6px;border-top:1px solid rgba(255,255,255,0.3);padding-top:6px">
          <div><kbd>Alt+P</kbd> Pause/Resume</div>
          <div><kbd>Alt+S</kbd> Stop loop</div>
          <div><kbd>Alt+H</kbd> Hiện bảng này</div>
        </div>
      </div>
    `, 6000);
  }

  // Hiện chào mừng khi load
  setTimeout(() => {
    ui.show(`
      <div style="font-weight:600;margin-bottom:4px">⚡ Ops Toolkit v1.0 đã sẵn sàng</div>
      <div style="font-size:12px">Nhấn <kbd>Alt+H</kbd> để xem danh sách phím tắt</div>
    `, 4000);
  }, 500);

  console.log('%c[Ops Toolkit] Loaded ✅', 'background:#667eea;color:white;padding:4px 8px;border-radius:4px');
})();
