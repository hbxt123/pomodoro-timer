class PomodoroTimer {
  constructor() {
    // DOM 元素
    this.timeDisplay = document.getElementById('timeDisplay');
    this.modeDisplay = document.getElementById('modeDisplay');
    this.btnStart = document.getElementById('btnStart');
    this.btnReset = document.getElementById('btnReset');
    this.ringProgress = document.querySelector('.ring-progress');
    this.settingsToggle = document.getElementById('settingsToggle');
    this.settingsPanel = document.getElementById('settingsPanel');
    this.workInput = document.getElementById('workDuration');
    this.breakInput = document.getElementById('breakDuration');
    this.btnApply = document.getElementById('btnApply');

    // 状态
    this.workDuration = 25 * 60;   // 秒
    this.breakDuration = 5 * 60;
    this.remaining = this.workDuration;
    this.totalDuration = this.workDuration;
    this.isWorking = true;
    this.isRunning = false;
    this.intervalId = null;

    // 圆环周长
    this.circumference = 2 * Math.PI * 90;

    this.init();
  }

  init() {
    this.ringProgress.style.strokeDasharray = this.circumference;
    this.updateDisplay();
    this.updateProgress();

    this.btnStart.addEventListener('click', () => this.toggleStart());
    this.btnReset.addEventListener('click', () => this.reset());
    this.settingsToggle.addEventListener('click', () => this.toggleSettings());
    this.btnApply.addEventListener('click', () => this.applySettings());

    // Electron 环境不需要请求 Web 通知权限
    if (window.electronAPI) {
      // Electron 原生通知，无需额外权限
    } else if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }

  toggleStart() {
    if (this.isRunning) {
      this.pause();
    } else {
      this.start();
    }
  }

  start() {
    this.isRunning = true;
    this.btnStart.textContent = '暂停';

    this.intervalId = setInterval(() => {
      this.remaining--;

      if (this.remaining <= 0) {
        this.complete();
      }

      this.updateDisplay();
      this.updateProgress();
    }, 1000);
  }

  pause() {
    this.isRunning = false;
    this.btnStart.textContent = '开始';
    clearInterval(this.intervalId);
    this.intervalId = null;
  }

  reset() {
    this.pause();
    this.remaining = this.isWorking ? this.workDuration : this.breakDuration;
    this.totalDuration = this.remaining;
    this.updateDisplay();
    this.updateProgress();
  }

  complete() {
    clearInterval(this.intervalId);
    this.intervalId = null;
    this.isRunning = false;

    // 切换模式
    this.isWorking = !this.isWorking;
    this.remaining = this.isWorking ? this.workDuration : this.breakDuration;
    this.totalDuration = this.remaining;

    this.btnStart.textContent = '开始';
    this.updateDisplay();
    this.updateProgress();

    this.notify();
    this.playSound();
  }

  updateDisplay() {
    const mins = Math.floor(this.remaining / 60);
    const secs = this.remaining % 60;
    const timeStr = String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
    this.timeDisplay.textContent = timeStr;

    const modeStr = this.isWorking ? '专注' : '休息';
    this.modeDisplay.textContent = modeStr;

    // 更新系统托盘提示
    if (window.electronAPI) {
      window.electronAPI.updateTray(`番茄钟 - ${modeStr} ${timeStr}`);
    }
  }

  updateProgress() {
    const progress = this.remaining / this.totalDuration;
    const offset = this.circumference * (1 - progress);
    this.ringProgress.style.strokeDashoffset = offset;
  }

  toggleSettings() {
    this.settingsToggle.classList.toggle('open');
    this.settingsPanel.classList.toggle('show');
  }

  applySettings() {
    const workMins = parseInt(this.workInput.value, 10);
    const breakMins = parseInt(this.breakInput.value, 10);

    if (isNaN(workMins) || workMins < 1 || workMins > 120) return;
    if (isNaN(breakMins) || breakMins < 1 || breakMins > 60) return;

    this.workDuration = workMins * 60;
    this.breakDuration = breakMins * 60;

    // 如果在非运行状态，立即更新
    if (!this.isRunning) {
      if (this.isWorking) {
        this.remaining = this.workDuration;
        this.totalDuration = this.workDuration;
      } else {
        this.remaining = this.breakDuration;
        this.totalDuration = this.breakDuration;
      }
      this.updateDisplay();
      this.updateProgress();
    } else {
      this.totalDuration = this.isWorking ? this.workDuration : this.breakDuration;
      if (this.remaining > this.totalDuration) {
        this.remaining = this.totalDuration;
      }
      this.updateDisplay();
      this.updateProgress();
    }

    this.toggleSettings();
  }

  notify() {
    const title = this.isWorking ? '休息结束，开始专注！' : '专注结束，休息一下！';
    const body = this.isWorking
      ? `开始 ${this.workDuration / 60} 分钟的番茄钟`
      : `休息 ${this.breakDuration / 60} 分钟`;

    // Electron 原生通知优先
    if (window.electronAPI) {
      window.electronAPI.sendNotification(title, body);
      return;
    }

    if (!('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    new Notification(title, { body });
  }

  playSound() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();

      // 三段简短的提示音
      [0, 0.15, 0.3].forEach((delay, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.type = 'sine';
        osc.frequency.value = i === 0 ? 880 : i === 1 ? 660 : 990;
        gain.gain.setValueAtTime(0.3, ctx.currentTime + delay);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + delay + 0.15);

        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + 0.15);
      });
    } catch {
      // 音频不可用时静默忽略
    }
  }
}

// 启动
new PomodoroTimer();
