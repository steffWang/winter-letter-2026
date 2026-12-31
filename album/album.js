(() => {
  'use strict';
  if (navigator.audioSession) {
    try { navigator.audioSession.type = 'playback'; } catch (err) {}
  }
  const DATA = window.ALBUM_DATA;
  if (!DATA || !Array.isArray(DATA.photos)) return;
  const PHOTOS = DATA.photos;
  const TOTAL_COUNT = PHOTOS.length;
  const CHAPTERS = DATA.chapters;
  const app = document.getElementById('albumApp');
  const timelineView = document.getElementById('timelineView');
  const overviewView = document.getElementById('overviewView');
  const detailView = document.getElementById('detailView');
  const timelineScroller = document.getElementById('timelineScroller');
  const timelineInner = document.getElementById('timelineInner');
  const timelineList = document.getElementById('timelineList');
  const axisFill = document.getElementById('axisFill');
  const timelineTicks = document.getElementById('timelineTicks');
  const currentNum = document.getElementById('currentNum');
  const overviewScroller = document.getElementById('overviewScroller');
  const overviewGrid = document.getElementById('overviewGrid');
  const overviewFilters = document.getElementById('overviewFilters');
  const overviewHint = document.getElementById('overviewHint');
  const overviewTitle = document.getElementById('overviewTitle');
  const overviewSubtitle = document.getElementById('overviewSubtitle');
  const cloudStage = document.getElementById('cloudStage');
  const cloudPhotos = document.getElementById('cloudPhotos');
  const cloudToggle = document.getElementById('cloudToggle');
  const detailBody = document.getElementById('detailBody');
  const detailBg = document.getElementById('detailBg');
  const detailImg = document.getElementById('detailImg');
  const detailPhotoShell = document.getElementById('detailPhotoShell');
  const detailVideo = document.getElementById('detailVideo');
  const detailLiveChip = document.getElementById('detailLiveChip');
  const detailDate = document.getElementById('detailDate');
  const detailCaption = document.getElementById('detailCaption');
  const detailCount = document.getElementById('detailCount');
  const detailBackBtn = document.getElementById('detailBackBtn');
  const detailBackLabel = document.getElementById('detailBackLabel');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const detailNavTip = document.getElementById('detailNavTip');
  const detailBottomHint = document.getElementById('detailBottomHint');
  const liveRegion = document.getElementById('liveRegion');
  const bgm = document.getElementById('bgm');
  const musicBtns = [...document.querySelectorAll('.music-btn')];

  let activeView = 'timeline';
  let timelineCurrent = 1;
  let cloudBuilt = false;
  let cloudMode = 'gathered';
  let cloudItems = [];
  let overviewGridBuilt = false;
  let overviewFilter = { start: 1, end: TOTAL_COUNT };
  let currentDetailNo = 1;
  let detailReturnView = 'overview';
  let detailReturnEl = null;
  let scrollRaf = 0;

  function pad(n) { return String(n).padStart(2, '0'); }
  function chapterFor(no) { return CHAPTERS.find(c => no >= c.start && no <= c.end) || CHAPTERS[0]; }
  function photoByNo(no) { return PHOTOS.find(p => p.no === no); }


  // ---------- Background music: 孙燕姿《遇见》 ----------
  const BGM_VOLUME = 0.56;
  let bgmUserPaused = false;
  let bgmFadeTimer = 0;
  let bgmFadingOut = false;

  function updateMusicButtons(playing) {
    musicBtns.forEach(btn => {
      btn.classList.toggle('is-playing', playing);
      btn.classList.remove('is-armed');
      btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
      btn.setAttribute('aria-label', playing ? '暂停背景音乐《遇见》' : '播放背景音乐《遇见》');
    });
  }

  function fadeBgm(target, ms, done) {
    if (!bgm) return;
    if (bgmFadeTimer) clearInterval(bgmFadeTimer);
    const from = bgm.volume;
    const start = performance.now();
    const duration = Math.max(1, ms);
    bgmFadeTimer = setInterval(() => {
      const t = Math.min(1, (performance.now() - start) / duration);
      const eased = 1 - Math.pow(1 - t, 2);
      bgm.volume = Math.max(0, Math.min(1, from + (target - from) * eased));
      if (t >= 1) {
        clearInterval(bgmFadeTimer);
        bgmFadeTimer = 0;
        if (done) done();
      }
    }, 24);
  }

  function playBgm() {
    if (!bgm || !bgm.paused || bgmUserPaused) return;
    if (bgm.ended || (isFinite(bgm.duration) && bgm.currentTime >= bgm.duration - 0.08)) bgm.currentTime = 0;
    bgm.volume = 0;
    bgmFadingOut = false;
    const promise = bgm.play();
    const onStarted = () => {
      fadeBgm(BGM_VOLUME, 1400);
      updateMusicButtons(true);
      liveRegion.textContent = '背景音乐《遇见》开始播放。';
    };
    if (promise && promise.then) promise.then(onStarted).catch(() => {});
    else onStarted();
  }

  function pauseBgm() {
    if (!bgm) return;
    bgmUserPaused = true;
    if (bgmFadeTimer) { clearInterval(bgmFadeTimer); bgmFadeTimer = 0; }
    bgmFadingOut = false;
    bgm.pause();
    bgm.volume = 0;
    updateMusicButtons(false);
    liveRegion.textContent = '背景音乐已暂停。';
  }

  musicBtns.forEach(btn => btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (bgm.paused) { bgmUserPaused = false; playBgm(); }
    else pauseBgm();
  }));

  // 手机浏览器要求先有用户操作：首次触摸/滑动/点击或按方向键后开始播放。
  albumApp.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.music-btn')) return;
    if (bgm && bgm.paused && !bgmUserPaused) playBgm();
  }, { capture: true, passive: true });
  window.addEventListener('keydown', (e) => {
    if (bgm && bgm.paused && !bgmUserPaused && ['ArrowLeft', 'ArrowRight', 'Escape', 'Enter', ' '].includes(e.key)) playBgm();
  }, true);

  if (bgm) {
    bgm.addEventListener('timeupdate', () => {
      if (bgm.paused || bgmUserPaused || !isFinite(bgm.duration) || bgm.duration <= 0) return;
      const remaining = bgm.duration - bgm.currentTime;
      if (remaining <= 1.9 && remaining > 0.12) {
        if (!bgmFadingOut) {
          bgmFadingOut = true;
          fadeBgm(0.03, Math.max(260, (remaining - 0.08) * 1000));
        }
      } else if (remaining > 2.6 && bgmFadingOut) {
        bgmFadingOut = false;
        fadeBgm(BGM_VOLUME, 900);
      }
    });
    bgm.addEventListener('ended', () => {
      if (bgmUserPaused) return;
      bgm.currentTime = 0;
      bgm.volume = 0;
      bgmFadingOut = false;
      const promise = bgm.play();
      const onLoop = () => fadeBgm(BGM_VOLUME, 1600);
      if (promise && promise.then) promise.then(onLoop).catch(() => {});
      else onLoop();
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && bgm && !bgm.paused) {
      if (bgmFadeTimer) { clearInterval(bgmFadeTimer); bgmFadeTimer = 0; }
      bgmFadingOut = false;
      bgmUserPaused = false;
      bgm.pause();
      bgm.volume = 0;
      updateMusicButtons(false);
    }
  });

  function makeStars(svg) {
    if (!svg) return;
    const ns = 'http://www.w3.org/2000/svg';
    let seed = 520126;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 50; i++) {
      const c = document.createElementNS(ns, 'circle');
      c.setAttribute('cx', (rnd() * 430).toFixed(1)); c.setAttribute('cy', (rnd() * 932).toFixed(1));
      c.setAttribute('r', (.6 + rnd() * 1.4).toFixed(1)); c.setAttribute('fill', i % 6 === 0 ? '#e7c47c' : '#e6f4ee');
      c.setAttribute('opacity', (.1 + rnd() * .38).toFixed(2)); svg.appendChild(c);
    }
  }
  ['timelineStars', 'overviewStars'].forEach(id => makeStars(document.getElementById(id)));

  // ---------- Timeline ----------
  const tickMilestones = new Set([1, 13, 25, 38, 50, 63, 75, 88, TOTAL_COUNT]);
  for (let i = 1; i <= TOTAL_COUNT; i++) {
    const t = document.createElement('span');
    t.className = 'tick' + (tickMilestones.has(i) ? ' milestone' : '');
    timelineTicks.appendChild(t);
  }
  timelineTicks.classList.toggle('dense', TOTAL_COUNT > 60);

  function displaySizeFor(p, maxW, maxH) {
    const scale = Math.min(maxW / p.w, maxH / p.h);
    return { w: +(p.w * scale).toFixed(2), h: +(p.h * scale).toFixed(2) };
  }

  function buildTimeline() {
    const fragment = document.createDocumentFragment();
    PHOTOS.forEach(p => {
      const disp = displaySizeFor(p, 300, 400);
      const entry = document.createElement('article');
      entry.className = 'timeline-entry';
      entry.dataset.no = String(p.no);
      entry.innerHTML =
        '<span class="entry-node" aria-hidden="true"></span>' +
        '<div class="entry-card">' +
          '<div class="entry-meta"><span class="entry-date">' + p.dateDot + '</span><span class="entry-index">第 ' + pad(p.no) + ' / ' + TOTAL_COUNT + ' 张</span></div>' +
          '<button class="entry-photo-mat" type="button" style="height:' + (disp.h + 24).toFixed(1) + 'px" aria-label="查看第' + p.no + '张照片详情：' + p.caption.replace(/"/g, '&quot;') + '">' +
            '<img class="entry-photo-bg" src="' + p.thumb + '" alt="" aria-hidden="true" loading="lazy" decoding="async">' +
            '<img class="entry-photo" src="' + p.thumb + '" width="' + disp.w + '" height="' + disp.h + '" style="width:' + disp.w + 'px;height:' + disp.h + 'px" alt="第' + p.no + '张：' + p.caption.replace(/"/g, '&quot;') + '" loading="lazy" decoding="async">' +
            (p.live ? '<video class="entry-live-video" muted playsinline preload="none" data-src="' + p.live + '" aria-hidden="true"></video><span class="entry-live-chip"><i></i>LIVE</span>' : '') +
          '</button>' +
          '<p class="entry-caption">' + p.caption + '</p>' +
        '</div>';
      entry.querySelector('.entry-photo-mat').addEventListener('click', (e) => {
        openDetail(p.no, 'timeline', e.currentTarget);
      });
      fragment.appendChild(entry);
    });
    timelineList.appendChild(fragment);
    layoutTimelinePhotos();
  }

  function layoutTimelinePhotos() {
    // 430px 时最大展示区为 300px 宽；更窄的手机按卡片内宽等比收缩，绝不溢出或裁切。
    const maxW = Math.max(170, Math.min(300, app.clientWidth - 87));
    PHOTOS.forEach(p => {
      const entry = timelineList.querySelector('.timeline-entry[data-no="' + p.no + '"]');
      if (!entry) return;
      const img = entry.querySelector('.entry-photo');
      const mat = entry.querySelector('.entry-photo-mat');
      const d = displaySizeFor(p, maxW, 400);
      img.style.width = d.w + 'px';
      img.style.height = d.h + 'px';
      img.setAttribute('width', String(d.w));
      img.setAttribute('height', String(d.h));
      mat.style.height = (d.h + 24).toFixed(1) + 'px';
      const liveVideo = entry.querySelector('.entry-live-video');
      if (liveVideo) {
        liveVideo.style.width = d.w + 'px';
        liveVideo.style.height = d.h + 'px';
      }
    });
  }

  let activeTimelineLiveNo = 0;
  let timelineLiveTimer = 0;
  const liveBlobUrls = new Map();
  const liveBlobRequests = new Map();
  function getLiveBlobUrl(src) {
    if (liveBlobUrls.has(src)) return Promise.resolve(liveBlobUrls.get(src));
    if (liveBlobRequests.has(src)) return liveBlobRequests.get(src);
    const request = fetch(src, { cache: 'force-cache' })
      .then(res => { if (!res.ok) throw new Error('live fetch ' + res.status); return res.blob(); })
      .then(blob => {
        const typed = blob.type === 'video/mp4' ? blob : blob.slice(0, blob.size, { type: 'video/mp4' });
        const url = URL.createObjectURL(typed);
        liveBlobUrls.set(src, url);
        return url;
      })
      .finally(() => liveBlobRequests.delete(src));
    liveBlobRequests.set(src, request);
    return request;
  }
  function stopTimelineLive() {
    if (timelineLiveTimer) { clearTimeout(timelineLiveTimer); timelineLiveTimer = 0; }
    if (!activeTimelineLiveNo) return;
    const entry = timelineList.querySelector('.timeline-entry[data-no="' + activeTimelineLiveNo + '"]');
    if (entry) {
      const mat = entry.querySelector('.entry-photo-mat');
      const video = entry.querySelector('.entry-live-video');
      if (mat) mat.classList.remove('live-playing');
      if (video) {
        try { video.pause(); } catch (err) {}
        video.removeAttribute('src');
        try { video.load(); } catch (err) {}
      }
    }
    activeTimelineLiveNo = 0;
  }

  function startTimelineLive(no) {
    if (activeTimelineLiveNo === no) return;
    stopTimelineLive();
    const entry = timelineList.querySelector('.timeline-entry[data-no="' + no + '"]');
    if (!entry) return;
    const mat = entry.querySelector('.entry-photo-mat');
    const video = entry.querySelector('.entry-live-video');
    if (!mat || !video || !video.dataset.src) return;
    activeTimelineLiveNo = no;
    getLiveBlobUrl(video.dataset.src).then(url => {
      if (activeTimelineLiveNo !== no || activeView !== 'timeline') return;
      video.src = url;
      video.muted = true;
      video.playsInline = true;
      video.load();
      timelineLiveTimer = window.setTimeout(() => {
        if (activeTimelineLiveNo !== no || activeView !== 'timeline') return;
        try { video.currentTime = 0; } catch (err) {}
        const promise = video.play();
        const onPlaying = () => {
          if (activeTimelineLiveNo !== no || activeView !== 'timeline') { video.pause(); return; }
          mat.classList.add('live-playing');
          liveRegion.textContent = '滑到第' + no + '张，实况照片开始自动播放。';
        };
        if (promise && promise.then) promise.then(onPlaying).catch(() => mat.classList.remove('live-playing'));
        else onPlaying();
      }, 40);
    }).catch(() => mat.classList.remove('live-playing'));
  }

  function updateTimelineProgress() {
    const entries = [...timelineList.querySelectorAll('.timeline-entry')];
    if (!entries.length) return;
    const focusY = timelineScroller.getBoundingClientRect().top + Math.min(timelineScroller.clientHeight * .42, 340);
    let current = 1;
    for (const el of entries) {
      const r = el.getBoundingClientRect();
      if (r.top <= focusY) current = +el.dataset.no;
      else break;
    }
    if (current !== timelineCurrent) timelineCurrent = current;
    currentNum.textContent = pad(current);
    const ticks = [...timelineTicks.children];
    ticks.forEach((t, i) => { t.classList.toggle('past', i + 1 <= current); t.classList.toggle('current', i + 1 === current); });
    entries.forEach(el => {
      const no = +el.dataset.no;
      el.classList.toggle('passed', no < current);
      el.classList.toggle('current', no === current);
    });
    const curEl = entries.find(el => +el.dataset.no === current);
    if (curEl) {
      const y = curEl.getBoundingClientRect().top - timelineInner.getBoundingClientRect().top + 34;
      axisFill.style.height = Math.max(0, Math.min(timelineInner.scrollHeight, y)) + 'px';
    }
    const livePhoto = PHOTOS.find(p => p.live && p.no === current);
    if (livePhoto) startTimelineLive(current);
    else stopTimelineLive();
  }

  timelineScroller.addEventListener('scroll', () => {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; updateTimelineProgress(); });
  }, { passive: true });

  // ---------- Overview: horizontal oval cloud + original overview ----------
  function cloudCardHeight(p, width) {
    return (width - 10) * p.th / p.tw + 10;
  }
  function cloudVisibleHeight() {
    const header = overviewView.querySelector('.overview-header');
    const headerH = header ? header.getBoundingClientRect().height : 70;
    return Math.max(420, overviewScroller.clientHeight - headerH);
  }
  function buildGatherTargets(w, visibleH) {
    const rx = Math.round(w * .37);
    const ry = Math.round(visibleH * .29);
    const cx = w / 2;
    const cy = visibleH / 2;
    const base = Math.max(44, Math.min(62, Math.round(w * .135)));
    const scale = w <= 360 ? .80 : .86;
    return PHOTOS.map((p, i) => {
      const width = base + ((i * 7) % 9) - 4;
      const height = cloudCardHeight(p, width);
      const rotation = ((i * 37) % 21) - 10;
      const arx = Math.max(0, rx - width * scale / 2);
      const ary = Math.max(0, ry - height * scale / 2);
      const theta = i * 2.399963229728653 + (((i * 13) % 7) - 3) * .012;
      const radius = Math.sqrt((i + .5) / PHOTOS.length);
      const px = cx + Math.cos(theta) * radius * arx;
      const py = cy + Math.sin(theta) * radius * ary;
      return {
        x: px - width / 2,
        y: py - height / 2,
        rotation,
        scale,
        width
      };
    });
  }
  function layoutGatheredCloud(animate) {
    if (!cloudBuilt || overviewView.dataset.cloud !== 'gathered') return;
    const targets = buildGatherTargets(app.clientWidth, cloudVisibleHeight());
    cloudStage.style.height = cloudVisibleHeight() + 'px';
    cloudItems.forEach((el, i) => {
      const t = targets[i];
      el.style.width = t.width + 'px';
      el.style.transitionDelay = animate ? ((i % 9) * 12) + 'ms' : '0ms';
      el.style.transform = 'translate3d(' + t.x.toFixed(1) + 'px,' + t.y.toFixed(1) + 'px,0) rotate(' + t.rotation.toFixed(1) + 'deg) scale(' + t.scale + ')';
      el.style.zIndex = String(TOTAL_COUNT - i);
    });
    if (!animate) {
      cloudStage.classList.add('no-motion');
      requestAnimationFrame(() => cloudStage.classList.remove('no-motion'));
    }
  }
  function buildCloud() {
    cloudPhotos.innerHTML = '';
    const fragment = document.createDocumentFragment();
    PHOTOS.forEach(p => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cloud-photo';
      btn.dataset.no = String(p.no);
      btn.setAttribute('aria-label', '查看第' + p.no + '张照片：' + p.caption.replace(/"/g, '&quot;'));
      btn.innerHTML =
        '<img src="' + p.thumb + '" alt="" loading="lazy" decoding="async">' +
        '<span class="cloud-no">' + pad(p.no) + '</span>' +
        (p.live ? '<span class="cloud-live"><i></i>LIVE</span>' : '');
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openClassicOverview();
      });
      fragment.appendChild(btn);
    });
    cloudPhotos.appendChild(fragment);
    cloudItems = [...cloudPhotos.querySelectorAll('.cloud-photo')];
    cloudBuilt = true;
  }

  function buildOverviewGrid() {
    overviewGrid.innerHTML = '';
    for (let no = overviewFilter.start; no <= overviewFilter.end; no++) {
      const p = photoByNo(no);
      if (!p) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ov-tile' + (no === timelineCurrent ? ' current' : '');
      btn.dataset.no = String(no);
      btn.setAttribute('aria-label', '查看第' + no + '张照片：' + p.caption.replace(/"/g, '&quot;'));
      btn.innerHTML = '<img class="ov-blur" src="' + p.thumb + '" alt="" aria-hidden="true" loading="lazy" decoding="async"><img class="ov-img" src="' + p.thumb + '" alt="" loading="lazy" decoding="async"><span class="ov-num">' + pad(no) + '</span>' + (p.live ? '<span class="ov-live"><i></i>LIVE</span>' : '') + '<span class="ov-heart" aria-hidden="true">♥</span>';
      btn.addEventListener('click', (e) => openDetail(no, 'overview', e.currentTarget));
      overviewGrid.appendChild(btn);
    }
    overviewGridBuilt = true;
  }
  function syncOverviewCurrent() {
    overviewGrid.querySelectorAll('.ov-tile').forEach(el => el.classList.toggle('current', +el.dataset.no === timelineCurrent));
  }
  function resetOverviewFilters() {
    overviewFilter = { start: 1, end: TOTAL_COUNT };
    overviewFilters.querySelectorAll('.filter-chip').forEach((b, i) => b.classList.toggle('active', i === 0));
  }
  function openClassicOverview() {
    cloudMode = 'overview';
    overviewView.dataset.cloud = 'overview';
    overviewTitle.textContent = '图片总览';
    overviewSubtitle.textContent = TOTAL_COUNT + ' MOMENTS · ORIGINAL RATIOS';
    resetOverviewFilters();
    buildOverviewGrid();
    overviewScroller.scrollTop = 0;
    overviewGrid.classList.remove('grid-enter');
    void overviewGrid.offsetWidth;
    overviewGrid.classList.add('grid-enter');
    liveRegion.textContent = '已打开图片总览，共 ' + TOTAL_COUNT + ' 张照片。';
  }
  function openOverview() {
    stopTimelineLive();
    cloudMode = 'gathered';
    overviewView.dataset.cloud = 'gathered';
    overviewTitle.textContent = '照片云';
    overviewSubtitle.textContent = TOTAL_COUNT + ' MOMENTS · TAP TO OPEN';
    overviewScroller.scrollTop = 0;
    if (!cloudBuilt) buildCloud();
    showView('overview');
    requestAnimationFrame(() => layoutGatheredCloud(false));
    liveRegion.textContent = '已打开照片云，共 ' + TOTAL_COUNT + ' 张照片，轻点可打开总览。';
  }
  function backToTimeline() {
    showView('timeline');
    requestAnimationFrame(updateTimelineProgress);
  }
  cloudToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    openClassicOverview();
  });
  overviewFilters.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-chip');
    if (!btn) return;
    overviewFilters.querySelectorAll('.filter-chip').forEach(b => b.classList.toggle('active', b === btn));
    overviewFilter = { start: +btn.dataset.start, end: +btn.dataset.end };
    buildOverviewGrid();
    overviewScroller.scrollTop = 0;
  });
  function layoutCloudCurrent() {
    if (cloudBuilt && overviewView.dataset.cloud === 'gathered') layoutGatheredCloud(false);
  }

  // ---------- Detail ----------
  let livePlaybackTimer = 0;
  let liveLoadSeq = 0;

  function resetLiveVideo() {
    liveLoadSeq++;
    if (livePlaybackTimer) { clearTimeout(livePlaybackTimer); livePlaybackTimer = 0; }
    try { detailVideo.pause(); } catch (err) {}
    detailVideo.removeAttribute('src');
    try { detailVideo.load(); } catch (err) {}
    detailPhotoShell.classList.remove('video-playing');
    detailLiveChip.classList.remove('playing');
    detailLiveChip.hidden = true;
  }

  function playLiveOnce(no) {
    const p = photoByNo(no);
    if (!p || !p.live || activeView !== 'detail' || currentDetailNo !== no) return;
    detailPhotoShell.classList.remove('video-playing');
    detailLiveChip.classList.remove('playing');
    try { detailVideo.currentTime = 0; } catch (err) {}
    const promise = detailVideo.play();
    const onPlaying = () => {
      if (activeView !== 'detail' || currentDetailNo !== no) { detailVideo.pause(); return; }
      detailPhotoShell.classList.add('video-playing');
      detailLiveChip.classList.add('playing');
      liveRegion.textContent = '第' + no + '张实况照片开始播放。';
    };
    if (promise && promise.then) promise.then(onPlaying).catch(() => {
      detailPhotoShell.classList.remove('video-playing');
      detailLiveChip.classList.remove('playing');
    });
    else onPlaying();
  }

  function renderDetail(no) {
    const p = photoByNo(no);
    if (!p) return;
    currentDetailNo = no;
    detailBg.src = p.thumb;
    detailImg.src = p.detail;
    detailImg.alt = '第' + no + '张：' + p.caption;
    detailDate.textContent = p.dateDot;
    detailCaption.textContent = p.caption;
    detailCount.innerHTML = '第 <b>' + pad(no) + '</b> / ' + TOTAL_COUNT + ' 张';
    const maxW = Math.min(app.clientWidth - 62, 360);
    const maxH = Math.min(app.clientHeight * .55, 500);
    const d = displaySizeFor(p, maxW, maxH);
    detailPhotoShell.style.width = d.w + 'px';
    detailPhotoShell.style.height = d.h + 'px';
    detailBackLabel.textContent = detailReturnView === 'overview' ? '照片总览' : '返回时间轴';
    prevBtn.disabled = no <= 1;
    nextBtn.disabled = no >= TOTAL_COUNT;
    detailNavTip.textContent = no <= 1 ? '这是第一个瞬间，向右看下一张' : (no >= TOTAL_COUNT ? '这是第 ' + TOTAL_COUNT + ' 个瞬间，也是未完待续' : '左右滑动切换上一张 / 下一张');
    if (!p.live) {
      detailBottomHint.textContent = detailReturnView === 'overview' ? '左上角返回总览，会停在刚才的照片墙位置' : '左上角返回时间轴，会停在刚才阅读的位置';
    }
    detailBody.scrollTop = 0;
    resetLiveVideo();
    if (p.live) {
      detailLiveChip.hidden = false;
      const seq = ++liveLoadSeq;
      getLiveBlobUrl(p.live).then(url => {
        if (seq !== liveLoadSeq || activeView !== 'detail' || currentDetailNo !== no) return;
        detailVideo.src = url;
        detailVideo.muted = true;
        detailVideo.playsInline = true;
        detailVideo.load();
        livePlaybackTimer = window.setTimeout(() => playLiveOnce(no), 40);
      }).catch(() => {
        detailPhotoShell.classList.remove('video-playing');
        detailLiveChip.classList.remove('playing');
      });
      detailBottomHint.textContent = '进入详情自动播放一次实况，轻点照片可重播 · 静音播放';
    }
    [no - 1, no + 1].forEach(n => {
      if (n >= 1 && n <= TOTAL_COUNT) { const im = new Image(); im.src = photoByNo(n).detail; }
    });
  }
  function openDetail(no, from, trigger) {
    if (from === 'timeline') stopTimelineLive();
    detailReturnView = from;
    detailReturnEl = trigger || document.activeElement;
    renderDetail(no);
    showView('detail');
    liveRegion.textContent = '正在查看第' + no + '张照片。';
    window.setTimeout(() => detailBackBtn.focus({ preventScroll: true }), 180);
  }
  function closeDetail() {
    resetLiveVideo();
    showView(detailReturnView);
    if (detailReturnView === 'overview') {
      if (overviewView.dataset.cloud === 'overview') syncOverviewCurrent();
    } else {
      requestAnimationFrame(updateTimelineProgress);
    }
    if (detailReturnEl && document.contains(detailReturnEl)) {
      try { detailReturnEl.focus({ preventScroll: true }); } catch (err) {}
    }
  }
  function stepDetail(delta) {
    const next = Math.max(1, Math.min(TOTAL_COUNT, currentDetailNo + delta));
    if (next === currentDetailNo) return;
    renderDetail(next);
  }
  detailBackBtn.addEventListener('click', closeDetail);
  prevBtn.addEventListener('click', () => stepDetail(-1));
  nextBtn.addEventListener('click', () => stepDetail(1));
  detailPhotoShell.addEventListener('click', () => {
    const p = photoByNo(currentDetailNo);
    if (p && p.live) playLiveOnce(currentDetailNo);
  });
  detailVideo.addEventListener('ended', () => {
    detailPhotoShell.classList.remove('video-playing');
    detailLiveChip.classList.remove('playing');
  });
  timelineList.addEventListener('ended', (e) => {
    const video = e.target.closest('.entry-live-video');
    if (video) {
      const mat = video.closest('.entry-photo-mat');
      if (mat) mat.classList.remove('live-playing');
    }
  }, true);

  // Horizontal swipe in detail view
  let swipeStartX = null, swipeStartY = null;
  detailView.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    swipeStartX = e.clientX; swipeStartY = e.clientY;
  });
  detailView.addEventListener('pointerup', (e) => {
    if (swipeStartX == null) return;
    const dx = e.clientX - swipeStartX, dy = e.clientY - swipeStartY;
    swipeStartX = null; swipeStartY = null;
    if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.25) stepDetail(dx < 0 ? 1 : -1);
  });
  detailView.addEventListener('pointercancel', () => { swipeStartX = null; swipeStartY = null; });

  // ---------- Golden light dust: ambient layer behind all photos/cards ----------
  const dustCanvases = {
    timeline: document.getElementById('timelineDust'),
    overview: document.getElementById('overviewDust'),
    detail: document.getElementById('detailDust')
  };
  const dustReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dustParticles = [];
  (function initDust() {
    let seed = 20261231;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const dustCount = window.innerWidth < 600 ? 32 : 58;
    for (let i = 0; i < dustCount; i++) {
      const warm = rnd();
      const sparkle = i % 7 === 0;
      dustParticles.push({
        x: .04 + rnd() * .92,
        y: rnd(),
        speed: .018 + rnd() * .044,
        size: sparkle ? 2.1 + rnd() * 1.7 : .95 + Math.pow(rnd(), 1.4) * 2.3,
        drift: .008 + rnd() * .024,
        sway: .38 + rnd() * .95,
        phase: rnd() * Math.PI * 2,
        twinkle: .55 + rnd() * 1.5,
        alpha: sparkle ? .56 + rnd() * .28 : .3 + rnd() * .38,
        sparkle,
        r: Math.round(244 + warm * 11),
        g: Math.round(198 + warm * 22),
        b: Math.round(116 + warm * 44)
      });
    }
  })();

  function sizeDustCanvas(canvas) {
    const host = canvas.parentElement;
    const w = host.clientWidth || 430;
    const h = host.clientHeight || 932;
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 600 ? 1.25 : 2);
    const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    canvas._w = w;
    canvas._h = h;
    canvas._dpr = dpr;
  }

  function drawDustFrame(time) {
    const canvas = dustCanvases[activeView];
    if (!canvas) return;
    sizeDustCanvas(canvas);
    const ctx = canvas.getContext('2d');
    const w = canvas._w, h = canvas._h, dpr = canvas._dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Bigger, warmer bokeh spots in the background.
    const bokehCount = window.innerWidth < 600 ? 6 : 11;
    for (let i = 0; i < bokehCount; i++) {
      const p = dustParticles[(i * 5 + 3) % dustParticles.length];
      const y = ((p.y + time * p.speed * .55) % 1.12) - .06;
      const x = p.x + Math.sin(time * p.sway * .55 + p.phase) * p.drift * 1.35;
      const radius = 6.4 + p.size * 2.6;
      const px = x * w, py = y * h;
      const grad = ctx.createRadialGradient(px, py, 0, px, py, radius * 2.5);
      grad.addColorStop(0, 'rgba(255,230,168,.25)');
      grad.addColorStop(.38, 'rgba(247,208,128,.1)');
      grad.addColorStop(1, 'rgba(244,204,124,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, radius * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Falling golden specks: larger glow dots + a few four-point sparkles.
    ctx.shadowColor = 'rgba(255,216,137,.95)';
    for (const p of dustParticles) {
      const y = ((p.y + time * p.speed) % 1.1) - .05;
      const x = p.x + Math.sin(time * p.sway + p.phase) * p.drift + Math.sin(time * .38 + p.phase) * .011;
      const px = x * w, py = y * h;
      if (px < -16 || px > w + 16 || py < -16 || py > h + 16) continue;
      const flicker = .62 + .38 * (.5 + .5 * Math.sin(time * p.twinkle + p.phase));
      const alpha = p.alpha * flicker;
      const rgb = p.r + ',' + p.g + ',' + p.b;
      ctx.shadowBlur = p.sparkle ? 13 : 9;
      if (p.sparkle) {
        const arm = p.size * (2.15 + flicker * .65);
        ctx.strokeStyle = 'rgba(' + rgb + ',' + (alpha * .58).toFixed(3) + ')';
        ctx.lineWidth = Math.max(.9, p.size * .42);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px - arm, py); ctx.lineTo(px + arm, py);
        ctx.moveTo(px, py - arm * .82); ctx.lineTo(px, py + arm * .82);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(' + rgb + ',' + alpha.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
      if (p.sparkle) {
        ctx.fillStyle = 'rgba(255,250,220,' + Math.min(.95, alpha * 1.14).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(px, py, p.size * .46, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.shadowBlur = 0;
  }

  let dustLast = 0;
  function dustLoop(now) {
    if (!window.__albumEntryOpen && (!dustLast || now - dustLast >= 32)) {
      drawDustFrame(dustReduced ? 4.2 : now / 1000);
      dustLast = now;
    }
    if (!dustReduced) requestAnimationFrame(dustLoop);
  }
  requestAnimationFrame(dustLoop);

  // ---------- View switching / events ----------
  function showView(name) {
    activeView = name;
    [[timelineView, 'timeline'], [overviewView, 'overview'], [detailView, 'detail']].forEach(([el, key]) => {
      const on = key === name;
      el.classList.toggle('active', on);
      el.setAttribute('aria-hidden', on ? 'false' : 'true');
    });
    app.dataset.view = name;
    if (dustReduced) requestAnimationFrame(() => drawDustFrame(4.2));
  }
  document.getElementById('overviewBtn').addEventListener('click', openOverview);
  document.getElementById('endOverviewBtn').addEventListener('click', openOverview);
  document.getElementById('timelineBackBtn').addEventListener('click', backToTimeline);

  window.addEventListener('keydown', (e) => {
    if (activeView === 'detail') {
      if (e.key === 'Escape') { e.preventDefault(); closeDetail(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepDetail(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); stepDetail(1); }
    } else if (activeView === 'overview') {
      if (e.key === 'Escape') { e.preventDefault(); backToTimeline(); }
    }
  });
  window.addEventListener('resize', () => {
    layoutTimelinePhotos();
    layoutCloudCurrent();
    if (activeView === 'detail') renderDetail(currentDetailNo);
    updateTimelineProgress();
  });

  showView('timeline');
  buildTimeline();
  updateTimelineProgress();

  // 尝试在页面加载后自动播放；若浏览器阻止，会保留待命状态并在首次触摸/滑动时立即播放。
  function tryInitialAutoplay() {
    if (bgm && bgm.paused && !bgmUserPaused) playBgm();
  }
  if (document.readyState === 'complete') window.setTimeout(tryInitialAutoplay, 120);
  else window.addEventListener('load', () => window.setTimeout(tryInitialAutoplay, 120), { once: true });
})();
