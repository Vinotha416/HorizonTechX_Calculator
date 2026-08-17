/* ==========================================================
   ANIMATIONS.JS
   Handles: preloader, hero particles, navbar behavior,
   hamburger menu, and the page-load reveal sequence
   (navbar fade → hero slide → calculator scale → keys stagger).
   ========================================================== */

document.addEventListener('DOMContentLoaded', () => {

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- PRELOADER (max 1.5s) ---------- */
  const preloader = document.getElementById('preloader');
  const hidePreloader = () => {
    if(!preloader || preloader.classList.contains('hide')) return;
    preloader.classList.add('hide');
    runRevealSequence();
  };
  const startTime = performance.now();
  window.addEventListener('load', () => {
    const elapsed = performance.now() - startTime;
    const remaining = Math.max(0, 850 - elapsed);
    setTimeout(hidePreloader, remaining);
  });
  setTimeout(hidePreloader, 1400); // hard safety cap under 1.5s

  /* ---------- PAGE-LOAD REVEAL SEQUENCE ---------- */
  function runRevealSequence(){
    if(reducedMotion){
      document.querySelectorAll('.navbar, .reveal-fade, .reveal-up, .calc-unit, .history-panel')
        .forEach(el => el.classList.add('in'));
      document.querySelectorAll('.key').forEach(k => k.classList.add('stagger-in'));
      return;
    }

    const navbar = document.getElementById('navbar');
    navbar.classList.add('in');

    setTimeout(() => {
      document.querySelectorAll('.reveal-up, .reveal-fade').forEach((el, i) => {
        setTimeout(() => el.classList.add('in'), i * 110);
      });
    }, 150);

    setTimeout(() => {
      document.getElementById('calcUnit').classList.add('in');
      document.getElementById('historyPanel').classList.add('in');
    }, 420);

    setTimeout(() => {
      document.querySelectorAll('#basicKeys .key').forEach((key, i) => {
        setTimeout(() => key.classList.add('stagger-in'), i * 35);
      });
    }, 700);
  }

  /* ---------- NAVBAR SCROLL STATE ---------- */
  const navbar = document.getElementById('navbar');
  const onScroll = () => {
    if(window.scrollY > 12) navbar.classList.add('scrolled');
    else navbar.classList.remove('scrolled');
  };
  document.addEventListener('scroll', onScroll, { passive:true });
  onScroll();

  /* ---------- ACTIVE NAV LINK ---------- */
  const navLinks = document.querySelectorAll('[data-nav]');
  const sections = ['top','calc','about'].map(id => document.getElementById(id)).filter(Boolean);
  const setActive = (id) => {
    navLinks.forEach(link => {
      const target = link.getAttribute('href').replace('#','');
      link.classList.toggle('active', target === id && !link.hasAttribute('data-history-link'));
    });
  };
  if('IntersectionObserver' in window){
    const navObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => { if(entry.isIntersecting) setActive(entry.target.id); });
    }, { rootMargin:'-40% 0px -50% 0px', threshold:0 });
    sections.forEach(sec => navObserver.observe(sec));
  }

  /* ---------- HAMBURGER MENU ---------- */
  const hamburger = document.getElementById('hamburger');
  const navLinksEl = document.getElementById('navLinks');
  hamburger.addEventListener('click', () => {
    const isOpen = navLinksEl.classList.toggle('open');
    hamburger.classList.toggle('open', isOpen);
    hamburger.setAttribute('aria-expanded', String(isOpen));
  });
  navLinksEl.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => {
      navLinksEl.classList.remove('open');
      hamburger.classList.remove('open');
      hamburger.setAttribute('aria-expanded', 'false');
    });
  });

  /* ---------- HERO PARTICLES (lightweight canvas) ---------- */
  const canvas = document.getElementById('particleCanvas');
  if(canvas && !reducedMotion){
    const ctx = canvas.getContext('2d');
    let particles = [], w, h;

    function resize(){
      const hero = canvas.closest('.hero');
      w = canvas.width = hero.offsetWidth;
      h = canvas.height = hero.offsetHeight;
    }
    function initParticles(){
      const count = Math.min(55, Math.floor((w * h) / 24000));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        r: Math.random() * 1.6 + 0.6,
        vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25,
        hue: Math.random() > 0.5 ? '0,255,156' : '0,229,255',
        alpha: Math.random() * 0.5 + 0.2
      }));
    }
    function tick(){
      ctx.clearRect(0, 0, w, h);
      particles.forEach(p => {
        p.x += p.vx; p.y += p.vy;
        if(p.x < 0) p.x = w; if(p.x > w) p.x = 0;
        if(p.y < 0) p.y = h; if(p.y > h) p.y = 0;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.hue},${p.alpha})`;
        ctx.shadowBlur = 6; ctx.shadowColor = `rgba(${p.hue},0.8)`;
        ctx.fill();
      });
      requestAnimationFrame(tick);
    }
    resize(); initParticles(); tick();
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { resize(); initParticles(); }, 200);
    });
  }

  /* ---------- OPEN CALCULATOR BUTTON ---------- */
  const openBtn = document.getElementById('openCalcBtn');
  if(openBtn){
    openBtn.addEventListener('click', (e) => {
      e.preventDefault();
      document.getElementById('calc').scrollIntoView({ behavior:'smooth', block:'start' });
    });
  }

  /* ---------- GENERIC SCROLL REVEAL (About section) ---------- */
  const aboutInner = document.querySelector('.about-inner');
  if(aboutInner && 'IntersectionObserver' in window && !reducedMotion){
    aboutInner.classList.add('reveal-up');
    const obs = new IntersectionObserver((entries, o) => {
      entries.forEach(entry => {
        if(entry.isIntersecting){ entry.target.classList.add('in'); o.unobserve(entry.target); }
      });
    }, { threshold:0.2 });
    obs.observe(aboutInner);
  }else if(aboutInner){
    aboutInner.classList.add('reveal-up','in');
  }

});
