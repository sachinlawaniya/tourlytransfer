/**
 * TourlyTransfer Executive Admin Console Scripts
 */

document.addEventListener('DOMContentLoaded', () => {
  // 1. Mobile Sidebar Toggle
  const menuToggle = document.getElementById('menuToggle');
  const sidebar = document.getElementById('sidebar');
  const sidebarClose = document.getElementById('sidebarClose');

  if (menuToggle && sidebar) {
    menuToggle.addEventListener('click', () => {
      sidebar.classList.add('open');
    });
  }

  if (sidebarClose && sidebar) {
    sidebarClose.addEventListener('click', () => {
      sidebar.classList.remove('open');
    });
  }

  // Close sidebar on backdrop click (for mobile)
  document.addEventListener('click', (e) => {
    if (sidebar && sidebar.classList.contains('open') && !sidebar.contains(e.target) && e.target !== menuToggle && !menuToggle?.contains(e.target)) {
      sidebar.classList.remove('open');
    }
  });

  // 2. Live Topbar Clock
  const clockEl = document.getElementById('liveClock');
  if (clockEl) {
    const updateClock = () => {
      const now = new Date();
      clockEl.textContent = now.toUTCString().replace('GMT', 'UTC');
    };
    updateClock();
    setInterval(updateClock, 1000);
  }

  // 3. Tab Switching (Blog CMS & General Tabs)
  const tabButtons = document.querySelectorAll('.tt-tab-btn');
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-tab');
      const parentCard = btn.closest('.tt-card') || document;
      
      parentCard.querySelectorAll('.tt-tab-btn').forEach(b => b.classList.remove('active'));
      parentCard.querySelectorAll('.tt-tab-panel').forEach(p => p.classList.remove('active'));

      btn.classList.add('active');
      const targetPanel = document.getElementById(targetId);
      if (targetPanel) targetPanel.classList.add('active');
    });
  });

  // 4. Modal Utilities
  window.openModal = (modalId) => {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add('open');
      document.body.style.overflow = 'hidden';
    }
  };

  window.closeModal = (modalId) => {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove('open');
      document.body.style.overflow = '';
    }
  };

  // Close modal when clicking backdrop
  document.querySelectorAll('.tt-modal-backdrop').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.classList.remove('open');
        document.body.style.overflow = '';
      }
    });
  });

  // 5. Live Search & Filter for Tables (Bookings & Blogs) + Table Pagination
  const searchInput = document.getElementById('tableSearch');
  const statusFilter = document.getElementById('statusFilter');
  const categoryFilter = document.getElementById('categoryFilter');
  const dataTable = document.getElementById('dataTable');

  // Pagination State for Tables
  let currentPage = 1;
  const pageSize = 15;
  const paginationBar = document.getElementById('paginationBar');
  const prevBtn = document.getElementById('prevPageBtn');
  const nextBtn = document.getElementById('nextPageBtn');
  const pagePill = document.getElementById('pageNumberPill');
  const paginationInfo = document.getElementById('paginationInfo');

  if (dataTable) {
    const filterTable = (resetPage = false) => {
      if (resetPage) currentPage = 1;
      const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
      const statusVal = statusFilter ? statusFilter.value.toUpperCase() : 'ALL';
      const categoryVal = categoryFilter ? categoryFilter.value : 'ALL';
      const rows = Array.from(dataTable.querySelectorAll('tbody tr'));

      // Filter matching rows
      const matchingRows = rows.filter(row => {
        const text = row.textContent.toLowerCase();
        const rowStatus = (row.getAttribute('data-status') || '').toUpperCase();
        const rowCategory = row.getAttribute('data-category') || '';

        const matchesQuery = query === '' || text.includes(query);
        const matchesStatus = statusVal === 'ALL' || rowStatus === statusVal;
        const matchesCategory = categoryVal === 'ALL' || rowCategory === categoryVal;

        return matchesQuery && matchesStatus && matchesCategory;
      });

      // Hide all rows initially
      rows.forEach(r => r.style.display = 'none');

      // If pagination exists, apply paging
      if (paginationBar) {
        const totalMatching = matchingRows.length;
        const totalPages = Math.ceil(totalMatching / pageSize) || 1;
        if (currentPage > totalPages) currentPage = totalPages;
        if (currentPage < 1) currentPage = 1;

        matchingRows.forEach((row, idx) => {
          const shouldShow = idx >= (currentPage - 1) * pageSize && idx < currentPage * pageSize;
          if (shouldShow) row.style.display = '';
        });

        if (pagePill) pagePill.textContent = `Page ${currentPage} of ${totalPages}`;
        if (prevBtn) prevBtn.disabled = currentPage <= 1;
        if (nextBtn) nextBtn.disabled = currentPage >= totalPages;
        if (paginationInfo) {
          const start = totalMatching === 0 ? 0 : (currentPage - 1) * pageSize + 1;
          const end = Math.min(currentPage * pageSize, totalMatching);
          paginationInfo.textContent = `Showing ${start} to ${end} of ${totalMatching} articles (Sorted: Newest First)`;
        }
      } else {
        // Without pagination, show all matching
        matchingRows.forEach(r => r.style.display = '');
      }
    };

    if (searchInput) searchInput.addEventListener('input', () => filterTable(true));
    if (statusFilter) statusFilter.addEventListener('change', () => filterTable(true));
    if (categoryFilter) categoryFilter.addEventListener('change', () => filterTable(true));

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (currentPage > 1) {
          currentPage--;
          filterTable(false);
          window.scrollTo({ top: dataTable.offsetTop - 100, behavior: 'smooth' });
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        currentPage++;
        filterTable(false);
        window.scrollTo({ top: dataTable.offsetTop - 100, behavior: 'smooth' });
      });
    }

    // Initial run
    filterTable(true);
  }

  // 6. CSV Export Functionality
  window.exportTableToCSV = (filename = 'tourlytransfer-bookings.csv') => {
    const table = document.getElementById('dataTable');
    if (!table) return;

    let csv = [];
    const rows = table.querySelectorAll('tr');

    rows.forEach(row => {
      if (row.style.display === 'none') return; // Skip filtered rows
      let rowData = [];
      const cols = row.querySelectorAll('th, td');
      cols.forEach(col => {
        // Exclude action column
        if (col.classList.contains('no-export')) return;
        let text = col.innerText.replace(/"/g, '""').trim();
        rowData.push(`"${text}"`);
      });
      csv.push(rowData.join(','));
    });

    const csvFile = new Blob([csv.join('\n')], { type: 'text/csv' });
    const downloadLink = document.createElement('a');
    downloadLink.download = filename;
    downloadLink.href = window.URL.createObjectURL(csvFile);
    downloadLink.style.display = 'none';
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  };

  // 7. Auto-Slug, SEO Title, Meta Description & SERP Preview
  const blogTitleInput = document.getElementById('blogTitle');
  const blogSlugInput = document.getElementById('blogSlug');
  const metaTitleInput = document.getElementById('metaTitle');
  const metaDescSeoInput = document.getElementById('metaDescSeo');
  const blogDescInput = document.getElementById('blogDesc');
  const serpTitlePreview = document.getElementById('serpTitle');
  const serpUrlPreview = document.getElementById('serpUrl');
  const serpDescPreview = document.getElementById('serpDesc');

  const metaTitleCharCount = document.getElementById('metaTitleCharCounter');
  const metaDescCharCount = document.getElementById('metaDescCharCounter');
  const descCharCount = document.getElementById('descCharCount');

  // Update Title Char Count
  const updateTitleCharCount = () => {
    if (!metaTitleInput || !metaTitleCharCount) return;
    const len = metaTitleInput.value.length;
    metaTitleCharCount.textContent = `${len} / 60 characters`;
    if (len >= 45 && len <= 65) {
      metaTitleCharCount.className = 'tt-char-counter optimal';
    } else if (len > 65) {
      metaTitleCharCount.className = 'tt-char-counter danger';
    } else {
      metaTitleCharCount.className = 'tt-char-counter warning';
    }
  };

  // Update Meta Description Char Count
  const updateMetaDescCharCount = () => {
    const descVal = metaDescSeoInput ? metaDescSeoInput.value : (blogDescInput ? blogDescInput.value : '');
    const len = descVal.length;
    if (metaDescCharCount) {
      metaDescCharCount.textContent = `${len} / 160 characters (Optimal: 140-160)`;
      if (len >= 135 && len <= 165) {
        metaDescCharCount.className = 'tt-char-counter optimal';
      } else if (len > 165) {
        metaDescCharCount.className = 'tt-char-counter danger';
      } else {
        metaDescCharCount.className = 'tt-char-counter warning';
      }
    }
    if (descCharCount) {
      descCharCount.textContent = `${len} characters`;
    }
    if (serpDescPreview) {
      serpDescPreview.textContent = descVal || 'Article snippet preview as it appears on Google Search results...';
    }
  };

  if (metaTitleInput) {
    metaTitleInput.addEventListener('input', () => {
      metaTitleInput.dataset.manualEdit = 'true';
      updateTitleCharCount();
      if (serpTitlePreview) serpTitlePreview.textContent = metaTitleInput.value || (blogTitleInput?.value || 'Article Title Preview');
    });
    updateTitleCharCount();
  }

  if (blogTitleInput && blogSlugInput) {
    blogTitleInput.addEventListener('input', () => {
      if (!blogSlugInput.dataset.manualEdit) {
        const slug = blogTitleInput.value
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');
        blogSlugInput.value = slug ? `blog-${slug}` : '';
        if (serpUrlPreview) serpUrlPreview.textContent = `https://tourlytransfer.com/${blogSlugInput.value}`;
      }
      if (metaTitleInput && !metaTitleInput.dataset.manualEdit) {
        metaTitleInput.value = blogTitleInput.value ? `${blogTitleInput.value} | TourlyTransfer` : '';
        updateTitleCharCount();
      }
      if (serpTitlePreview) {
        serpTitlePreview.textContent = (metaTitleInput?.value) || blogTitleInput.value || 'Article Title Preview';
      }
    });

    blogSlugInput.addEventListener('input', () => {
      blogSlugInput.dataset.manualEdit = 'true';
      if (serpUrlPreview) serpUrlPreview.textContent = `https://tourlytransfer.com/${blogSlugInput.value}`;
    });
  }

  // Two-way sync between Tab 1 Excerpt and Tab 4 SEO Meta Description
  if (blogDescInput && metaDescSeoInput) {
    blogDescInput.addEventListener('input', () => {
      if (!metaDescSeoInput.dataset.manualEdit) {
        metaDescSeoInput.value = blogDescInput.value;
      }
      updateMetaDescCharCount();
    });

    metaDescSeoInput.addEventListener('input', () => {
      metaDescSeoInput.dataset.manualEdit = 'true';
      if (!blogDescInput.value) {
        blogDescInput.value = metaDescSeoInput.value;
      }
      updateMetaDescCharCount();
    });

    updateMetaDescCharCount();
  } else if (blogDescInput) {
    blogDescInput.addEventListener('input', () => {
      if (serpDescPreview) serpDescPreview.textContent = blogDescInput.value || 'Article snippet preview as it appears on Google Search results...';
    });
  }

  // 8. WordPress-Style Visual WYSIWYG & Smart Document Paste Sanitizer
  const visualCanvas = document.getElementById('visualCanvas');
  const codeTextarea = document.getElementById('articleContent');
  const wordCountEl = document.getElementById('editorWordCount');
  const readTimeEl = document.getElementById('editorReadTime');

  if (visualCanvas && codeTextarea) {
    // Helper to calculate word count & read time
    const updateStats = () => {
      const text = visualCanvas.innerText || visualCanvas.textContent || '';
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      if (wordCountEl) wordCountEl.textContent = `${words} words`;
      if (readTimeEl) {
        const mins = Math.max(1, Math.ceil(words / 200));
        readTimeEl.textContent = `~${mins} min read`;
      }
    };

    // Two-way sync: Visual -> Code Textarea
    const syncVisualToCode = () => {
      codeTextarea.value = visualCanvas.innerHTML;
      updateStats();
    };

    // Two-way sync: Code Textarea -> Visual
    const syncCodeToVisual = () => {
      visualCanvas.innerHTML = codeTextarea.value;
      updateStats();
    };

    visualCanvas.addEventListener('input', syncVisualToCode);
    visualCanvas.addEventListener('blur', syncVisualToCode);
    codeTextarea.addEventListener('input', syncCodeToVisual);

    // Initial sync
    if (codeTextarea.value && !visualCanvas.innerHTML.trim()) {
      syncCodeToVisual();
    } else {
      updateStats();
    }

    // Mode Toggle (Visual vs Code)
    const modeVisualBtn = document.getElementById('modeVisual');
    const modeCodeBtn = document.getElementById('modeCode');
    const toolbar = document.getElementById('wysiwygToolbar');

    if (modeVisualBtn && modeCodeBtn) {
      modeVisualBtn.addEventListener('click', () => {
        syncCodeToVisual();
        visualCanvas.style.display = 'block';
        codeTextarea.style.display = 'none';
        if (toolbar) toolbar.style.display = 'flex';
        modeVisualBtn.classList.add('active');
        modeCodeBtn.classList.remove('active');
      });

      modeCodeBtn.addEventListener('click', () => {
        syncVisualToCode();
        visualCanvas.style.display = 'none';
        codeTextarea.style.display = 'block';
        if (toolbar) toolbar.style.display = 'none';
        modeCodeBtn.classList.add('active');
        modeVisualBtn.classList.remove('active');
      });
    }

    // Ensure form submit captures visualCanvas content
    const blogForm = document.getElementById('blogForm');
    if (blogForm) {
      blogForm.addEventListener('submit', () => {
        if (visualCanvas.style.display !== 'none') {
          syncVisualToCode();
        }
      });
    }

    // Smart Document Paste Handler (Word / Google Docs Clean-up)
    visualCanvas.addEventListener('paste', (e) => {
      const clipboardData = e.clipboardData || window.clipboardData;
      if (!clipboardData) return;

      const html = clipboardData.getData('text/html');
      if (html) {
        e.preventDefault();

        // 1. Sanitize HTML
        let clean = html;

        // Remove XML, mso comments, styles
        clean = clean.replace(/<!--[\s\S]*?-->/gi, '');
        clean = clean.replace(/<style\b[\s\S]*?<\/style>/gi, '');
        clean = clean.replace(/<xml\b[\s\S]*?<\/xml>/gi, '');
        clean = clean.replace(/<meta\b[^>]*>/gi, '');
        clean = clean.replace(/<link\b[^>]*>/gi, '');

        // Remove Microsoft Word class names & attributes
        clean = clean.replace(/\sclass="?[mM]so[a-zA-Z0-9_-]*"?/gi, '');
        clean = clean.replace(/\sclass="?[a-zA-Z0-9_-]*Normal"?/gi, '');
        clean = clean.replace(/\salign="?[a-zA-Z0-9_-]*"?/gi, '');
        clean = clean.replace(/\swidth="?[0-9%]*"?/gi, '');
        clean = clean.replace(/\sheight="?[0-9%]*"?/gi, '');

        // Clean inline styles (preserve essential structure, remove mso styles, fixed fonts & fixed backgrounds)
        clean = clean.replace(/\sstyle="([^"]*)"/gi, (match, styles) => {
          let kept = styles
            .replace(/mso-[^;]+;?/gi, '')
            .replace(/font-family:[^;]+;?/gi, '')
            .replace(/font-size:[^;]+;?/gi, '')
            .replace(/line-height:[^;]+;?/gi, '')
            .replace(/background(-color)?:\s*(#fff(fff)?|white|rgb\(255,\s*255,\s*255\));?/gi, 'background: transparent;')
            .trim();
          return kept ? ` style="${kept}"` : '';
        });

        // Clean tables: Ensure transparent background & responsive container
        clean = clean.replace(/<table\b([^>]*)>/gi, (match, attrs) => {
          return '<div class="table-responsive" style="overflow-x:auto; margin: 1.5rem 0;"><table style="width: 100%; border-collapse: collapse; background: transparent;"' + attrs + '>';
        });
        clean = clean.replace(/<\/table>/gi, '</table></div>');

        // Insert cleaned HTML
        document.execCommand('insertHTML', false, clean);
        syncVisualToCode();
      }
    });

    // Toolbar formatting commands
    window.formatDoc = (command, value = null) => {
      document.execCommand(command, false, value);
      visualCanvas.focus();
      syncVisualToCode();
    };

    window.insertVisualTable = () => {
      const tableHtml = `
<div class="table-responsive" style="overflow-x:auto; margin: 1.5rem 0;">
  <table style="width: 100%; border-collapse: collapse; background: transparent; border: 1px solid #e5e5ea;">
    <thead>
      <tr style="border-bottom: 2px solid #e5e5ea; background: rgba(201, 163, 91, 0.08);">
        <th style="padding: 10px; text-align: left; font-weight: 700;">Route / Location</th>
        <th style="padding: 10px; text-align: left; font-weight: 700;">Transfer Time</th>
        <th style="padding: 10px; text-align: left; font-weight: 700;">Executive Vehicle</th>
      </tr>
    </thead>
    <tbody>
      <tr style="border-bottom: 1px solid #e5e5ea;">
        <td style="padding: 10px;">Vienna Airport &rarr; City Center</td>
        <td style="padding: 10px;">25 - 30 minutes</td>
        <td style="padding: 10px;">Mercedes E-Class / S-Class</td>
      </tr>
      <tr style="border-bottom: 1px solid #e5e5ea;">
        <td style="padding: 10px;">Vienna &rarr; Budapest / Prague</td>
        <td style="padding: 10px;">2h 30m - 3h 30m</td>
        <td style="padding: 10px;">Mercedes V-Class VIP Van</td>
      </tr>
    </tbody>
  </table>
</div><p><br></p>`;
      document.execCommand('insertHTML', false, tableHtml);
      visualCanvas.focus();
      syncVisualToCode();
    };
  }

  // 9. Double Verification Delete Modal Engine
  const deleteModal = document.getElementById('deleteConfirmModal');
  const deleteTitleEl = document.getElementById('deleteModalArticleTitle');
  const deleteSlugEl = document.getElementById('deleteModalArticleSlug');
  const deleteFormSlugInput = document.getElementById('deleteFormSlug');
  const deleteVerifyInput = document.getElementById('deleteVerifyInput');
  const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');

  window.openDoubleVerifyDeleteModal = (slug, title) => {
    if (!deleteModal) return;
    if (deleteTitleEl) deleteTitleEl.textContent = title;
    if (deleteSlugEl) deleteSlugEl.textContent = slug + '.html';
    if (deleteFormSlugInput) deleteFormSlugInput.value = slug;
    
    // Reset confirmation input & button
    if (deleteVerifyInput) {
      deleteVerifyInput.value = '';
    }
    if (confirmDeleteBtn) {
      confirmDeleteBtn.disabled = true;
      confirmDeleteBtn.style.opacity = '0.4';
      confirmDeleteBtn.style.cursor = 'not-allowed';
    }

    openModal('deleteConfirmModal');
    if (deleteVerifyInput) {
      setTimeout(() => deleteVerifyInput.focus(), 150);
    }
  };

  if (deleteVerifyInput && confirmDeleteBtn) {
    deleteVerifyInput.addEventListener('input', () => {
      const val = deleteVerifyInput.value.trim().toUpperCase();
      if (val === 'DELETE') {
        confirmDeleteBtn.disabled = false;
        confirmDeleteBtn.style.opacity = '1';
        confirmDeleteBtn.style.cursor = 'pointer';
        confirmDeleteBtn.style.background = '#dc2626';
        confirmDeleteBtn.style.borderColor = '#dc2626';
        confirmDeleteBtn.style.color = '#ffffff';
      } else {
        confirmDeleteBtn.disabled = true;
        confirmDeleteBtn.style.opacity = '0.4';
        confirmDeleteBtn.style.cursor = 'not-allowed';
      }
    });
  }
});


