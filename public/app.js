const state = {
  token: sessionStorage.getItem('bibliotecaToken'),
  user: JSON.parse(sessionStorage.getItem('bibliotecaUser') || 'null'),
  books: [], authors: [], categories: [], section: 'overview', dialog: null, pendingDelete: null
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const escapeHtml = (value = '') => String(value).replace(/[&<>'"]/g, char => ({ '&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;' }[char]));

async function api(path, options = {}) {
  const headers = { ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const response = await fetch(`/api${path}`, { ...options, headers });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && path !== '/auth/login') logout();
    const details = data.details?.map(item => item.message).join(' ') || '';
    throw new Error(`${data.error || 'La operación no se ha podido completar.'} ${details}`.trim());
  }
  return data;
}

function toast(message, type = 'success') {
  const element = $('#toast'); element.textContent = message; element.className = `toast show ${type}`;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => element.className = 'toast', 3400);
}

function showAuthenticated() {
  $('#loginView').classList.toggle('hidden', Boolean(state.token));
  $('#dashboardView').classList.toggle('hidden', !state.token);
  if (state.user) { $('#currentUser').textContent = state.user.username; $('#userInitial').textContent = state.user.username[0].toUpperCase(); }
}

async function login(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const username = form.get('username').trim(); const password = form.get('password');
  if (username.length < 3 || password.length < 8) { $('#loginError').textContent = 'Revisa el usuario y la contraseña.'; return; }
  try {
    const result = await api('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
    state.token = result.token; state.user = result.user;
    sessionStorage.setItem('bibliotecaToken', result.token); sessionStorage.setItem('bibliotecaUser', JSON.stringify(result.user));
    $('#loginError').textContent = ''; showAuthenticated(); await loadAll(); toast('Sesión iniciada correctamente.');
  } catch (error) { $('#loginError').textContent = error.message; }
}

function logout() {
  state.token = null; state.user = null; sessionStorage.removeItem('bibliotecaToken'); sessionStorage.removeItem('bibliotecaUser'); showAuthenticated();
}

async function loadAll() {
  try {
    [state.books, state.authors, state.categories] = await Promise.all([api('/books'), api('/authors'), api('/categories')]);
    renderAll();
  } catch (error) { toast(error.message, 'error'); }
}

function renderAll() {
  $('#bookCount').textContent = state.books.length; $('#authorCount').textContent = state.authors.length; $('#categoryCount').textContent = state.categories.length;
  renderRecent(); renderBooks(); renderAuthors(); renderCategories(); renderFilters();
}

function cover(book, className = 'book-cover') {
  return `<div class="${className}">${book.cover_image ? `<img src="${escapeHtml(book.cover_image)}" alt="Portada de ${escapeHtml(book.title)}">` : escapeHtml(book.title.slice(0,2).toUpperCase())}</div>`;
}

function renderRecent() {
  const items = [...state.books].sort((a,b) => b.id-a.id).slice(0,3);
  $('#recentBooks').innerHTML = items.map(book => `<article class="mini-book">${cover(book,'mini-cover')}<div><h3>${escapeHtml(book.title)}</h3><p>${escapeHtml(book.author_name)}</p><p>${book.publication_year}</p></div></article>`).join('') || empty('No hay libros todavía.');
}

function filteredBooks() {
  const search = $('#globalSearch').value.toLowerCase().trim(); const author = $('#bookAuthorFilter').value; const category = $('#bookCategoryFilter').value;
  return state.books.filter(book => (!search || `${book.title} ${book.author_name} ${book.isbn}`.toLowerCase().includes(search)) && (!author || String(book.author_id)===author) && (!category || String(book.category_id)===category));
}

function renderBooks() {
  const books = filteredBooks();
  $('#booksGrid').innerHTML = books.map(book => `<article class="book-card">${cover(book)}<div class="book-body"><div class="book-meta"><span>${escapeHtml(book.category_name)}</span><span>${book.publication_year}</span></div><h3>${escapeHtml(book.title)}</h3><p>${escapeHtml(book.author_name)}</p><div class="card-actions"><button class="small-button edit" data-entity="book" data-id="${book.id}">Editar</button><button class="small-button delete" data-entity="book" data-id="${book.id}">Eliminar</button></div></div></article>`).join('') || empty('No se encontraron libros.');
}

function renderAuthors() {
  $('#authorsTable').innerHTML = state.authors.map(author => `<tr><td><div class="table-person"><span class="avatar">${escapeHtml(author.name[0])}</span><strong>${escapeHtml(author.name)}</strong></div></td><td>${escapeHtml(author.nationality)}</td><td>${author.birth_year || '—'}</td><td>${author.book_count}</td><td><div class="card-actions"><button class="small-button edit" data-entity="author" data-id="${author.id}">Editar</button><button class="small-button delete" data-entity="author" data-id="${author.id}">Eliminar</button></div></td></tr>`).join('') || `<tr><td colspan="5">${empty('No hay autores registrados.')}</td></tr>`;
}

function renderCategories() {
  $('#categoriesGrid').innerHTML = state.categories.map(category => `<article class="category-card"><div class="category-top"><h3>${escapeHtml(category.name)}</h3><span class="count-badge">${category.book_count} libros</span></div><p>${escapeHtml(category.description || 'Sin descripción.')}</p><div class="card-actions"><button class="small-button edit" data-entity="category" data-id="${category.id}">Editar</button><button class="small-button delete" data-entity="category" data-id="${category.id}">Eliminar</button></div></article>`).join('') || empty('No hay categorías registradas.');
}

function renderFilters() {
  const currentAuthor = $('#bookAuthorFilter').value; const currentCategory = $('#bookCategoryFilter').value;
  $('#bookAuthorFilter').innerHTML = '<option value="">Todos los autores</option>' + state.authors.map(item => `<option value="${item.id}">${escapeHtml(item.name)}</option>`).join('');
  $('#bookCategoryFilter').innerHTML = '<option value="">Todas las categorías</option>' + state.categories.map(item => `<option value="${item.id}">${escapeHtml(item.name)}</option>`).join('');
  $('#bookAuthorFilter').value = currentAuthor; $('#bookCategoryFilter').value = currentCategory;
}

function empty(message) { return `<div class="empty-state"><strong>${escapeHtml(message)}</strong><p>Utiliza el botón de creación para añadir contenido.</p></div>`; }

function navigate(section) {
  state.section = section; const titles = { overview:'Resumen', books:'Libros', authors:'Autores', categories:'Categorías' };
  $$('.page-section').forEach(item => item.classList.add('hidden')); $(`#${section}Section`).classList.remove('hidden');
  $$('.nav-item').forEach(item => item.classList.toggle('active', item.dataset.section === section)); $('#sectionTitle').textContent = titles[section];
  $('#mainAddButton').classList.toggle('hidden', section === 'overview');
  $('#mainAddButton').textContent = section === 'books' ? '+ Nuevo libro' : section === 'authors' ? '+ Nuevo autor' : '+ Nueva categoría';
  $('#globalSearch').closest('label').classList.toggle('hidden', section !== 'books');
}

function inputField(name, label, value = '', options = {}) {
  const attributes = [
    `name="${name}"`,
    options.type ? `type="${options.type}"` : '',
    options.required === false ? '' : 'required',
    options.min !== undefined ? `min="${options.min}"` : '',
    options.max !== undefined ? `max="${options.max}"` : '',
    options.accept ? `accept="${options.accept}"` : ''
  ].filter(Boolean).join(' ');
  const className = options.full ? 'full' : '';
  if (options.tag === 'textarea') {
    return `<label class="${className}">${label}<textarea ${attributes}>${escapeHtml(value)}</textarea></label>`;
  }
  return `<label class="${className}">${label}<input ${attributes} value="${escapeHtml(value)}"></label>`;
}
function selectField(name,label,items,value,full=false){return `<label class="${full?'full':''}">${label}<select name="${name}" required><option value="">Seleccionar...</option>${items.map(item=>`<option value="${item.id}" ${String(item.id)===String(value)?'selected':''}>${escapeHtml(item.name)}</option>`).join('')}</select></label>`}

function openForm(entity, id = null) {
  const collection = entity === 'book' ? state.books : entity === 'author' ? state.authors : state.categories;
  const item = id ? collection.find(entry => entry.id === Number(id)) : {};
  state.dialog = { entity, id: id ? Number(id) : null };
  const names = { book:'libro', author:'autor', category:'categoría' }; $('#dialogEyebrow').textContent = id ? 'Editar registro' : 'Nuevo registro'; $('#dialogTitle').textContent = `${id?'Editar':'Añadir'} ${names[entity]}`;
  if (entity === 'book') $('#formFields').innerHTML = inputField('title','Título',item.title||'',{full:true}) + inputField('isbn','ISBN',item.isbn||'',{}) + inputField('publication_year','Año',item.publication_year||'',{type:'number',min:1000,max:new Date().getFullYear()+1}) + selectField('author_id','Autor',state.authors,item.author_id) + selectField('category_id','Categoría',state.categories,item.category_id) + inputField('description','Descripción',item.description||'',{tag:'textarea',required:false,full:true}) + inputField('cover','Portada', '', {type:'file',required:false,accept:'image/png,image/jpeg,image/webp',full:true});
  if (entity === 'author') $('#formFields').innerHTML = inputField('name','Nombre completo',item.name||'',{full:true}) + inputField('nationality','Nacionalidad',item.nationality||'',{}) + inputField('birth_year','Año de nacimiento',item.birth_year||'',{type:'number',min:500,max:new Date().getFullYear(),required:false}) + inputField('biography','Biografía',item.biography||'',{tag:'textarea',required:false,full:true});
  if (entity === 'category') $('#formFields').innerHTML = inputField('name','Nombre',item.name||'',{full:true}) + inputField('description','Descripción',item.description||'',{tag:'textarea',required:false,full:true});
  $('#entityError').textContent = ''; $('#entityDialog').showModal();
}

async function saveEntity(event) {
  event.preventDefault(); const { entity, id } = state.dialog; const form = new FormData(event.currentTarget);
  if (!event.currentTarget.checkValidity()) { event.currentTarget.reportValidity(); return; }
  try {
    const endpoint = entity === 'book' ? '/books' : entity === 'author' ? '/authors' : '/categories';
    const payload = Object.fromEntries([...form.entries()].filter(([key]) => key !== 'cover'));
    const saved = await api(`${endpoint}${id?`/${id}`:''}`, { method:id?'PUT':'POST', body:JSON.stringify(payload) });
    const coverFile = form.get('cover');
    if (entity === 'book' && coverFile?.size) { const image = new FormData(); image.append('cover',coverFile); await api(`/books/${saved.id}/cover`,{method:'POST',body:image}); }
    $('#entityDialog').close(); await loadAll(); toast(`${entity === 'book'?'Libro':entity === 'author'?'Autor':'Categoría'} guardado correctamente.`);
  } catch (error) { $('#entityError').textContent = error.message; }
}

function requestDelete(entity,id){const collection=entity==='book'?state.books:entity==='author'?state.authors:state.categories;const item=collection.find(x=>x.id===Number(id));state.pendingDelete={entity,id:Number(id)};$('#confirmMessage').textContent=`¿Deseas eliminar “${item.title||item.name}”? Esta acción no se puede deshacer.`;$('#confirmDialog').showModal()}
async function confirmDelete(){const {entity,id}=state.pendingDelete;const endpoint=entity==='book'?'/books':entity==='author'?'/authors':'/categories';try{await api(`${endpoint}/${id}`,{method:'DELETE'});$('#confirmDialog').close();await loadAll();toast('Registro eliminado correctamente.')}catch(error){$('#confirmDialog').close();toast(error.message,'error')}}

document.addEventListener('click', event => {
  const nav = event.target.closest('[data-section]'); if (nav) navigate(nav.dataset.section);
  const edit = event.target.closest('.edit'); if (edit) openForm(edit.dataset.entity,edit.dataset.id);
  const del = event.target.closest('.delete'); if (del) requestDelete(del.dataset.entity,del.dataset.id);
  const add = event.target.closest('.section-add'); if (add) openForm(add.dataset.entity);
});
$('#loginForm').addEventListener('submit',login); $('#logoutButton').addEventListener('click',logout);
$('#navigation').addEventListener('click',event=>{const item=event.target.closest('.nav-item');if(item)navigate(item.dataset.section)});
$('#mainAddButton').addEventListener('click',()=>openForm(state.section==='authors'?'author':state.section==='categories'?'category':'book'));
$('#globalSearch').addEventListener('input',renderBooks); $('#bookAuthorFilter').addEventListener('change',renderBooks); $('#bookCategoryFilter').addEventListener('change',renderBooks);
$('#entityForm').addEventListener('submit',saveEntity); $('#closeDialog').addEventListener('click',()=>$('#entityDialog').close()); $('#cancelDialog').addEventListener('click',()=>$('#entityDialog').close());
$('#cancelDelete').addEventListener('click',()=>$('#confirmDialog').close()); $('#confirmDelete').addEventListener('click',confirmDelete);

showAuthenticated(); navigate('overview'); if (state.token) loadAll();
