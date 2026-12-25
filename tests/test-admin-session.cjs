const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const source = fs.readFileSync(require.resolve('../app.js'), 'utf8');
const login = source.slice(source.indexOf("if($('loginForm')){"), source.indexOf("$('orders').onclick")) + '}';
function storage() {
  const map = new Map();
  return {getItem:key=>map.get(key), setItem:(key,value)=>map.set(key,value), removeItem:key=>map.delete(key)};
}
const localStorage = storage();
const key = 'azuri-admin-auth';
const session = {access_token:'admin', refresh_token:'refresh', user:{app_metadata:{azuri_admin:true}}};
async function openDashboard(admin=true) {
  const sessionStorage = storage();
  const elements = {loginForm:{querySelector:()=>({}),reset(){}},adminContent:{hidden:true}};
  const $ = id => elements[id] ??= {};
  let change;
  const auth = {
    onAuthStateChange(fn){change=fn;},
    async setSession(value){localStorage.setItem(key,JSON.stringify(value));return this.getSession();},
    async getSession(){return {data:{session:JSON.parse(localStorage.getItem(key))}};},
    async signOut(){localStorage.removeItem(key);change('SIGNED_OUT',null);}
  };
  const context = {
    $,localStorage,sessionStorage,token:'',connected:true,config:{},location:{reload(){}},
    window:{supabase:{createClient:()=>({auth})}},
    FormData:class extends Map {constructor(){super();}},api:async()=>admin?session:{user:{}},
    loadAdmin(){elements.adminContent.hidden=false;}
  };
  vm.runInNewContext(login,context);
  await new Promise(resolve=>setImmediate(resolve));
  return {
    elements,sessionStorage,
    refresh:()=>change('TOKEN_REFRESHED',{...session,access_token:'renewed'}),
    login(checked){
      $('rememberAdmin').checked=checked;
      return elements.loginForm.onsubmit({preventDefault(){}});
    }
  };
}
(async()=>{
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
  const reopened=await openDashboard();
  assert.equal(reopened.elements.adminContent.hidden,false);
  reopened.refresh();
  assert.equal(reopened.sessionStorage.getItem('azuriAdminToken'),'renewed');
  await reopened.elements.logout.onclick();
  assert.ok(!reopened.sessionStorage.getItem('azuriAdminToken'));
  assert.equal((await openDashboard()).elements.adminContent.hidden,true);
  console.log('Admin session tests passed');
})();
