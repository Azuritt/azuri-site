'use strict';
(() => {
 'use strict';
 if(!document.getElementById('addBag'))return;
 const panel=document.createElement('section');
 if(typeof panel.showPopover==='function')panel.setAttribute('popover','manual');
 panel.className='azuri-bag-notice';panel.hidden=true;
 panel.setAttribute('aria-label','Added to your bag');
 panel.innerHTML='<div class="bag-notice-content"><img class="bag-notice-image" alt="" width="58" height="74"><div class="bag-notice-copy" role="status" aria-live="polite" aria-atomic="true"><p class="bag-notice-label">Added to your bag</p><p class="bag-notice-name"></p><p class="bag-notice-details"></p></div><button class="bag-notice-close" type="button" aria-label="Dismiss added-to-bag notification"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="m5 5 14 14M5 19 19 5"/></svg></button></div><div class="bag-notice-actions"><button type="button">View Bag</button><a href="checkout.html">Checkout</a></div>';
 document.body.append(panel);
 const image=panel.querySelector('.bag-notice-image');
 const name=panel.querySelector('.bag-notice-name');
 const details=panel.querySelector('.bag-notice-details');
 let timer;
 const hide=()=>{clearTimeout(timer);if(typeof panel.hidePopover==='function'&&panel.matches(':popover-open'))panel.hidePopover();panel.hidden=true;};
 const schedule=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(!panel.matches(':hover')&&!panel.contains(document.activeElement))hide();},10000);};
 panel.querySelector('.bag-notice-close').addEventListener('click',()=>{const focused=panel.contains(document.activeElement);hide();if(focused)document.getElementById('addBag').focus();});
 panel.querySelector('.bag-notice-actions button').addEventListener('click',()=>{hide();document.getElementById('bag').click();});
 panel.addEventListener('mouseenter',()=>clearTimeout(timer));
 panel.addEventListener('mouseleave',schedule);
 panel.addEventListener('focusin',()=>clearTimeout(timer));
 panel.addEventListener('focusout',schedule);
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!panel.hidden&&!document.querySelector('dialog[open]')){const focused=panel.contains(document.activeElement);hide();if(focused)document.getElementById('addBag').focus();}});
 window.azuriBagNotice={hide,show(product,size){
  clearTimeout(timer);
  image.src=product.image;image.alt=(product.product_name||'Élan')+' in '+product.color;
  name.textContent=(product.product_name||'Élan')+' · '+product.color;
  details.textContent='TT$'+Number(product.price).toLocaleString('en-TT',{minimumFractionDigits:2,maximumFractionDigits:2})+' · Size '+size;
  panel.hidden=false;if(typeof panel.showPopover==='function'&&!panel.matches(':popover-open'))panel.showPopover();schedule();
 }};
})();

const sizes=['S','M','L','XL'];
const displayProductName=name=>/^(?:élan|elan)\s+i$/i.test(String(name||'').trim())?'Élan':String(name||'Élan');
let products=[{id:'ivory',color:'Ivory',price:500,image:'assets/elan-ivory.png',stock:{}},{id:'navy',color:'Navy',price:500,image:'assets/elan-navy.png',stock:{}},{id:'black',color:'Black',price:500,image:'assets/elan-black-correct.png',stock:{}}];
const config=window.AZURI_CONFIG||{};
const connected=Boolean(config.supabaseUrl&&config.anonKey);
const $=id=>document.getElementById(id);
const money=n=>'TT$'+Number(n).toLocaleString('en-TT',{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let cart=[];try{cart=JSON.parse(localStorage.getItem('azuriBagV2'))||[];if(!Array.isArray(cart))cart=[];cart=cart.filter(i=>products.some(p=>p.id===i.id)&&sizes.includes(i.size)&&Number.isInteger(i.qty)&&i.qty>0&&i.qty<=60);}catch{}
let token='';
try{token=sessionStorage.getItem('azuriAdminToken')||'';}catch{}
async function adminDeadline(work,message){
 let timer;
 try{
  return await Promise.race([work,new Promise((_,reject)=>{
   timer=setTimeout(()=>reject(Error(message)),12000);
  })]);
 }finally{clearTimeout(timer);}
}
async function readApiResponse(response){
 const result=await response.json().catch(()=>null);
 if(!response.ok)throw Error(result?.message||result?.msg||result?.error_description||'Unable to complete request. Please try again.');
 return result;
}
async function api(path,options={},admin=false){
 if(!connected)throw Error('The order service is not connected yet. Please contact Azuri.');
 const response=await fetch(config.supabaseUrl.replace(/\/$/,'')+path,{
  ...options,
  headers:{apikey:config.anonKey,...(admin?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json',...options.headers}
 });
 return readApiResponse(response);
}
function notify(s){$('toast').textContent=s;$('toast').style.display='block';setTimeout(()=>$('toast').style.display='none',3500);}
function saveBag(){localStorage.setItem('azuriBagV2',JSON.stringify(cart));renderBag();}
function subtotal(){return cart.reduce((n,i)=>n+products.find(p=>p.id===i.id).price*i.qty,0);}
function itemMarkup(i,controls=false){const p=products.find(p=>p.id===i.id);if(!controls)return `<div class="bag-item"><img src="${esc(p.image)}" alt="Élan ${esc(p.color)}"><div><h3>Élan · ${esc(p.color)}</h3><p>Size ${esc(i.size)} · ${money(p.price)}</p><p>Quantity ${i.qty} · ${money(p.price*i.qty)}</p></div></div>`;return `<article class="bag-item"><img src="${esc(p.image)}" alt="Élan ${esc(p.color)}"><div class="bag-item-copy"><h3>Élan slim fit polo– ${esc(p.color)}</h3><p class="bag-size">Size ${esc(i.size)}</p><div class="bag-item-line"><span>${money(p.price*i.qty)}</span><div class="bag-quantity"><button data-change="-1" data-id="${i.id}" data-size="${i.size}" aria-label="Decrease quantity of ${esc(p.color)} size ${i.size}">−</button><span aria-live="polite">${i.qty}</span><button data-change="1" data-id="${i.id}" data-size="${i.size}" aria-label="Increase quantity of ${esc(p.color)} size ${i.size}">+</button></div></div><button class="bag-remove" data-remove="${i.id}" data-size="${i.size}">Remove</button></div></article>`;}

let deliveryLocations=[],checkoutSubmitting=false,checkoutStockReady=false;
const normalizeDeliveryTown=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').replace(/\bsaint\b/g,'st').replace(/\bmount\b/g,'mt').trim();
function selectedDelivery(){
 const city=normalizeDeliveryTown($('deliveryCity')?.value),matches=new Map();
 if(!city)return;
 for(const place of deliveryLocations){
  if([place.town,...place.aliases].some(name=>(' '+city+' ').includes(' '+normalizeDeliveryTown(name)+' ')))
   matches.set(place.area_id,{id:place.area_id,label:place.label,fee:place.fee});
 }
 return matches.size===1?[...matches.values()][0]:undefined;
}
function renderDeliveryTotals(){
 if(!$('deliveryTotal')||!$('deliveryCity'))return;
 const option=selectedDelivery(),amount=subtotal(),city=$('deliveryCity').value.trim();
 $('summarySubtotal').textContent=money(amount);
 $('deliveryTotal').textContent=option?money(option.fee):'Enter town / city';
 $('summaryTotal').textContent=option?money(amount+Number(option.fee)):'—';
 $('deliverySelection').textContent=option?'Delivery to '+city+': '+money(option.fee)+'.':city&&deliveryLocations.length?'We couldn’t recognise this town. Choose a town suggestion, or contact Azuri for help.':'Delivery is calculated automatically from your town or city.';
 $('placeOrder').disabled=!connected||!cart.length||!option||!checkoutStockReady||checkoutSubmitting;
}
async function loadDeliveryLocations(){
 if(!$('deliveryCity')||!connected)return;
 try{
  const locations=await api('/rest/v1/rpc/delivery_locations');
  if(!Array.isArray(locations)||!locations.length||locations.some(o=>!o.town||!o.area_id||!Array.isArray(o.aliases)||!Number.isFinite(Number(o.fee))||Number(o.fee)<0))throw Error('Invalid delivery locations');
  deliveryLocations=locations;
  $('deliveryTowns').innerHTML=locations.map(o=>'<option value="'+esc(o.town)+'"></option>').join('');
  renderDeliveryTotals();
 }catch(error){$('checkoutStatus').textContent='Delivery fees could not be loaded. Please refresh checkout or contact Azuri.';renderDeliveryTotals();}
}

function renderBag(){$('count').textContent=cart.reduce((s,i)=>s+i.qty,0);$('bagItems').innerHTML=cart.length?cart.map(i=>itemMarkup(i,true)).join(''):'<p>Your bag is empty.</p>';$('bagTotal').textContent=money(subtotal());$('checkoutLink').hidden=!cart.length;if($('summaryItems')){$('summaryItems').innerHTML=cart.length?cart.map(i=>itemMarkup(i)).join(''):'<p>Your bag is empty. <a href="index.html#collection">Explore Élan</a>.</p>';$('summaryTotal').textContent=money(subtotal());renderDeliveryTotals();}}
const bagDialog=$('bagDialog');function openBag(){window.azuriBagNotice?.hide();bagDialog.showModal();document.body.classList.add('bag-open');}function closeBag(){bagDialog.close();}bagDialog.addEventListener('close',()=>document.body.classList.remove('bag-open'));bagDialog.addEventListener('click',e=>{if(e.target===bagDialog){const r=bagDialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeBag();}});$('bag').onclick=openBag;$('closeBag').onclick=closeBag;
$('bagItems').onclick=e=>{const b=e.target.closest('button');if(!b)return;const id=b.dataset.id||b.dataset.remove,i=cart.find(x=>x.id===id&&x.size===b.dataset.size);if(!i)return;if(b.dataset.remove)i.qty=0;else {const qty=i.qty+Number(b.dataset.change),p=products.find(p=>p.id===id);if(qty>60||(connected&&qty>(p.stock[i.size]||0))){notify('That quantity is not available.');return;}i.qty=qty;}cart=cart.filter(x=>x.qty>0);saveBag();};
let selectedSize='S',productId=new URLSearchParams(location.search).get('product')||'ivory';if(!products.some(p=>p.id===productId))productId='ivory';
function renderProduct(){if(!$('productImage'))return;const p=products.find(x=>x.id===productId);$('productImage').src=p.image;$('productImage').alt='Élan in '+p.color;if($('productColor'))$('productColor').textContent=p.color;if($('productTitle'))$('productTitle').textContent='Élan Rib Knit Polo · '+p.color;$('productPrice').textContent=money(p.price);document.title='Élan · '+p.color+' — Azuri';$('colors').innerHTML=products.map(x=>`<button type="button" data-color="${x.id}" class="${x.id===productId?'selected':''}" aria-pressed="${x.id===productId}">${esc(x.color)}</button>`).join('');$('sizes').innerHTML=sizes.map(s=>`<button type="button" data-size="${s}" class="${s===selectedSize?'selected':''}" aria-pressed="${s===selectedSize}" ${connected&&!(p.stock[s]>0)?'disabled':''}>${s}</button>`).join('');$('addBag').disabled=connected&&!(p.stock[selectedSize]>0);$('stockNote').textContent=connected?(p.stock[selectedSize]>0?'Available in your selected size.':'This size is currently unavailable.'):'Stock availability will be confirmed when ordering opens.';}
if($('colors')){$('colors').onclick=e=>{const b=e.target.closest('[data-color]');if(b){productId=b.dataset.color;history.replaceState(null,'','?product='+productId);renderProduct();}};$('sizes').onclick=e=>{const b=e.target.closest('[data-size]');if(b){selectedSize=b.dataset.size;renderProduct();}};$('addBag').onclick=()=>{const p=products.find(x=>x.id===productId),old=cart.find(x=>x.id===productId&&x.size===selectedSize),qty=(old?.qty||0)+1;if(qty>60||(connected&&qty>(p.stock[selectedSize]||0)))return notify('That quantity is not available.');if(old)old.qty++;else cart.push({id:productId,size:selectedSize,qty:1});saveBag();if(window.azuriBagNotice)window.azuriBagNotice.show(p,selectedSize);else notify('Added to your bag. Select Bag to view your items.');};}
function renderProducts(){if($('products'))$('products').innerHTML=products.map(p=>`<a class="product-card" href="product.html?product=${p.id}"><img src="${esc(p.image)}" alt="Élan in ${esc(p.color)}"><div class="product-meta"><div><h3>Élan</h3><p>${esc(p.color)} · Slim fit polo</p></div><span>${money(p.price)}</span></div></a>`).join('');renderProduct();renderBag();}
const orderRequestId=$('orderForm')?crypto.randomUUID():null;
function showOrderConfirmation(id,email){
  const style=document.createElement('style');
  style.textContent=`.order-received-dialog{width:min(560px,calc(100vw - 32px));padding:48px 36px;text-align:center;background:#fbf8f2;color:#472c1e;border:1px solid #d9cbbb;box-shadow:0 24px 90px #241a1533}.order-received-dialog::backdrop{background:#241a15aa;backdrop-filter:blur(5px)}.order-received-dialog .confirmation-brand{width:105px;height:55px;object-fit:contain;margin-bottom:20px}.confirmation-mark{display:block;width:48px;height:48px;line-height:48px;border:1px solid #b7a38c;border-radius:50%;margin:0 auto 24px;font-size:23px}.order-received-dialog h2{font-family:Georgia,serif;font-size:clamp(32px,6vw,44px);margin:16px 0 20px}.order-received-dialog p{font-size:13px;line-height:1.8;color:#766b62}.order-received-dialog .eyebrow{font-size:10px;letter-spacing:.2em}.confirmation-reference{padding:18px 0;margin:24px 0;border-top:1px solid #ded5c8;border-bottom:1px solid #ded5c8}.confirmation-reference span{display:block;font-size:10px;letter-spacing:.12em;text-transform:uppercase;margin-bottom:8px}.confirmation-reference strong{font-size:12px;overflow-wrap:anywhere;font-weight:400}.order-received-dialog .button{display:block;width:100%;margin-top:28px;font:11px Inter,Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase}.confirmation-email{overflow-wrap:anywhere}@media(max-width:400px){.order-received-dialog{padding:32px 22px}}`;
  document.head.append(style);
  const dialog=document.createElement('dialog');
  dialog.className='order-received-dialog';
  dialog.setAttribute('aria-labelledby','confirmationTitle');
  dialog.setAttribute('aria-describedby','confirmationMessage');
  dialog.innerHTML=`<img class="confirmation-brand" src="assets/azuri-logo.png" alt="Azuri"><span class="confirmation-mark" aria-hidden="true">✓</span><p class="eyebrow">THANK YOU FOR CHOOSING AZURI</p><h2 id="confirmationTitle">Your order has<br>been received.</h2><p id="confirmationMessage">Check your email for confirmation.</p><p class="confirmation-email">${esc(email)}</p><div class="confirmation-reference"><span>Order reference</span><strong>${esc(id)}</strong></div><p>No payment has been taken. Azuri will contact you to confirm payment and delivery.</p><a autofocus class="button" href="index.html#collection">Continue shopping →</a>`;
  document.body.append(dialog);
  const previousOverflow=document.body.style.overflow;
  document.body.style.overflow='hidden';
  dialog.addEventListener('close',()=>{document.body.style.overflow=previousOverflow;},{once:true});
  dialog.showModal();
}
if($('orderForm')){
 $('placeOrder').disabled=true;
 if(!connected)$('checkoutStatus').textContent='Online ordering is not open yet. Please contact Azuri to enquire.';
  for(const event of ['input','change'])$('deliveryCity')?.addEventListener(event,()=>{ $('checkoutStatus').textContent='';renderDeliveryTotals(); });
 loadDeliveryLocations();
 $('orderForm').onsubmit=async e=>{
  e.preventDefault();if(checkoutSubmitting||!cart.length)return;
  if(!selectedDelivery()||!checkoutStockReady){$('checkoutStatus').textContent='Please enter a recognised delivery town or city and wait for checkout to finish loading.';return;}
  checkoutSubmitting=true;renderDeliveryTotals();$('checkoutStatus').textContent='';
  const customer=Object.fromEntries(new FormData(e.target));
  const submitted={subtotal:subtotal(),delivery_fee:Number(selectedDelivery().fee),total:subtotal()+Number(selectedDelivery().fee)};
  // Hold this selection steady while the server validates and saves the order.
  for(const field of e.target.querySelectorAll('input,select'))field.disabled=true;
  try{
   let customerHeaders={};
   if(window.supabase){const client=window.supabase.createClient(config.supabaseUrl,config.anonKey,{auth:{storageKey:'azuri-customer-auth',flowType:'pkce'}});const {data,error}=await client.auth.getSession();if(error)throw Error('Unable to verify your account. Please refresh checkout.');if(data.session){const verified=await client.auth.getUser();if(verified.error)throw Error('Please sign in again before placing your order.');customerHeaders.Authorization='Bearer '+data.session.access_token;}}
   const result=await api('/rest/v1/rpc/place_order',{method:'POST',headers:customerHeaders,body:JSON.stringify({request_id:orderRequestId,customer,bag:cart})});
   const receipt={...submitted,...result};
   cart=[];saveBag();
   $('orderForm').innerHTML=`<h2>Request received.</h2><p>Your reference is <strong>${esc(result.id)}</strong>.</p><p>No payment has been taken. Azuri will contact you to confirm payment and delivery.</p><a class="button" href="index.html">Return to collection</a>`;
   $('summaryItems').innerHTML='<p>Your order request has been received.</p>';
   $('summarySubtotal').textContent=money(receipt.subtotal);
   $('deliveryTotal').textContent=money(receipt.delivery_fee);
   $('summaryTotal').textContent=money(receipt.total);
   showOrderConfirmation(result.id,customer.email);
  }catch(error){
   $('checkoutStatus').textContent=error.message;checkoutSubmitting=false;
   for(const field of e.target.querySelectorAll('input,select'))field.disabled=false;
   renderDeliveryTotals();
  }
 };
}
const deliveryStages = ['Order received', 'Preparing', 'Out for delivery', 'Delivered'];

function deliveryControls(order) {
  if (order.status === 'Cancelled') return '';
  const options = deliveryStages.map(stage => `<option${stage === order.delivery_status ? ' selected' : ''}>${stage}</option>`).join('');
  return `<hr><label for="deliveryStatus">Delivery status</label><select id="deliveryStatus">${options}</select>
    <p id="deliveryStatusMessage" role="status"></p>
    <button class="button" id="saveDeliveryStatus" type="button">Save delivery status</button>`;
}

function bindDeliveryControls(order) {
  const button = $('saveDeliveryStatus');
  if (!button) return;
  const select = $('deliveryStatus');
  const message = $('deliveryStatusMessage');
  button.onclick = async () => {
    const stage = select.value;
    const paymentButton = $('saveStatus');
    button.disabled = select.disabled = paymentButton.disabled = true;
    message.textContent = 'Saving…';
    try {
      await api('/rest/v1/rpc/set_order_delivery_status', {
        method: 'POST',
        body: JSON.stringify({ order_id: order.id, new_status: stage }),
      }, true);
      const latest = orders.find(item => item.id === order.id);
      if (latest) latest.delivery_status = stage;
      message.textContent = 'Delivery status saved.';
    } catch (error) {
      message.textContent = error.message;
    } finally {
      button.disabled = select.disabled = paymentButton.disabled = false;
    }
  };
}

let orders=[];
async function loadAdmin(){try{const [o,p]=await adminDeadline(Promise.all([api('/rest/v1/orders?select=*&order=created_at.desc',{},true),api('/rest/v1/products?select=*&order=id',{},true)]),'Dashboard data took too long to load. Reload to retry.');orders=o;products=p;$('loginForm').hidden=true;$('adminContent').hidden=false;$('logout').hidden=false;const paid=o.filter(x=>x.status==='Paid');$('metrics').innerHTML=[['Payments received',money(paid.reduce((s,x)=>s+Number(x.total),0))],['Order requests',o.length],['Units paid',paid.reduce((s,x)=>s+x.items.reduce((n,i)=>n+i.qty,0),0)],['Available stock',p.reduce((s,x)=>s+Object.values(x.stock).reduce((a,b)=>a+Number(b),0),0)]].map(([label,value])=>`<div class="metric"><span>${label}</span><strong>${value}</strong></div>`).join('');$('orders').innerHTML=o.length?o.map(x=>`<tr><td>${esc(x.id.slice(0,8))}</td><td>${esc(x.customer.firstName+' '+x.customer.lastName)}</td><td>${money(x.total)}</td><td>${esc(x.status)}</td><td><div class="order-actions"><button type="button" data-order="${x.id}">View</button><button type="button" class="order-delete" data-delete-order="${x.id}" aria-label="Delete order ${esc(x.id.slice(0,8))}">Delete</button></div></td></tr>`).join(''):'<tr><td colspan="5">No orders yet.</td></tr>';$('inventory').innerHTML=p.filter(x=>!x.product_name).map(x=>`<form class="inventory-row" data-product="${x.id}"><strong>Élan · ${esc(x.color)}</strong><label>Price (TTD)<input name="price" type="number" min="1" step=".01" value="${x.price}" required></label><div class="stock-inputs">${sizes.map(s=>`<label>${s}<input name="${s}" type="number" min="0" max="10000" step="1" value="${x.stock[s]||0}" required></label>`).join('')}</div><button>Save</button></form>`).join('');
 const warnings=[];
 try{window.renderAzuriProducts?.(p);}catch{warnings.push('Product editor unavailable.');}
 try{window.renderAzuriAnalytics?.(o,p);}catch{warnings.push('Sales chart unavailable.');}
 $('adminMessage').textContent=warnings.join(' ');
 window.dispatchEvent(new Event('azuri:admin-ready'));}catch(e){$('adminMessage').textContent=e.message;$('loginForm').hidden=false;$('adminContent').hidden=true;}}
if($('loginForm')){
 const form=$('loginForm');
 const submit=form.querySelector('button');
 const sessionKey='azuri-admin-auth';
 let auth;
 let signingOut=false;
 function setAdminToken(value){
  token=value;
  // Dashboard extensions read the current access token from this tab.
  if(value)sessionStorage.setItem('azuriAdminToken',value);
  else sessionStorage.removeItem('azuriAdminToken');
 }
 function isAdmin(session){
  return session?.user?.app_metadata?.azuri_admin===true;
 }
 async function signInAdmin({email,password}){
  // Supabase accepts its public publishable key in the query string. A string
  // body and no custom headers let Safari send a single CORS request.
  const endpoint=new URL('/auth/v1/token',config.supabaseUrl);
  endpoint.searchParams.set('grant_type','password');
  endpoint.searchParams.set('apikey',config.anonKey);
  const controller=new AbortController();
  const failure='Sign-in service did not respond. Switch between Wi-Fi and mobile data, then try again.';
  try{
   const request=fetch(endpoint.href,{
    method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
    signal:controller.signal,body:JSON.stringify({email,password})
   }).then(readApiResponse);
   return await adminDeadline(request,failure);
  }catch(err){
   if(err instanceof TypeError)throw Error(failure);
   throw err;
  }finally{controller.abort();}
 }
 async function adminAuth(){
  if(auth)return auth;
  if(!window.supabase)await new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   const fail=()=>reject(Error('Remember me is unavailable. Uncheck it and sign in again.'));
   const timer=setTimeout(fail,10000);
   script.onload=()=>{clearTimeout(timer);resolve();};
   script.onerror=()=>{clearTimeout(timer);fail();};
   script.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.89.0/dist/umd/supabase.js';
   document.head.appendChild(script);
  });
  auth=window.supabase.createClient(config.supabaseUrl,config.anonKey,{
   auth:{storageKey:sessionKey,detectSessionInUrl:false}
  }).auth;
  auth.onAuthStateChange((event,session)=>{
   if(event==='SIGNED_OUT'||event==='TOKEN_REFRESHED'){
    setAdminToken(isAdmin(session)?session.access_token:'');
    if(!token&&!signingOut&&!$('adminContent').hidden)location.reload();
   }
  });
  return auth;
 }
 async function restoreAdmin(){
  submit.disabled=true;
  try{
   $('adminMessage').textContent='';
   if(sessionStorage.getItem(sessionKey))setAdminToken('');
   if(localStorage.getItem(sessionKey)){
    setAdminToken('');
    $('adminMessage').textContent='Restoring your session…';
    const {data,error}=await adminDeadline(adminAuth().then(client=>client.getSession()),'Session restore timed out. Sign in again.');
    $('adminMessage').textContent='';
    if(error)throw error;
    if(isAdmin(data.session)){
     sessionStorage.setItem(sessionKey,'remembered');
     setAdminToken(data.session.access_token);
    }
    else if(data.session)localStorage.removeItem(sessionKey);
   }
   if(token)await loadAdmin();
  }catch(err){$('adminMessage').textContent=err.message;}
  finally{submit.disabled=false;}
 }
 if(!connected){
  $('adminMessage').textContent='Connect the database using SETUP.md before signing in.';
  submit.disabled=true;
 }else restoreAdmin();
 form.onsubmit=async e=>{
  e.preventDefault();
  if(submit.disabled)return;
  submit.disabled=true;
  submit.textContent='Signing in…';
  $('adminMessage').textContent='Signing in…';
  try{
   const credentials=Object.fromEntries(new FormData(form));
   const remember=$('rememberAdmin').checked;
   const session=await signInAdmin(credentials);
   if(!isAdmin(session))throw Error('This account does not have admin access.');
   setAdminToken(session.access_token);
   sessionStorage.removeItem(sessionKey);
   let warning='';
   try{
    localStorage.removeItem(sessionKey);
    if(remember){
     // Store only the session returned by Auth. No second sign-in or user lookup.
     const {access_token,refresh_token,expires_in,token_type,user}=session;
     const expires_at=session.expires_at||Math.floor(Date.now()/1000)+(expires_in||3600);
     localStorage.setItem(sessionKey,JSON.stringify({access_token,refresh_token,expires_in,expires_at,token_type,user}));
     sessionStorage.setItem(sessionKey,'remembered');
    }
   }catch{
    if(remember)warning='Signed in for this tab only. Browser storage is unavailable.';
   }
   form.reset();
   submit.textContent='Loading dashboard…';
   $('adminMessage').textContent='Signed in. Loading dashboard…';
   await loadAdmin();
   if(!$('adminContent').hidden){
    if(warning)$('adminMessage').textContent=[warning,$('adminMessage').textContent].join(' ').trim();
    if(remember&&!warning)adminAuth().catch(()=>{
     $('adminMessage').textContent='Signed in. Automatic session refresh is unavailable.';
    });
   }
  }catch(err){$('adminMessage').textContent=err.message;}
  finally{submit.disabled=false;submit.textContent='Sign in';}
 };
 $('refresh').onclick=loadAdmin;
 $('logout').onclick=async()=>{
  signingOut=true;
  $('logout').disabled=true;
  try{await window.azuriOrderPush?.disconnect();}
  catch(e){console.warn('Unable to disconnect notifications',e);}
  try{if(auth)await adminDeadline(auth.signOut({scope:'local'}),'Sign-out timed out.');}
  finally{
   sessionStorage.removeItem(sessionKey);
   try{localStorage.removeItem(sessionKey);}catch{}
   setAdminToken('');
   location.reload();
  }
 };
 $('orders').onclick=async e=>{const remove=e.target.closest('[data-delete-order]');if(remove){const order=orders.find(x=>x.id===remove.dataset.deleteOrder);if(!order||remove.disabled)return;if(order.status==='Paid'){notify('Cancel a paid order before deleting it.');return;}if(!window.confirm('Permanently delete order '+order.id.slice(0,8).toUpperCase()+'?\n\n'+(order.status==='Cancelled'?'Its stock has already been released.':'Its reserved stock will be returned to inventory.')+'\n\nThis cannot be undone.'))return;remove.disabled=true;try{await api('/rest/v1/rpc/delete_order',{method:'POST',body:JSON.stringify({order_id:order.id})},true);await loadAdmin();notify('Order deleted.');}catch(error){$('adminMessage').textContent=error.message;remove.disabled=false;}return;}const b=e.target.closest('[data-order]');if(!b)return;const o=orders.find(x=>x.id===b.dataset.order);$('orderDetails').innerHTML=`<p><strong>${esc(o.id)}</strong></p><p>${esc(o.customer.firstName+' '+o.customer.lastName)}<br>${esc(o.customer.email)}<br>${esc(o.customer.phone)}<br>${esc(o.customer.address)}, ${esc(o.customer.city)}, ${esc(o.customer.country)}</p><p>${o.items.map(i=>`${i.qty} × ${esc(displayProductName(i.product_name||products.find(p=>p.id===i.id)?.product_name))} ${esc(i.color)} / ${esc(i.size)} · ${money(i.price*i.qty)}`).join('<br>')}</p><p>Merchandise subtotal: ${money(Number(o.total)-Number(o.delivery_fee||0))}<br>${o.delivery_fee==null?'Delivery quoted separately':'Delivery: '+money(o.delivery_fee)+'<br>Delivery area: '+esc(o.delivery_area)}<br><strong>Order total: ${money(o.total)}</strong><br>${esc(new Date(o.created_at).toLocaleString())}</p><label>Payment status<select id="orderStatus">${['Pending','Paid','Cancelled'].map(s=>`<option ${s===o.status?'selected':''}>${s}</option>`).join('')}</select></label><p id="statusError" role="status"></p><button class="button" id="saveStatus">Save payment status</button>${deliveryControls(o)}`;bindDeliveryControls(o);$('saveStatus').onclick=async()=>{const b=$('saveStatus');b.disabled=true;try{await api('/rest/v1/rpc/set_order_status',{method:'POST',body:JSON.stringify({order_id:o.id,new_status:$('orderStatus').value})},true);$('orderDialog').close();await loadAdmin();}catch(e){$('statusError').textContent=e.message;}finally{b.disabled=false;}};$('orderDialog').showModal();};$('closeOrder').onclick=()=>$('orderDialog').close();$('inventory').onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector('button');b.disabled=true;try{const v=Object.fromEntries(new FormData(f)),stock=Object.fromEntries(sizes.map(s=>[s,Number(v[s])]));await api('/rest/v1/products?id=eq.'+encodeURIComponent(f.dataset.product),{method:'PATCH',body:JSON.stringify({price:Number(v.price),stock})},true);notify('Stock and price updated.');await loadAdmin();}catch(err){$('adminMessage').textContent=err.message;}finally{b.disabled=false;}};}
renderProducts();if(connected&&!$('loginForm'))api('/rest/v1/products?select=*&order=id').then(p=>{p=p.filter(x=>['ivory','navy','black'].includes(x.id));if(p.length!==3)throw Error('The collection is not configured.');products=p;checkoutStockReady=true;renderProducts();}).catch(e=>{notify('Live stock could not be loaded. Please try again.');if($('addBag'))$('addBag').disabled=true;if($('placeOrder'))$('placeOrder').disabled=true;});

if($('fitGuideToggle')){const trigger=$('fitGuideToggle'),guide=$('fitGuide');trigger.onclick=()=>{if(guide.matches(':popover-open')){guide.hidePopover();return;}const r=trigger.getBoundingClientRect();const width=Math.min(640,window.innerWidth-24);guide.style.width=width+'px';guide.style.left=Math.max(12,Math.min(r.right-width,window.innerWidth-width-12))+'px';guide.style.top=Math.min(r.bottom+20,Math.max(12,window.innerHeight-340))+'px';guide.showPopover();};guide.addEventListener('toggle',e=>trigger.setAttribute('aria-expanded',String(e.newState==='open')));window.addEventListener('resize',()=>{if(guide.matches(':popover-open'))guide.hidePopover();});}
