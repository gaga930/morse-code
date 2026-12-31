(() => {
  const MORSE_MAP = {
    A: ".-",
    B: "-...",
    C: "-.-.",
    D: "-..",
    E: ".",
    F: "..-.",
    G: "--.",
    H: "....",
    I: "..",
    J: ".---",
    K: "-.-",
    L: ".-..",
    M: "--",
    N: "-.",
    O: "---",
    P: ".--.",
    Q: "--.-",
    R: ".-.",
    S: "...",
    T: "-",
    U: "..-",
    V: "...-",
    W: ".--",
    X: "-..-",
    Y: "-.--",
    Z: "--..",
    0: "-----",
    1: ".----",
    2: "..---",
    3: "...--",
    4: "....-",
    5: ".....",
    6: "-....",
    7: "--...",
    8: "---..",
    9: "----.",
    ".": ".-.-.-",
    ",": "--..--",
    "?": "..--..",
    "'": ".----.",
    "!": "-.-.--",
    "/": "-..-.",
    "(": "-.--.",
    ")": "-.--.-",
    "&": ".-...",
    ":": "---...",
    ";": "-.-.-.",
    "=": "-...-",
    "+": ".-.-.",
    "-": "-....-",
    _: "..--.-",
    '"': ".-..-.",
    $: "...-..-",
    "@": ".--.-.",
  };

  const els = {
    overlay: document.getElementById("flash-overlay"),
    preview: document.getElementById("camera-preview"),
    torchDot: document.getElementById("torch-dot"),
    torchStatus: document.getElementById("torch-status"),
    torchHint: document.getElementById("torch-hint"),
    enableTorch: document.getElementById("enable-torch"),
    testFlash: document.getElementById("test-flash"),
    torchCard: document.getElementById("torch-card"),
    torchPanel: document.getElementById("torch-panel"),
    torchToggle: document.getElementById("torch-toggle"),
    torchSummary: document.getElementById("torch-summary"),
    torchSummaryDot: document.getElementById("torch-summary-dot"),
    torchToggleLabel: document.getElementById("torch-toggle-label"),
    message: document.getElementById("message"),
    charCount: document.getElementById("char-count"),
    morsePreview: document.getElementById("morse-preview"),
    speed: document.getElementById("speed"),
    speedValue: document.getElementById("speed-value"),
    speedPurpose: document.getElementById("speed-purpose"),
    timingHint: document.getElementById("timing-hint"),
    soundToggle: document.getElementById("sound-toggle"),
    soundState: document.getElementById("sound-state"),
    volume: document.getElementById("volume"),
    volumeValue: document.getElementById("volume-value"),
    testSound: document.getElementById("test-sound"),
    soundHint: document.getElementById("sound-hint"),
    transmitStatus: document.getElementById("transmit-status"),
    currentSymbol: document.getElementById("current-symbol"),
    sendBtn: document.getElementById("send-btn"),
    stopBtn: document.getElementById("stop-btn"),
    overlayStop: document.getElementById("overlay-stop"),
    modeLight: document.getElementById("mode-light"),
    modeSound: document.getElementById("mode-sound"),
    modeHint: document.getElementById("mode-hint"),
    randDigits: document.getElementById("rand-digits"),
  };

  const state = {
    stream: null,
    track: null,
    torchSupported: false,
    usingFallback: false,
    transmitting: false,
    abort: false,
    wakeLock: null,
    toneOn: false,
    soundOnly: false,
    torchCollapsed: false,
  };

  const audio = {
    context: null,
    oscillator: null,
    gain: null,
  };

  const SPEED_PRESETS = [
    {
      wpm: 5,
      label: "5",
      dotMs: 240,
      dashMs: 720,
      purpose: "初學者練習、視覺燈光／手電筒發送",
    },
    {
      wpm: 10,
      label: "10",
      dotMs: 120,
      dashMs: 360,
      purpose: "基礎通訊、戶外求救訊號",
    },
    {
      wpm: 15,
      label: "15",
      dotMs: 80,
      dashMs: 240,
      purpose: "業餘無線電入門通訊",
    },
    {
      wpm: 20,
      label: "20",
      dotMs: 60,
      dashMs: 180,
      purpose: "業餘無線電（CW）標準流利對話速度",
    },
    {
      wpm: 30,
      label: "30+",
      dotMs: 40,
      dashMs: 120,
      purpose: "資深電報員、無線電競賽高速通聯",
    },
  ];

  function currentSpeed() {
    const index = Number(els.speed.value);
    return SPEED_PRESETS[index] || SPEED_PRESETS[0];
  }

  function unitMs() {
    return currentSpeed().dotMs;
  }

  function formatSeconds(ms) {
    return (ms / 1000).toFixed(2);
  }

  function sleep(ms) {
    return new Promise((resolve) => {
      const started = performance.now();
      const tick = () => {
        if (state.abort || performance.now() - started >= ms) {
          resolve();
          return;
        }
        window.setTimeout(tick, 20);
      };
      tick();
    });
  }

  function soundEnabled() {
    return els.soundToggle.checked && Number(els.volume.value) > 0;
  }

  function ensureAudio() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return Promise.resolve(false);
    if (!audio.context) {
      audio.context = new AudioContextClass();
      audio.gain = audio.context.createGain();
      audio.gain.gain.value = 0;
      audio.oscillator = audio.context.createOscillator();
      audio.oscillator.type = "sine";
      audio.oscillator.frequency.value = 600;
      audio.oscillator.connect(audio.gain);
      audio.gain.connect(audio.context.destination);
      audio.oscillator.start();
    }
    if (audio.context.state === "suspended") {
      return audio.context.resume().then(() => true);
    }
    return Promise.resolve(true);
  }

  function setTone(on) {
    if (!audio.gain || !audio.context) return;
    const now = audio.context.currentTime;
    const volume = on && soundEnabled() ? Number(els.volume.value) / 100 : 0;
    audio.gain.gain.cancelScheduledValues(now);
    audio.gain.gain.setValueAtTime(audio.gain.gain.value, now);
    audio.gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    state.toneOn = volume > 0;
    document.documentElement.dataset.morseTone = state.toneOn ? "on" : "off";
  }

  function stopTone() {
    setTone(false);
  }

  function updateSoundUi() {
    if (state.soundOnly) {
      els.soundToggle.checked = true;
    }
    const enabled = els.soundToggle.checked;
    els.soundState.textContent = enabled ? "開啟" : "關閉";
    els.volumeValue.textContent = els.volume.value;
    els.volume.disabled = !enabled || state.transmitting;
    els.testSound.disabled = !enabled || state.transmitting;
    els.soundToggle.disabled = state.transmitting || state.soundOnly;
    if (!enabled) stopTone();
  }

  function updateModeUi() {
    els.modeLight.classList.toggle("active", !state.soundOnly);
    els.modeSound.classList.toggle("active", state.soundOnly);
    els.modeLight.setAttribute("aria-pressed", String(!state.soundOnly));
    els.modeSound.setAttribute("aria-pressed", String(state.soundOnly));
    els.modeLight.disabled = state.transmitting;
    els.modeSound.disabled = state.transmitting;
    els.sendBtn.textContent = state.soundOnly ? "播放摩斯密碼" : "發送摩斯密碼";
    els.modeHint.textContent = state.soundOnly
      ? "目前使用聲音放送，不會閃手電筒或全螢幕。"
      : "目前會用手電筒或全螢幕閃光發送，聲音可另外開關。";
    updateSoundUi();
  }

  function setOutputMode(soundOnly) {
    if (state.transmitting) return;
    state.soundOnly = soundOnly;
    if (soundOnly) {
      els.soundToggle.checked = true;
      if (Number(els.volume.value) === 0) {
        els.volume.value = "70";
      }
    } else {
      els.soundToggle.checked = false;
    }
    updateModeUi();
  }

  function normalizeText(text) {
    return text.toUpperCase().replace(/\s+/g, " ").trim();
  }

  function encodeMessage(text) {
    const normalized = normalizeText(text);
    const unsupported = [];
    const words = normalized.split(" ").filter(Boolean);
    const encodedWords = words.map((word) => {
      const letters = [];
      for (const char of word) {
        if (MORSE_MAP[char]) {
          letters.push(MORSE_MAP[char]);
        } else {
          unsupported.push(char);
        }
      }
      return letters.join(" ");
    });

    return {
      normalized,
      morse: encodedWords.filter(Boolean).join(" / "),
      unsupported: [...new Set(unsupported)],
    };
  }

  function updatePreview() {
    const value = els.message.value;
    els.charCount.textContent = String(value.length);
    const encoded = encodeMessage(value);
    if (!encoded.normalized) {
      els.morsePreview.textContent = "輸入文字後會顯示對應的點與劃";
      return;
    }
    if (encoded.unsupported.length) {
      els.morsePreview.textContent = `無法發送：${encoded.unsupported.join(" ")}。請改用英文字母、數字或標點。`;
      return;
    }
    els.morsePreview.textContent = encoded.morse || "輸入文字後會顯示對應的點與劃";
  }

  function updateSpeedUi() {
    const preset = currentSpeed();
    els.speedValue.textContent = preset.label;
    els.speedPurpose.textContent = preset.purpose;
    els.timingHint.textContent = `點 ${preset.dotMs} 毫秒（${formatSeconds(preset.dotMs)} 秒），劃 ${preset.dashMs} 毫秒（${formatSeconds(preset.dashMs)} 秒）。`;
  }

  function setTorchUi(kind, title, hint) {
    els.torchDot.className = `dot ${kind}`.trim();
    els.torchSummaryDot.className = `dot ${kind}`.trim();
    els.torchStatus.textContent = title;
    els.torchHint.textContent = hint;
    updateTorchSummary();
  }

  function updateTorchSummary() {
    els.torchSummary.textContent = state.torchCollapsed
      ? els.torchStatus.textContent
      : "手電筒測試";
    els.torchSummaryDot.hidden = !state.torchCollapsed;
  }

  function setTorchCollapsed(collapsed) {
    state.torchCollapsed = collapsed;
    els.torchCard.classList.toggle("collapsed", collapsed);
    els.torchToggle.hidden = !collapsed;
    els.torchToggle.setAttribute("aria-expanded", String(!collapsed));
    els.torchToggleLabel.textContent = collapsed ? "展開" : "收合";
    if (!collapsed) {
      els.torchToggle.hidden = !(state.stream || state.usingFallback);
    }
    updateTorchSummary();
  }

  function collapseTorchCardIfEnabled() {
    if (state.stream || state.usingFallback) {
      setTorchCollapsed(true);
    }
  }

  async function setLight(on) {
    if (state.torchSupported && state.track) {
      try {
        await state.track.applyConstraints({ advanced: [{ torch: on }] });
        return;
      } catch (error) {
        try {
          await state.track.applyConstraints({ torch: on });
          return;
        } catch (innerError) {
          state.torchSupported = false;
          state.usingFallback = true;
        }
      }
    }

    els.overlay.hidden = !on;
    document.body.style.background = on ? "#ffffff" : "";
  }

  async function requestWakeLock() {
    if (!("wakeLock" in navigator)) return;
    try {
      state.wakeLock = await navigator.wakeLock.request("screen");
    } catch (error) {
      state.wakeLock = null;
    }
  }

  async function releaseWakeLock() {
    if (!state.wakeLock) return;
    try {
      await state.wakeLock.release();
    } catch (error) {
      // Ignore release errors when the page is already hidden.
    }
    state.wakeLock = null;
  }

  async function enableTorch() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      state.usingFallback = true;
      els.testFlash.disabled = false;
      setTorchUi(
        "fallback",
        "此瀏覽器無法開啟相機",
        "已改用全螢幕閃光。請改用手機 Chrome，並以 HTTPS 開啟本頁。"
      );
      collapseTorchCardIfEnabled();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
        },
      });

      const track = stream.getVideoTracks()[0];
      els.preview.srcObject = stream;
      await els.preview.play().catch(() => {});

      const capabilities = track.getCapabilities ? track.getCapabilities() : {};
      const torchSupported = Boolean(capabilities.torch);

      state.stream = stream;
      state.track = track;
      state.torchSupported = torchSupported;
      state.usingFallback = !torchSupported;
      els.enableTorch.disabled = true;
      els.testFlash.disabled = false;

      if (torchSupported) {
        setTorchUi(
          "ready",
          "手電筒已就緒",
          "發送時會用後鏡頭手電筒閃爍摩斯密碼。"
        );
      } else {
        setTorchUi(
          "fallback",
          "此裝置未提供手電筒控制",
          "已改用全螢幕閃光。手機請用 Android Chrome，並允許相機權限。"
        );
      }
      collapseTorchCardIfEnabled();
    } catch (error) {
      state.usingFallback = true;
      els.testFlash.disabled = false;
      const denied = error && (error.name === "NotAllowedError" || error.name === "PermissionDeniedError");
      setTorchUi(
        "error",
        denied ? "相機權限被拒絕" : "無法啟用手電筒",
        denied
          ? "請在瀏覽器設定中允許相機權限後再試一次。目前可先用全螢幕閃光。"
          : "請確認使用 HTTPS、手機瀏覽器，並允許相機。目前可先用全螢幕閃光。"
      );
    }
  }

  async function testFlash() {
    els.testFlash.disabled = true;
    await setLight(true);
    await sleep(350);
    await setLight(false);
    els.testFlash.disabled = state.transmitting;
  }

  function setTransmitUi(active) {
    state.transmitting = active;
    els.sendBtn.disabled = active;
    els.stopBtn.disabled = !active;
    els.message.disabled = active;
    els.speed.disabled = active;
    els.testFlash.disabled = active || (!state.torchSupported && !state.usingFallback);
    els.enableTorch.disabled = active || Boolean(state.stream);
    els.overlayStop.hidden = !active || state.soundOnly;
    updateModeUi();
    if (els.randDigits) els.randDigits.disabled = active;
  }

  function randomIndex(max) {
    try {
      if (window.crypto && typeof window.crypto.getRandomValues === "function") {
        const values = new Uint32Array(1);
        window.crypto.getRandomValues(values);
        return values[0] % max;
      }
    } catch (error) {
      // Fall through to Math.random on browsers that block crypto.
    }
    return Math.floor(Math.random() * max);
  }

  function randomChars(length, alphabet) {
    let result = "";
    for (let i = 0; i < length; i += 1) {
      result += alphabet.charAt(randomIndex(alphabet.length));
    }
    return result;
  }

  function setMessageValue(next) {
    const field = els.message;
    if (!field) return;
    field.disabled = false;
    if (document.activeElement === field) {
      field.blur();
    }
    const descriptor =
      window.HTMLTextAreaElement &&
      Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value");
    if (descriptor && typeof descriptor.set === "function") {
      descriptor.set.call(field, next);
    }
    field.value = next;
    updatePreview();
    try {
      field.dispatchEvent(new Event("input", { bubbles: true }));
    } catch (error) {
      const evt = document.createEvent("Event");
      evt.initEvent("input", true, true);
      field.dispatchEvent(evt);
    }
  }

  function fillRandomMessage(alphabet) {
    if (state.transmitting || !els.message) return;
    setMessageValue(randomChars(10, alphabet));
  }

  async function playSymbol(symbol, withLight) {
    const preset = currentSpeed();
    const onMs = symbol === "-" ? preset.dashMs : preset.dotMs;
    els.currentSymbol.textContent = symbol === "-" ? "—" : "·";
    setTone(true);
    if (withLight) await setLight(true);
    await sleep(onMs);
    stopTone();
    if (withLight) await setLight(false);
  }

  async function transmit() {
    const encoded = encodeMessage(els.message.value);
    if (!encoded.normalized) {
      els.transmitStatus.textContent = "請先輸入要發送的文字";
      return;
    }
    if (encoded.unsupported.length) {
      els.transmitStatus.textContent = `含有無法發送的字元：${encoded.unsupported.join(" ")}`;
      return;
    }

    els.transmitStatus.textContent = "準備發送…";
    els.currentSymbol.textContent = "·";
    if (state.soundOnly && !soundEnabled()) {
      els.transmitStatus.textContent = "聲音放送需要開啟聲音，並把音量調高。";
      return;
    }

    if (soundEnabled()) ensureAudio();

    if (!state.soundOnly && !state.stream && !state.usingFallback) {
      await enableTorch();
    }
    if (soundEnabled()) await ensureAudio();

    state.abort = false;
    setTransmitUi(true);
    await requestWakeLock();
    els.transmitStatus.textContent = "發送中…";

    const unit = unitMs();
    const words = encoded.normalized.split(" ");

    try {
      for (let w = 0; w < words.length; w += 1) {
        const word = words[w];
        for (let i = 0; i < word.length; i += 1) {
          const char = word[i];
          const pattern = MORSE_MAP[char];
          els.transmitStatus.textContent = `發送中：${char}  ${pattern}`;

          for (let s = 0; s < pattern.length; s += 1) {
            if (state.abort) throw new Error("aborted");
            await playSymbol(pattern[s], !state.soundOnly);
            if (s < pattern.length - 1) {
              els.currentSymbol.textContent = " ";
              await sleep(unit);
            }
          }

          if (i < word.length - 1) {
            els.currentSymbol.textContent = " ";
            await sleep(unit * 3);
          }
        }

        if (w < words.length - 1) {
          els.currentSymbol.textContent = "/";
          await sleep(unit * 7);
        }
      }

      els.transmitStatus.textContent = "發送完成";
      els.currentSymbol.textContent = "·";
    } catch (error) {
      els.transmitStatus.textContent = "已停止發送";
      els.currentSymbol.textContent = "·";
    } finally {
      stopTone();
      if (!state.soundOnly) await setLight(false);
      await releaseWakeLock();
      setTransmitUi(false);
    }
  }

  async function testSound() {
    if (!soundEnabled()) {
      els.soundHint.textContent = "請先開啟聲音，並把音量調高。";
      return;
    }
    state.abort = false;
    els.testSound.disabled = true;
    els.soundHint.textContent = "正在試聽一個點與一個劃。";
    await ensureAudio();
    await playSymbol(".", false);
    if (!state.abort) {
      els.currentSymbol.textContent = " ";
      await sleep(unitMs());
    }
    if (!state.abort) await playSymbol("-", false);
    stopTone();
    els.currentSymbol.textContent = "·";
    els.soundHint.textContent = state.abort
      ? "已停止試聽。"
      : "點與劃是同一個音調，長度跟目前速度一致。";
    updateSoundUi();
  }

  function stopTransmit() {
    state.abort = true;
    stopTone();
  }

  els.message.addEventListener("input", updatePreview);
  els.speed.addEventListener("input", updateSpeedUi);
  els.soundToggle.addEventListener("change", updateSoundUi);
  els.volume.addEventListener("input", updateSoundUi);
  els.testSound.addEventListener("click", testSound);
  els.modeLight.addEventListener("click", () => setOutputMode(false));
  els.modeSound.addEventListener("click", () => setOutputMode(true));
  els.enableTorch.addEventListener("click", enableTorch);
  els.testFlash.addEventListener("click", testFlash);
  els.torchToggle.addEventListener("click", () => {
    setTorchCollapsed(!state.torchCollapsed);
  });
  if (els.randDigits) {
    els.randDigits.addEventListener("click", (event) => {
      event.preventDefault();
      fillRandomMessage("0123456789");
    });
  }
  els.sendBtn.addEventListener("click", transmit);
  els.stopBtn.addEventListener("click", stopTransmit);
  els.overlayStop.addEventListener("click", stopTransmit);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state.transmitting) {
      requestWakeLock();
    }
  });

  window.addEventListener("beforeunload", () => {
    state.abort = true;
    if (state.track) {
      state.track.applyConstraints({ advanced: [{ torch: false }] }).catch(() => {});
    }
    if (state.stream) {
      state.stream.getTracks().forEach((track) => track.stop());
    }
  });

  updatePreview();
  updateSpeedUi();
  updateModeUi();
})();
