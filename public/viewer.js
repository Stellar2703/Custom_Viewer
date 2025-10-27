// Simple PDF viewer - basic setup with local PDF.js
(function(){
  // Use local PDF.js worker for offline operation
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.js';

  const viewerEl = document.getElementById('viewer');
  const pdfListEl = document.getElementById('pdfList');
  const spinnerEl = document.getElementById('spinner');
  const pageIndicator = document.getElementById('pageIndicator');
  const zoomIn = document.getElementById('zoomIn');
  const zoomOut = document.getElementById('zoomOut');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const fullscreenBtn = document.getElementById('fullscreen');

  let currentPdf = null;
  let currentPage = 1;
  let scale = 1.5;
  let currentId = null;

  // Simple cache: id -> pdf document
  const pdfCache = new Map();

  function showSpinner(show) {
    if (spinnerEl) {
      if (show) spinnerEl.classList.remove('hidden');
      else spinnerEl.classList.add('hidden');
    }
  }

  function clearViewer() {
    if (viewerEl) viewerEl.innerHTML = '';
  }

  async function loadPdf(id) {
    try {
      showSpinner(true);
      clearViewer();
      currentId = id;

      // Check cache first
      if (pdfCache.has(id)) {
        await renderPdf(pdfCache.get(id));
        return;
      }

      // Get token
      const tokenRes = await fetch(`/api/token?id=${encodeURIComponent(id)}`);
      if (!tokenRes.ok) throw new Error('Failed to get token');
      const tokenData = await tokenRes.json();

      // Load PDF
      const pdfUrl = `/api/pdf/${encodeURIComponent(id)}?token=${encodeURIComponent(tokenData.token)}`;
      const loadingTask = pdfjsLib.getDocument(pdfUrl);
      const pdf = await loadingTask.promise;
      
      // Cache it
      pdfCache.set(id, pdf);
      await renderPdf(pdf);

    } catch (error) {
      console.error('Failed to load PDF:', error);
      if (viewerEl) viewerEl.innerHTML = `<div style="color:red;padding:20px;">Failed to load PDF: ${error.message}</div>`;
    } finally {
      showSpinner(false);
    }
  }

  async function renderPdf(pdf) {
    currentPdf = pdf;
    currentPage = 1;
    if (pageIndicator) pageIndicator.textContent = `1 / ${pdf.numPages}`;

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale });
      
      const canvas = document.createElement('canvas');
      canvas.className = 'pdf-page';
      canvas.dataset.pageNumber = i;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      
      const context = canvas.getContext('2d');
      await page.render({
        canvasContext: context,
        viewport: viewport
      }).promise;
      
      viewerEl.appendChild(canvas);
    }
  }

  async function loadList() {
    try {
      const res = await fetch('/api/list');
      const ids = await res.json();
      
      if (!ids || ids.length === 0) {
        if (pdfListEl) pdfListEl.textContent = 'No PDFs found';
        return;
      }

      if (pdfListEl) pdfListEl.innerHTML = '';
      
      ids.forEach(id => {
        const btn = document.createElement('button');
        btn.textContent = id;
        btn.className = 'pdf-btn';
        btn.onclick = () => loadPdf(id);
        pdfListEl.appendChild(btn);
      });
    } catch (error) {
      console.error('Failed to load list:', error);
      if (pdfListEl) pdfListEl.textContent = 'Failed to load list';
    }
  }

  function changeZoom(delta) {
    scale = Math.max(0.5, Math.min(3, scale + delta));
    if (currentId) loadPdf(currentId);
  }

  // Event listeners
  if (zoomIn) zoomIn.onclick = () => changeZoom(0.25);
  if (zoomOut) zoomOut.onclick = () => changeZoom(-0.25);
  if (prevBtn) prevBtn.onclick = () => window.scrollBy({ top: -600, behavior: 'smooth' });
  if (nextBtn) nextBtn.onclick = () => window.scrollBy({ top: 600, behavior: 'smooth' });
  if (fullscreenBtn) fullscreenBtn.onclick = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen();
    } else {
      document.exitFullscreen();
    }
  };

  // Disable right-click and shortcuts
  document.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('keydown', e => {
    if (e.ctrlKey && ['c', 'x', 's', 'p', 'u', 'a'].includes(e.key.toLowerCase())) {
      e.preventDefault();
    }
    if (e.key === 'F12') e.preventDefault();
  });
  document.addEventListener('selectstart', e => e.preventDefault());
  document.addEventListener('dragstart', e => e.preventDefault());

  // Initialize
  loadList();
})();
