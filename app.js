/**
 * AeroQR Studio — Application Logic
 * Implements real-time QR generation, custom image overlay/logo, 
 * exports (PNG, JPEG, SVG), printing, sharing, and local history cache.
 */

document.addEventListener('DOMContentLoaded', () => {
  // --- DOM Elements ---
  const canvas = document.getElementById('qr-canvas');
  const canvasPlaceholder = document.getElementById('canvas-placeholder');
  const previewLoading = document.getElementById('preview-loading');
  const previewCard = document.querySelector('.preview-card');
  
  // Tabs
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabContents = document.querySelectorAll('.tab-content');
  
  // Standard Text / URL inputs
  const inputTextUrl = document.getElementById('input-text-url');
  
  // Wi-Fi inputs
  const wifiSsid = document.getElementById('wifi-ssid');
  const wifiPassword = document.getElementById('wifi-password');
  const wifiSecurity = document.getElementById('wifi-security');
  const wifiHidden = document.getElementById('wifi-hidden');
  
  // Email inputs
  const emailRecipient = document.getElementById('email-recipient');
  const emailSubject = document.getElementById('email-subject');
  const emailBody = document.getElementById('email-body');
  
  // SMS / Call inputs
  const smsPhone = document.getElementById('sms-phone');
  const smsMessage = document.getElementById('sms-message');
  const smsGroupMessage = document.getElementById('group-sms-message');
  const subTabBtns = document.querySelectorAll('.sub-tab-btn');
  
  // vCard inputs
  const vcardFn = document.getElementById('vcard-fn');
  const vcardLn = document.getElementById('vcard-ln');
  const vcardPhone = document.getElementById('vcard-phone');
  const vcardEmail = document.getElementById('vcard-email');
  const vcardOrg = document.getElementById('vcard-org');
  const vcardTitle = document.getElementById('vcard-title');
  const vcardAddress = document.getElementById('vcard-address');
  const vcardCity = document.getElementById('vcard-city');
  const vcardUrl = document.getElementById('vcard-url');
  
  // Accordions
  const accordionHeaders = document.querySelectorAll('.accordion-header');
  
  // Color controls
  const colorFg = document.getElementById('color-foreground');
  const colorBg = document.getElementById('color-background');
  const lblFgColor = document.getElementById('lbl-fg-color');
  const lblBgColor = document.getElementById('lbl-bg-color');
  const transparentBgCheckbox = document.getElementById('transparent-bg');
  const presetsContainer = document.getElementById('presets-container');
  
  // Size & Margins
  const qrSizeSlider = document.getElementById('qr-size');
  const qrMarginSlider = document.getElementById('qr-margin');
  const valQrSize = document.getElementById('val-qr-size');
  const valQrMargin = document.getElementById('val-qr-margin');
  const qrEccSelect = document.getElementById('qr-ecc');
  
  // Logo Upload
  const logoDropzone = document.getElementById('logo-dropzone');
  const logoInput = document.getElementById('logo-input');
  const btnSelectFile = document.getElementById('btn-select-file');
  const logoPreviewContainer = document.getElementById('logo-preview-container');
  const logoImgPreview = document.getElementById('logo-img-preview');
  const logoFilename = document.getElementById('logo-filename');
  const btnRemoveLogo = document.getElementById('btn-remove-logo');
  
  // Actions Panel
  const btnDownload = document.getElementById('btn-download');
  const btnDownloadDropdown = document.getElementById('btn-download-dropdown');
  const downloadDropdownMenu = document.getElementById('download-dropdown-menu');
  const dlPng = document.getElementById('dl-png');
  const dlJpeg = document.getElementById('dl-jpeg');
  const dlSvg = document.getElementById('dl-svg');
  const btnCopy = document.getElementById('btn-copy');
  const btnPrint = document.getElementById('btn-print');
  const btnShare = document.getElementById('btn-share');
  
  // History Drawer
  const btnToggleHistory = document.getElementById('btn-toggle-history');
  const btnCloseHistory = document.getElementById('btn-close-history');
  const historyDrawer = document.getElementById('history-drawer');
  const historyDrawerOverlay = document.getElementById('history-drawer-overlay');
  const historyEmptyState = document.getElementById('history-empty-state');
  const historyItemsList = document.getElementById('history-items-list');
  const historyFooter = document.getElementById('history-footer');
  const btnClearHistory = document.getElementById('btn-clear-history');
  
  // Theme Toggle
  const themeToggleBtn = document.getElementById('theme-toggle');
  
  // Toast Container
  const toastContainer = document.getElementById('toast-container');

  // --- App State ---
  let activeTab = 'url';
  let smsMode = 'sms'; // 'sms' or 'phone'
  let logoImage = null; // Image object
  let previousEcc = 'M';
  let history = [];
  let isGenerating = false;
  let qrDebounceTimeout = null;

  // --- Initialize App ---
  initTheme();
  loadHistoryFromStorage();
  generateQR(true); // Initial generation

  // --- Theme Logic ---
  function initTheme() {
    const savedTheme = localStorage.getItem('aeroqr-theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
  }

  themeToggleBtn.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('aeroqr-theme', newTheme);
    showToast(`Switched to ${newTheme} mode`, 'success');
  });

  // --- Tabs Navigation ---
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.getAttribute('data-tab');
      if (tabId === activeTab) return;
      
      // Update UI state
      tabBtns.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));
      
      btn.classList.add('active');
      document.getElementById(`content-${tabId}`).classList.add('active');
      
      activeTab = tabId;
      triggerQRUpdate();
    });
  });

  // Sub tab navigation (SMS / Call)
  subTabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-mode');
      if (mode === smsMode) return;

      subTabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      if (mode === 'phone') {
        smsGroupMessage.classList.add('hidden');
      } else {
        smsGroupMessage.classList.remove('hidden');
      }

      smsMode = mode;
      triggerQRUpdate();
    });
  });

  // --- Input Change Observers ---
  const allInputElements = [
    inputTextUrl, wifiSsid, wifiPassword, wifiSecurity, wifiHidden,
    emailRecipient, emailSubject, emailBody, smsPhone, smsMessage,
    vcardFn, vcardLn, vcardPhone, vcardEmail, vcardOrg, vcardTitle,
    vcardAddress, vcardCity, vcardUrl
  ];

  allInputElements.forEach(element => {
    if (!element) return;
    const eventType = element.tagName === 'SELECT' || element.type === 'checkbox' ? 'change' : 'input';
    element.addEventListener(eventType, () => triggerQRUpdate());
  });

  // --- Accordion Logic ---
  accordionHeaders.forEach(header => {
    header.addEventListener('click', () => {
      const item = header.parentElement;
      const isExpanded = item.classList.contains('expanded');
      
      // Close other accordions optionally or keep them independent. Let's keep them independent.
      if (isExpanded) {
        item.classList.remove('expanded');
        header.setAttribute('aria-expanded', 'false');
        header.querySelector('.chevron-icon').className = 'fa-solid fa-chevron-down chevron-icon';
      } else {
        item.classList.add('expanded');
        header.setAttribute('aria-expanded', 'true');
        header.querySelector('.chevron-icon').className = 'fa-solid fa-chevron-up chevron-icon';
      }
    });
  });

  // --- Color Configurations ---
  colorFg.addEventListener('input', (e) => {
    lblFgColor.textContent = e.target.value;
    // De-activate presets if custom color picked
    document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
    triggerQRUpdate();
  });

  colorBg.addEventListener('input', (e) => {
    lblBgColor.textContent = e.target.value;
    document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
    triggerQRUpdate();
  });

  transparentBgCheckbox.addEventListener('change', (e) => {
    const isChecked = e.target.checked;
    colorBg.disabled = isChecked;
    if (isChecked) {
      previewCard.classList.add('transparent-preview');
    } else {
      previewCard.classList.remove('transparent-preview');
    }
    triggerQRUpdate();
  });

  // Color presets selection
  presetsContainer.addEventListener('click', (e) => {
    const btn = e.target.closest('.preset-btn');
    if (!btn) return;

    document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const fgValue = btn.getAttribute('data-fg');
    const bgValue = btn.getAttribute('data-bg');

    colorFg.value = fgValue;
    lblFgColor.textContent = fgValue;
    
    colorBg.value = bgValue;
    lblBgColor.textContent = bgValue;
    colorBg.disabled = false;
    transparentBgCheckbox.checked = false;
    previewCard.classList.remove('transparent-preview');

    triggerQRUpdate();
  });

  // --- Size & Margin Observers ---
  qrSizeSlider.addEventListener('input', (e) => {
    const size = e.target.value;
    valQrSize.textContent = `${size} × ${size} px`;
    triggerQRUpdate();
  });

  qrMarginSlider.addEventListener('input', (e) => {
    const margin = e.target.value;
    let label = margin;
    if (margin == 0) label = "0 (No Margin)";
    else if (margin <= 2) label = `${margin} (Compact)`;
    else if (margin <= 4) label = `${margin} (Medium)`;
    else label = `${margin} (Wide)`;
    valQrMargin.textContent = label;
    triggerQRUpdate();
  });

  qrEccSelect.addEventListener('change', () => {
    if (!logoImage) {
      previousEcc = qrEccSelect.value;
    }
    triggerQRUpdate();
  });

  // --- Brand Logo Upload Logic ---
  // Trigger file browser on click
  btnSelectFile.addEventListener('click', () => logoInput.click());
  logoDropzone.addEventListener('click', (e) => {
    if (e.target !== btnSelectFile) {
      logoInput.click();
    }
  });

  // Drag and drop overlay styles
  ['dragenter', 'dragover'].forEach(eventName => {
    logoDropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      logoDropzone.classList.add('dragover');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    logoDropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      logoDropzone.classList.remove('dragover');
    }, false);
  });

  // Handle dropped files
  logoDropzone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files.length) {
      handleLogoFile(files[0]);
    }
  });

  // Handle file select
  logoInput.addEventListener('change', (e) => {
    if (e.target.files.length) {
      handleLogoFile(e.target.files[0]);
    }
  });

  function handleLogoFile(file) {
    if (!file.type.match('image/png') && !file.type.match('image/jpeg')) {
      showToast('Invalid format. Please upload a PNG or JPG image.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('File is too large. Maximum size is 2MB.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        logoImage = img;
        logoFilename.textContent = file.name;
        logoImgPreview.src = event.target.result;
        
        logoDropzone.classList.add('hidden');
        logoPreviewContainer.classList.remove('hidden');

        // High ECC is required to make sure the QR parses correctly with a logo overlay
        previousEcc = qrEccSelect.value;
        qrEccSelect.value = 'H';
        qrEccSelect.disabled = true;

        showToast('Logo uploaded. High ECC enabled.', 'success');
        triggerQRUpdate();
      };
    };
  }

  // Remove Logo
  btnRemoveLogo.addEventListener('click', (e) => {
    e.stopPropagation();
    logoImage = null;
    logoInput.value = '';
    logoImgPreview.src = '';
    
    logoPreviewContainer.classList.add('hidden');
    logoDropzone.classList.remove('hidden');

    qrEccSelect.disabled = false;
    qrEccSelect.value = previousEcc;

    showToast('Logo removed', 'success');
    triggerQRUpdate();
  });

  // --- QR Code Content Engine ---
  function getQRTextContent() {
    switch (activeTab) {
      case 'url':
        return inputTextUrl.value.trim();
      
      case 'wifi':
        const ssid = wifiSsid.value.trim();
        const pwd = wifiPassword.value;
        const security = wifiSecurity.value;
        const isHidden = wifiHidden.checked;
        if (!ssid) return '';
        // Wi-Fi QR Protocol: WIFI:S:SSID;T:SEC;P:PASSWORD;H:HIDDEN;;
        return `WIFI:S:${escapeWifiString(ssid)};T:${security};P:${escapeWifiString(pwd)};H:${isHidden ? 'true' : 'false'};;`;
      
      case 'email':
        const to = emailRecipient.value.trim();
        const subject = emailSubject.value.trim();
        const body = emailBody.value;
        if (!to) return '';
        
        let mailto = `mailto:${to}`;
        const params = [];
        if (subject) params.push(`subject=${encodeURIComponent(subject)}`);
        if (body) params.push(`body=${encodeURIComponent(body)}`);
        if (params.length) mailto += `?${params.join('&')}`;
        return mailto;

      case 'sms':
        const phone = smsPhone.value.trim();
        const msg = smsMessage.value;
        if (!phone) return '';
        
        if (smsMode === 'phone') {
          return `tel:${phone}`;
        } else {
          return `SMSTO:${phone}:${msg}`;
        }

      case 'vcard':
        const fn = vcardFn.value.trim();
        const ln = vcardLn.value.trim();
        const cell = vcardPhone.value.trim();
        const workEmail = vcardEmail.value.trim();
        const company = vcardOrg.value.trim();
        const title = vcardTitle.value.trim();
        const street = vcardAddress.value.trim();
        const cityState = vcardCity.value.trim();
        const web = vcardUrl.value.trim();

        if (!fn && !ln) return '';

        let vCard = 'BEGIN:VCARD\nVERSION:3.0\n';
        vCard += `N:${ln};${fn};;;\n`;
        vCard += `FN:${fn} ${ln}\n`;
        if (company) vCard += `ORG:${company}\n`;
        if (title) vCard += `TITLE:${title}\n`;
        if (cell) vCard += `TEL;TYPE=CELL:${cell}\n`;
        if (workEmail) vCard += `EMAIL;TYPE=WORK,INTERNET:${workEmail}\n`;
        if (street || cityState) vCard += `ADR;TYPE=WORK:;;${street};${cityState};;;\n`;
        if (web) vCard += `URL:${web}\n`;
        vCard += 'END:VCARD';
        return vCard;
      
      default:
        return '';
    }
  }

  function escapeWifiString(val) {
    if (!val) return '';
    // Escape backslashes, colons, semicolons, and commas
    return val.replace(/\\/g, '\\\\')
              .replace(/;/g, '\\;')
              .replace(/:/g, '\\:')
              .replace(/,/g, '\\,');
  }

  // --- Real-time Generation Debouncer ---
  function triggerQRUpdate() {
    clearTimeout(qrDebounceTimeout);
    qrDebounceTimeout = setTimeout(() => {
      generateQR();
    }, 150);
  }

  // --- QR Generator Engine ---
  async function generateQR(isInitial = false) {
    const textContent = getQRTextContent();
    
    if (!textContent) {
      canvas.classList.add('hidden');
      canvasPlaceholder.classList.remove('hidden');
      return;
    }

    canvasPlaceholder.classList.add('hidden');
    canvas.classList.remove('hidden');

    if (!isInitial) {
      previewLoading.classList.add('active');
    }

    const width = parseInt(qrSizeSlider.value);
    const margin = parseInt(qrMarginSlider.value);
    const ecc = qrEccSelect.value;
    const fg = colorFg.value;
    const bg = transparentBgCheckbox.checked ? '#00000000' : colorBg.value;

    const qrOptions = {
      width: width,
      margin: margin,
      color: {
        dark: fg,
        light: bg
      },
      errorCorrectionLevel: ecc
    };

    try {
      // Library renders directly onto canvas
      await QRCode.toCanvas(canvas, textContent, qrOptions);

      // Draw custom logo overlay if loaded
      if (logoImage) {
        drawLogoOverlay();
      }
    } catch (err) {
      console.error(err);
      showToast('Error generating QR code. Try reducing margins or data size.', 'error');
    } finally {
      previewLoading.classList.remove('active');
    }
  }

  // Draws logo at the center of the canvas with a clean card backing (shield)
  function drawLogoOverlay() {
    const ctx = canvas.getContext('2d');
    const qrWidth = canvas.width;
    const qrHeight = canvas.height;

    // Design specifications
    const logoScale = 0.22; // Safe ratio (max 25%)
    const logoW = qrWidth * logoScale;
    const logoH = qrHeight * logoScale;
    const x = (qrWidth - logoW) / 2;
    const y = (qrHeight - logoH) / 2;

    // Draw solid shield card to block modules behind it
    const padding = 8;
    const shieldX = x - padding;
    const shieldY = y - padding;
    const shieldW = logoW + (padding * 2);
    const shieldH = logoH + (padding * 2);
    const radius = 10;

    ctx.fillStyle = transparentBgCheckbox.checked ? '#ffffff' : colorBg.value;
    
    // Draw rounded background shield
    drawRoundedRect(ctx, shieldX, shieldY, shieldW, shieldH, radius);
    ctx.fill();

    // Draw simple border on shield for separation (optional but helps visually)
    ctx.strokeStyle = colorFg.value;
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, shieldX, shieldY, shieldW, shieldH, radius);
    ctx.stroke();

    // Draw branding image
    ctx.drawImage(logoImage, x, y, logoW, logoH);
  }

  // Standard Canvas Rounded Rect polyfill helper
  function drawRoundedRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  // --- Downloads Panel & Drops ---
  // Toggle formats dropdown
  btnDownloadDropdown.addEventListener('click', (e) => {
    e.stopPropagation();
    downloadDropdownMenu.classList.toggle('active');
  });

  // Close dropdown on click outside
  document.addEventListener('click', () => {
    downloadDropdownMenu.classList.remove('active');
  });

  // Download trigger
  btnDownload.addEventListener('click', () => downloadQR('png'));
  dlPng.addEventListener('click', () => downloadQR('png'));
  dlJpeg.addEventListener('click', () => downloadQR('jpeg'));
  dlSvg.addEventListener('click', () => downloadQR('svg'));

  function getFilename() {
    const timestamp = new Date().toISOString().slice(0, 10);
    let title = activeTab;
    if (activeTab === 'url' && inputTextUrl.value) {
      try {
        const domain = new URL(inputTextUrl.value).hostname;
        title = domain.replace('www.', '') || 'link';
      } catch {
        title = 'link';
      }
    } else if (activeTab === 'wifi' && wifiSsid.value) {
      title = `wifi-${wifiSsid.value}`;
    }
    return `aeroqr-${title}-${timestamp}`;
  }

  function downloadQR(format) {
    const textContent = getQRTextContent();
    if (!textContent) {
      showToast('Please enter content first', 'error');
      return;
    }

    saveToHistory(textContent);

    if (format === 'svg') {
      downloadSVG(textContent);
      return;
    }

    // Handle PNG and JPEG
    const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const extension = format === 'jpeg' ? 'jpg' : 'png';

    // Temp canvas for JPEGs (to support background filling since JPEG doesn't support transparent canvas default alpha)
    let exportCanvas = canvas;
    if (format === 'jpeg' && transparentBgCheckbox.checked) {
      exportCanvas = document.createElement('canvas');
      exportCanvas.width = canvas.width;
      exportCanvas.height = canvas.height;
      const exportCtx = exportCanvas.getContext('2d');
      exportCtx.fillStyle = '#ffffff'; // force white instead of transparency
      exportCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
      exportCtx.drawImage(canvas, 0, 0);
    } else if (format === 'jpeg') {
      // Solid color fills work fine normally, but safety draw just in case
      exportCanvas = document.createElement('canvas');
      exportCanvas.width = canvas.width;
      exportCanvas.height = canvas.height;
      const exportCtx = exportCanvas.getContext('2d');
      exportCtx.fillStyle = colorBg.value;
      exportCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
      exportCtx.drawImage(canvas, 0, 0);
    }

    try {
      const dataUrl = exportCanvas.toDataURL(mimeType, 1.0);
      const link = document.createElement('a');
      link.download = `${getFilename()}.${extension}`;
      link.href = dataUrl;
      link.click();
      showToast(`QR Code downloaded as ${format.toUpperCase()}`, 'success');
    } catch (err) {
      console.error(err);
      showToast('Error exporting file', 'error');
    }
  }

  // Custom SVG rendering using library's string format (keeps logo in center via SVG elements if logo exists)
  function downloadSVG(text) {
    const margin = parseInt(qrMarginSlider.value);
    const ecc = qrEccSelect.value;
    const fg = colorFg.value;
    const bg = transparentBgCheckbox.checked ? 'none' : colorBg.value;

    const svgOptions = {
      type: 'svg',
      margin: margin,
      color: {
        dark: fg,
        light: bg
      },
      errorCorrectionLevel: ecc
    };

    QRCode.toString(text, svgOptions, (err, svgString) => {
      if (err) {
        showToast('Error building SVG', 'error');
        return;
      }

      // If branding logo exists, we manipulate the SVG DOM to inject the logo image
      if (logoImage) {
        const parser = new DOMParser();
        const svgDoc = parser.parseFromString(svgString, 'image/svg+xml');
        const svgEl = svgDoc.documentElement;
        
        // Retrieve viewport bounds
        const viewBox = svgEl.getAttribute('viewBox').split(' ');
        const w = parseFloat(viewBox[2]);
        const h = parseFloat(viewBox[3]);

        // Draw background shield
        const logoSize = w * 0.22;
        const pad = logoSize * 0.15;
        const shieldX = (w - logoSize) / 2 - pad;
        const shieldY = (h - logoSize) / 2 - pad;
        const shieldSize = logoSize + (pad * 2);

        // SVG background card
        const shieldEl = svgDoc.createElementNS('http://www.w3.org/2000/svg', 'rect');
        shieldEl.setAttribute('x', shieldX);
        shieldEl.setAttribute('y', shieldY);
        shieldEl.setAttribute('width', shieldSize);
        shieldEl.setAttribute('height', shieldSize);
        shieldEl.setAttribute('rx', shieldSize * 0.15); // rounded border
        shieldEl.setAttribute('ry', shieldSize * 0.15);
        shieldEl.setAttribute('fill', transparentBgCheckbox.checked ? '#ffffff' : bg);
        shieldEl.setAttribute('stroke', fg);
        shieldEl.setAttribute('stroke-width', '0.2');
        svgEl.appendChild(shieldEl);

        // SVG Logo Image overlay
        const imgEl = svgDoc.createElementNS('http://www.w3.org/2000/svg', 'image');
        imgEl.setAttribute('x', (w - logoSize) / 2);
        imgEl.setAttribute('y', (h - logoSize) / 2);
        imgEl.setAttribute('width', logoSize);
        imgEl.setAttribute('height', logoSize);
        imgEl.setAttribute('href', logoImage.src);
        svgEl.appendChild(imgEl);

        svgString = new XMLSerializer().serializeToString(svgEl);
      }

      const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${getFilename()}.svg`;
      link.click();
      
      URL.revokeObjectURL(url);
      showToast('QR Code downloaded as SVG', 'success');
    });
  }

  // --- Copy to Clipboard ---
  btnCopy.addEventListener('click', () => {
    const textContent = getQRTextContent();
    if (!textContent) {
      showToast('Please enter content first', 'error');
      return;
    }

    saveToHistory(textContent);

    canvas.toBlob((blob) => {
      try {
        const item = new ClipboardItem({ 'image/png': blob });
        navigator.clipboard.write([item]).then(() => {
          showToast('Image copied to clipboard!', 'success');
        }).catch(err => {
          console.warn('Direct Image copy failed, writing DataUrl instead.', err);
          copyFallback();
        });
      } catch (err) {
        copyFallback();
      }
    }, 'image/png');
  });

  function copyFallback() {
    try {
      const dataUrl = canvas.toDataURL();
      navigator.clipboard.writeText(dataUrl).then(() => {
        showToast('QR Image Data copied to clipboard!', 'success');
      }).catch(() => {
        showToast('Clipboard copy failed. Try downloading instead.', 'error');
      });
    } catch {
      showToast('Canvas copy failed.', 'error');
    }
  }

  // --- Print Handler ---
  btnPrint.addEventListener('click', () => {
    const textContent = getQRTextContent();
    if (!textContent) {
      showToast('Please enter content first', 'error');
      return;
    }
    saveToHistory(textContent);
    window.print();
  });

  // --- Share Handler ---
  btnShare.addEventListener('click', async () => {
    const textContent = getQRTextContent();
    if (!textContent) {
      showToast('Please enter content first', 'error');
      return;
    }

    saveToHistory(textContent);

    if (navigator.share) {
      canvas.toBlob(async (blob) => {
        const file = new File([blob], `${getFilename()}.png`, { type: 'image/png' });
        try {
          await navigator.share({
            title: 'AeroQR Code Generator',
            text: 'Scannable custom QR code generated via AeroQR.',
            files: [file]
          });
          showToast('Shared successfully!', 'success');
        } catch (err) {
          if (err.name !== 'AbortError') {
            showToast('Error sharing QR Code', 'error');
          }
        }
      }, 'image/png');
    } else {
      // Fallback: Copy URL/Raw text to clipboard
      navigator.clipboard.writeText(textContent).then(() => {
        showToast('Raw QR code text content copied to clipboard!', 'success');
      });
    }
  });

  // --- History Drawer Operations ---
  btnToggleHistory.addEventListener('click', openHistoryDrawer);
  btnCloseHistory.addEventListener('click', closeHistoryDrawer);
  historyDrawerOverlay.addEventListener('click', closeHistoryDrawer);

  function openHistoryDrawer() {
    historyDrawer.classList.add('active');
    historyDrawerOverlay.classList.add('active');
    renderHistoryItems();
  }

  function closeHistoryDrawer() {
    historyDrawer.classList.remove('active');
    historyDrawerOverlay.classList.remove('active');
  }

  function saveToHistory(content) {
    // Avoid storing immediate duplicates
    if (history.length > 0 && history[0].content === content) return;

    const timestamp = new Date().toISOString();
    
    // Save minimal configuration to rebuild
    const historyItem = {
      id: Date.now(),
      tab: activeTab,
      smsMode: smsMode,
      content: content,
      time: timestamp,
      settings: {
        fg: colorFg.value,
        bg: transparentBgCheckbox.checked ? '#00000000' : colorBg.value,
        transparent: transparentBgCheckbox.checked,
        size: qrSizeSlider.value,
        margin: qrMarginSlider.value,
        ecc: qrEccSelect.value
      }
    };

    history.unshift(historyItem);
    
    // Cap history limit at 20 entries
    if (history.length > 20) {
      history.pop();
    }

    localStorage.setItem('aeroqr-history', JSON.stringify(history));
  }

  function loadHistoryFromStorage() {
    const raw = localStorage.getItem('aeroqr-history');
    if (raw) {
      try {
        history = JSON.parse(raw);
      } catch {
        history = [];
      }
    }
  }

  function renderHistoryItems() {
    historyItemsList.innerHTML = '';
    
    if (history.length === 0) {
      historyEmptyState.classList.remove('hidden');
      historyFooter.classList.add('hidden');
      return;
    }

    historyEmptyState.classList.add('hidden');
    historyFooter.classList.remove('hidden');

    history.forEach(item => {
      const li = document.createElement('li');
      li.className = 'history-item';
      li.setAttribute('data-id', item.id);

      const typeIcon = getTypeIcon(item.tab);
      const titleText = formatHistoryTitle(item);
      const timeStr = getRelativeTimeString(new Date(item.time));

      li.innerHTML = `
        <div class="history-item-icon">
          <i class="${typeIcon}"></i>
        </div>
        <div class="history-item-details">
          <span class="history-item-title">${titleText}</span>
          <span class="history-item-desc">${item.content}</span>
          <span class="history-item-time">${timeStr}</span>
        </div>
        <div class="history-item-actions">
          <button class="btn btn-icon btn-secondary btn-sm btn-delete-item" title="Delete item" data-id="${item.id}">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      `;

      // Item clicking loads the configurations
      li.addEventListener('click', (e) => {
        if (e.target.closest('.btn-delete-item')) return; // let delete logic trigger instead
        loadHistoryItem(item);
        closeHistoryDrawer();
      });

      // Delete single item handler
      li.querySelector('.btn-delete-item').addEventListener('click', (e) => {
        e.stopPropagation();
        deleteHistoryItem(item.id);
      });

      historyItemsList.appendChild(li);
    });
  }

  function getTypeIcon(tab) {
    switch (tab) {
      case 'url': return 'fa-solid fa-link';
      case 'wifi': return 'fa-solid fa-wifi';
      case 'email': return 'fa-solid fa-envelope';
      case 'sms': return 'fa-solid fa-comment-sms';
      case 'vcard': return 'fa-solid fa-address-card';
      default: return 'fa-solid fa-qrcode';
    }
  }

  function formatHistoryTitle(item) {
    switch (item.tab) {
      case 'url': return 'Web Link / Text';
      case 'wifi': return 'Wi-Fi Network';
      case 'email': return 'Email Message';
      case 'sms': return item.smsMode === 'phone' ? 'Phone Call' : 'SMS Message';
      case 'vcard': return 'Business Card (vCard)';
      default: return 'QR Code';
    }
  }

  function loadHistoryItem(item) {
    // Switch tabs
    activeTab = item.tab;
    tabBtns.forEach(btn => {
      if (btn.getAttribute('data-tab') === activeTab) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    tabContents.forEach(c => {
      if (c.id === `content-${activeTab}`) {
        c.classList.add('active');
      } else {
        c.classList.remove('active');
      }
    });

    // Populate fields
    if (item.tab === 'url') {
      inputTextUrl.value = item.content;
    } else if (item.tab === 'wifi') {
      // Decode WIFI:S:SSID;T:SEC;P:PASSWORD;H:HIDDEN;;
      const ssidMatch = item.content.match(/S:((?:[^;\\]|\\.)*);/);
      const securityMatch = item.content.match(/T:((?:[^;\\]|\\.)*);/);
      const pwdMatch = item.content.match(/P:((?:[^;\\]|\\.)*);/);
      const hiddenMatch = item.content.match(/H:((?:[^;\\]|\\.)*);/);

      wifiSsid.value = ssidMatch ? unescapeWifiString(ssidMatch[1]) : '';
      wifiSecurity.value = securityMatch ? securityMatch[1] : 'WPA';
      wifiPassword.value = pwdMatch ? unescapeWifiString(pwdMatch[1]) : '';
      wifiHidden.checked = hiddenMatch ? hiddenMatch[1] === 'true' : false;
    } else if (item.tab === 'email') {
      // Decode mailto:email?subject=sub&body=body
      const mailtoMatch = item.content.match(/^mailto:([^?]*)/);
      emailRecipient.value = mailtoMatch ? mailtoMatch[1] : '';

      const queryParams = new URLSearchParams(item.content.includes('?') ? item.content.split('?')[1] : '');
      emailSubject.value = queryParams.get('subject') || '';
      emailBody.value = queryParams.get('body') || '';
    } else if (item.tab === 'sms') {
      smsMode = item.smsMode;
      subTabBtns.forEach(b => {
        if (b.getAttribute('data-mode') === smsMode) {
          b.classList.add('active');
        } else {
          b.classList.remove('active');
        }
      });

      if (smsMode === 'phone') {
        smsGroupMessage.classList.add('hidden');
        smsPhone.value = item.content.replace('tel:', '');
      } else {
        smsGroupMessage.classList.remove('hidden');
        // Decode SMSTO:phone:message
        const smsMatch = item.content.match(/^SMSTO:([^:]*):(.*)$/);
        if (smsMatch) {
          smsPhone.value = smsMatch[1];
          smsMessage.value = smsMatch[2];
        }
      }
    } else if (item.tab === 'vcard') {
      // Parse vCard text content to restore fields
      const lines = item.content.split('\n');
      let fn = '', ln = '', cell = '', email = '', org = '', title = '', adr = '', url = '';

      lines.forEach(line => {
        if (line.startsWith('FN:')) fn = line.substring(3).trim();
        else if (line.startsWith('ORG:')) org = line.substring(4).trim();
        else if (line.startsWith('TITLE:')) title = line.substring(6).trim();
        else if (line.startsWith('TEL;TYPE=CELL:')) cell = line.substring(14).trim();
        else if (line.startsWith('EMAIL;TYPE=WORK,INTERNET:')) email = line.substring(25).trim();
        else if (line.startsWith('URL:')) url = line.substring(4).trim();
        else if (line.startsWith('ADR;TYPE=WORK:')) {
          const parts = line.substring(14).split(';');
          adr = parts[2] || '';
          vcardCity.value = parts[3] || '';
        }
      });

      // Split N: if fn is blank, or use logic
      vcardFn.value = fn ? fn.split(' ')[0] : '';
      vcardLn.value = fn ? fn.split(' ').slice(1).join(' ') : '';
      vcardPhone.value = cell;
      vcardEmail.value = email;
      vcardOrg.value = org;
      vcardTitle.value = title;
      vcardAddress.value = adr;
      vcardUrl.value = url;
    }

    // Populate settings
    colorFg.value = item.settings.fg;
    lblFgColor.textContent = item.settings.fg;
    
    colorBg.value = item.settings.bg === '#00000000' ? '#ffffff' : item.settings.bg;
    lblBgColor.textContent = colorBg.value;

    transparentBgCheckbox.checked = item.settings.transparent;
    colorBg.disabled = item.settings.transparent;
    if (item.settings.transparent) {
      previewCard.classList.add('transparent-preview');
    } else {
      previewCard.classList.remove('transparent-preview');
    }

    qrSizeSlider.value = item.settings.size;
    valQrSize.textContent = `${item.settings.size} × ${item.settings.size} px`;

    qrMarginSlider.value = item.settings.margin;
    valQrMargin.textContent = item.settings.margin;

    qrEccSelect.value = item.settings.ecc;

    // Reset presets indicator
    document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));

    showToast('Loaded configuration from history', 'success');
    triggerQRUpdate();
  }

  function unescapeWifiString(val) {
    if (!val) return '';
    return val.replace(/\\;/g, ';')
              .replace(/\\:/g, ':')
              .replace(/\\,/g, ',')
              .replace(/\\\\/g, '\\');
  }

  function deleteHistoryItem(id) {
    history = history.filter(item => item.id !== id);
    localStorage.setItem('aeroqr-history', JSON.stringify(history));
    renderHistoryItems();
    showToast('Item removed from history', 'success');
  }

  btnClearHistory.addEventListener('click', () => {
    if (confirm('Are you sure you want to clear your generation history?')) {
      history = [];
      localStorage.removeItem('aeroqr-history');
      renderHistoryItems();
      showToast('All history cleared', 'success');
    }
  });

  // Relative Time String Helper
  function getRelativeTimeString(date) {
    const now = new Date();
    const diffMs = now - date;
    const diffMin = Math.floor(diffMs / 60000);
    const diffHrs = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHrs / 24);

    if (diffMin < 1) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHrs < 24) return `${diffHrs}h ago`;
    if (diffDays === 1) return 'Yesterday';
    return `${diffDays} days ago`;
  }

  // --- Toast Notification helper ---
  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    const icon = type === 'success' ? 'fa-circle-check' : 'fa-triangle-exclamation';
    toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${message}</span>`;
    
    toastContainer.appendChild(toast);

    // Fade out after completion
    setTimeout(() => {
      toast.remove();
    }, 3300);
  }
});
