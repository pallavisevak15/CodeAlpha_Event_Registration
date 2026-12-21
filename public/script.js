const state = {
  token: localStorage.getItem('token') || null,
  user: null,
  authMode: 'login',
  events: [],
  myRegistrations: []
};

const authArea = document.getElementById('authArea');
const toast = document.getElementById('toast');
const eventsGrid = document.getElementById('eventsGrid');
const myRegistrationsList = document.getElementById('myRegistrationsList');
const adminEventsList = document.getElementById('adminEventsList');
const adminTab = document.getElementById('adminTab');

const authModal = document.getElementById('authModal');
const authForm = document.getElementById('authForm');
const nameField = document.getElementById('nameField');
const authSubmitBtn = document.getElementById('authSubmitBtn');

const registerModal = document.getElementById('registerModal');
const registerEventForm = document.getElementById('registerEventForm');
const registerEventId = document.getElementById('registerEventId');
const registerEventTitle = document.getElementById('registerEventTitle');
const registerNotes = document.getElementById('registerNotes');

const attendeesModal = document.getElementById('attendeesModal');
const attendeesTitle = document.getElementById('attendeesTitle');
const attendeesBody = document.getElementById('attendeesBody');

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = String(text ?? '');
  return div.innerHTML;
}

function showToast(message, isError = false) {
  toast.textContent = message;
  toast.className = isError ? 'toast error' : 'toast';
  setTimeout(() => toast.classList.add('hidden'), 3500);
}

function formatDate(iso) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
}

async function api(url, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

function renderAuthArea() {
  if (state.user) {
    const roleTag = state.user.role === 'admin' ? 'Organizer' : 'Attendee';
    authArea.innerHTML = `
      <span class="user-pill">${escapeHtml(state.user.name)} (${roleTag})</span>
      <button class="btn btn-secondary btn-sm" id="logoutBtn">Logout</button>
    `;
    document.getElementById('logoutBtn').addEventListener('click', logout);
    adminTab.classList.toggle('hidden', state.user.role !== 'admin');
  } else {
    authArea.innerHTML = `
      <button class="btn btn-primary btn-sm" id="openLoginBtn">Login / Register</button>
    `;
    document.getElementById('openLoginBtn').addEventListener('click', () => openAuthModal('login'));
    adminTab.classList.add('hidden');
  }
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });

  document.getElementById('eventsView').classList.toggle('hidden', tabName !== 'events');
  document.getElementById('myRegistrationsView').classList.toggle('hidden', tabName !== 'my-registrations');
  document.getElementById('adminView').classList.toggle('hidden', tabName !== 'admin');

  if (tabName === 'events') loadEvents();
  if (tabName === 'my-registrations') loadMyRegistrations();
  if (tabName === 'admin') loadAdminEvents();
}

function openAuthModal(mode = 'login') {
  state.authMode = mode;
  document.querySelectorAll('.modal-tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.authMode === mode);
  });
  nameField.classList.toggle('hidden', mode === 'login');
  authSubmitBtn.textContent = mode === 'login' ? 'Login' : 'Create Account';
  authModal.classList.remove('hidden');
}

function logout() {
  state.token = null;
  state.user = null;
  state.myRegistrations = [];
  localStorage.removeItem('token');
  renderAuthArea();
  switchTab('events');
  showToast('Logged out successfully.');
}

async function restoreSession() {
  if (!state.token) {
    renderAuthArea();
    return;
  }

  try {
    const data = await api('/api/auth/me');
    state.user = data.user;
    await fetchMyRegistrationsSilent();
  } catch {
    state.token = null;
    localStorage.removeItem('token');
  }
  renderAuthArea();
}

async function fetchMyRegistrationsSilent() {
  if (!state.token) {
    state.myRegistrations = [];
    return;
  }
  try {
    const data = await api('/api/registrations/my');
    state.myRegistrations = data.registrations;
  } catch {
    state.myRegistrations = [];
  }
}

async function loadEvents() {
  try {
    const q = document.getElementById('searchInput').value.trim();
    const category = document.getElementById('categoryFilter').value;
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category && category !== 'All') params.set('category', category);

    const data = await api(`/api/events?${params.toString()}`);
    state.events = data.events;
    renderEvents();
  } catch (error) {
    showToast(error.message, true);
  }
}

function renderEvents() {
  if (!state.events.length) {
    eventsGrid.innerHTML = `<div class="card empty">No events found matching your filter.</div>`;
    return;
  }

  const confirmedEventIds = new Set(
    state.myRegistrations
      .filter((r) => r.status === 'confirmed' && r.event)
      .map((r) => r.event._id)
  );

  eventsGrid.innerHTML = state.events
    .map((event) => {
      const seatsLeft = Math.max(event.capacity - event.registeredCount, 0);
      const isFull = seatsLeft === 0;
      const isRegistered = confirmedEventIds.has(event._id);

      let seatBadge = `<span class="badge badge-green">${seatsLeft} seats left</span>`;
      if (isFull) seatBadge = `<span class="badge badge-red">Full</span>`;
      else if (seatsLeft <= 5) seatBadge = `<span class="badge badge-amber">${seatsLeft} left</span>`;

      let actionBtn = `<button class="btn btn-primary" data-register-id="${escapeHtml(event._id)}" data-register-title="${escapeHtml(event.title)}">Register</button>`;
      if (isRegistered) {
        actionBtn = `<button class="btn btn-secondary" disabled>Registered</button>`;
      } else if (isFull) {
        actionBtn = `<button class="btn btn-secondary" disabled>Event Full</button>`;
      }

      return `
        <article class="card event-card">
          <div class="card-header">
            <span class="badge badge-blue">${escapeHtml(event.category)}</span>
            ${seatBadge}
          </div>
          <h3>${escapeHtml(event.title)}</h3>
          <p class="event-desc">${escapeHtml(event.description)}</p>
          <div class="meta">
            <span><strong>When:</strong> ${escapeHtml(formatDate(event.date))}</span>
            <span><strong>Where:</strong> ${escapeHtml(event.location)}</span>
            <span><strong>Seats:</strong> ${event.registeredCount} / ${event.capacity}</span>
          </div>
          ${actionBtn}
        </article>
      `;
    })
    .join('');

  eventsGrid.querySelectorAll('[data-register-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!state.user) {
        openAuthModal('login');
        showToast('Please log in to register for an event.', true);
        return;
      }
      registerEventId.value = btn.dataset.registerId;
      registerEventTitle.textContent = `Register: ${btn.dataset.registerTitle}`;
      registerNotes.value = '';
      registerModal.classList.remove('hidden');
    });
  });
}

async function loadMyRegistrations() {
  if (!state.user) {
    myRegistrationsList.innerHTML = `<div class="card empty">Please log in to view your registrations.</div>`;
    return;
  }

  try {
    const data = await api('/api/registrations/my');
    state.myRegistrations = data.registrations;

    if (!data.registrations.length) {
      myRegistrationsList.innerHTML = `<div class="card empty">You have not registered for any events yet.</div>`;
      return;
    }

    myRegistrationsList.innerHTML = data.registrations
      .map((reg) => {
        const badgeClass = reg.status === 'confirmed' ? 'badge-green' : 'badge-red';
        const title = reg.event ? reg.event.title : 'Deleted Event';
        const when = reg.event ? formatDate(reg.event.date) : 'N/A';
        const where = reg.event ? reg.event.location : 'N/A';

        return `
          <div class="card list-item">
            <div>
              <span class="badge ${badgeClass}">${escapeHtml(reg.status)}</span>
              <h3 style="margin:6px 0 4px">${escapeHtml(title)}</h3>
              <div class="meta">
                <span><strong>When:</strong> ${escapeHtml(when)}</span>
                <span><strong>Where:</strong> ${escapeHtml(where)}</span>
                ${reg.notes ? `<span><strong>Notes:</strong> ${escapeHtml(reg.notes)}</span>` : ''}
              </div>
            </div>
            <div class="list-item-actions">
              ${reg.status === 'confirmed' ? `<button class="btn btn-danger btn-sm" data-cancel-id="${escapeHtml(reg._id)}">Cancel</button>` : ''}
            </div>
          </div>
        `;
      })
      .join('');

    myRegistrationsList.querySelectorAll('[data-cancel-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await api(`/api/registrations/${btn.dataset.cancelId}/cancel`, { method: 'PATCH' });
          showToast('Registration cancelled.');
          await loadMyRegistrations();
        } catch (error) {
          showToast(error.message, true);
        }
      });
    });
  } catch (error) {
    showToast(error.message, true);
  }
}

async function loadAdminEvents() {
  try {
    const data = await api('/api/events');
    if (!data.events.length) {
      adminEventsList.innerHTML = `<p class="empty">No events created yet.</p>`;
      return;
    }

    adminEventsList.innerHTML = data.events
      .map(
        (event) => `
        <div class="list-item" style="border-bottom:1px solid var(--border); padding-bottom:10px;">
          <div>
            <strong>${escapeHtml(event.title)}</strong>
            <div class="meta">
              <span>${escapeHtml(formatDate(event.date))} | ${escapeHtml(event.location)}</span>
              <span>Seats: ${event.registeredCount} / ${event.capacity}</span>
            </div>
          </div>
          <div class="list-item-actions">
            <button class="btn btn-secondary btn-sm" data-attendees-id="${escapeHtml(event._id)}">Attendees</button>
            <button class="btn btn-danger btn-sm" data-delete-id="${escapeHtml(event._id)}">Delete</button>
          </div>
        </div>
      `
      )
      .join('');

    adminEventsList.querySelectorAll('[data-attendees-id]').forEach((btn) => {
      btn.addEventListener('click', () => viewAttendees(btn.dataset.attendeesId));
    });

    adminEventsList.querySelectorAll('[data-delete-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this event and all its registrations?')) return;
        try {
          await api(`/api/events/${btn.dataset.deleteId}`, { method: 'DELETE' });
          showToast('Event deleted.');
          loadAdminEvents();
        } catch (error) {
          showToast(error.message, true);
        }
      });
    });
  } catch (error) {
    showToast(error.message, true);
  }
}

async function viewAttendees(eventId) {
  try {
    const data = await api(`/api/events/${eventId}/registrations`);
    attendeesTitle.textContent = `Attendees — ${data.event.title} (${data.event.registeredCount}/${data.event.capacity})`;

    if (!data.registrations.length) {
      attendeesBody.innerHTML = `<p class="empty">No registrations yet.</p>`;
    } else {
      attendeesBody.innerHTML = `
        <table>
          <thead>
            <tr><th>Name</th><th>Email</th><th>Status</th><th>Notes</th></tr>
          </thead>
          <tbody>
            ${data.registrations
              .map(
                (r) => `
              <tr>
                <td>${escapeHtml(r.user ? r.user.name : 'Unknown')}</td>
                <td>${escapeHtml(r.user ? r.user.email : '')}</td>
                <td><span class="badge ${r.status === 'confirmed' ? 'badge-green' : 'badge-red'}">${escapeHtml(r.status)}</span></td>
                <td>${escapeHtml(r.notes || '-')}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      `;
    }

    attendeesModal.classList.remove('hidden');
  } catch (error) {
    showToast(error.message, true);
  }
}

// Event listeners
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

document.getElementById('filterBtn').addEventListener('click', loadEvents);
document.getElementById('categoryFilter').addEventListener('change', loadEvents);
document.getElementById('searchInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') loadEvents();
});

document.querySelectorAll('.modal-tab').forEach((tab) => {
  tab.addEventListener('click', () => openAuthModal(tab.dataset.authMode));
});

document.getElementById('closeAuthModal').addEventListener('click', () => authModal.classList.add('hidden'));
document.getElementById('closeRegisterModal').addEventListener('click', () => registerModal.classList.add('hidden'));
document.getElementById('closeAttendeesModal').addEventListener('click', () => attendeesModal.classList.add('hidden'));

authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const formData = new FormData(authForm);
  const payload = {
    email: formData.get('email').trim(),
    password: formData.get('password')
  };

  const endpoint = state.authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
  if (state.authMode === 'register') {
    payload.name = formData.get('name').trim();
  }

  try {
    const data = await api(endpoint, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    state.token = data.token;
    state.user = data.user;
    localStorage.setItem('token', data.token);
    authModal.classList.add('hidden');
    authForm.reset();
    renderAuthArea();
    await fetchMyRegistrationsSilent();
    renderEvents();
    showToast(data.message);
  } catch (error) {
    showToast(error.message, true);
  }
});

registerEventForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/registrations', {
      method: 'POST',
      body: JSON.stringify({
        eventId: registerEventId.value,
        notes: registerNotes.value.trim()
      })
    });
    registerModal.classList.add('hidden');
    showToast('Successfully registered for the event!');
    await fetchMyRegistrationsSilent();
    await loadEvents();
  } catch (error) {
    showToast(error.message, true);
  }
});

document.getElementById('createEventForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const formData = new FormData(e.target);
  const payload = {
    title: formData.get('title').trim(),
    description: formData.get('description').trim(),
    date: new Date(formData.get('date')).toISOString(),
    location: formData.get('location').trim(),
    category: formData.get('category'),
    capacity: Number(formData.get('capacity'))
  };

  try {
    await api('/api/events', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    e.target.reset();
    showToast('Event created!');
    loadAdminEvents();
  } catch (error) {
    showToast(error.message, true);
  }
});

// Initialize
restoreSession().then(loadEvents);
