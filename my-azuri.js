'use strict';
(()=>{const $=id=>document.getElementById(id), notice=t=>$('notice').textContent=t;
if(!window.supabase||!window.AZURI_CONFIG){notice('Account service is unavailable. Please try again later.');return;}
const db=window.supabase.createClient(AZURI_CONFIG.supabaseUrl,AZURI_CONFIG.anonKey,{auth:{storageKey:'azuri-customer-auth',flowType:'pkce'}});
const redirect=location.origin+location.pathname;
let mode='login',busy=false,recovering=false;
function setMode(m){mode=m;$('guest').hidden=false;$('account').hidden=true;$('nameWrap').hidden=m!=='signup';$('name').required=m==='signup';$('emailWrap').hidden=m==='update';$('email').required=m!=='update';$('passwordWrap').hidden=m==='reset';$('password').required=m!=='reset';$('password').minLength=m==='signup'||m==='update'?10:0;$('password').autocomplete=m==='login'?'current-password':'new-password';$('password').value='';$('tabs').hidden=m==='update';$('forgot').hidden=m!=='login';$('privacyNote').hidden=m!=='signup';$('loginTab').setAttribute('aria-pressed',String(m==='login'));$('signupTab').setAttribute('aria-pressed',String(m==='signup'));$('formTitle').textContent=({login:'Welcome back.',signup:'Create your account.',reset:'Reset your password.',update:'Choose a new password.'})[m];$('submit').textContent=({login:'Sign in',signup:'Create account',reset:'Send reset link',update:'Update password'})[m];$('forgot').textContent='Forgot your password?';}
let orderGeneration=0;
async function loadOrders(user){const generation=++orderGeneration;const list=$('ordersList');list.textContent='Loading orders…';const {data,error}=await db.from('orders').select('id,items,total,status,created_at').eq('user_id',user.id).order('created_at',{ascending:false});if(generation!==orderGeneration)return;list.replaceChildren();if(error){list.textContent='Unable to load orders. Please try again later.';return;}if(!data.length){list.textContent='No account-linked orders yet.';return;}for(const order of data){const article=document.createElement('article');article.style.borderTop='1px solid #ded5c7';article.style.padding='16px 0';const add=(tag,value)=>{const el=document.createElement(tag);el.textContent=value;article.append(el);};add('strong','Order '+order.id);add('p',new Date(order.created_at).toLocaleDateString()+' · Payment: '+order.status);for(const item of (Array.isArray(order.items)?order.items:[]))add('p',(item.product_name||'Élan')+' · '+item.color+' · '+item.size+' × '+item.qty);add('strong','Order total: TTD '+Number(order.total).toFixed(2));list.append(article);}}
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

function render(user){++orderGeneration;renderNotifications(recovering ? null : user);if(recovering){setMode('update');return;}if(!user){setMode('login');return;}$('guest').hidden=true;$('account').hidden=false;const n=typeof user.user_metadata?.first_name==='string'?user.user_metadata.first_name:'';$('welcome').textContent=n?'Welcome, '+n+'.':'Welcome to My Azuri.';$('accountEmail').textContent=user.email||'';$('profileName').value=n;setTimeout(()=>loadOrders(user),0);}
$('loginTab').onclick=()=>{setMode('login');notice('');};$('signupTab').onclick=()=>{setMode('signup');notice('');};$('forgot').onclick=()=>{setMode('reset');notice('');};
$('authForm').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$('submit').disabled=true;notice('Please wait…');try{const email=$('email').value.trim(),password=$('password').value;let result;if(mode==='login'){result=await db.auth.signInWithPassword({email,password});if(result.error)throw result.error;render(result.data.user);notice('');}else if(mode==='signup'){result=await db.auth.signUp({email,password,options:{emailRedirectTo:redirect,data:{first_name:$('name').value.trim()}}});if(result.error)throw result.error;if(result.data.session){render(result.data.user);notice('');}else{setMode('login');notice('Confirm your email before signing in. Check your inbox and spam folder.');}}else if(mode==='reset'){result=await db.auth.resetPasswordForEmail(email,{redirectTo:redirect});if(result.error)throw result.error;notice('If an account exists for this email, a password reset link will be sent.');}else{result=await db.auth.updateUser({password});if(result.error)throw result.error;recovering=false;render(result.data.user);notice('Your password has been updated.');}}catch(err){notice(err.code==='email_not_confirmed'?'Your email is not confirmed yet. Open the verification email first.':mode==='login'?'Unable to sign in. Check your email and password.':'Unable to complete your request. Please try again or contact Client Care.');}finally{busy=false;$('submit').disabled=false;}};
$('profile').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;try{const {data,error}=await db.auth.updateUser({data:{first_name:$('profileName').value.trim()}});if(error)throw error;render(data.user);notice('Your details have been saved.');}catch{notice('Unable to save your details.');}finally{b.disabled=false;}};
$('logout').onclick=async()=>{const {error}=await db.auth.signOut({scope:'local'});if(error){notice('Unable to sign out. Try again.');return;}render(null);notice('You have signed out.');};
db.auth.onAuthStateChange((event,session)=>{if(event==='PASSWORD_RECOVERY')recovering=true;if(event==='SIGNED_OUT')recovering=false;render(session?.user||null);if(event==='INITIAL_SESSION')notice('');});
})();