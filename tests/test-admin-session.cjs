const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(require.resolve('../app.js'), 'utf8');
const login = source.slice(source.indexOf('async function adminDeadline'),source.indexOf('async function api(')) + source.slice(source.indexOf("if($('loginForm')){"), source.indexOf("$('orders').onclick")) + '}';
function storage() {
  const map = new Map();
  return {getItem:key=>map.get(key), setItem:(key,value)=>map.set(key,value), removeItem:key=>map.delete(key)};
}
const localStorage = storage();
const key = 'azuri-admin-auth';
const session = {access_token:'admin', refresh_token:'refresh', user:{app_metadata:{azuri_admin:true}}};
async function openDashboard(admin=true, stalled=false) {
  const sessionStorage = storage();
  const button={};
  const requests=[];
  const elements = {button,loginForm:{querySelector:()=>button,reset(){}},adminContent:{hidden:true}};
  const $ = id => elements[id] ??= {};
  let change;
  const auth = {
    onAuthStateChange(fn){change=fn;},

    async getSession(){return {data:{session:JSON.parse(localStorage.getItem(key))}};},
    async signOut(){localStorage.removeItem(key);change('SIGNED_OUT',null);}
  };
  const context = {
    setTimeout:stalled?fn=>setTimeout(fn,1):setTimeout,clearTimeout,$,localStorage,sessionStorage,token:'',connected:true,config:{supabaseUrl:'https://auth.example.test',anonKey:'sb_publishable_test'},location:{reload(){}},
    window:{supabase:{createClient:()=>({auth})}},
    URL,AbortController,
    FormData:class extends Map {constructor(){super([['email','test@example.test'],['password','fake-password'],['remember','yes']]);}},
    fetch:async(url,options)=>{
      requests.push({url,options});
      if(stalled)return new Promise(()=>{});
      return {ok:true,json:async()=>admin?session:{user:{}}};
    },
    loadAdmin(){elements.adminContent.hidden=false;}
  };
  vm.runInNewContext(login,context);
  await new Promise(resolve=>setImmediate(resolve));
  return {
    elements,sessionStorage,requests,
    refresh:()=>change('TOKEN_REFRESHED',{...session,access_token:'renewed'}),
    login(checked){
      $('rememberAdmin').checked=checked;
      return elements.loginForm.onsubmit({preventDefault(){}});
    }
  };
}
(async()=>{
  const stalled=await openDashboard(true,true);
  await stalled.login(true);
  assert.equal(stalled.requests.length,1);
  assert.equal(stalled.requests[0].options.signal.aborted,true);
  assert.match(stalled.elements.adminMessage.textContent,/did not respond/);
  assert.equal(stalled.elements.button.disabled,false);
  assert.equal(stalled.elements.button.textContent,'Sign in');
  const denied=await openDashboard(false);
  await denied.login(true);
  assert.match(denied.elements.adminMessage.textContent,/does not have admin access/);
  assert.ok(!localStorage.getItem(key));
  const temporary=await openDashboard();
  await temporary.login(false);
  assert.equal(temporary.sessionStorage.getItem('azuriAdminToken'),'admin');
  const remembered=await openDashboard();
  assert.equal(remembered.elements.adminContent.hidden,true);
  await remembered.login(true);
  assert.equal(remembered.requests.length,1);
  const {url,options}=remembered.requests[0];
  assert.equal(url,'https://auth.example.test/auth/v1/token?grant_type=password&apikey=sb_publishable_test');
  assert.equal(options.method,'POST');
  assert.equal(options.headers,undefined);
  assert.equal(options.redirect,'error');
  assert.equal(options.credentials,'omit');
  assert.deepEqual(JSON.parse(options.body),{email:'test@example.test',password:'fake-password'});
  assert.ok(!localStorage.getItem(key).includes('fake-password'));
  const reopened=await openDashboard();
  assert.equal(reopened.elements.adminContent.hidden,false);
  reopened.refresh();
  assert.equal(reopened.sessionStorage.getItem('azuriAdminToken'),'renewed');
  await reopened.elements.logout.onclick();
  assert.ok(!reopened.sessionStorage.getItem('azuriAdminToken'));
  assert.equal((await openDashboard()).elements.adminContent.hidden,true);
  console.log('Admin session tests passed');
})();
