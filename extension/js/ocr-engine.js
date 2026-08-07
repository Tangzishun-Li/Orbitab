
/* ===== MODULE: ocr-engine.js */
/* ================================================================
   modules/ocr-engine.js — OCR Image Bookmark Engine (no external deps)
   - BarcodeDetector API (native browser)
   - Docker OCR service (optional high-precision)
   ================================================================ */

(function (global) {
  "use strict";

  const OCREngine = {
    /* ---------- BarcodeDetector (native) ---------- */
    async detectBarcode(imageSource) {
      if (typeof BarcodeDetector === "undefined") return null;
      try {
        const detector = new BarcodeDetector({
          formats: ["qr_code", "ean_13", "ean_8", "code_128", "code_39", "data_matrix"],
        });
        let img;
        if (typeof imageSource === "string") {
          img = new Image();
          img.src = imageSource;
          await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
        } else if (imageSource instanceof Blob) {
          img = new Image();
          img.src = URL.createObjectURL(imageSource);
          await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
        } else {
          img = imageSource;
        }
        const barcodes = await detector.detect(img);
        if (barcodes.length > 0) {
          for (const bc of barcodes) {
            const val = bc.rawValue || "";
            if (/^https?:\/\//i.test(val)) {
              return { type: "url", value: val, format: bc.format, confidence: 95 };
            }
          }
          const first = barcodes[0];
          return { type: "text", value: first.rawValue || "", format: first.format, confidence: 90 };
        }
      } catch (e) {
        console.warn("[OCR] BarcodeDetector failed:", e.message);
      }
      return null;
    },

    /* ---------- Docker OCR ---------- */
    async ocrWithDocker(imageBlob, dockerUrl, apiKey) {
      const formData = new FormData();
      formData.append("image", imageBlob, "ocr-image.png");
      const headers = {};
      if (apiKey) headers.Authorization = "Bearer " + apiKey;
      const res = await fetch(dockerUrl.replace(/\/+$/, "") + "/api/ocr", {
        method: "POST",
        headers,
        body: formData,
      });
      if (!res.ok) throw new Error("Docker OCR HTTP " + res.status);
      return await res.json();
    },

    /* ---------- URL extraction from text ---------- */
    extractUrls(text) {
      const urlRegex = /https?:\/\/[^\s<>"')\]]+/g;
      const matches = text.match(urlRegex) || [];
      return matches.map(u => u.replace(/[.,;:!?]+$/, ""));
    },

    /* ---------- Full pipeline ---------- */
    async recognize(imageSource, options) {
      options = options || {};
      const result = {
        urls: [],
        text: "",
        confidence: 0,
        source: "",
        raw: null,
      };

      // Step 1: Try BarcodeDetector (fast, native)
      if (!options.skipBarcode) {
        const barcode = await this.detectBarcode(imageSource);
        if (barcode && barcode.type === "url") {
          result.urls = [barcode.value];
          result.text = barcode.value;
          result.confidence = barcode.confidence;
          result.source = "barcode";
          result.raw = barcode;
          return result;
        }
      }

      // Step 2: Try Docker OCR (if configured)
      if (options.dockerUrl) {
        try {
          const blob = imageSource instanceof Blob ? imageSource : await this._toBlob(imageSource);
          const dockerResult = await this.ocrWithDocker(blob, options.dockerUrl, options.apiKey);
          result.text = dockerResult.text || "";
          result.urls = dockerResult.urls || this.extractUrls(result.text);
          result.confidence = dockerResult.confidence || 0;
          result.source = "docker";
          result.raw = dockerResult;
          if (result.urls.length > 0 || result.confidence > 60) return result;
        } catch (e) {
          console.warn("[OCR] Docker OCR failed:", e.message);
        }
      }

      // No available strategy
      result.error = "未检测到二维码/条形码。请配置 Docker OCR 服务以支持普通文字识别。";
      return result;
    },

    _toBlob(source) {
      if (source instanceof Blob) return source;
      if (typeof source === "string" && source.startsWith("data:")) {
        const arr = source.split(",");
        const mimeMatch = arr[0].match(/:(.*?);/);
        const mime = mimeMatch ? mimeMatch[1] : "image/png";
        const bstr = atob(arr[1]);
        const u8arr = new Uint8Array(bstr.length);
        for (let i = 0; i < bstr.length; i++) u8arr[i] = bstr.charCodeAt(i);
        return new Blob([u8arr], { type: mime });
      }
      throw new Error("Cannot convert to Blob");
    },
  };

  global.OCREngine = OCREngine;
})(window);
