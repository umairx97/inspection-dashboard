const icons = {
  logo: '<path d="M3 18V6m6 12V6m-6 6h6m3 3 4-3 5 3m-9 4 4-3 5 3M15 8h5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  clipboard: '<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1" fill="currentColor" stroke="none"/><path d="M9 12h6m-6 4h6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-13 4h2m4 0h2m-8 3h2"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0"/>',
  pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  logout: '<path d="M10 17l5-5-5-5m5 5H3m11-9h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5m0 3h.01"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  ship: '<path d="M7 13V6h10v7m-5-7V3M3 15l9-4 9 4-3 5H6l-3-5Zm9-4v7"/>',
  gear: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  prev: '<path d="m15 6-6 6 6 6"/>',
  next: '<path d="m9 6 6 6-6 6"/>'
};

const $ = selector => document.querySelector(selector);
const main = $('#main');
const dialog = $('#dialog');
const types = ['Oil tanker', 'Machinery', 'Mechanical'];
const inspectors = ['Sarah Chen', 'Liam O’Connor', 'Mia Patel', 'Jack Wilson'];
const statuses = ['Scheduled', 'In progress', 'Overdue', 'Completed'];
const titles = {overview:'Overview', inspections:'Inspections', schedule:'Schedule', notifications:'Notifications'};
const today = new Date();
const dateKey = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
const todayKey = dateKey(today);

let page = 'overview';
let month = new Date(today.getFullYear(), today.getMonth(), 1);
let filters = {query:'', status:'', type:''};
let toastTimer;

/**
 * Seed dates relative to the demo session so the dashboard always has
 * meaningful upcoming and overdue examples.
 */
function offsetDate(days) {
  const date = new Date(today);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

const samples = [
  ['Cargo tank integrity', 'MT Southern Cross', 0, 'Fremantle, WA', 0, 1, 'Scheduled', '09:00'],
  ['Hydraulic system inspection', 'Liebherr LTM 1100', 1, 'Newcastle, NSW', 1, 2, 'Scheduled', '10:30'],
  ['Pressure vessel inspection', 'Receiver PV-204', 2, 'Gladstone, QLD', 2, 3, 'Scheduled', '13:00'],
  ['Main engine condition survey', 'MT Coral Endeavour', 0, 'Dampier, WA', 3, 5, 'In progress', '08:30'],
  ['Overhead crane inspection', 'Gantry Crane GC-07', 1, 'Port Kembla, NSW', 1, -2, 'Scheduled', '11:00'],
  ['Transfer pump inspection', 'Pump TP-116', 2, 'Geelong, VIC', 2, -5, 'In progress', '09:00'],
  ['Deck fittings inspection', 'MT Bass Voyager', 0, 'Hobart, TAS', 0, -7, 'Completed', '14:00'],
  ['Compressor condition survey', 'Compressor AC-18', 1, 'Darwin, NT', 3, -9, 'Completed', '08:00'],
  ['Heat exchanger inspection', 'Exchanger HX-12', 2, 'Port Adelaide, SA', 2, -12, 'Completed', '10:00']
];

/**
 * Store only demo records and notification preferences in this browser.
 * A blocked storage API still allows the demo to run in memory.
 */
function read(key, fallback) {
  try {
    const value = localStorage.getItem('harbourline-' + key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem('harbourline-' + key, JSON.stringify(value));
  } catch {
    /** The current session can still use the in-memory result. */
  }
}

const seed = samples.map(([title, asset, type, location, inspector, offset, status, time], index) => ({
  id: 'HL-' + (1049 - index), title, asset, type: types[type], location, inspector: inspectors[inspector],
  date: offsetDate(offset), status, time, notes:''
}));
let records = read('records', seed);
let updates = read('updates', []);
let readIds = new Set(read('read', []));

/**
 * Escape values before putting record fields into templates. User-entered
 * titles, assets, locations and notes are always treated as text.
 */
function escape(value) {
  const chars = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
  return String(value).replace(/[&<>"']/g, char => chars[char]);
}

function svg(name) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icons[name] + '</svg>';
}

function dateText(key, options = {day:'numeric', month:'short', year:'numeric'}) {
  return new Date(key + 'T12:00:00').toLocaleDateString('en-AU', options);
}

function statusOf(item) {
  return item.status !== 'Completed' && item.date < todayKey ? 'Overdue' : item.status;
}

function tone(status) {
  return status.toLowerCase().replace(' ', '-');
}

function badge(status) {
  return '<span class="badge ' + tone(status) + '">' + status + '</span>';
}

function tile(name, color = '') {
  return '<span class="tile-icon ' + color + '">' + svg(name) + '</span>';
}

/**
 * Derive reminders from the current due dates and retain a short activity
 * history for schedule and status changes made in the demo.
 */
function notifications() {
  const reminders = records.filter(item => statusOf(item) === 'Overdue' ||
    (item.status !== 'Completed' && item.date >= todayKey && item.date <= offsetDate(2)));
  return [...updates, ...reminders.map(item => {
    const overdue = statusOf(item) === 'Overdue';
    return {
      id: item.id + '-' + item.date + '-' + overdue, recordId:item.id,
      title: (overdue ? 'Overdue: ' : 'Due soon: ') + item.title,
      description: item.asset + ' · ' + item.location + ' · ' + dateText(item.date),
      icon: overdue ? 'alert' : 'calendar'
    };
  })];
}

function saveRead() {
  write('read', [...readIds]);
  render();
}

function heading(label, title, description, action = '') {
  return '<div class="page-heading"><div><div class="eyebrow">' + label + '</div><h1>' +
    title + '</h1><p>' + description + '</p></div>' + action + '</div>';
}

const newButton = '<button class="primary" data-action="new">' + svg('plus') + 'New inspection</button>';

function section(title, description, action = '') {
  return '<div class="section-heading"><div><h2>' + title + '</h2><p>' + description + '</p></div>' + action + '</div>';
}

function destination(label, target) {
  return '<button class="text-button" data-page="' + target + '">' + label + '</button>';
}

/**
 * Share the same inspection rows between the dashboard and the full register
 * so status, location and scheduled dates stay consistent after edits.
 */
function table(items) {
  if (!items.length) return '<div class="empty">No inspections match your filters.</div>';
  return '<div class="table-wrap"><table><thead><tr><th scope="col">Inspection</th><th scope="col">Asset / location</th><th scope="col">Inspector</th><th scope="col">Due date</th><th scope="col">Status</th></tr></thead><tbody>' +
    items.map(item => {
      const initials = item.inspector.split(' ').map(word => word[0]).join('');
      return '<tr><td><button class="row-link" data-item="' + escape(item.id) + '">' + escape(item.title) + '<small>' + escape(item.id) +
        ' · ' + escape(item.type) + '</small></button></td><td><div class="asset-cell">' + tile(item.type === 'Oil tanker' ? 'ship' : 'gear') +
        '<div><strong>' + escape(item.asset) + '</strong><small>' + escape(item.location) + '</small></div></div></td><td><div class="inspector-cell"><span class="avatar">' +
        escape(initials) + '</span>' + escape(item.inspector) + '</div></td><td>' + dateText(item.date, {day:'numeric', month:'short'}) + '</td><td>' +
        badge(statusOf(item)) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
}

function overview() {
  const counts = Object.fromEntries(statuses.map(status => [status, records.filter(item => statusOf(item) === status).length]));
  const metrics = [
    ['All inspections', records.length, '', 'clipboard', '', 'Across all asset types'],
    ['Scheduled', counts.Scheduled, 'Scheduled', 'calendar', 'blue', 'Awaiting inspection'],
    ['Overdue', counts.Overdue, 'Overdue', 'alert', 'red', 'Require follow-up'],
    ['Completed', counts.Completed, 'Completed', 'check', 'green', 'Closed inspections']
  ];
  const upcoming = records.filter(item => statusOf(item) === 'Scheduled').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 3);
  return heading('INSPECTION OPERATIONS', 'Inspection overview', dateText(todayKey, {weekday:'long', day:'numeric', month:'long', year:'numeric'}) + ' · Australia', newButton) +
    '<div class="metrics">' + metrics.map(([label, value, filter, icon, color, note]) =>
      '<button class="metric" data-filter="' + filter + '"><span class="metric-top">' + label + tile(icon, color) +
      '</span><strong>' + value + '</strong><small>' + note + '</small></button>').join('') +
    '</div><div class="dashboard-mid"><section class="panel">' +
    section('Upcoming inspections', 'Next scheduled work', destination('View schedule', 'schedule')) +
    '<div class="activity-list">' + (upcoming.length ? upcoming.map(item =>
      '<button class="activity-row" data-item="' + escape(item.id) + '"><span class="datebox">' + dateText(item.date, {day:'numeric'}) +
      '<small>' + dateText(item.date, {month:'short'}) + '</small></span><div><strong>' + escape(item.title) + '</strong><small>' +
      escape(item.asset) + ' · ' + escape(item.location) + '</small></div><span class="badge scheduled">' + escape(item.time) + '</span></button>').join('') : '<p class="empty">No scheduled inspections.</p>') +
    '</div></section><section class="panel">' + section('Inspection status', 'Current workload across the register') +
    '<div class="chart">' + statuses.map(status =>
      '<div class="chart-row"><span>' + status + '</span><div class="chart-track"><div class="chart-fill ' + tone(status) +
      '" style="width:' + (counts[status] / (records.length || 1) * 100) + '%"></div></div><strong>' + counts[status] + '</strong></div>').join('') +
    '</div></section></div><section class="panel">' + section('Inspection register', 'Recent inspections across all sites', destination('View all', 'inspections')) +
    table(records.slice(0, 5)) + '</section>';
}

function options(values, selected) {
  return values.map(value => '<option' + (value === selected ? ' selected' : '') + '>' + escape(value) + '</option>').join('');
}

function register() {
  return heading('INSPECTION OPERATIONS', 'Inspections', 'Search, schedule and update inspections in the register.', newButton) +
    '<section class="panel">' + section('Inspection register', 'Marine and mechanical assets') +
    '<div class="filters"><input id="search" type="search" placeholder="Search inspections…" aria-label="Search inspections" value="' + escape(filters.query) +
    '"><select id="status-filter" aria-label="Filter by status"><option value="">All statuses</option>' + options(statuses, filters.status) +
    '</select><select id="type-filter" aria-label="Filter by asset type"><option value="">All asset types</option>' + options(types, filters.type) +
    '</select></div><div id="register-rows"></div></section>';
}

function renderRows() {
  const query = filters.query.trim().toLowerCase();
  const items = records.filter(item =>
    (!filters.status || statusOf(item) === filters.status) && (!filters.type || item.type === filters.type) &&
    [item.title, item.asset, item.location, item.id, item.inspector].some(field => field.toLowerCase().includes(query)));
  $('#register-rows').innerHTML = table(items) + '<div class="table-foot">' + items.length + ' of ' + records.length + ' inspections</div>';
}

/**
 * Render a Monday-first Australian calendar and match events by date key
 * so local site times do not shift through UTC conversion.
 */
function schedule() {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstDay = (month.getDay() + 6) % 7;
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const cells = Math.ceil((firstDay + days) / 7) * 7;
  const weekdays = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const monthTitle = month.toLocaleDateString('en-AU', {month:'long', year:'numeric'});
  const tools = '<div class="month-tools"><button class="icon-button" data-action="prev" aria-label="Previous month">' + svg('prev') +
    '</button><button class="text-button" data-action="today">Today</button><button class="icon-button" data-action="next" aria-label="Next month">' + svg('next') + '</button></div>';
  const grid = Array.from({length:cells}, (_, index) => {
    const day = index - firstDay + 1;
    if (day < 1 || day > days) return '<div class="pad" aria-hidden="true"></div>';
    const key = dateKey(new Date(year, monthIndex, day));
    const events = records.filter(item => item.date === key).sort((a, b) => a.time.localeCompare(b.time));
    return '<div class="' + (key === todayKey ? 'today' : '') + '"><strong>' + day + '</strong>' +
      events.map(item => '<button class="event badge ' + tone(statusOf(item)) + '" data-item="' + escape(item.id) +
      '" title="' + escape(item.title) + '">' + escape(item.time + ' ' + item.title) + '</button>').join('') + '</div>';
  }).join('');
  return heading('INSPECTION OPERATIONS', 'Schedule', 'Inspection appointments by date. Times are local to each site.', newButton) +
    '<section class="panel">' + section(monthTitle, 'Monthly calendar', tools) + '<div class="calendar-wrap"><div class="calendar">' +
    weekdays.map(day => '<div class="weekday">' + day + '</div>').join('') + grid + '</div></div></section>';
}

function inbox(items) {
  const button = items.some(item => !readIds.has(item.id)) ?
    '<button class="secondary" data-action="read-all">Mark all as read</button>' : '';
  return heading('INSPECTION OPERATIONS', 'Notifications', 'Due-date reminders and inspection activity.', button) +
    '<section class="panel">' + section('Inbox', 'Inspection reminders and updates') +
    (items.length ? items.map(item => {
      const unread = !readIds.has(item.id);
      return '<article class="notif-row ' + (unread ? 'unread' : '') + '">' + tile(item.icon, item.icon === 'alert' ? 'red' : 'blue') +
        '<div><button class="row-link" data-item="' + escape(item.recordId) + '" data-notice="' + escape(item.id) + '">' + escape(item.title) +
        '</button><p>' + escape(item.description) + '</p></div>' +
        (unread ? '<button class="text-button" data-read="' + escape(item.id) + '">Mark read</button>' : '') + '</article>';
    }).join('') : '<p class="empty">You’re all caught up.</p>') + '</section>';
}

/**
 * Keep navigation, the active screen and both unread indicators in sync.
 */
function render() {
  const items = notifications();
  const unread = items.filter(item => !readIds.has(item.id)).length;
  $('#unread').textContent = unread;
  $('#unread').hidden = !unread;
  $('#bell-dot').hidden = !unread;
  $('#breadcrumb').textContent = titles[page];
  document.querySelectorAll('nav [data-page]').forEach(button => {
    if (button.dataset.page === page) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  const pages = {overview, inspections:register, schedule, notifications:() => inbox(items)};
  main.innerHTML = pages[page]();
  if (page === 'inspections') renderRows();
}

/**
 * Reuse one native dialog for record details and editing, keeping the form
 * open when native field validation finds a missing value.
 */
function showDialog(title, content) {
  $('#dialog-content').innerHTML = '<div class="dialog-head"><h2 id="dialog-title">' + title +
    '</h2><button class="icon-button" data-action="close" aria-label="Close">' + svg('close') + '</button></div>' + content;
  if (!dialog.open) dialog.showModal();
}

function details(item) {
  const fields = [['Asset', item.asset], ['Asset type', item.type], ['Location', item.location],
    ['Assigned inspector', item.inspector], ['Scheduled for', dateText(item.date) + ' · ' + item.time + ' local']];
  showDialog(escape(item.title), '<div class="dialog-body"><div>' + escape(item.id) + ' ' +
    badge(statusOf(item)) + '</div><div class="details-grid">' + fields.map(([label, value]) =>
    '<div><small>' + label + '</small><strong>' + escape(value) + '</strong></div>').join('') +
    '</div><div><strong>Inspection notes</strong><p class="preline">' + escape(item.notes || 'No notes added.') +
    '</p></div></div><div class="dialog-foot"><button class="secondary" data-action="close">Close</button><button class="primary" data-edit="' +
    escape(item.id) + '">Edit inspection</button></div>');
}

function form(item) {
  const record = item || {title:'', asset:'', type:types[0], location:'', inspector:inspectors[0], date:todayKey, time:'09:00', status:'Scheduled', notes:''};
  const input = (label, name, type = 'text') => '<label>' + label + '<input type="' + type + '" name="' +
    name + '" value="' + escape(record[name]) + '" maxlength="100" required></label>';
  const select = (label, key, values) => '<label>' + label + '<select name="' + key + '">' + options(values, record[key]) + '</select></label>';
  showDialog(item ? 'Edit inspection' : 'New inspection', '<form id="inspection-form" data-id="' + escape(item?.id || '') +
    '"><div class="dialog-body">' + input('Inspection name', 'title') + '<div class="form-row">' + input('Asset name', 'asset') +
    select('Asset type', 'type', types) + input('Site / port', 'location') + select('Assigned inspector', 'inspector', inspectors) +
    input('Date', 'date', 'date') + input('Time (site local)', 'time', 'time') + select('Status', 'status', statuses.filter(status => status !== 'Overdue')) +
    '</div><label>Inspection notes<textarea name="notes" rows="3" maxlength="1500">' + escape(record.notes) +
    '</textarea></label><p class="error" id="inspection-error" hidden>Please enter an inspection name, asset and location.</p></div>' +
    '<div class="dialog-foot"><button class="secondary" type="button" data-action="close">Cancel</button><button class="primary" type="submit">' +
    (item ? 'Save changes' : 'Create inspection') + '</button></div></form>');
}

function toast(message) {
  const element = $('#toast');
  element.textContent = message;
  element.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { element.hidden = true; }, 3200);
}

/**
 * Keep the demo sign-in state scoped to the current browser tab. The
 * sample credentials only control the prototype’s visible screens.
 */
function session(signedIn) {
  try {
    sessionStorage.setItem('harbourline-session', signedIn ? 'active' : '');
  } catch {
    /** Apply the session to the current page when storage is unavailable. */
  }
  $('#login').hidden = signedIn;
  $('#app').hidden = !signedIn;
  if (signedIn) render();
}

function navigate(target) {
  page = target;
  filters = {query:'', status:'', type:''};
  render();
  window.scrollTo(0, 0);
}

document.querySelectorAll('[data-icon]').forEach(element => {
  element.innerHTML = svg(element.dataset.icon);
});

/**
 * Delegate clicks on dynamic views to their declared buttons so re-rendering
 * a view leaves its controls connected.
 */
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const data = button.dataset;
  if (data.page) navigate(data.page);
  if ('filter' in data) {
    page = 'inspections';
    filters = {query:'', type:'', status:data.filter};
    render();
  }
  if (data.item) {
    const item = records.find(record => record.id === data.item);
    if (data.notice) {
      readIds.add(data.notice);
      saveRead();
    }
    if (item) details(item);
  }
  if (data.edit) form(records.find(record => record.id === data.edit));
  if (data.read) {
    readIds.add(data.read);
    saveRead();
  }
  const actions = {
    new:() => form(),
    close:() => dialog.close(),
    prev:() => { month.setMonth(month.getMonth() - 1); render(); },
    next:() => { month.setMonth(month.getMonth() + 1); render(); },
    today:() => { month = new Date(today.getFullYear(), today.getMonth(), 1); render(); },
    'read-all':() => { notifications().forEach(item => readIds.add(item.id)); saveRead(); }
  };
  actions[data.action]?.();
});

main.addEventListener('input', event => {
  const keys = {search:'query', 'status-filter':'status', 'type-filter':'type'};
  const key = keys[event.target.id];
  if (!key) return;
  filters[key] = event.target.value;
  renderRows();
});

/**
 * Save the inspection, then surface an inbox update linked to the record.
 * Recalculate register rows, reminders and the calendar from the saved data.
 */
dialog.addEventListener('submit', event => {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(event.target));
  ['title', 'asset', 'location', 'notes'].forEach(key => { fields[key] = fields[key].trim(); });
  if (!fields.title || !fields.asset || !fields.location) {
    $('#inspection-error').hidden = false;
    return;
  }
  const existing = records.find(item => item.id === event.target.dataset.id);
  const id = existing?.id || 'HL-' + (1050 + records.length - seed.length);
  const item = {id, ...fields};
  records = existing ? records.map(record => record.id === id ? item : record) : [item, ...records];
  write('records', records);
  const message = existing ? 'Inspection updated' : 'Inspection created';
  const change = existing && (item.date !== existing.date || item.time !== existing.time) ? 'Inspection rescheduled' : message;
  updates = [{id:'update-' + Date.now(), recordId:id, title:change + ': ' + item.title,
    description:item.location + ' · ' + dateText(item.date) + ' · ' + item.time + ' local', icon:'clipboard'}, ...updates].slice(0, 30);
  write('updates', updates);
  if (page === 'schedule') {
    const selected = new Date(item.date + 'T12:00:00');
    month = new Date(selected.getFullYear(), selected.getMonth(), 1);
  }
  if (!existing && page === 'inspections') filters = {query:'', status:'', type:''};
  dialog.close();
  render();
  toast(change);
});

/**
 * Accept the listed demo credentials or fill them using the demo shortcut.
 */
const loginForm = $('#login-form');
loginForm.addEventListener('submit', event => {
  event.preventDefault();
  const {email, password} = Object.fromEntries(new FormData(loginForm));
  const accepted = email.trim().toLowerCase() === 'demo@harbourline.example' && password === 'harbourline';
  $('#login-error').hidden = accepted;
  if (!accepted) return;
  loginForm.reset();
  session(true);
});
$('#demo-login').addEventListener('click', () => {
  loginForm.elements.email.value = 'demo@harbourline.example';
  loginForm.elements.password.value = 'harbourline';
  loginForm.requestSubmit();
});
$('#signout').addEventListener('click', () => {
  page = 'overview';
  session(false);
});
try {
  session(sessionStorage.getItem('harbourline-session') === 'active');
} catch {
  session(false);
}
