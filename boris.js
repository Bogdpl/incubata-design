// Shots from the original Boris film, cropped above the credits and muted at source.
(() => {
  'use strict';
  const base = './art/boris/';
  const shots = {
    catShow: ['wave'], cat_hi: ['talk'], cat_deals: ['happy'],
    cat_mood: ['talk'], cat_news: ['chat'], cat_energy: ['happy'],
    cat_about: ['chat', 'think', 'happy', 'talk'],
    catBye: ['talk', 'wave'], catIdle: []
  };
  // Retain the application's own speech timing and typing cues. Only the text
  // nodes need to be evaluated; no second animated character under the video.
  function captions(nodes) {
    return nodes.flatMap(n => n.incType ? [n] : n.c ? captions(n.c) : []);
  }

  window.IncubataBoris = (stage, scene, options, scenes, makePlayer, motion) => {
    const key = Object.keys(shots).find(k => scenes[k] === scene);
    const line = document.getElementById('borisLine');
    line.hidden = !key;
    if (!key) line.textContent = '';
    stage.classList.toggle('film', !!key);
    if (!key) return; // The interactive cap and gown still use the costume rig.

    const answer = document.getElementById('catSay').textContent.replace(/^Борис:\s*/, '');
    const rest = document.createElement('img');
    rest.alt = '';
    rest.src = base + 'rest.webp';
    stage.append(rest);
    const idle = key === 'catIdle';
    if (!idle || !line.textContent) line.textContent = answer;

    const clock = idle ? null : makePlayer(stage, {...scene, els: captions(scene.els)}, options);
    const timers = [];
    let current, visible, stopped = false;
    function show(name, duration) {
      if (motion.matches || stopped) return;
      const video = document.createElement('video');
      video.muted = video.defaultMuted = video.playsInline = true;
      video.setAttribute('aria-hidden', 'true');
      video.disablePictureInPicture = true;
      video.addEventListener('loadedmetadata', () => {
        video.playbackRate = Math.min(1.05, Math.max(.69, video.duration * 1000 / duration));
      }, {once: true});
      video.addEventListener('playing', () => {
        if (stopped || current !== video) return;
        video.classList.add('visible');
        visible?.remove();
        visible = video;
      }, {once: true});
      current?.pause();
      if (current !== visible) current?.remove();
      current = video;
      stage.append(video);
      video.src = base + name + '.mp4';
      video.play().catch(() => video.remove()); // Keep the portrait if autoplay is blocked.
    }
    function still() {
      if (!motion.matches) return;
      current?.pause();
      current?.remove();
      visible?.remove();
      line.textContent = answer;
    }
    motion.addEventListener('change', still);
    return {
      restart() {
        clock?.restart();
        if (idle || motion.matches) return;
        const end = options.until || scene.dur;
        const times = key === 'cat_about' ? [0, 3600, 8400, 11500] : key === 'catBye' ? [0, 3600] : [0];
        const phrases = key === 'cat_about' ? answer.split(/ (?=Однажды |Первый прототип |А из одного вопроса )/) : [];
        shots[key].forEach((name, i) => {
          const cue = () => {
            if (phrases.length === times.length) line.textContent = phrases[i];
            show(name, (times[i+1] || end) - times[i]);
          };
          if (i) timers.push(setTimeout(cue, times[i]));
          else cue();
        });
      },
      stop() {
        motion.removeEventListener('change', still);
        stopped = true;
        timers.forEach(clearTimeout);
        clock?.stop();
        current?.pause();
      }
    };
  };
})();
