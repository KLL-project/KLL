if (!window.kllAdminRoles) await new Promise((resolve) => {
  window.addEventListener('kll-admin-ready', resolve, { once: true });
  if (window.kllAdminRoles) resolve();
});

let enquiries = [];

const rows = document.querySelector('#enquiry-rows');
const search = document.querySelector('#search-input');
const serviceFilter = document.querySelector('#service-filter');
const statusFilter = document.querySelector('#status-filter');
const dialog = document.querySelector('#detail-dialog');
const serviceNames = [...new Set(enquiries.map((item) => item.service))].sort();
for (const name of serviceNames) {
  const option = document.createElement('option');
  option.value = name;
  option.textContent = name;
  serviceFilter.append(option);
}

const statusClass = (status) => `status-${status.toLowerCase().replaceAll(' ', '-')}`;
const initials = (name) => name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
const dateLabel = (timestamp) => {
  const date = new Date(timestamp);
  return `${date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · ${date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
};

function fillServiceFilter() {
  const selected = serviceFilter.value;
  const options = [...new Set(enquiries.map((item) => item.service))].sort();
  serviceFilter.replaceChildren(new Option('All services', ''));
  for (const name of options) serviceFilter.append(new Option(name, name));
  serviceFilter.value = options.includes(selected) ? selected : '';
}

async function loadEnquiries() {
  const response = await window.kllAdminRequest('/api/v1/enquiries');
  if (response.status === 401) { location.replace('admin-login.html'); return; }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Could not load enquiries.');
  const labels = { NEW: 'New', CONTACTED: 'Contacted', FOLLOW_UP: 'Follow-up', IN_PROGRESS: 'In progress', CONVERTED: 'Converted', CLOSED: 'Closed' };
  enquiries = result.enquiries.map((item) => ({ ...item, dbStatus: item.status, status: labels[item.status] || item.status, notes: item.notes || '' }));
  fillServiceFilter();
  render();
}

function updateStats() {
  document.querySelector('#stat-total').textContent = enquiries.length;
  document.querySelector('#stat-new').textContent = enquiries.filter((item) => item.status === 'New').length;
  document.querySelector('#stat-progress').textContent = enquiries.filter((item) => item.status === 'In progress').length;
  document.querySelector('#stat-closed').textContent = enquiries.filter((item) => item.status === 'Closed').length;
}

function render() {
  const query = search.value.trim().toLowerCase();
  const filtered = enquiries.filter((item) => {
    const matchesSearch = [item.name, item.email, item.phone, item.service, item.message].some((value) => value.toLowerCase().includes(query));
    return matchesSearch && (!serviceFilter.value || item.service === serviceFilter.value) && (!statusFilter.value || item.status === statusFilter.value);
  });
  rows.replaceChildren();
  for (const item of filtered) {
    const tr = document.createElement('tr');
    tr.tabIndex = 0;
    tr.setAttribute('aria-label', `Open enquiry from ${item.name}`);
    const contact = document.createElement('td');
    const contactWrap = document.createElement('div');
    contactWrap.className = 'contact-cell';
    const avatar = document.createElement('span');
    avatar.className = 'contact-avatar';
    avatar.textContent = initials(item.name);
    const info = document.createElement('span');
    info.className = 'contact-info';
    const contactName = document.createElement('strong');
    contactName.textContent = item.name;
    const contactEmail = document.createElement('small');
    contactEmail.textContent = item.email;
    info.append(contactName, contactEmail);
    contactWrap.append(avatar, info);
    contact.append(contactWrap);
    const service = document.createElement('td');
    service.innerHTML = '<span class="service-chip"></span>';
    service.firstElementChild.textContent = item.service;
    const received = document.createElement('td');
    received.textContent = dateLabel(item.createdAt);
    const status = document.createElement('td');
    status.innerHTML = '<span class="status-pill"></span>';
    status.firstElementChild.textContent = item.status;
    status.firstElementChild.classList.add(statusClass(item.status));
    const action = document.createElement('td');
    action.innerHTML = '<span class="row-open" aria-hidden="true">›</span>';
    tr.append(contact, service, received, status, action);
    tr.addEventListener('click', () => openDetail(item.id));
    tr.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openDetail(item.id); } });
    rows.append(tr);
  }
  document.querySelector('#empty-state').hidden = filtered.length !== 0;
  document.querySelector('#result-count').textContent = `Showing ${filtered.length} of ${enquiries.length} enquiries`;
  updateStats();
}

function openDetail(id) {
  const item = enquiries.find((enquiry) => enquiry.id === id);
  if (!item) return;
  dialog.dataset.enquiryId = id;
  document.querySelector('#detail-name').textContent = item.name;
  document.querySelector('#detail-service').textContent = item.service;
  const status = document.querySelector('#detail-status');
  status.textContent = item.status;
  status.className = `status-pill ${statusClass(item.status)}`;
  const phone = document.querySelector('#detail-phone');
  phone.href = `tel:${item.phone.replace(/[^+\d]/g, '')}`;
  phone.textContent = item.phone;
  const email = document.querySelector('#detail-email');
  email.href = `mailto:${item.email}`;
  email.textContent = item.email;
  document.querySelector('#detail-message').textContent = item.message;
  document.querySelector('#detail-status-select').value = item.status;
  document.querySelector('#detail-notes').value = item.notes || '';
  document.querySelector('#save-feedback').textContent = '';
  dialog.showModal();
}

function save() {
  const item = enquiries.find((enquiry) => enquiry.id === dialog.dataset.enquiryId);
  if (!item) return;
  const feedback = document.querySelector('#save-feedback');
  feedback.textContent = 'Saving...';
  const statusMap = { New: 'NEW', Contacted: 'CONTACTED', 'Follow-up': 'FOLLOW_UP', 'In progress': 'IN_PROGRESS', Converted: 'CONVERTED', Closed: 'CLOSED' };
  window.kllAdminRequest(`/api/v1/enquiries/${encodeURIComponent(item.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: statusMap[document.querySelector('#detail-status-select').value], notes: document.querySelector('#detail-notes').value }) })
    .then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save enquiry.');
      Object.assign(item, result.enquiry, { dbStatus: result.enquiry.status, status: ({ NEW: 'New', CONTACTED: 'Contacted', FOLLOW_UP: 'Follow-up', IN_PROGRESS: 'In progress', CONVERTED: 'Converted', CLOSED: 'Closed' })[result.enquiry.status] || result.enquiry.status });
      document.querySelector('#detail-status').textContent = item.status;
      document.querySelector('#detail-status').className = `status-pill ${statusClass(item.status)}`;
      feedback.textContent = 'Saved to database';
      render();
    })
    .catch((error) => { feedback.textContent = error.message; });
}

function exportCsv() {
  const columns = ['ID', 'Name', 'Phone', 'Email', 'Service', 'Message', 'Status', 'Received', 'Staff notes'];
  const escapeCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const content = [columns, ...enquiries.map((item) => [item.id, item.name, item.phone, item.email, item.service, item.message, item.status, item.createdAt, item.notes || ''])]
    .map((line) => line.map(escapeCell).join(',')).join('\r\n');
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'kll-enquiries.csv';
  link.click();
  URL.revokeObjectURL(link.href);
}

const htmlText = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const mediaPreviewUrls = new Set();
function releaseMediaPreviews() {
  for (const url of mediaPreviewUrls) URL.revokeObjectURL(url);
  mediaPreviewUrls.clear();
}
async function addMediaPreview(cell, id, label = 'Uploaded photo') {
  if (!id) { cell.textContent = '—'; return; }
  const response = await window.kllAdminRequest(`/api/v1/media/${encodeURIComponent(id)}`);
  if (!response.ok) { cell.textContent = 'Preview unavailable'; return; }
  const url = URL.createObjectURL(await response.blob());
  if (!cell.isConnected) { URL.revokeObjectURL(url); return; }
  mediaPreviewUrls.add(url);
  const link = document.createElement('a');
  link.href = url; link.target = '_blank'; link.rel = 'noopener'; link.className = 'admin-media-preview';
  const image = document.createElement('img'); image.src = url; image.alt = label; image.loading = 'lazy';
  link.append(image); cell.replaceChildren(link);
}
const adminCall = async (path, options) => {
  const response = await window.kllAdminRequest(path, options);
  const body = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || 'The request could not be completed.');
  return body;
};

const viewTabs = [...document.querySelectorAll('[data-view-tab]')];
const canEnquiries = ['ADMIN', 'SUPER_ADMIN', 'ENQUIRY_MANAGER'].some((role) => window.kllAdminRoles?.includes(role));
const canContent = ['ADMIN', 'SUPER_ADMIN', 'CONTENT_MANAGER'].some((role) => window.kllAdminRoles?.includes(role));
const canReview = ['ADMIN', 'SUPER_ADMIN', 'REVIEW_MANAGER'].some((role) => window.kllAdminRoles?.includes(role));
viewTabs.forEach((tab) => {
  const allowed = tab.dataset.viewTab === 'enquiries' ? canEnquiries : tab.dataset.viewTab === 'reviews' ? canReview : tab.dataset.viewTab === 'users' ? window.kllAdminRoles?.includes('SUPER_ADMIN') : canContent;
  tab.hidden = !allowed;
  tab.addEventListener('click', () => showView(tab.dataset.viewTab));
});
const superAdminTab = document.querySelector('[data-super-admin-only]');
if (superAdminTab) superAdminTab.hidden = !window.kllAdminRoles?.includes('SUPER_ADMIN');
function showView(name) {
  document.querySelectorAll('[data-admin-view]').forEach((section) => { section.hidden = section.dataset.adminView !== name; });
  viewTabs.forEach((tab) => { const active = tab.dataset.viewTab === name; tab.classList.toggle('active', active); if (active) tab.setAttribute('aria-current', 'page'); else tab.removeAttribute('aria-current'); });
  const title = name === 'faqs' ? 'FAQ management' : name === 'blogs' ? 'Blog management' : name === 'reviews' ? 'Review moderation' : name === 'catalog' ? 'Company & services' : name === 'partners' ? 'Partners & rates' : name === 'media' ? 'Media library' : name === 'users' ? 'Users & roles' : 'Enquiries';
  document.querySelector('.admin-topbar strong').textContent = title;
  if (name === 'faqs' && canContent) loadFaqs().catch((error) => setCmsError('faq-empty', error));
  if (name === 'blogs' && canContent) loadBlogs().catch((error) => setCmsError('blog-empty', error));
  if (name === 'reviews' && canReview) loadReviews().catch((error) => setCmsError('feedback-empty', error));
  if (name === 'catalog' && canContent) loadCatalog().catch((error) => setCmsError('cms-empty', error));
  if (name === 'partners' && canContent) loadPartners().catch((error) => setCmsError('partner-empty', error));
  if (name === 'media' && canContent) loadMedia().catch((error) => setCmsError('media-empty', error));
  if (name === 'users' && window.kllAdminRoles?.includes('SUPER_ADMIN')) loadUsers().catch((error) => setCmsError('user-rows', error));
}
function setCmsError(id, error) { const element = document.getElementById(id); if (!element) return; element.hidden = false; let message = element.querySelector('strong'); if (!message) { message = document.createElement('strong'); element.replaceChildren(message); } message.textContent = error.message; }

const faqState = { all: [], categories: [] };
const faqDialog = document.getElementById('faq-edit-dialog');
const faqForm = document.getElementById('faq-edit-form');
async function loadFaqs() {
  const params = new URLSearchParams();
  if (document.getElementById('faq-search').value.trim()) params.set('q', document.getElementById('faq-search').value.trim());
  if (document.getElementById('faq-category-filter').value) params.set('category', document.getElementById('faq-category-filter').value);
  if (document.getElementById('faq-published-filter').value) params.set('published', document.getElementById('faq-published-filter').value);
  const result = await adminCall(`/api/v1/admin/faqs?${params}`);
  faqState.all = result.faqs; faqState.categories = result.categories;
  const filter = document.getElementById('faq-category-filter'); const selected = filter.value;
  filter.replaceChildren(new Option('All categories', ''), ...faqState.categories.map((category) => new Option(category.name, category.slug)));
  if (faqState.categories.some((category) => category.slug === selected)) filter.value = selected;
  renderFaqs();
}
function renderFaqs() {
  const counts = new Map();
  faqState.all.forEach((faq) => { const key = faq.question.trim().toLocaleLowerCase().replace(/\s+/g, ' '); counts.set(key, (counts.get(key) || 0) + 1); });
  const body = document.getElementById('faq-rows'); body.replaceChildren();
  faqState.all.forEach((faq) => {
    const key = faq.question.trim().toLocaleLowerCase().replace(/\s+/g, ' '); const repeat = counts.get(key) || 1;
    const row = document.createElement('tr');
    row.innerHTML = `<td>${htmlText(faq.categoryName)}</td><td><strong></strong><small class="faq-answer-preview"></small></td><td>${repeat > 1 ? `Repeated ${repeat}×` : '—'}</td><td>${faq.sortOrder}</td><td>${faq.published ? 'Published' : 'Draft'}</td><td><button type="button" data-faq-action="edit">Edit</button> <button type="button" data-faq-action="toggle">${faq.published ? 'Unpublish' : 'Publish'}</button> <button type="button" data-faq-action="delete">Delete</button></td>`;
    row.querySelector('strong').textContent = faq.question; row.querySelector('small').textContent = faq.answer;
    row.querySelector('[data-faq-action="edit"]').addEventListener('click', () => editFaq(faq));
    row.querySelector('[data-faq-action="toggle"]').addEventListener('click', async () => { await adminCall(`/api/v1/faqs/${faq.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ published: !faq.published }) }); await loadFaqs(); });
    row.querySelector('[data-faq-action="delete"]').addEventListener('click', async () => { if (!confirm(`Delete this FAQ?${repeat > 1 ? ` This question occurs ${repeat} times; only this occurrence will be deleted.` : ''}`)) return; await adminCall(`/api/v1/faqs/${faq.id}`, { method: 'DELETE' }); await loadFaqs(); });
    body.append(row);
  });
  document.getElementById('faq-empty').hidden = faqState.all.length > 0;
  document.getElementById('faq-count').textContent = `${faqState.all.length} FAQ entries shown`;
}
function editFaq(faq = null) {
  faqForm.reset(); faqForm.elements.id.value = faq?.id || ''; faqForm.elements.categoryName.value = faq?.categoryName || ''; faqForm.elements.categorySlug.value = faq?.categorySlug || ''; faqForm.elements.question.value = faq?.question || ''; faqForm.elements.answer.value = faq?.answer || ''; faqForm.elements.sortOrder.value = faq?.sortOrder ?? 0; faqForm.elements.published.checked = faq?.published || false; document.getElementById('faq-edit-status').textContent = ''; faqDialog.showModal();
}
document.getElementById('faq-new').addEventListener('click', () => editFaq());
document.querySelector('[data-close-faq]').addEventListener('click', () => faqDialog.close());
faqForm.elements.categoryName.addEventListener('input', () => { if (!faqForm.elements.id.value) faqForm.elements.categorySlug.value = faqForm.elements.categoryName.value.toLocaleLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); });
faqForm.addEventListener('submit', async (event) => {
  event.preventDefault(); if (!faqForm.reportValidity()) return;
  const values = new FormData(faqForm); const id = values.get('id'); const payload = { categoryName: values.get('categoryName'), categorySlug: values.get('categorySlug'), question: values.get('question'), answer: values.get('answer'), sortOrder: Number(values.get('sortOrder')), published: values.get('published') === 'on' };
  try { await adminCall(id ? `/api/v1/faqs/${id}` : '/api/v1/faqs', { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); faqDialog.close(); await loadFaqs(); } catch (error) { document.getElementById('faq-edit-status').textContent = error.message; }
});
document.getElementById('faq-search').addEventListener('input', () => loadFaqs().catch((error) => setCmsError('faq-empty', error)));
document.getElementById('faq-category-filter').addEventListener('change', () => loadFaqs().catch((error) => setCmsError('faq-empty', error)));
document.getElementById('faq-published-filter').addEventListener('change', () => loadFaqs().catch((error) => setCmsError('faq-empty', error)));

const blogState = { all: [] };
const blogDialog = document.getElementById('blog-edit-dialog');
const blogForm = document.getElementById('blog-edit-form');
async function loadBlogs() {
  const params = new URLSearchParams(); const query = document.getElementById('blog-search').value.trim(); const status = document.getElementById('blog-status-filter').value;
  if (query) params.set('q', query); if (status) params.set('status', status);
  const result = await adminCall(`/api/v1/admin/blogs?${params}`); blogState.all = result.blogs; renderBlogs();
}
function renderBlogs() {
  const body = document.getElementById('blog-rows'); body.replaceChildren();
  blogState.all.forEach((blog) => {
    const row = document.createElement('tr');
    row.innerHTML = `<td></td><td></td><td></td><td></td><td>${blog.status}</td><td><button type="button" data-blog-action="edit">Edit</button> <button type="button" data-blog-action="toggle">${blog.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}</button> <button type="button" data-blog-action="delete">Delete</button></td>`;
    row.cells[0].textContent = blog.title; row.cells[1].textContent = blog.slug; row.cells[2].textContent = blog.category; row.cells[3].textContent = new Date(blog.updatedAt).toLocaleString('en-IN');
    row.querySelector('[data-blog-action="edit"]').addEventListener('click', () => editBlog(blog));
    row.querySelector('[data-blog-action="toggle"]').addEventListener('click', async () => { await adminCall(`/api/v1/blogs/${blog.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: blog.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED', ...(blog.status === 'DRAFT' && !blog.publishedAt ? { publishedAt: new Date().toISOString() } : {}) }) }); await loadBlogs(); });
    row.querySelector('[data-blog-action="delete"]').addEventListener('click', async () => { if (!confirm(`Delete “${blog.title}”?`)) return; await adminCall(`/api/v1/blogs/${blog.id}`, { method: 'DELETE' }); await loadBlogs(); });
    body.append(row);
  });
  document.getElementById('blog-empty').hidden = blogState.all.length > 0; document.getElementById('blog-count').textContent = `${blogState.all.length} articles shown`;
}
function editBlog(blog = null) {
  blogForm.reset(); blogForm.elements.id.value = blog?.id || ''; blogForm.elements.slug.value = blog?.slug || ''; blogForm.elements.title.value = blog?.title || ''; blogForm.elements.category.value = blog?.category || ''; blogForm.elements.content.value = blog?.content || ''; blogForm.elements.seoTitle.value = blog?.seoTitle || ''; blogForm.elements.seoDescription.value = blog?.seoDescription || ''; blogForm.elements.status.value = blog?.status || 'DRAFT'; blogForm.elements.publishedAt.value = blog?.publishedAt ? new Date(blog.publishedAt).toISOString().slice(0, 16) : ''; document.getElementById('blog-edit-status').textContent = ''; blogDialog.showModal();
}
document.getElementById('blog-new').addEventListener('click', () => editBlog());
document.querySelector('[data-close-blog]').addEventListener('click', () => blogDialog.close());
blogForm.elements.title.addEventListener('input', () => { if (!blogForm.elements.id.value) blogForm.elements.slug.value = blogForm.elements.title.value.toLocaleLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); });
blogForm.addEventListener('submit', async (event) => {
  event.preventDefault(); if (!blogForm.reportValidity()) return;
  const values = new FormData(blogForm); const id = values.get('id'); let publishedAt = values.get('publishedAt');
  if (values.get('status') === 'PUBLISHED' && !publishedAt) publishedAt = new Date().toISOString(); else if (publishedAt) publishedAt = new Date(publishedAt).toISOString(); else publishedAt = null;
  const payload = { slug: values.get('slug'), title: values.get('title'), category: values.get('category'), content: values.get('content'), seoTitle: values.get('seoTitle') || null, seoDescription: values.get('seoDescription') || null, status: values.get('status'), publishedAt };
  try { await adminCall(id ? `/api/v1/blogs/${id}` : '/api/v1/blogs', { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); blogDialog.close(); await loadBlogs(); } catch (error) { document.getElementById('blog-edit-status').textContent = error.message; }
});
document.getElementById('blog-search').addEventListener('input', () => loadBlogs().catch((error) => setCmsError('blog-empty', error)));
document.getElementById('blog-status-filter').addEventListener('change', () => loadBlogs().catch((error) => setCmsError('blog-empty', error)));

const reviewDialog = document.getElementById('review-edit-dialog');
const reviewForm = document.getElementById('review-edit-form');
async function loadReviews() {
  const params = new URLSearchParams(); const query = document.getElementById('review-search').value.trim(); const status = document.getElementById('review-status-filter').value; const rating = document.getElementById('review-rating-filter').value;
  if (query) params.set('q', query); if (status) params.set('status', status); if (rating) params.set('rating', rating);
  const [feedbackResult, testimonialResult] = await Promise.all([adminCall(`/api/v1/admin/feedback?${params}`), adminCall(`/api/v1/admin/testimonials?${params}`)]);
  renderReviews(feedbackResult.feedback, testimonialResult.testimonials);
}
function renderReviews(feedback, testimonials) {
  releaseMediaPreviews();
  const feedbackRows = document.getElementById('feedback-rows'); const testimonialRows = document.getElementById('testimonial-rows'); feedbackRows.replaceChildren(); testimonialRows.replaceChildren();
  feedback.forEach((item) => {
    const row = document.createElement('tr');
    row.innerHTML = '<td></td><td></td><td></td><td></td><td></td><td></td><td></td><td><button type="button" data-review-action="edit">Edit</button> <button type="button" data-review-action="approve">Approve</button> <button type="button" data-review-action="reject">Reject</button> <button type="button" data-review-action="delete">Delete</button></td>';
    row.cells[0].textContent = `${item.displayName} · ${item.email} · ${item.phone}`; row.cells[1].textContent = item.profession || '—'; row.cells[2].textContent = `${item.rating}/5`; row.cells[4].textContent = item.consent ? 'Yes' : 'No'; row.cells[5].textContent = item.feedback; row.cells[6].textContent = item.status;
    addMediaPreview(row.cells[3], item.mediaId, `Photo from ${item.displayName}`).catch(() => { row.cells[3].textContent = 'Preview unavailable'; });
    row.querySelector('[data-review-action="edit"]').addEventListener('click', () => editReview('feedback', item));
    row.querySelector('[data-review-action="approve"]').addEventListener('click', () => moderateReview('feedback', item.id, { status: 'APPROVED' }));
    row.querySelector('[data-review-action="reject"]').addEventListener('click', () => moderateReview('feedback', item.id, { status: 'REJECTED' }));
    row.querySelector('[data-review-action="delete"]').addEventListener('click', () => deleteReview('feedback', item.id, item.displayName)); feedbackRows.append(row);
  });
  testimonials.forEach((item) => {
    const row = document.createElement('tr');
    row.innerHTML = '<td></td><td></td><td></td><td></td><td></td><td><button type="button" data-review-action="edit">Edit</button> <button type="button" data-review-action="approve">Approve</button> <button type="button" data-review-action="reject">Reject</button> <button type="button" data-review-action="delete">Delete</button></td>';
    row.cells[0].textContent = item.displayName; row.cells[2].textContent = item.text; row.cells[3].textContent = item.consent ? 'Yes' : 'No'; row.cells[4].textContent = item.status;
    addMediaPreview(row.cells[1], item.mediaId, `Photo from ${item.displayName}`).catch(() => { row.cells[1].textContent = 'Preview unavailable'; });
    row.querySelector('[data-review-action="edit"]').addEventListener('click', () => editReview('testimonial', item));
    row.querySelector('[data-review-action="approve"]').addEventListener('click', () => moderateReview('testimonial', item.id, { status: 'APPROVED' }));
    row.querySelector('[data-review-action="reject"]').addEventListener('click', () => moderateReview('testimonial', item.id, { status: 'REJECTED' }));
    row.querySelector('[data-review-action="delete"]').addEventListener('click', () => deleteReview('testimonial', item.id, item.displayName)); testimonialRows.append(row);
  });
  document.getElementById('feedback-empty').hidden = feedback.length > 0; document.getElementById('testimonial-empty').hidden = testimonials.length > 0;
}
async function moderateReview(kind, id, payload) { await adminCall(`/api/v1/admin/${kind === 'feedback' ? 'feedback' : 'testimonials'}/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); await loadReviews(); }
async function deleteReview(kind, id, name) { if (!confirm(`Delete the submission from ${name}?`)) return; await adminCall(`/api/v1/admin/${kind === 'feedback' ? 'feedback' : 'testimonials'}/${id}`, { method: 'DELETE' }); await loadReviews(); }
function editReview(kind, item) {
  reviewForm.reset(); reviewForm.elements.kind.value = kind; reviewForm.elements.id.value = item.id; reviewForm.elements.displayName.value = item.displayName; reviewForm.elements.text.value = kind === 'feedback' ? item.feedback : item.text; reviewForm.elements.rating.value = String(item.rating || 5); document.querySelector('[data-review-rating]').hidden = kind !== 'feedback'; document.getElementById('review-edit-status').textContent = ''; reviewDialog.showModal();
}
document.querySelector('[data-close-review]').addEventListener('click', () => reviewDialog.close());
reviewForm.addEventListener('submit', async (event) => {
  event.preventDefault(); if (!reviewForm.reportValidity()) return;
  const values = new FormData(reviewForm); const kind = values.get('kind'); const payload = { displayName: values.get('displayName'), [kind === 'feedback' ? 'feedback' : 'text']: values.get('text'), ...(kind === 'feedback' ? { rating: Number(values.get('rating')) } : {}) };
  try { await adminCall(`/api/v1/admin/${kind === 'feedback' ? 'feedback' : 'testimonials'}/${values.get('id')}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); reviewDialog.close(); await loadReviews(); } catch (error) { document.getElementById('review-edit-status').textContent = error.message; }
});
document.getElementById('review-search').addEventListener('input', () => loadReviews().catch((error) => setCmsError('feedback-empty', error)));
document.getElementById('review-status-filter').addEventListener('change', () => loadReviews().catch((error) => setCmsError('feedback-empty', error)));
document.getElementById('review-rating-filter').addEventListener('change', () => loadReviews().catch((error) => setCmsError('feedback-empty', error)));

const jsonDialog = document.getElementById('json-edit-dialog'); const jsonForm = document.getElementById('json-edit-form'); let jsonMode = 'pages'; let jsonCurrent = null;
const cmsKey = (item, type) => type === 'pages' ? item.slug : type === 'loans' ? item.slug : item.id;
async function loadCatalog() { jsonMode = document.getElementById('cms-type').value; const path = jsonMode === 'pages' ? '/api/v1/admin/pages' : jsonMode === 'services' ? '/api/v1/admin/services' : '/api/v1/admin/loans'; const key = jsonMode; const result = await adminCall(path); const list = result[key] || []; const body = document.getElementById('cms-rows'); body.replaceChildren(); list.forEach((item) => { const row = document.createElement('tr'); const id = cmsKey(item, jsonMode); const summary = jsonMode === 'pages' ? JSON.stringify(item.content).slice(0, 160) : jsonMode === 'services' ? item.blurb : JSON.stringify(item.content).slice(0, 160); row.innerHTML = '<td></td><td></td><td><button type="button" data-edit>Edit</button> <button type="button" data-delete>Delete</button></td>'; row.cells[0].textContent = `${id}${item.published === false ? ' · draft' : ''}`; row.cells[1].textContent = summary; row.querySelector('[data-edit]').addEventListener('click', () => editJson(item)); row.querySelector('[data-delete]').addEventListener('click', async () => { if (!confirm(`Delete ${id}?`)) return; const url = jsonMode === 'pages' ? `/api/v1/pages/${encodeURIComponent(id)}` : jsonMode === 'services' ? `/api/v1/services/${encodeURIComponent(id)}` : `/api/v1/loans/${encodeURIComponent(id)}`; await adminCall(url, { method: 'DELETE' }); await loadCatalog(); }); body.append(row); }); document.getElementById('cms-empty').hidden = list.length > 0; document.getElementById('cms-count').textContent = `${list.length} records`; }
function editJson(item = null) { jsonCurrent = item; const type = document.getElementById('cms-type').value; jsonMode = type; const record = item || (type === 'pages' ? { slug: '', content: {}, published: false } : type === 'services' ? { slug: '', name: '', blurb: '', sortOrder: 0 } : { slug: '', name: '', category: '', content: {}, published: false }); jsonForm.elements.id.value = item ? cmsKey(item, type) : ''; jsonForm.elements.json.value = JSON.stringify(record, null, 2); document.getElementById('json-edit-title').textContent = `${item ? 'Edit' : 'Create'} ${type} record`; document.getElementById('json-edit-status').textContent = ''; jsonDialog.showModal(); }
document.getElementById('cms-new').addEventListener('click', () => editJson()); document.getElementById('cms-type').addEventListener('change', () => loadCatalog().catch((e) => setCmsError('cms-empty', e)));
jsonForm.addEventListener('submit', async (event) => { event.preventDefault(); let item; try { item = JSON.parse(jsonForm.elements.json.value); } catch { document.getElementById('json-edit-status').textContent = 'Enter valid JSON.'; return; } const id = jsonForm.elements.id.value; const type = jsonMode; const path = type === 'pages' ? `/api/v1/pages${id ? `/${encodeURIComponent(id)}` : ''}` : type === 'services' ? `/api/v1/services${id ? `/${encodeURIComponent(id)}` : ''}` : `/api/v1/loans${id ? `/${encodeURIComponent(id)}` : ''}`; const method = id ? 'PATCH' : 'POST'; try { await adminCall(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(type === 'services' && id ? Object.fromEntries(Object.entries(item).filter(([k]) => ['name','blurb','active','sortOrder'].includes(k))) : item) }); jsonDialog.close(); await loadCatalog(); } catch (e) { document.getElementById('json-edit-status').textContent = e.message; } });

const partnerType = document.getElementById('partner-type'); async function loadPartners() { const type = partnerType.value; const result = type === 'rates' ? await adminCall('/api/v1/admin/interest-rates') : await adminCall(`/api/v1/admin/partners/${type}`); const list = type === 'rates' ? result.rates : result.partners; const body = document.getElementById('partner-rows'); body.replaceChildren(); list.forEach((item) => { const row = document.createElement('tr'); row.dataset.recordId = item.id; row.innerHTML = '<td></td><td></td><td></td><td></td><td><button data-edit>Edit</button> <button data-delete>Delete</button></td>'; row.cells[0].textContent = type === 'rates' ? `${item.partner.name} · ${item.loanType}: ${item.minRate}–${item.maxRate}%` : item.name; row.cells[1].textContent = item.sourceUrl || 'Source required'; row.cells[2].textContent = item.verifiedAt ? new Date(item.verifiedAt).toLocaleDateString() : 'Unverified'; row.cells[3].textContent = item.active ? 'Published' : 'Draft'; row.querySelector('[data-edit]').addEventListener('click', () => editPartner(item)); row.querySelector('[data-delete]').addEventListener('click', async () => { if (!confirm('Delete this record?')) return; await adminCall(`${type === 'rates' ? '/api/v1/interest-rates' : '/api/v1/partners'}/${item.id}`, { method: 'DELETE' }); await loadPartners(); }); body.append(row); }); document.getElementById('partner-empty').hidden = list.length > 0; document.getElementById('partner-count').textContent = `${list.length} records`; }
function editPartner(item = null) { const type = partnerType.value; const defaultItem = type === 'rates' ? { partnerId: '', loanType: '', minRate: 0, maxRate: 0, effectiveFrom: new Date().toISOString(), effectiveTo: null, verifiedAt: null, sourceUrl: '', processingFees: null, active: false } : { kind: type, name: '', logoKey: null, website: null, sourceUrl: '', verifiedAt: null, sortOrder: 0, active: false }; jsonCurrent = item; jsonMode = type === 'rates' ? 'rates' : 'partners'; jsonForm.elements.id.value = item?.id || ''; jsonForm.elements.json.value = JSON.stringify(item ? (type === 'rates' ? { partnerId: item.partnerId, loanType: item.loanType, minRate: Number(item.minRate), maxRate: Number(item.maxRate), processingFees: item.processingFees, effectiveFrom: item.effectiveFrom, effectiveTo: item.effectiveTo, verifiedAt: item.verifiedAt, sourceUrl: item.sourceUrl, active: item.active } : { kind: item.kind, name: item.name, logoKey: item.logoKey, website: item.website, sourceUrl: item.sourceUrl, verifiedAt: item.verifiedAt, sortOrder: item.sortOrder, active: item.active }) : defaultItem, null, 2); document.getElementById('json-edit-title').textContent = `${item ? 'Edit' : 'Create'} ${type} record`; jsonDialog.showModal(); }
partnerType.addEventListener('change', () => loadPartners().catch((e) => setCmsError('partner-empty', e))); document.getElementById('partner-new').addEventListener('click', () => editPartner());
// Reuse the JSON editor for partner/rate records while keeping publication checks on the service.
jsonForm.addEventListener('submit', async (event) => { if (!['partners','rates'].includes(jsonMode)) return; event.preventDefault(); event.stopImmediatePropagation(); let item; try { item = JSON.parse(jsonForm.elements.json.value); } catch { document.getElementById('json-edit-status').textContent = 'Enter valid JSON.'; return; } const id = jsonForm.elements.id.value; const path = jsonMode === 'rates' ? '/api/v1/interest-rates' : '/api/v1/partners'; try { await adminCall(`${path}${id ? `/${id}` : ''}`, { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(item) }); jsonDialog.close(); await loadPartners(); } catch (e) { document.getElementById('json-edit-status').textContent = e.message; } }, { capture: true });

async function setMediaStatus(item, status) {
  try {
    await adminCall(`/api/v1/admin/media/${encodeURIComponent(item.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status, consent: Boolean(item.consent) }) });
    await loadMedia();
  } catch (error) { setCmsError('media-empty', error); }
}
async function loadMedia() {
  const result = await adminCall('/api/v1/admin/media');
  releaseMediaPreviews();
  const body = document.getElementById('media-rows'); body.replaceChildren();
  result.media.forEach((item) => {
    const row = document.createElement('tr'); row.innerHTML = '<td></td><td></td><td></td><td></td><td></td><td></td><td></td>';
    addMediaPreview(row.cells[0], item.id, item.originalName).catch(() => { row.cells[0].textContent = 'Preview unavailable'; });
    row.cells[1].textContent = item.originalName; row.cells[2].textContent = item.kind; row.cells[3].textContent = `${Math.ceil(item.sizeBytes / 1024)} KB`; row.cells[4].textContent = item.consent ? 'Yes' : 'No'; row.cells[5].textContent = item.status;
    if (item.kind === 'CUSTOMER_PHOTO') {
      if (item.status !== 'APPROVED' && item.consent) { const approve = document.createElement('button'); approve.type = 'button'; approve.textContent = 'Approve'; approve.addEventListener('click', () => setMediaStatus(item, 'APPROVED')); row.cells[6].append(approve); }
      if (item.status !== 'REJECTED') { const reject = document.createElement('button'); reject.type = 'button'; reject.textContent = 'Reject'; reject.addEventListener('click', () => setMediaStatus(item, 'REJECTED')); row.cells[6].append(reject); }
    } else if (item.kind === 'CONTENT') {
      const replacement = document.createElement('input'); replacement.type = 'file'; replacement.accept = 'image/png,image/jpeg,image/webp,application/pdf'; replacement.hidden = true;
      const replace = document.createElement('button'); replace.type = 'button'; replace.textContent = 'Replace'; replace.addEventListener('click', () => replacement.click());
      replacement.addEventListener('change', async () => {
        const file = replacement.files[0]; if (!file) return;
        if (file.size > 10 * 1024 * 1024) { setCmsError('media-empty', new Error('Choose a replacement no larger than 10 MB.')); replacement.value = ''; return; }
        const data = new FormData(); data.append('file', file, file.name);
        try { await adminCall(`/api/v1/media/${encodeURIComponent(item.id)}`, { method: 'PUT', body: data }); await loadMedia(); }
        catch (error) { setCmsError('media-empty', error); }
      });
      row.cells[6].append(replace, replacement);
    }
    const del = document.createElement('button'); del.type = 'button'; del.textContent = 'Delete'; del.addEventListener('click', async () => { if (!confirm(`Delete “${item.originalName}”? Referenced files cannot be removed.`)) return; try { await adminCall(`/api/v1/media/${encodeURIComponent(item.id)}`, { method: 'DELETE' }); await loadMedia(); } catch (error) { setCmsError('media-empty', error); } }); row.cells[6].append(del); body.append(row);
  });
  document.getElementById('media-empty').hidden = result.media.length > 0;
  document.getElementById('media-count').textContent = `${result.media.length} media files`;
}
document.getElementById('media-refresh').addEventListener('click', () => loadMedia().catch((error) => setCmsError('media-empty', error)));
document.getElementById('media-upload-form').addEventListener('submit', async (event) => {
  event.preventDefault(); const form = event.currentTarget; const file = form.elements.file.files[0]; if (!file) return;
  const status = document.getElementById('media-upload-status'); status.textContent = 'Uploading…';
  if (file.size > 10 * 1024 * 1024) { status.textContent = 'Choose a file no larger than 10 MB.'; return; }
  const data = new FormData(); data.append('file', file, file.name);
  try { await adminCall('/api/v1/media', { method: 'POST', body: data }); form.reset(); status.textContent = 'Upload complete'; await loadMedia(); }
  catch (error) { status.textContent = error.message; }
});

async function loadUsers() { const result = await adminCall('/api/v1/admin/users'); const body = document.getElementById('user-rows'); body.replaceChildren(); result.users.forEach((user) => { const row = document.createElement('tr'); row.innerHTML = '<td></td><td></td><td></td><td><select><option>ADMIN</option><option>CONTENT_MANAGER</option><option>ENQUIRY_MANAGER</option><option>REVIEW_MANAGER</option></select> <label><input type="checkbox"> Active</label> <button data-save>Save</button> <button data-delete>Delete</button></td>'; row.dataset.userId = user.id; row.cells[0].textContent = `${user.displayName} · ${user.email}`; row.cells[1].textContent = user.roles.join(', '); row.cells[2].textContent = user.active ? 'Active' : 'Inactive'; row.cells[3].querySelector('select').value = user.roles[0] || 'CONTENT_MANAGER'; row.cells[3].querySelector('input').checked = user.active; row.cells[3].querySelector('[data-save]').addEventListener('click', async () => { await adminCall(`/api/v1/admin/users/${user.id}/role`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: row.cells[3].querySelector('select').value, active: row.cells[3].querySelector('input').checked }) }); await loadUsers(); }); row.cells[3].querySelector('[data-delete]').addEventListener('click', async () => { if (!confirm(`Delete ${user.email}?`)) return; await adminCall(`/api/v1/admin/users/${user.id}`, { method: 'DELETE' }); await loadUsers(); }); body.append(row); }); }
document.getElementById('user-new').addEventListener('click', () => document.getElementById('user-edit-dialog').showModal()); document.getElementById('user-edit-form').addEventListener('submit', async (event) => { event.preventDefault(); const form = event.currentTarget; const values = Object.fromEntries(new FormData(form)); try { await adminCall('/api/v1/admin/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) }); form.reset(); document.getElementById('user-edit-dialog').close(); await loadUsers(); } catch (e) { document.getElementById('user-edit-status').textContent = e.message; } });

search.addEventListener('input', render);
serviceFilter.addEventListener('change', render);
statusFilter.addEventListener('change', render);
document.querySelector('#save-detail').addEventListener('click', save);
document.querySelector('#export-button').addEventListener('click', exportCsv);
if (!canEnquiries && canContent) showView('faqs');
else if (!canEnquiries && !canContent && canReview) showView('reviews');
else if (canEnquiries) loadEnquiries().catch((error) => {
  document.querySelector('#empty-state').hidden = false;
  document.querySelector('#empty-state strong').textContent = 'Could not load enquiries';
  document.querySelector('#empty-state p').textContent = error.message;
});
