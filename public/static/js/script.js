/* ==========================================================================
   AI Code Explainer — Frontend Logic & Django API Integration
   HTML + CSS + JavaScript Stack
   ========================================================================== */

// Helper to extract Django CSRF token
function getCsrfToken() {
  let cookieValue = null;
  if (document.cookie && document.cookie !== '') {
    const cookies = document.cookie.split(';');
    for (let i = 0; i < cookies.length; i++) {
      const cookie = cookies[i].trim();
      if (cookie.substring(0, 'csrftoken'.length + 1) === ('csrftoken=')) {
        cookieValue = decodeURIComponent(cookie.substring('csrftoken'.length + 1));
        break;
      }
    }
  }
  if (!cookieValue) {
    const csrfInput = document.querySelector('[name=csrfmiddlewaretoken]');
    if (csrfInput) cookieValue = csrfInput.value;
  }
  return cookieValue || '';
}

/* ==========================================================================
   API Layer — Django + Gemini Backend
   ========================================================================== */
const API = {
  async analyze(code, language, action) {
    const response = await fetch('/api/analyze/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRFToken': getCsrfToken()
      },
      body: JSON.stringify({ code, language, action })
    });

    if (!response.ok) {
      if (response.status === 403 || response.status === 401) {
        throw new Error('Your session has expired. Please log in again.');
      }
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || 'Unable to analyze code right now. Please try again.');
    }

    const data = await response.json();
    if (!data.success) {
      throw new Error(data.error || 'Analysis failed.');
    }

    return data.result;
  },

  async deleteHistory(id) {
    const response = await fetch(`/api/history/${id}/delete/`, {
      method: 'POST',
      headers: {
        'X-CSRFToken': getCsrfToken()
      }
    });

    if (!response.ok) {
      throw new Error('Failed to delete analysis record.');
    }

    return await response.json();
  }
};

/* ==========================================================================
   Global App Utilities & Toast Notifications
   ========================================================================== */
function showToast(message, type = 'info') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => toast.classList.add('show'), 10);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// Sample snippets by language
const SAMPLES = {
  Python: `def calculate_total(items):\n    total = 0\n    for item in items:\n        total += item.get("price", 0) * item.get("qty", 0)\n    return total\n\ncart = [{"price": 199, "qty": 2}, {"price": 49, "qty": 1}]\nprint("Total:", calculate_total(cart))`,
  JavaScript: `function calculateTotal(items) {\n  return items.reduce((acc, item) => {\n    return acc + (item.price || 0) * (item.qty || 0);\n  }, 0);\n}\n\nconst cart = [{ price: 199, qty: 2 }, { price: 49, qty: 1 }];\nconsole.log("Total:", calculateTotal(cart));`,
  Java: `public class Main {\n    public static int calculateTotal(int[] prices, int[] quantities) {\n        int total = 0;\n        for (int i = 0; i < prices.length; i++) {\n            total += prices[i] * quantities[i];\n        }\n        return total;\n    }\n}`,
  C: `#include <stdio.h>\n\nint calculate_total(int prices[], int quantities[], int count) {\n    int total = 0;\n    for (int i = 0; i < count; i++) {\n        total += prices[i] * quantities[i];\n    }\n    return total;\n}`,
  'C++': `#include <iostream>\n#include <vector>\n\nint calculateTotal(const std::vector<int>& prices, const std::vector<int>& quantities) {\n    int total = 0;\n    for (size_t i = 0; i < prices.size(); ++i) {\n        total += prices[i] * quantities[i];\n    }\n    return total;\n}`,
  'C#': `public class Calculator {\n    public static int CalculateTotal(int[] prices, int[] quantities) {\n        int total = 0;\n        for (int i = 0; i < prices.Length; i++) {\n            total += prices[i] * quantities[i];\n        }\n        return total;\n    }\n}`,
  PHP: `<?php\nfunction calculate_total($items) {\n    $total = 0;\n    foreach ($items as $item) {\n        $total += ($item['price'] ?? 0) * ($item['qty'] ?? 0);\n    }\n    return $total;\n}`,
  Go: `package main\n\nimport "fmt"\n\ntype Item struct {\n    Price int\n    Qty   int\n}\n\nfunc CalculateTotal(items []Item) int {\n    total := 0\n    for _, item := range items {\n        total += item.Price * item.Qty\n    }\n    return total\n}`
};

const EXT_MAP = {
  Python: 'py',
  JavaScript: 'js',
  Java: 'java',
  C: 'c',
  'C++': 'cpp',
  'C#': 'cs',
  PHP: 'php',
  Go: 'go',
  Other: 'txt'
};

/* ==========================================================================
   DOM Ready Initialization
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initNavigation();
  initExplainer();
  initHistory();
});

/* ==========================================================================
   Theme & Navigation
   ========================================================================== */
function initTheme() {
  const themeToggle = document.getElementById('themeToggle');
  if (!themeToggle) return;

  const currentTheme = localStorage.getItem('theme') || 'dark';
  if (currentTheme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
  }

  themeToggle.addEventListener('click', () => {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    if (isLight) {
      document.documentElement.removeAttribute('data-theme');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.setAttribute('data-theme', 'light');
      localStorage.setItem('theme', 'light');
    }
  });
}

function initNavigation() {
  const menuBtn = document.querySelector('.menu-btn');
  const sidebar = document.querySelector('.sidebar');
  const backdrop = document.querySelector('.backdrop');

  if (menuBtn && sidebar && backdrop) {
    menuBtn.addEventListener('click', () => {
      sidebar.classList.toggle('open');
      backdrop.classList.toggle('open');
    });

    backdrop.addEventListener('click', () => {
      sidebar.classList.remove('open');
      backdrop.classList.remove('open');
    });
  }

  // Profile Dropdown
  const profileDropdown = document.getElementById('profileDropdown');
  if (profileDropdown) {
    const btn = profileDropdown.querySelector('.profile-btn');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      profileDropdown.classList.toggle('open');
    });

    document.addEventListener('click', () => {
      profileDropdown.classList.remove('open');
    });
  }
}

/* ==========================================================================
   Explainer Workspace Interactions
   ========================================================================== */
function initExplainer() {
  const codeInput = document.getElementById('codeInput');
  const gutter = document.getElementById('gutter');
  const langSelect = document.getElementById('langSelect');
  const fileName = document.getElementById('fileName');
  const codeStats = document.getElementById('codeStats');
  const btnSample = document.getElementById('btnSample');
  const btnClear = document.getElementById('btnClear');
  const btnCopyFixed = document.getElementById('btnCopyFixed');

  if (!codeInput) return;

  let currentAnalysisResult = null;

  function updateGutterAndStats() {
    const val = codeInput.value;
    const lines = val.split('\n');
    const count = lines.length;

    let lineHtml = '';
    for (let i = 1; i <= count; i++) {
      lineHtml += `<span>${i}</span>`;
    }
    gutter.innerHTML = lineHtml;

    if (codeStats) {
      codeStats.textContent = `${count} line${count === 1 ? '' : 's'} · ${val.length} char${val.length === 1 ? '' : 's'}`;
    }
  }

  codeInput.addEventListener('input', updateGutterAndStats);
  codeInput.addEventListener('scroll', () => {
    gutter.scrollTop = codeInput.scrollTop;
  });

  // Tab key indentation
  codeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = codeInput.selectionStart;
      const end = codeInput.selectionEnd;
      codeInput.value = codeInput.value.substring(0, start) + '    ' + codeInput.value.substring(end);
      codeInput.selectionStart = codeInput.selectionEnd = start + 4;
      updateGutterAndStats();
    }
  });

  if (langSelect) {
    langSelect.addEventListener('change', () => {
      const ext = EXT_MAP[langSelect.value] || 'txt';
      if (fileName) fileName.textContent = `snippet.${ext}`;
    });
  }

  if (btnSample) {
    btnSample.addEventListener('click', () => {
      const lang = langSelect ? langSelect.value : 'Python';
      codeInput.value = SAMPLES[lang] || SAMPLES.Python;
      updateGutterAndStats();
      showToast(`Loaded sample ${lang} code.`, 'info');
    });
  }

  if (btnClear) {
    btnClear.addEventListener('click', () => {
      codeInput.value = '';
      updateGutterAndStats();
      resetResultsUI();
      showToast('Cleared code editor.', 'info');
    });
  }

  if (btnCopyFixed) {
    btnCopyFixed.addEventListener('click', () => {
      const codeBlock = document.getElementById('fixedCodeBlock');
      if (codeBlock && codeBlock.textContent) {
        navigator.clipboard.writeText(codeBlock.textContent).then(() => {
          showToast('Fixed code copied to clipboard!', 'success');
        });
      }
    });
  }

  // Result Tabs Switching
  const tabBtns = document.querySelectorAll('.tab-btn');
  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-tab');
      tabBtns.forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach((tc) => tc.classList.remove('active'));

      btn.classList.add('active');
      const activeEl = document.getElementById(targetTab);
      if (activeEl) activeEl.classList.add('active');
    });
  });

  // Action Buttons
  const actionButtons = document.querySelectorAll('.action-bar .btn');
  actionButtons.forEach((btn) => {
    btn.addEventListener('click', async () => {
      const code = codeInput.value.trim();
      if (!code) {
        showToast('Please enter or paste some code first.', 'warning');
        return;
      }

      const language = langSelect ? langSelect.value : 'Python';
      const action = btn.getAttribute('data-action') || 'explain';

      showLoadingState(true);

      try {
        const result = await API.analyze(code, language, action);
        currentAnalysisResult = result;
        renderResults(result, action);
        showToast('AI analysis completed successfully!', 'success');
      } catch (err) {
        showToast(err.message || 'An error occurred during analysis.', 'error');
        resetResultsUI();
      } finally {
        showLoadingState(false);
      }
    });
  });

  updateGutterAndStats();
}

/* ==========================================================================
   Workspace Render Helpers
   ========================================================================== */
function showLoadingState(isLoading) {
  const emptyState = document.getElementById('emptyState');
  const loadingState = document.getElementById('loadingState');
  const actionButtons = document.querySelectorAll('.action-bar .btn');

  if (isLoading) {
    if (emptyState) emptyState.classList.add('hidden');
    if (loadingState) loadingState.classList.remove('hidden');
    actionButtons.forEach((b) => (b.disabled = true));
  } else {
    if (loadingState) loadingState.classList.add('hidden');
    actionButtons.forEach((b) => (b.disabled = false));
  }
}

function resetResultsUI() {
  const emptyState = document.getElementById('emptyState');
  if (emptyState) emptyState.classList.remove('hidden');

  document.getElementById('overviewContent').innerHTML = '';
  document.getElementById('lineByLineContent').innerHTML = '';
  document.getElementById('errorsContent').innerHTML = '';
  document.getElementById('fixedCodeBlock').querySelector('code').textContent = '';
  document.getElementById('optimizationContent').innerHTML = '';
  document.getElementById('complexityContent').innerHTML = '';
}

function renderResults(res, action) {
  const emptyState = document.getElementById('emptyState');
  if (emptyState) emptyState.classList.add('hidden');

  // Overview Tab
  const overviewEl = document.getElementById('overviewContent');
  if (overviewEl) {
    let overviewHtml = `<p class="lead-text">${res.overview || 'Analysis completed.'}</p>`;
    if (res.suggestions && res.suggestions.length) {
      overviewHtml += `<h4 class="mt-md">Key Takeaways</h4><ul>`;
      res.suggestions.forEach((s) => (overviewHtml += `<li>${s}</li>`));
      overviewHtml += `</ul>`;
    }
    overviewEl.innerHTML = overviewHtml;
  }

  // Line-by-Line Tab
  const lineEl = document.getElementById('lineByLineContent');
  if (lineEl) {
    let lineHtml = '';
    if (res.line_by_line && res.line_by_line.length) {
      res.line_by_line.forEach((item) => {
        lineHtml += `
          <div class="line-item">
            <span class="line-num">Line ${item.line}</span>
            <code class="mono-inline">${escapeHtml(item.code || '')}</code>
            <p class="line-desc">${escapeHtml(item.explanation || '')}</p>
          </div>
        `;
      });
    } else {
      lineHtml = `<p class="muted">No line-by-line breakdown available.</p>`;
    }
    lineEl.innerHTML = lineHtml;
  }

  // Errors Tab
  const errEl = document.getElementById('errorsContent');
  if (errEl) {
    let errHtml = '';
    if (res.errors && res.errors.length) {
      res.errors.forEach((err) => {
        errHtml += `
          <div class="error-item">
            <div class="error-item-head">
              <span class="badge ${err.type === 'Notice' ? 'badge-info' : 'badge-warn'}">${escapeHtml(err.type || 'Issue')}</span>
              <span class="muted">${escapeHtml(err.line || '')}</span>
            </div>
            <p class="error-desc">${escapeHtml(err.explanation || '')}</p>
            <div class="error-solution"><strong>Fix:</strong> ${escapeHtml(err.solution || '')}</div>
          </div>
        `;
      });
    } else {
      errHtml = `<div class="empty-box"><p>No significant code errors found! 🎉</p></div>`;
    }
    errEl.innerHTML = errHtml;
  }

  // Fixed Code Tab
  const fixedCodeBlock = document.getElementById('fixedCodeBlock');
  if (fixedCodeBlock) {
    fixedCodeBlock.querySelector('code').textContent = res.corrected_code || res.optimized_code || '';
  }

  // Optimization Tab
  const optEl = document.getElementById('optimizationContent');
  if (optEl) {
    let optHtml = `<div class="code-box mb-md"><pre class="code-block"><code>${escapeHtml(res.optimized_code || '')}</code></pre></div>`;
    if (res.suggestions && res.suggestions.length) {
      optHtml += `<h4>Optimization Suggestions</h4><ul>`;
      res.suggestions.forEach((s) => (optHtml += `<li>${escapeHtml(s)}</li>`));
      optHtml += `</ul>`;
    }
    optEl.innerHTML = optHtml;
  }

  // Complexity Tab
  const compEl = document.getElementById('complexityContent');
  if (compEl) {
    compEl.innerHTML = `
      <div class="comp-card">
        <span class="comp-lbl">Time Complexity</span>
        <div class="comp-val">${escapeHtml(res.time_complexity || 'O(n)')}</div>
        <p class="muted">Algorithm execution growth relative to input size.</p>
      </div>
      <div class="comp-card">
        <span class="comp-lbl">Space Complexity</span>
        <div class="comp-val">${escapeHtml(res.space_complexity || 'O(1)')}</div>
        <p class="muted">Memory footprint allocated during execution.</p>
      </div>
    `;
  }

  // Automatically activate relevant tab based on action
  const actionTabMap = {
    explain: 'tabOverview',
    errors: 'tabErrors',
    fix: 'tabFixedCode',
    optimize: 'tabOptimization'
  };
  const targetTabId = actionTabMap[action.toLowerCase()] || 'tabOverview';

  document.querySelectorAll('.tab-btn').forEach((b) => {
    if (b.getAttribute('data-tab') === targetTabId) b.click();
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ==========================================================================
   History Log Search, Filter & Viewing
   ========================================================================== */
function initHistory() {
  const historySearch = document.getElementById('historySearch');
  const historyLangFilter = document.getElementById('historyLangFilter');
  const historyActionFilter = document.getElementById('historyActionFilter');
  const historyTable = document.getElementById('historyTable');

  if (!historyTable) return;

  function filterHistoryRows() {
    const searchVal = (historySearch ? historySearch.value : '').toLowerCase().trim();
    const langVal = historyLangFilter ? historyLangFilter.value : 'ALL';
    const actionVal = historyActionFilter ? historyActionFilter.value : 'ALL';

    const rows = historyTable.querySelectorAll('tbody tr:not(#emptyHistoryRow)');
    let visibleCount = 0;

    rows.forEach((row) => {
      const lang = row.getAttribute('data-lang') || '';
      const action = row.getAttribute('data-action') || '';
      const text = row.textContent.toLowerCase();

      const matchesSearch = !searchVal || text.includes(searchVal);
      const matchesLang = langVal === 'ALL' || lang.toLowerCase() === langVal.toLowerCase();
      const matchesAction = actionVal === 'ALL' || action.toLowerCase() === actionVal.toLowerCase();

      if (matchesSearch && matchesLang && matchesAction) {
        row.style.display = '';
        visibleCount++;
      } else {
        row.style.display = 'none';
      }
    });

    const emptyRow = document.getElementById('emptyHistoryRow');
    if (emptyRow) {
      emptyRow.style.display = visibleCount === 0 ? '' : 'none';
    }
  }

  if (historySearch) historySearch.addEventListener('input', filterHistoryRows);
  if (historyLangFilter) historyLangFilter.addEventListener('change', filterHistoryRows);
  if (historyActionFilter) historyActionFilter.addEventListener('change', filterHistoryRows);

  // History Detail Modal
  const modal = document.getElementById('historyModal');
  const modalClose = document.getElementById('modalClose');
  const modalCloseBtn = document.getElementById('modalCloseBtn');
  const historyScriptData = document.getElementById('historyDatabaseData');

  let historyDataMap = {};
  if (historyScriptData) {
    try {
      const dataArr = JSON.parse(historyScriptData.textContent);
      dataArr.forEach((item) => (historyDataMap[item.id] = item));
    } catch (e) {
      console.error('Failed to parse history JSON data:', e);
    }
  }

  document.querySelectorAll('.btn-view-history').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      const record = historyDataMap[id];
      if (!record) return;

      document.getElementById('modalLang').textContent = record.language;
      document.getElementById('modalAction').textContent = record.action;
      document.getElementById('modalDate').textContent = record.date;
      document.getElementById('modalCode').textContent = record.code;

      const res = record.result || {};
      document.getElementById('modalOverview').innerHTML = `<p>${escapeHtml(res.overview || 'No overview text available.')}</p>`;

      const extraDiv = document.getElementById('modalExtraContent');
      let extraHtml = '';
      if (res.corrected_code) {
        extraHtml += `<h4>Corrected Code</h4><pre class="code-block mb-md"><code>${escapeHtml(res.corrected_code)}</code></pre>`;
      }
      if (res.time_complexity || res.space_complexity) {
        extraHtml += `<div class="complexity-grid"><div class="comp-card"><span class="comp-lbl">Time</span><div class="comp-val">${escapeHtml(res.time_complexity || 'N/A')}</div></div><div class="comp-card"><span class="comp-lbl">Space</span><div class="comp-val">${escapeHtml(res.space_complexity || 'N/A')}</div></div></div>`;
      }
      extraDiv.innerHTML = extraHtml;

      modal.classList.remove('hidden');
    });
  });

  if (modalClose) modalClose.addEventListener('click', () => modal.classList.add('hidden'));
  if (modalCloseBtn) modalCloseBtn.addEventListener('click', () => modal.classList.add('hidden'));

  // Delete History item
  document.querySelectorAll('.btn-delete-history').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      if (!confirm('Are you sure you want to delete this analysis record from SQLite?')) {
        return;
      }

      try {
        await API.deleteHistory(id);
        const row = btn.closest('tr');
        if (row) row.remove();
        showToast('Record deleted successfully.', 'success');
        filterHistoryRows();
      } catch (err) {
        showToast(err.message || 'Failed to delete record.', 'error');
      }
    });
  });
}
