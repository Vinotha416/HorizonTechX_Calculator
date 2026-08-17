/* ==========================================================
   CALCULATOR.JS
   Handles: safe (no-eval) calculation engine, scientific
   functions, AC/DEL, mode switching, history (localStorage),
   copy-to-clipboard, toasts, and full keyboard support.
   ========================================================== */

(function(){

  const STORAGE_KEY = 'smartCalculator.history';
  const MAX_HISTORY = 25;
  const MAX_SAFE_DISPLAY = 1e15; // beyond this we switch to exponential notation

  /* ---------- STATE ---------- */
  let current = '0';
  let previous = null;
  let operator = null;
  let overwrite = true;
  let mode = 'basic'; // 'basic' | 'scientific'
  let history = loadHistory();

  /* ---------- DOM REFS ---------- */
  const displayEl = document.getElementById('display');
  const exprLine = document.getElementById('exprLine');
  const copyBtn = document.getElementById('copyBtn');

  const modeSwitch = document.querySelector('.mode-switch');
  const modeButtons = document.querySelectorAll('.mode-btn');
  const sciRow = document.getElementById('sciRow');

  const basicKeys = document.getElementById('basicKeys');

  const historyList = document.getElementById('historyList');
  const historyEmpty = document.getElementById('historyEmpty');
  const clearHistoryBtn = document.getElementById('clearHistoryBtn');

  const toastContainer = document.getElementById('toastContainer');

  const opMap = { '÷':'/', '×':'*', '−':'-', '+':'+' };

  /* ==========================================================
     SAFE CALCULATION ENGINE (no eval)
     Sequential binary calculator: previous [operator] current
     ========================================================== */
  function safeBinaryOp(a, b, op){
    switch(op){
      case '+': return a + b;
      case '-': return a - b;
      case '*': return a * b;
      case '/':
        if(b === 0) throw new CalcError('Cannot divide by zero');
        return a / b;
      default:
        throw new CalcError('Invalid operation');
    }
  }

  function CalcError(message){ this.message = message; }

  /* ==========================================================
     SCIENTIFIC FUNCTIONS (applied to the current value)
     Trig functions operate in degrees for user-friendliness.
     ========================================================== */
  function applySciFunction(fnName, value){
    const n = parseFloat(value);
    if(Number.isNaN(n)) throw new CalcError('Invalid input');
    const rad = n * (Math.PI / 180);

    switch(fnName){
      case 'sin': return roundClean(Math.sin(rad));
      case 'cos': return roundClean(Math.cos(rad));
      case 'tan': {
        const c = Math.cos(rad);
        if(Math.abs(c) < 1e-12) throw new CalcError('Undefined (tan 90°)');
        return roundClean(Math.tan(rad));
      }
      case 'log':
        if(n <= 0) throw new CalcError('log undefined for ≤ 0');
        return roundClean(Math.log10(n));
      case 'ln':
        if(n <= 0) throw new CalcError('ln undefined for ≤ 0');
        return roundClean(Math.log(n));
      case 'sqrt':
        if(n < 0) throw new CalcError('√ undefined for negatives');
        return roundClean(Math.sqrt(n));
      case 'sq':
        return roundClean(n * n);
      default:
        throw new CalcError('Unknown function');
    }
  }

  function roundClean(n){
    // Trim floating point noise (e.g. 0.9999999999999999 -> 1)
    return Math.round(n * 1e10) / 1e10;
  }

  /* ---------- FORMATTING ---------- */
  function formatNum(n){
    const num = Number(n);
    if(!isFinite(num)) throw new CalcError('Result too large');
    if(Math.abs(num) >= MAX_SAFE_DISPLAY && num !== 0){
      return num.toExponential(4);
    }
    if(Number.isInteger(num)) return num.toString();
    const rounded = parseFloat(num.toFixed(10));
    return rounded.toString();
  }

  /* ==========================================================
     DISPLAY / RENDER
     ========================================================== */
  function updateDisplay(){
    displayEl.classList.remove('err');
    displayEl.textContent = current;
    exprLine.textContent = (previous !== null && operator)
      ? `${formatSafe(previous)} ${operator}`
      : '\u00A0';
  }

  function formatSafe(v){
    try{ return formatNum(v); }catch(e){ return v; }
  }

  function showError(message){
    current = message;
    displayEl.classList.add('err');
    displayEl.textContent = message;
    exprLine.textContent = '\u00A0';
    previous = null; operator = null; overwrite = true;
    showToast(message, true);
  }

  function pulseDisplay(){
    displayEl.classList.remove('pulse');
    void displayEl.offsetWidth; // restart animation
    displayEl.classList.add('pulse');
  }

  /* ==========================================================
     INPUT HANDLING
     ========================================================== */
  function inputDigit(d){
    if(displayEl.classList.contains('err')){ clearAll(); }
    if(overwrite){ current = d === '.' ? '0.' : d; overwrite = false; return; }
    if(d === '.' && current.includes('.')) return;
    if(current.replace('-','').replace('.','').length >= 15) return; // guard very long input
    if(current === '0' && d !== '.') current = d;
    else current += d;
  }

  function chooseOperator(op){
    if(displayEl.classList.contains('err')) clearAll();
    if(operator && !overwrite) computeEquals(false);
    previous = current;
    operator = op;
    overwrite = true;
  }

  function computeEquals(logToHistory = true){
    if(operator === null || previous === null){ return; } // empty calculation — nothing to do
    const a = parseFloat(previous);
    const b = parseFloat(current);

    try{
      const result = safeBinaryOp(a, b, opMap[operator]);
      const formatted = formatNum(result);
      const expr = `${formatSafe(previous)} ${operator} ${formatSafe(current)}`;

      current = formatted;
      previous = null; operator = null; overwrite = true;
      pulseDisplay();

      if(logToHistory) addHistory(expr, formatted);
    }catch(err){
      showError(err.message || 'Error');
    }
  }

  function clearAll(){
    current = '0'; previous = null; operator = null; overwrite = true;
  }

  function deleteLast(){
    if(displayEl.classList.contains('err')){ clearAll(); updateDisplay(); return; }
    if(overwrite) return;
    current = current.length > 1 ? current.slice(0, -1) : '0';
    if(current === '-') current = '0';
    if(current === '') { current = '0'; overwrite = true; }
  }

  function percent(){
    if(displayEl.classList.contains('err')) clearAll();
    try{
      current = formatNum(parseFloat(current) / 100);
      overwrite = true;
    }catch(err){ showError(err.message); }
  }

  function applyScientific(fnName){
    if(displayEl.classList.contains('err')) clearAll();
    try{
      const result = applySciFunction(fnName, current);
      const formatted = formatNum(result);
      const expr = `${fnName}(${current})`;
      current = formatted;
      overwrite = true;
      pulseDisplay();
      addHistory(expr, formatted);
    }catch(err){
      showError(err.message || 'Invalid operation');
    }
  }

  function insertConstant(name){
    if(displayEl.classList.contains('err')) clearAll();
    current = name === 'pi' ? formatNum(Math.PI) : formatNum(Math.E);
    overwrite = true;
  }

  /* ==========================================================
     HISTORY (localStorage)
     ========================================================== */
  function loadHistory(){
    try{
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    }catch(e){ return []; }
  }
  function saveHistory(){
    try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(history)); }
    catch(e){ /* localStorage unavailable — history won't persist, calculator still works */ }
  }

  function addHistory(expr, result){
    const entry = { id: Date.now() + Math.random(), expr, result };
    history.unshift(entry);
    if(history.length > MAX_HISTORY) history = history.slice(0, MAX_HISTORY);
    saveHistory();
    renderHistory();
  }

  function removeHistoryItem(id){
    history = history.filter(h => h.id !== id);
    saveHistory();
    renderHistory();
  }

  function clearHistory(){
    if(!history.length) return;
    history = [];
    saveHistory();
    renderHistory();
    showToast('History cleared!');
  }

  function renderHistory(){
    if(!history.length){
      historyList.innerHTML = '';
      historyEmpty.classList.add('show');
      return;
    }
    historyEmpty.classList.remove('show');
    historyList.innerHTML = history.map(h => `
      <li class="history-item" data-id="${h.id}" data-result="${h.result}" tabindex="0" role="button" aria-label="Load result ${h.result} into calculator">
        <span><span class="h-expr">${h.expr} =</span><span class="h-result">${h.result}</span></span>
        <button class="h-delete" data-delete="${h.id}" aria-label="Delete this history entry">✕</button>
      </li>
    `).join('');

    historyList.querySelectorAll('.history-item').forEach(item => {
      item.addEventListener('click', (e) => {
        if(e.target.closest('.h-delete')) return;
        current = item.dataset.result;
        previous = null; operator = null; overwrite = true;
        updateDisplay();
      });
      item.addEventListener('keydown', (e) => {
        if(e.key === 'Enter' || e.key === ' '){
          e.preventDefault();
          current = item.dataset.result;
          previous = null; operator = null; overwrite = true;
          updateDisplay();
        }
      });
    });
    historyList.querySelectorAll('.h-delete').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = Number(btn.dataset.delete) || parseFloat(btn.dataset.delete);
        removeHistoryItem(parseFloat(btn.dataset.delete));
      });
    });
  }

  clearHistoryBtn.addEventListener('click', clearHistory);

  /* ==========================================================
     MODE SWITCH (Basic / Scientific)
     ========================================================== */
  modeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      mode = btn.dataset.mode;
      modeButtons.forEach(b => {
        const isActive = b === btn;
        b.classList.toggle('active', isActive);
        b.setAttribute('aria-selected', String(isActive));
      });
      modeSwitch.classList.toggle('sci', mode === 'scientific');
      sciRow.hidden = mode !== 'scientific';
    });
  });

  /* ==========================================================
     KEY EVENTS (click)
     ========================================================== */
  function flashKey(el){
    if(!el) return;
    el.classList.add('pressed');
    setTimeout(() => el.classList.remove('pressed'), 120);
  }

  document.querySelectorAll('.key[data-action]').forEach(key => {
    key.addEventListener('click', () => {
      flashKey(key);
      const action = key.dataset.action;
      const value = key.dataset.value;

      if(action === 'num') inputDigit(value);
      else if(action === 'decimal') inputDigit('.');
      else if(action === 'op') chooseOperator(value);
      else if(action === 'equals') computeEquals(true);
      else if(action === 'clear') clearAll();
      else if(action === 'delete') deleteLast();
      else if(action === 'percent') percent();
      else if(action === 'sci') applyScientific(value);
      else if(action === 'const') insertConstant(value);

      updateDisplay();
    });
  });

  /* ==========================================================
     COPY RESULT
     ========================================================== */
  copyBtn.addEventListener('click', async () => {
    try{
      await navigator.clipboard.writeText(current);
      showToast('Result copied!');
    }catch(err){
      // Fallback for browsers without Clipboard API permission
      const temp = document.createElement('textarea');
      temp.value = current;
      document.body.appendChild(temp);
      temp.select();
      try{ document.execCommand('copy'); showToast('Result copied!'); }
      catch(e){ showToast('Could not copy result', true); }
      temp.remove();
    }
  });

  /* ==========================================================
     TOASTS
     ========================================================== */
  function showToast(message, isError = false){
    const toast = document.createElement('div');
    toast.className = 'toast' + (isError ? ' error' : '');
    toast.textContent = message;
    toastContainer.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 400);
    }, 2600);
  }

  /* ==========================================================
     KEYBOARD SUPPORT
     ========================================================== */
  const keyMap = { '÷':'÷','/':'÷', '×':'×','*':'×', '−':'−','-':'−', '+':'+' };

  document.addEventListener('keydown', (e) => {
    // Don't hijack typing if focus is inside a text field elsewhere on the page
    const tag = document.activeElement && document.activeElement.tagName;
    if(tag === 'INPUT' || tag === 'TEXTAREA') return;

    const k = e.key;
    let el = null;

    if(/[0-9]/.test(k)){
      inputDigit(k);
      el = document.querySelector(`.key[data-action="num"][data-value="${k}"]`);
    }
    else if(k === '.'){
      inputDigit('.');
      el = document.querySelector('.key[data-action="decimal"]');
    }
    else if(['/', '*', '-', '+'].includes(k)){
      chooseOperator(keyMap[k]);
      el = document.querySelector(`.key[data-action="op"][data-value="${keyMap[k]}"]`);
    }
    else if(k === 'Enter' || k === '='){
      computeEquals(true);
      el = document.querySelector('.key[data-action="equals"]');
    }
    else if(k === 'Backspace'){
      deleteLast();
      el = document.querySelector('.key[data-action="delete"]');
    }
    else if(k === 'Escape'){
      clearAll();
      el = document.querySelector('.key[data-action="clear"]');
    }
    else if(k === '%'){
      percent();
      el = document.querySelector('.key[data-action="percent"]');
    }
    else{
      return; // key not handled — don't preventDefault
    }

    e.preventDefault();
    flashKey(el);
    updateDisplay();
  });

  /* ==========================================================
     FOOTER QUOTE ROTATOR
     ========================================================== */
  const FOOTER_QUOTES = [
    { t:'Pure mathematics is, in its way, the poetry of logical ideas.', a:'Albert Einstein' },
    { t:'Numbers are the highest degree of knowledge. It is knowledge itself.', a:'Plato' },
    { t:'Mathematics is the music of reason.', a:'James Joseph Sylvester' },
    { t:'The essence of mathematics lies in its freedom.', a:'Georg Cantor' },
    { t:'Do not worry about your difficulties in mathematics, mine are still greater.', a:'Albert Einstein' },
    { t:'Mathematics knows no races or geographic boundaries.', a:'David Hilbert' }
  ];
  const footerQuoteEl = document.getElementById('footerQuote');
  if(footerQuoteEl){
    let fqIndex = 0;
    function showFooterQuote(){
      footerQuoteEl.classList.remove('show');
      setTimeout(() => {
        const q = FOOTER_QUOTES[fqIndex];
        footerQuoteEl.innerHTML = `\u201C${q.t}\u201D \u2014 <span class="fq-author">${q.a}</span>`;
        footerQuoteEl.classList.add('show');
        fqIndex = (fqIndex + 1) % FOOTER_QUOTES.length;
      }, 250);
    }
    showFooterQuote();
    setInterval(showFooterQuote, 5000);
  }

  /* ---------- INIT ---------- */
  renderHistory();
  updateDisplay();

})();
