const app = window.Telegram?.WebApp;
const title = document.querySelector('h1');
const message = document.querySelector('p');
const retry = document.querySelector('#retry');

function openProfile() {
  retry.hidden = true;
  if (!app?.initData || !app.Serverless?.call) {
    title.textContent = 'Откройте CarMemo в Telegram';
    message.textContent = 'Если приложение уже открыто в Telegram, обновите Telegram и попробуйте снова.';
    return;
  }

  title.textContent = 'Открываем профиль…';
  message.textContent = '';
  let finished = false;
  const timer = setTimeout(() => finish(true), 15000);
  async function finish(error, profile) {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    if (error || !profile?.firstName) {
      title.textContent = 'Не удалось открыть профиль';
      message.textContent = 'Проверьте соединение и попробуйте ещё раз.';
      retry.hidden = false;
      return;
    }
    try {
      const result = await callGarage({ action: 'list' });
      cars = result.cars;
      selected = cars[0];
      $('#profile h1').textContent = profile.firstName;
      panel.hidden = profile.isAdmin !== true;
      $('#tabs').hidden = $('#settings').hidden = false;
      showTab('garage');
    } catch (error) {
      title.textContent = 'Не удалось открыть гараж';
      message.textContent = error.message;
      retry.hidden = false;
    }
  }

  try {
    app.Serverless.call('ensureUser', {}, finish);
  } catch {
    finish(true);
  }
}

retry.onclick = openProfile;


const panel = document.querySelector('details');
const list = panel.querySelector('ul');
const notice = panel.querySelector('#notice');
const nav = panel.querySelector('nav');
const refresh = panel.querySelector('#refresh');
const prev = panel.querySelector('#prev');
const next = panel.querySelector('#next');
let page = 1;
let requestId = 0;

function userCard(user) {
  const item = document.createElement('li');
  const name = document.createElement('bdi');
  name.textContent = [user.firstName, user.lastName].filter(Boolean).join(' ');
  const account = document.createElement('small');
  account.textContent = (user.username ? '@' + user.username + ' · ' : '') + 'ID ' + user.telegramId;
  const date = document.createElement('small');
  date.textContent = 'Регистрация · ' + new Date(user.createdAt).toLocaleString('ru-RU', {
    dateStyle: 'medium', timeStyle: 'short',
  });
  item.append(name, account, date);
  return item;
}

function loadUsers(target) {
  const id = ++requestId;
  list.replaceChildren();
  nav.hidden = true;
  refresh.disabled = true;
  panel.querySelector('#total').textContent = '';
  notice.textContent = 'Загружаем список…';
  const timer = setTimeout(() => finish(true), 15000);
  function finish(error, data) {
    clearTimeout(timer);
    if (requestId !== id) return;
    requestId++;
    refresh.disabled = false;
    if (error || !Array.isArray(data?.rows)) {
      notice.textContent = error?.parameters?.code === 'FORBIDDEN'
        ? 'Доступ запрещён.' : 'Не удалось загрузить список. Нажмите «Обновить».';
      return;
    }
    page = target;
    notice.textContent = data.total ? '' : 'Регистраций пока нет.';
    panel.querySelector('#total').textContent = data.total;
    list.replaceChildren(...data.rows.map(userCard));
    nav.hidden = data.pages <= 1;
    prev.disabled = page <= 1;
    next.disabled = page >= data.pages;
    nav.querySelector('#page').textContent = page + ' из ' + data.pages;
  }
  try {
    app.Serverless.call('adminUsers', { page: target }, finish);
  } catch {
    finish(true);
  }
}

panel.ontoggle = () => {
  if (panel.open) loadUsers(1);
  else {
    requestId++;
    list.replaceChildren();
  }
};
refresh.onclick = () => loadUsers(1);
prev.onclick = () => loadUsers(page - 1);
next.onclick = () => loadUsers(page + 1);
const $ = selector => document.querySelector(selector);
const paths = {
  car:'M3 17v-6l3-6h12l3 6v6H3ZM3 11h18M6 14h2m8 0h2M4 17v2m16-2v2',
  clock:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
  plus:'M4 12h16M12 4v16',
  coins:'M3 6a6 3 0 1 0 12 0 6 3 0 1 0-12 0M3 6v11q0 3 8 3M3 11q0 3 8 3M15 6v4M11 13a5 2.5 0 1 0 10 0 5 2.5 0 1 0-10 0M11 13v6q5 4 10 0v-6',
  person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  settings:'M9 4l1-2h4l1 2 2 1 3-.1 2 4-2 2v2l2 2-2 4-3-.1-2 1-1 2h-4l-1-2-2-1-3 .1-2-4 2-2v-2L2 9l2-4 3 .1ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  refresh:'M3 10a9 9 0 0 1 17-2M20 3v5h-5M21 14a9 9 0 0 1-17 2M4 21v-5h5',
  oil:'M2 7l5 3h7l3 2 4-3 2 2-3 1-5 6H6v-5l-4-2ZM10 10V6M7 6h6M21 16v2',
  filter:'M4 5a8 3 0 1 0 16 0 8 3 0 1 0-16 0M4 5v14q8 6 16 0V5M8 8v12M12 8v13M16 8v12',
  brake:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M12 6h.1M6 12h.1M12 18h.1M18 12h.1',
};
const icon = key => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[key] + '"/></svg>';
document.querySelectorAll('[data-icon]').forEach(node => node.insertAdjacentHTML('afterbegin', icon(node.dataset.icon)));
$('.cards').innerHTML = [['oil','Масло'],['filter','Фильтр'],['brake','Колодки']].map(([key,name]) =>
  '<div class="card">' + icon(key) + name + '<div class="ring"><b>—</b>км</div></div>').join('');

let cars = [];
let selected;
const km = value => value.toLocaleString('ru-RU') + ' км';
const modal = $('dialog');
const form = $('form');
const submit = $('button[type=submit]');
const fields = form.elements;
fields.year.max = new Date().getUTCFullYear() + 1;

function callGarage(input, endpoint = 'garage') {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Нет ответа. Откройте гараж заново и проверьте данные.')), 20000);
    app.Serverless.call(endpoint, input, (error, result) => {
      clearTimeout(timeout);
      if (error) reject(new Error(error.type === 'ENDPOINT_ERROR' ? error.message : 'Проверьте соединение и откройте гараж заново.'));
      else resolve(result);
    });
  });
}

function showTab(tab) {
  document.querySelectorAll('main > section').forEach(section => section.hidden = section.id !== tab);
  document.querySelectorAll('[data-tab]').forEach(button => {
    if (button.dataset.tab === tab) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  $('#empty').hidden = !!selected;
  $('#vehicle').hidden = !selected;
  if (tab === 'garage') showPhoto();
  if (selected) {
    $('#choose span').textContent = selected.brand + ' ' + selected.model;
    $('#km').textContent = km(selected.mileage);
  }
  window.scrollTo(0, 0);
}

function edit(action) {
  const update = action === 'update';
  const photoOnly = action === 'photo';
  form.reset();
  photoRevision++;
  draft = photoOnly ? selected.photo : null;
  draftCredit = photoOnly ? selected.credit : null;
  $('#photoFields').hidden = update;
  $('#distance').hidden = fields.mileage.disabled = photoOnly;
  submit.disabled = false;
  previewPhoto();
  $('#heading').textContent = photoOnly ? 'Фото автомобиля' : update ? 'Обновить пробег' : 'Добавить автомобиль';
  $('#cars').hidden = true;
  form.hidden = false;
  form.dataset.action = action;
  $('fieldset').hidden = $('fieldset').disabled = update || photoOnly;
  fields.mileage.min = update ? selected.mileage : 0;
  fields.mileage.value = update ? selected.mileage : '';
  $('form p').textContent = '';
  if (!modal.open) modal.showModal();
}

$('#choose').onclick = () => {
  $('#heading').textContent = 'Мой гараж';
  form.hidden = true;
  const container = $('#cars');
  container.hidden = false;
  container.replaceChildren();
  for (const car of cars) {
    const button = document.createElement('button');
    button.className = 'wide';
    button.textContent = [car.brand + ' ' + car.model, car.year, km(car.mileage)].join(' · ');
    button.onclick = () => { selected = car; modal.close(); showTab('garage'); };
    container.append(button);
  }
  const add = document.createElement('button');
  add.className = 'primary wide';
  add.textContent = '＋ Добавить автомобиль';
  add.onclick = () => edit('add');
  container.append(add);
  modal.showModal();
};

form.onsubmit = async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const action = form.dataset.action;
  const input = { action, mileage: fields.mileage.valueAsNumber };
  if (action === 'update') input.id = selected.id;
  else Object.assign(input, { brand: fields.brand.value, model: fields.model.value, year: fields.year.valueAsNumber });
  setSaving(true);
  submit.textContent = 'Сохраняем…';
  $('form p').textContent = '';
  try {
    if (action === 'photo') {
      await savePhoto(selected);
    } else {
      const { car } = await callGarage(input);
      if (action === 'add') {
        cars.push(car);
        selected = car;
        car.photo = null;
        if (draft) {
          try {
            await savePhoto(car);
          } catch (error) {
            showTab('garage');
            form.dataset.action = 'photo';
            $('fieldset').hidden = $('fieldset').disabled = true;
            $('#distance').hidden = fields.mileage.disabled = true;
            $('#heading').textContent = 'Автомобиль добавлен';
            $('form p').textContent = 'Фото не подтверждено. Повторите сохранение фото. ' + error.message;
            return;
          }
        }
      } else {
        Object.assign(selected, car);
      }
    }
    modal.close();
    showTab('garage');
  } catch (error) {
    $('form p').textContent = error.message;
  } finally {
    setSaving(false);
    submit.textContent = 'Сохранить';
  }
};
modal.oncancel = event => { if ($('#close').disabled) event.preventDefault(); };
$('#close').onclick = () => modal.close();
$('#update').onclick = () => edit('update');
$('#settings').onclick = () => showTab('profile');
document.querySelectorAll('.add').forEach(button => button.onclick = () => edit('add'));
document.querySelectorAll('[data-tab]').forEach(button => button.onclick = () => showTab(button.dataset.tab));

const upload = $('#upload');
let draft = null;
let draftCredit = null;
let photoRevision = 0;
const photoUrl = data => 'data:image/jpeg;base64,' + data;
const photoCall = input => callGarage(input, 'vehiclePhoto');

function setSaving(value) {
  if (form.dataset.action === 'add') $('fieldset').disabled = value;
  submit.disabled = $('#close').disabled = upload.disabled = $('#clearPhoto').disabled = value;
}

async function showPhoto() {
  const car = selected;
  const editPhoto = $('#photoEdit');
  const notice = $('#photoNotice');
  editPhoto.hidden = !car;
  notice.textContent = '';
  showCredit($('#heroCredit'), null);
  $('#hero').src = '/car.png';
  $('#hero').classList.remove('custom');
  if (!car) return;
  if (car.photo === undefined) {
    editPhoto.disabled = true;
    editPhoto.textContent = 'Загрузка…';
    try {
      const result = await photoCall({ action: 'get', id: car.id });
      if (car.photo === undefined) {
        car.photo = result.data;
        car.credit = result.credit;
      }
    } catch {
      if (selected === car && car.photo === undefined) {
        notice.textContent = 'Не удалось загрузить фото.';
        editPhoto.textContent = 'Повторить';
        editPhoto.disabled = false;
      }
      return;
    }
  }
  if (selected !== car) return;
  if (car.photo) {
    showCredit($('#heroCredit'), car.credit);
    $('#hero').src = photoUrl(car.photo);
    $('#hero').classList.add('custom');
  }
  editPhoto.disabled = false;
  editPhoto.textContent = car.photo ? 'Изменить фото' : '＋ Фото';
}

async function savePhoto(car) {
  if (draft === car.photo && draftCredit === car.credit) return;
  await photoCall({ action: draft ? 'put' : 'remove', id: car.id, data: draft, credit: draftCredit });
  car.credit = draftCredit;
  car.photo = draft;
}

function previewPhoto() {
  showCredit($('#draftCredit'), draftCredit);
  $('#preview').hidden = $('#clearPhoto').hidden = !draft;
  if (draft) $('#preview').src = photoUrl(draft);
  else $('#preview').removeAttribute('src');
  $('.picker span').textContent = draft ? 'Загрузить своё фото' : '＋ Загрузить своё фото';
}

async function compressPhoto(file) {
  if (file.size > 25 * 1024 * 1024) throw new Error('Выберите файл до 25 МБ.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const longest = Math.max(image.naturalWidth, image.naturalHeight);
    for (const limit of [1200, 960, 720, 540, 360]) {
      const scale = Math.min(1, limit / longest);
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.85, 0.68, 0.5]) {
        const data = canvas.toDataURL('image/jpeg', quality).split(',')[1];
        if (data && data.length <= 60000) return data;
      }
    }
  } catch {
    throw new Error('Не удалось открыть фото. Попробуйте JPEG или PNG.');
  } finally {
    URL.revokeObjectURL(url);
  }
  throw new Error('Не удалось сжать фото. Выберите другой снимок.');
}

upload.onchange = async () => {
  const file = upload.files[0];
  if (!file) return;
  upload.value = '';
  const revision = ++photoRevision;
  submit.disabled = true;
  $('form p').textContent = 'Подготавливаем фото…';
  try {
    const data = await compressPhoto(file);
    if (revision !== photoRevision) return;
    draft = data;
    draftCredit = null;
    previewPhoto();
    $('form p').textContent = '';
  } catch (error) {
    if (revision === photoRevision) $('form p').textContent = error.message;
  } finally {
    if (revision === photoRevision) submit.disabled = false;
  }
};
$('#photoEdit').onclick = () => selected.photo === undefined ? showPhoto() : edit('photo');
$('#clearPhoto').onclick = () => {
  photoRevision++;
  draft = null;
  draftCredit = null;
  submit.disabled = false;
  $('form p').textContent = '';
  previewPhoto();
};

// Keep attribution for photos saved before external search was removed.
function showCredit(node, credit) {
  node.replaceChildren();
  if (!credit) return;
  function link(text, href) {
    const a = document.createElement('a');
    a.textContent = text;
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }
  node.append(credit.author + ' · ', link('Wikimedia Commons', 'https://commons.wikimedia.org/?curid=' + credit.page),
    ' · ', link(credit.license, credit.url), ' · Сжатая копия');
}

app?.ready();
openProfile();
