'use strict';
(()=>{const $=id=>document.getElementById(id), notice=t=>$('notice').textContent=t;
if(!window.supabase||!window.AZURI_CONFIG){notice('Account service is unavailable. Please try again later.');return;}
const db=window.supabase.createClient(AZURI_CONFIG.supabaseUrl,AZURI_CONFIG.anonKey,{auth:{storageKey:'azuri-customer-auth',flowType:'pkce'}});
const redirect=location.origin+location.pathname;
let mode='login',busy=false,recovering=false;
function setMode(m){mode=m;$('guest').hidden=false;$('account').hidden=true;$('nameWrap').hidden=m!=='signup';$('name').required=m==='signup';$('emailWrap').hidden=m==='update';$('email').required=m!=='update';$('passwordWrap').hidden=m==='reset';$('password').required=m!=='reset';$('password').minLength=m==='signup'||m==='update'?10:0;$('password').autocomplete=m==='login'?'current-password':'new-password';$('password').value='';$('tabs').hidden=m==='update';$('forgot').hidden=m!=='login';$('privacyNote').hidden=m!=='signup';$('loginTab').setAttribute('aria-pressed',String(m==='login'));$('signupTab').setAttribute('aria-pressed',String(m==='signup'));$('formTitle').textContent=({login:'Welcome back.',signup:'Create your account.',reset:'Reset your password.',update:'Choose a new password.'})[m];$('submit').textContent=({login:'Sign in',signup:'Create account',reset:'Send reset link',update:'Update password'})[m];$('forgot').textContent='Forgot your password?';}
let orderGeneration = 0;
let ordersUserId;
const orderDate = new Intl.DateTimeFormat('en-TT', { dateStyle: 'medium', timeZone: 'America/Port_of_Spain' });
const orderCurrency = new Intl.NumberFormat('en-TT', { style: 'currency', currency: 'TTD', currencyDisplay: 'code' });

function orderElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

const deliveryIcons = new Map([
  ['Order received', 'M7 3h10v18l-2.5-2L12 21l-2.5-2L7 21V3Zm3 5h4m-4 4h4'],
  ['Preparing', 'M4 7l8-4 8 4v10l-8 4-8-4V7Zm0 0 8 4 8-4m-8 4v10M8 5l8 4'],
  ['Out for delivery', 'M2 6h12v11H2Zm12 4h4l4 4v3h-8m4-7v4h4M8 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm12 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z'],
  ['Delivered', 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-13 0 3 3 5-6'],
]);
const deliveryStages = [...deliveryIcons.keys()];

function deliveryIcon(stage) {
  const ns = 'http://www.w3.org/2000/svg';
  const icon = document.createElementNS(ns, 'svg');
  icon.setAttribute('class', 'delivery-stage-icon');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('focusable', 'false');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', deliveryIcons.get(stage));
  icon.append(path);
  return icon;
}

function renderDeliveryProgress(order) {
  const current = Math.max(0, deliveryStages.indexOf(order.delivery_status));
  const progress = orderElement('section', 'delivery-progress');
  const heading = orderElement('h4', 'delivery-heading', 'Delivery progress');
  const steps = orderElement('ol', 'delivery-steps');
  for (const [index, stage] of deliveryStages.entries()) {
    const step = orderElement('li', 'delivery-step');
    step.append(deliveryIcon(stage), orderElement('span', 'delivery-stage-label', stage));
    if (index <= current) step.dataset.reached = 'true';
    if (index === current) step.setAttribute('aria-current', 'step');
    steps.append(step);
  }
  progress.append(heading, steps);
  return progress;
}

function renderOrder(order) {
  const card = orderElement('article', 'order-entry');
  const header = orderElement('header', 'order-header');
  const reference = orderElement('div', 'order-reference');
  const date = new Date(order.created_at);
  reference.append(orderElement('h3', 'order-id', 'Order #' + order.id));
  if (order.created_at && !Number.isNaN(date.getTime())) {
    const dateLabel = orderElement('time', 'order-date', orderDate.format(date));
    dateLabel.dateTime = date.toISOString();
    reference.append(dateLabel);
  }

  const status = String(order.status || '').trim().toLowerCase();
  const statusLabel = { paid: 'Paid', pending: 'Payment pending', cancelled: 'Cancelled', canceled: 'Cancelled' };
  const badge = orderElement('span', 'order-status', Object.hasOwn(statusLabel, status) ? statusLabel[status] : (order.status || 'Status unavailable'));
  if (Object.hasOwn(statusLabel, status)) badge.dataset.status = status;
  header.append(reference, badge);
  card.append(header);
  if (status !== 'cancelled' && status !== 'canceled') card.append(renderDeliveryProgress(order));

  if (Array.isArray(order.items) && order.items.length) {
    const items = orderElement('ul', 'order-items');
    for (const item of order.items) {
      const row = orderElement('li', 'order-item');
      const description = orderElement('div', 'order-item-description');
      description.append(orderElement('strong', 'order-product', item.product_name || 'Élan'));
      const variant = [item.color, item.size && 'Size ' + item.size].filter(Boolean).join(' · ');
      if (variant) description.append(orderElement('span', 'order-variant', variant));
      row.append(description);
      if (item.qty != null) row.append(orderElement('span', 'order-quantity', 'Qty ' + item.qty));
      items.append(row);
    }
    card.append(items);
  }

  const total = orderElement('div', 'order-total');
  total.append(orderElement('span', '', 'Order total'), orderElement('strong', '', orderCurrency.format(Number(order.total))));
  card.append(total);
  return card;
}

async function loadOrders(userId) {
  const generation = ++orderGeneration;
  const list = $('ordersList');
  const status = $('ordersStatus');
  const empty = $('ordersEmpty');
  const collection = $('ordersCollection');
  empty.hidden = true;
  collection.hidden = false;
  list.replaceChildren();
  status.textContent = 'Loading orders…';
  try {
    const { data, error } = await db.from('orders')
      .select('id,items,total,status,created_at,delivery_status')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (generation !== orderGeneration) return;
    if (error) throw error;
    if (!data.length) {
      status.textContent = '';
      collection.hidden = true;
      empty.hidden = false;
      return;
    }
    list.replaceChildren(...data.map(renderOrder));
    status.textContent = '';
  } catch {
    if (generation === orderGeneration) status.textContent = 'Unable to load orders. Close and reopen My Orders to try again.';
  }
}

function setOrdersUser(userId) {
  if (ordersUserId === userId) return;
  ordersUserId = userId;
  ++orderGeneration;
  $('ordersPanel').open = false;
  $('ordersList').replaceChildren();
  $('ordersStatus').textContent = '';
  $('ordersEmpty').hidden = true;
  $('ordersCollection').hidden = false;
}

$('ordersPanel').addEventListener('toggle', () => {
  if ($('ordersPanel').open && ordersUserId) loadOrders(ordersUserId);
  else ++orderGeneration;
});

let notificationUserId;
let savingNotifications = false;

function renderNotifications(user) {
  if (notificationUserId !== user?.id) {
    $('dropNotice').hidden = true;
    notificationUserId = user?.id;
  }
  const preference = user?.user_metadata?.drop_email_preference;
  $('notificationTitle').textContent = preference === undefined
    ? 'Get first access to Azuri drops'
    : 'Email preferences';
  $('dropOptIn').hidden = preference === true;
  $('dropOptOut').hidden = preference === false;
  $('dropOptOut').textContent = preference === true ? 'Turn off drop emails' : 'Maybe later';
}

async function saveDropPreference(enabled) {
  if (savingNotifications || !notificationUserId) return;
  const userId = notificationUserId;
  savingNotifications = true;
  $('dropOptIn').disabled = true;
  $('dropOptOut').disabled = true;
  try {
    const { data, error } = await db.auth.updateUser({ data: { drop_email_preference: enabled } });
    if (error) throw error;
    if (notificationUserId !== userId || data.user?.id !== userId) return;
    renderNotifications(data.user);
    $('dropNotice').textContent = enabled ? 'Drop emails are on.' : 'Drop emails are off.';
    $('dropNotice').hidden = false;
  } catch {
    if (notificationUserId === userId) {
      $('dropNotice').textContent = 'Unable to save your preference. Please try again.';
      $('dropNotice').hidden = false;
    }
  } finally {
    savingNotifications = false;
    $('dropOptIn').disabled = false;
    $('dropOptOut').disabled = false;
  }
}

$('dropOptIn').onclick = () => saveDropPreference(true);
$('dropOptOut').onclick = () => saveDropPreference(false);

function render(user){setOrdersUser(recovering ? null : user?.id);renderNotifications(recovering ? null : user);if(recovering){setMode('update');return;}if(!user){setMode('login');return;}$('guest').hidden=true;$('account').hidden=false;const n=typeof user.user_metadata?.first_name==='string'?user.user_metadata.first_name:'';$('welcome').textContent=n?'Welcome, '+n+'.':'Welcome to My Azuri.';$('accountEmail').textContent=user.email||'';$('profileName').value=n;}
$('loginTab').onclick=()=>{setMode('login');notice('');};$('signupTab').onclick=()=>{setMode('signup');notice('');};$('forgot').onclick=()=>{setMode('reset');notice('');};
$('authForm').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$('submit').disabled=true;notice('Please wait…');try{const email=$('email').value.trim(),password=$('password').value;let result;if(mode==='login'){result=await db.auth.signInWithPassword({email,password});if(result.error)throw result.error;render(result.data.user);notice('');}else if(mode==='signup'){result=await db.auth.signUp({email,password,options:{emailRedirectTo:redirect,data:{first_name:$('name').value.trim()}}});if(result.error)throw result.error;if(result.data.session){render(result.data.user);notice('');}else{setMode('login');notice('Confirm your email before signing in. Check your inbox and spam folder.');}}else if(mode==='reset'){result=await db.auth.resetPasswordForEmail(email,{redirectTo:redirect});if(result.error)throw result.error;notice('If an account exists for this email, a password reset link will be sent.');}else{result=await db.auth.updateUser({password});if(result.error)throw result.error;recovering=false;render(result.data.user);notice('Your password has been updated.');}}catch(err){notice(err.code==='email_not_confirmed'?'Your email is not confirmed yet. Open the verification email first.':mode==='login'?'Unable to sign in. Check your email and password.':'Unable to complete your request. Please try again or contact Client Care.');}finally{busy=false;$('submit').disabled=false;}};
$('profile').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;try{const {data,error}=await db.auth.updateUser({data:{first_name:$('profileName').value.trim()}});if(error)throw error;render(data.user);notice('Your details have been saved.');}catch{notice('Unable to save your details.');}finally{b.disabled=false;}};
$('logout').onclick=async()=>{const {error}=await db.auth.signOut({scope:'local'});if(error){notice('Unable to sign out. Try again.');return;}render(null);notice('You have signed out.');};
db.auth.onAuthStateChange((event,session)=>{if(event==='PASSWORD_RECOVERY')recovering=true;if(event==='SIGNED_OUT')recovering=false;render(session?.user||null);if(event==='INITIAL_SESSION')notice('');});
})();