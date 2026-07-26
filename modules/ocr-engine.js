/* ================================================================
   modules/ocr-engine.js — OCR Image Bookmark Engine
   - BarcodeDetector API (native browser)
   - Tesseract.js fallback (CDN loaded on demand)
   - Docker OCR service (optional high-precision)
   ================================================================ */

(function (global) {
  "use strict";

  const OCREngine = {
    _tesseractLoaded: false,
    _tesseractReady: null,

    /* ---------- BarcodeDetector (native) ---------- */
    async detectBarcode(imageSource) {
      if (typeof BarcodeDetector === "undefined") return null;
      try {
        const detector = new BarcodeDetector({
          formats: ["qr_code", "ean_13", "ean_8", "code_128", "code_39", "qr_code", "data_matrix"],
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
          // Return first URL-like barcode
          for (const bc of barcodes) {
            const val = bc.rawValue || "";
            if (/^https?:\/\//i.test(val)) {
              return { type: "url", value: val, format: bc.format, confidence: 95 };
            }
          }
          // Return first non-URL barcode
          const first = barcodes[0];
          return { type: "text", value: first.rawValue || "", format: first.format, confidence: 90 };
        }
      } catch (e) {
        console.warn("[OCR] BarcodeDetector failed:", e.message);
      }
      return null;
    },

    /* ---------- Tesseract.js (CDN fallback) ---------- */
    async loadTesseract() {
      if (this._tesseractLoaded) return;
      if (this._tesseractReady) return this._tesseractReady;

      this._tesseractReady = new Promise((resolve, reject) => {
        // Load Tesseract.js from CDN
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
        script.onload = () => {
          this._tesseractLoaded = true;
          this._tesseractReady = null;
          resolve();
        };
        script.onerror = () => {
          this._tesseractReady = null;
          reject(new Error("Failed to load Tesseract.js"));
        };
        document.head.appendChild(script);
      });
      return this._tesseractReady;
    },

    async ocrWithTesseract(imageSource, langs) {
      await this.loadTesseract();
      const { createWorker } = global.Tesseract;
      const lang = langs || "eng+chi_sim";
      const worker = await createWorker(lang);
      try {
        let imgData;
        if (typeof imageSource === "string") {
          imgData = imageSource; // dataURL
        } else if (imageSource instanceof Blob) {
          imgData = await this._blobToDataURL(imageSource);
        } else if (imageSource instanceof HTMLImageElement) {
          imgData = imageSource.src;
        } else {
          imgData = imageSource;
        }
        const result = await worker.recognize(imgData);
        return {
          text: result.data.text || "",
          confidence: result.data.confidence || 0,
          lines: (result.data.lines || []).map(l => ({
            text: l.text,
            confidence: l.confidence,
            bbox: l.bbox,
          })),
        };
      } finally {
        await worker.terminate();
      }
    },

    _blobToDataURL(blob) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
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
      // Clean trailing punctuation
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

      // Step 3: Tesseract.js fallback
      try {
        const tessResult = await this.ocrWithTesseract(imageSource, options.langs);
        result.text = tessResult.text || "";
        result.urls = this.extractUrls(result.text);
        result.confidence = tessResult.confidence || 0;
        result.source = "tesseract";
        result.raw = tessResult;
      } catch (e) {
        console.warn("[OCR] Tesseract failed:", e.message);
      }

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
