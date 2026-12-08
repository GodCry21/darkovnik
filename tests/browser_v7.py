"""UI smoke tests using cached sample data; never calls production Google services."""
import json,threading,functools,http.server,os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
token='test-session-v7'
h=2166136261
for c in token:h=((h^ord(c))*16777619)&0xffffffff
chars='0123456789abcdefghijklmnopqrstuvwxyz'
suffix=''
while h:h,r=divmod(h,36);suffix=chars[r]+suffix
key='darkovnik_live_dashboard_v1_'+(suffix or '0')
user={'id':'alice','name':'Jana Nováková','email':'alice@example.org','avatar':'','createdAt':'2026-01-01'}
other={'id':'bob','name':'Petr Svoboda','nickname':'Péťa','email':'bob@example.org','avatar':'','role':'member'}
group={'id':'g1','name':'Rodina','ownerId':'alice','role':'admin','members':[{'id':'alice','name':'Jana Nováková','role':'admin','avatar':''},other],'unreadWishCount':1,'newWishIds':['gift2'],'pendingInvites':[]}
mygift={'id':'gift1','ownerId':'alice','name':'Kniha o vaření','quantity':1,'receivedQuantity':0,'notes':'Dlouhá poznámka '+'opakování '*90,'price':'399','groupIds':['g1'],'priority':'high','exactProduct':'true','createdAt':'2026-12-01'}
foreign={'id':'gift2','ownerId':'bob','ownerName':'Petr Svoboda','name':'Fotoaparát','quantity':1,'receivedQuantity':0,'notes':'Modrá','price':'12990','groupIds':['g1'],'priority':'none','exactProduct':'false','available':1,'mine':[],'createdAt':'2026-12-05'}
data={'profile':user,'groups':[group],'myGifts':[mygift],'visibleGifts':[foreign],'myReservations':[],'alerts':[],'events':[],'holidayOptions':[],'emailPrefs':{'messages':True,'changes':True,'reminders':True,'followup':True,'newWishes':False}}
import re
html=(root/'dist/index.html').read_text()
html=re.sub(r'@import url\([^;]*fonts\.googleapis\.com[^;]*;', '', html)
seed=json.dumps({'darkovnik_session_v1':token,key:json.dumps({'time':1900000000000,'data':data})},ensure_ascii=False)
injection='<script>(function(){const items=JSON.parse('+json.dumps(seed)+');const map=new Map(Object.entries(items));for(const k of map.keys())if(k.startsWith("darkovnik_live_dashboard_v1_")){const x=JSON.parse(map.get(k));x.time=Date.now();map.set(k,JSON.stringify(x))}Object.defineProperty(window,"localStorage",{configurable:true,value:{getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)}})})();</script>'
html=html.replace('<body><div id="root"></div>','<body><div id="root"></div>'+injection)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in [390,1366]:
  context=browser.new_context(viewport={'width':width,'height':844})

  page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto('about:blank');page.evaluate('(html)=>{document.open();document.write(html);document.close()}',html);page.wait_for_timeout(550)
  assert not errors,errors
  page.locator('.bottom-nav button' if width<700 else '.sidebar nav button').filter(has_text='Přání').first.click()
  assert page.get_by_text('Kniha o vaření').count()>0
  if width==390:
   assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth+3'), 'horizontal overflow'
  page.get_by_role('button',name='Přidat přání').first.click()
  field=page.get_by_placeholder('Co by ti udělalo radost?')
  field.fill('ABCDE')
  assert field.input_value()=='ABCDE'
  field.type('F')
  assert field.input_value()=='ABCDEF'
  page.locator('.flow-mobile-back' if width<700 else '.flow-close').first.click()
  page.locator('.bottom-nav button' if width<700 else '.sidebar nav button').filter(has_text='Profil').first.click()
  assert page.get_by_text('E-mailová upozornění').count()>0
  assert page.get_by_text('Nápad nebo problém?').count()>0
  page.locator('.bottom-nav button' if width<700 else '.sidebar nav button').filter(has_text='Skupiny').first.click()
  assert page.get_by_text('Zobrazit přání').count()>0
  assert page.get_by_text('Péťa').count()>0
  assert not errors,errors
  print('PASS V7 UI',width,'px')
  context.close()
 browser.close()

