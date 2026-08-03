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
  Go: `package main\n\nimport "fmt"\n\ntype Item struct {\n    Price int\n    Qty   int\n}\n\nfunc CalculateTotal(items []Item) int {\n    total := 0\n    for _, item := range items {\n        total += item.Price * item.Qty\n    }\n    return total;\n}`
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
  const themeToggles = document.querySelectorAll('#themeToggle, [data-theme-toggle]');
  if (!themeToggles.length) return;

  const currentTheme = localStorage.getItem('theme') || 'dark';
  if (currentTheme === 'light') {
    document.body.classList.add('light');
    document.documentElement.setAttribute('data-theme', 'light');
  }

  themeToggles.forEach(toggle => {
    toggle.addEventListener('click', () => {
      const isLight = document.body.classList.contains('light');
      if (isLight) {
        document.body.classList.remove('light');
        document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('theme', 'dark');
      } else {
        document.body.classList.add('light');
        document.documentElement.setAttribute('data-theme', 'light');
        localStorage.setItem('theme', 'light');
      }
    });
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
      backdrop.classList.toggle('show');
    });

    backdrop.addEventListener('click', () => {
      sidebar.classList.remove('open');
      backdrop.classList.remove('open');
      backdrop.classList.remove('show');
    });
  }

  // Profile Dropdown
  const dropdowns = document.querySelectorAll('.dropdown, #profileDropdown');
  dropdowns.forEach(dd => {
    const btn = dd.querySelector('.profile-btn, [data-dd-toggle]');
    if (btn) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        dd.classList.toggle('open');
      });
    }
  });

  document.addEventListener('click', () => {
    dropdowns.forEach(dd => dd.classList.remove('open'));
  });
}

/* ==========================================================================
   Explainer Workspace Interactions
   ========================================================================== */
function initExplainer() {
  const codeInput = document.getElementById('codeInput');
  const gutter = document.getElementById('gutter');
  const langSelect = document.getElementById('langSelect');
  const fileName = document.getElementById('fileName');
  const langBadge = document.getElementById('langBadge');
  const codeStats = document.getElementById('editorStats') || document.getElementById('codeStats');
  const btnSample = document.getElementById('loadSample') || document.getElementById('btnSample');
  const btnClear = document.getElementById('clearCode') || document.getElementById('btnClear');

  if (!codeInput) return;

  function updateGutterAndStats() {
    const val = codeInput.value;
    const lines = val.split('\n');
    const count = lines.length;

    let lineHtml = '';
    for (let i = 1; i <= count; i++) {
      lineHtml += `${i}<br/>`;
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
      const selected = langSelect.value;
      const ext = EXT_MAP[selected] || 'txt';
      if (fileName) fileName.textContent = `snippet.${ext}`;
      if (langBadge) langBadge.textContent = selected;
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
      resetAiResults();
      showToast('Cleared code editor.', 'info');
    });
  }

  // Action Buttons
  const actionButtons = document.querySelectorAll('.actions .btn, [data-action]');
  actionButtons.forEach((btn) => {
    btn.addEventListener('click', async () => {
      const code = codeInput.value.trim();
      if (!code) {
        showToast('Please enter or paste some code first.', 'warning');
        return;
      }

      const language = langSelect ? langSelect.value : 'Python';
      const action = btn.getAttribute('data-action') || btn.textContent.trim();

      renderLoadingState(action);

      try {
        const result = await API.analyze(code, language, action);
        renderAiResultPanel(result, action);
        showToast('AI analysis completed!', 'success');
      } catch (err) {
        showToast(err.message || 'An error occurred during analysis.', 'error');
        resetAiResults();
      }
    });
  });

  updateGutterAndStats();
}

/* ==========================================================================
   Workspace Render Helpers
   ========================================================================== */
function resetAiResults() {
  const container = document.getElementById('aiResults');
  if (!container) return;
  container.innerHTML = `
    <div class="ai-empty" id="aiEmpty">
      <div class="ring"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/></svg></div>
      <h4>No analysis run yet</h4>
      <p>Paste code on the left and select an AI action to generate instant explanation, fixes, or complexity breakdown.</p>
    </div>
  `;
}

function renderLoadingState(actionName) {
  const container = document.getElementById('aiResults');
  if (!container) return;

  container.innerHTML = `
    <div class="loading-state">
      <div class="loader"></div>
      <h4>Analyzing Code...</h4>
      <p>Running <strong>${escapeHtml(actionName)}</strong> with Gemini AI</p>
      <div class="progress"><i></i></div>
    </div>
  `;
}

function renderAiResultPanel(res, action) {
  const container = document.getElementById('aiResults');
  if (!container) return;

  let activeTab = 'overview';
  const actionLower = (action || '').toLowerCase();
  if (actionLower.includes('error')) activeTab = 'errors';
  else if (actionLower.includes('fix')) activeTab = 'fixed';
  else if (actionLower.includes('optimize')) activeTab = 'optimize';

  let html = `
    <div class="tabs">
      <button class="tab ${activeTab === 'overview' ? 'active' : ''}" data-tab-target="overview">Overview</button>
      <button class="tab ${activeTab === 'line' ? 'active' : ''}" data-tab-target="line">Line-by-Line</button>
      <button class="tab ${activeTab === 'errors' ? 'active' : ''}" data-tab-target="errors">Errors</button>
      <button class="tab ${activeTab === 'fixed' ? 'active' : ''}" data-tab-target="fixed">Fix / Rewrite</button>
      <button class="tab ${activeTab === 'optimize' ? 'active' : ''}" data-tab-target="optimize">Optimization</button>
      <button class="tab ${activeTab === 'complexity' ? 'active' : ''}" data-tab-target="complexity">Complexity</button>
    </div>
    <div class="tab-panels">
      <!-- OVERVIEW PANEL -->
      <div class="tab-panel ${activeTab === 'overview' ? 'active' : ''}" id="panel-overview">
        <div class="res-block">
          <div class="res-title">Summary</div>
          <p class="res-text">${formatTextHtml(res.overview || 'Analysis completed successfully.')}</p>
        </div>
        ${res.suggestions && res.suggestions.length ? `
          <div class="res-block">
            <div class="res-title">Key Suggestions & Recommendations</div>
            <ul class="bullets">
              ${res.suggestions.map(s => `<li>${formatTextHtml(s)}</li>`).join('')}
            </ul>
          </div>
        ` : ''}
      </div>

      <!-- LINE BY LINE PANEL -->
      <div class="tab-panel ${activeTab === 'line' ? 'active' : ''}" id="panel-line">
        ${res.line_by_line && res.line_by_line.length ? 
          res.line_by_line.map((item, idx) => {
            const lineLabel = item.line ? (String(item.line).toLowerCase().includes('line') ? item.line : `Line ${item.line}`) : `Line ${idx + 1}`;
            return `
              <div class="line-item">
                <div class="lcode"><b>${escapeHtml(lineLabel)}</b> <code>${escapeHtml(item.code || '')}</code></div>
                <div class="lexp">${formatTextHtml(item.explanation || '')}</div>
              </div>
            `;
          }).join('') : '<p class="muted">No line-by-line breakdown provided.</p>'
        }
      </div>

      <!-- ERRORS PANEL -->
      <div class="tab-panel ${activeTab === 'errors' ? 'active' : ''}" id="panel-errors">
        ${res.errors && res.errors.length ? 
          res.errors.map(err => {
            const badge = getIssueBadgeClass(err.type);
            const lineRef = err.line ? (String(err.line).toLowerCase().includes('line') ? err.line : `Line ${err.line}`) : 'General';
            return `
              <div class="issue ${badge.card}">
                <div class="issue-head">
                  <strong>${escapeHtml(err.type || 'Issue')}</strong>
                  <span class="tag ${badge.tag}">${escapeHtml(lineRef)}</span>
                </div>
                <p>${formatTextHtml(err.explanation || '')}</p>
                ${err.solution ? `<div class="fix"><strong>Suggested Fix:</strong> ${formatTextHtml(err.solution)}</div>` : ''}
              </div>
            `;
          }).join('') : '<div class="issue ok"><div class="issue-head"><strong>No Critical Errors</strong><span class="tag ok">Clean</span></div><p>No syntax or logical bugs detected in this code!</p></div>'
        }
      </div>

      <!-- FIXED CODE PANEL -->
      <div class="tab-panel ${activeTab === 'fixed' ? 'active' : ''}" id="panel-fixed">
        <div class="codeblock">
          <header>
            <span>Corrected & Working Code</span>
            <button class="btn btn-quiet btn-sm" id="btnCopyFixed">Copy Code</button>
          </header>
          <pre><code id="fixedCodeText">${escapeHtml(res.corrected_code || res.optimized_code || 'No refactored code required.')}</code></pre>
        </div>
      </div>

      <!-- OPTIMIZATION PANEL -->
      <div class="tab-panel ${activeTab === 'optimize' ? 'active' : ''}" id="panel-optimize">
        <div class="res-block">
          <div class="codeblock mb-md">
            <header>
              <span>Optimized Implementation</span>
              <button class="btn btn-quiet btn-sm" id="btnCopyOpt">Copy Code</button>
            </header>
            <pre><code id="optCodeText">${escapeHtml(res.optimized_code || res.corrected_code || 'Code is already optimal.')}</code></pre>
          </div>
        </div>
        ${res.suggestions && res.suggestions.length ? `
          <div class="res-block">
            <div class="res-title">Optimization Advice</div>
            <ul class="bullets">
              ${res.suggestions.map(s => `<li>${formatTextHtml(s)}</li>`).join('')}
            </ul>
          </div>
        ` : ''}
      </div>

      <!-- COMPLEXITY PANEL -->
      <div class="tab-panel ${activeTab === 'complexity' ? 'active' : ''}" id="panel-complexity">
        <div class="cx-grid">
          <div class="cx">
            <span>Time Complexity</span>
            <b>${escapeHtml(res.time_complexity || 'O(1)')}</b>
            <p>Execution time scaling factor</p>
          </div>
          <div class="cx">
            <span>Space Complexity</span>
            <b>${escapeHtml(res.space_complexity || 'O(1)')}</b>
            <p>Memory allocation requirement</p>
          </div>
        </div>
        ${res.complexity_explanation ? `
          <div class="res-block" style="margin-top:16px">
            <div class="res-title">Complexity Breakdown</div>
            <p class="res-text">${formatTextHtml(res.complexity_explanation)}</p>
          </div>
        ` : ''}
      </div>
    </div>
  `;

  container.innerHTML = html;

  // Add event listeners for rendered tabs
  const tabBtns = container.querySelectorAll('.tab');
  tabBtns.forEach(tb => {
    tb.addEventListener('click', () => {
      const target = tb.getAttribute('data-tab-target');
      tabBtns.forEach(t => t.classList.remove('active'));
      container.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));

      tb.classList.add('active');
      const targetPanel = container.querySelector(`#panel-${target}`);
      if (targetPanel) targetPanel.classList.add('active');
    });
  });

  // Copy code button handlers
  const btnCopyFixed = container.querySelector('#btnCopyFixed');
  if (btnCopyFixed) {
    btnCopyFixed.addEventListener('click', () => {
      const codeEl = container.querySelector('#fixedCodeText');
      if (codeEl) {
        navigator.clipboard.writeText(codeEl.textContent).then(() => {
          showToast('Corrected code copied to clipboard!', 'success');
        });
      }
    });
  }

  const btnCopyOpt = container.querySelector('#btnCopyOpt');
  if (btnCopyOpt) {
    btnCopyOpt.addEventListener('click', () => {
      const codeEl = container.querySelector('#optCodeText');
      if (codeEl) {
        navigator.clipboard.writeText(codeEl.textContent).then(() => {
          showToast('Optimized code copied to clipboard!', 'success');
        });
      }
    });
  }
}

function getIssueBadgeClass(type) {
  if (!type) return { card: 'err', tag: 'err' };
  const t = String(type).toLowerCase();
  if (t.includes('notice') || t.includes('clean') || t.includes('info') || t.includes('ok')) {
    return { card: 'ok', tag: 'ok' };
  }
  if (t.includes('warn') || t.includes('style') || t.includes('convention') || t.includes('suggestion')) {
    return { card: 'warn', tag: 'warn' };
  }
  return { card: 'err', tag: 'err' };
}

function formatTextHtml(str) {
  if (!str) return '';
  let text = escapeHtml(str);
  text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
  text = text.replace(/\n/g, '<br/>');
  return text;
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
  const historyLangFilter = document.getElementById('historyFilter') || document.getElementById('historyLangFilter');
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
      emptyRow.classList.toggle('hidden', visibleCount > 0);
    }
  }

  if (historySearch) historySearch.addEventListener('input', filterHistoryRows);
  if (historyLangFilter) historyLangFilter.addEventListener('change', filterHistoryRows);
  if (historyActionFilter) historyActionFilter.addEventListener('change', filterHistoryRows);

  // History Detail Modal
  const modal = document.getElementById('historyModal') || document.getElementById('viewModal');
  const modalCloseBtns = document.querySelectorAll('#modalClose, #modalCloseBtn, #modalCloseFooter, [data-close-modal]');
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
      if (!record || !modal) return;

      const langEl = document.getElementById('modalLang');
      const actionEl = document.getElementById('modalAction');
      const dateEl = document.getElementById('modalDate');
      const codeEl = document.getElementById('modalCode');
      const overviewEl = document.getElementById('modalOverview');
      const extraEl = document.getElementById('modalExtraContent');

      if (langEl) langEl.textContent = record.language;
      if (actionEl) actionEl.textContent = record.action;
      if (dateEl) dateEl.textContent = record.date;
      if (codeEl) codeEl.textContent = record.code;

      const res = record.result || {};
      if (overviewEl) {
        overviewEl.innerHTML = `<p>${escapeHtml(res.overview || 'No summary details recorded.')}</p>`;
      }

      if (extraEl) {
        let extraHtml = '';
        if (res.corrected_code) {
          extraHtml += `<div class="res-block"><div class="res-title">Corrected Code</div><div class="codeblock"><pre><code>${escapeHtml(res.corrected_code)}</code></pre></div></div>`;
        }
        if (res.time_complexity || res.space_complexity) {
          extraHtml += `
            <div class="res-block">
              <div class="res-title">Complexity Breakdown</div>
              <div class="cx-grid">
                <div class="cx"><span>Time Complexity</span><b>${escapeHtml(res.time_complexity || 'O(n)')}</b></div>
                <div class="cx"><span>Space Complexity</span><b>${escapeHtml(res.space_complexity || 'O(1)')}</b></div>
              </div>
            </div>
          `;
        }
        extraEl.innerHTML = extraHtml;
      }

      modal.classList.remove('hidden');
      modal.classList.add('show');
    });
  });

  modalCloseBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('show');
      }
    });
  });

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
