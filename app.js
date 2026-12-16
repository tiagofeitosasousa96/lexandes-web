'use strict';
(() => {
 const $ = id => document.getElementById(id);
 const services = new Set(['Civil','Familia','Laboral','Empresarial','Inmobiliario','General']);
 const slots = ['09:00','10:00','11:30','14:00','15:30','17:00'];
 const timezone = 'America/Santiago';
 const formatter = new Intl.DateTimeFormat('es-CL',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'});
 const dateParts = formatter.formatToParts(new Date());
 const part = type => Number(dateParts.find(p=>p.type===type).value);
 const today = new Date(Date.UTC(part('year'),part('month')-1,part('day')));
 const lastDay = new Date(today.getTime()+30*86400000);
 const formatDate = new Intl.DateTimeFormat('es-CL',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
 const formatMonth = new Intl.DateTimeFormat('es-CL',{month:'long',year:'numeric',timeZone:'UTC'});
 const dateKey = d => d.toISOString().slice(0,10);
 const isBusinessDay = d => d.getUTCDay()!==0&&d.getUTCDay()!==6;
 const validDay = d => d>today&&d<=lastDay&&isBusinessDay(d);
 let month = new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),1));
 let selectedDate = null, selectedSlot = null, receipt = null;
 const booked = new Set();
 let bookings=[], ready=false, submitting=false, refreshGeneration=0, refreshing=false;
 const api=async(path,body)=>{
  const options=body===undefined?{cache:'no-store',credentials:'same-origin'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'same-origin',cache:'no-store'};
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  let response,data;try{response=await fetch(path,{...options,signal:controller.signal});try{data=await response.json();}catch(e){if(controller.signal.aborted)throw e;throw new Error('La agenda necesita el servidor LexAndes. Si el sitio es estático, usa npm run dev o el alojamiento compatible.');}}catch(e){if(controller.signal.aborted||!response)throw new Error('No se pudo conectar con el servidor. Revisa las reservas antes de repetir.');throw e;}finally{clearTimeout(timer);}
  if(!response.ok){const retry=response.headers.get('Retry-After');const error=new Error((data.error||'No se pudo completar la solicitud.')+(response.status===429&&retry?' Reintenta en '+retry+' segundos.':''));error.status=response.status;throw error;}
  return data;
 };
 function syncSubmit(){$('submit-booking').disabled=!ready||submitting||bookings.length>=6||!services.has($('service').value)||!selectedDate||!validDay(selectedDate)||!slots.includes(selectedSlot)||booked.has(dateKey(selectedDate)+' '+selectedSlot)||!$('lead-form').querySelector('[name=consent]').checked;}
 function drawBookings(){
  booked.clear();for(const b of bookings)booked.add(b.date+' '+b.slot);
  $('reservations').replaceChildren();
  for(const b of bookings){
   const row=document.createElement('div');row.className='reservation-record';
   const desc=document.createElement('div'),title=document.createElement('strong'),detail=document.createElement('p'),ref=document.createElement('p');
   title.textContent=formatDate.format(new Date(b.date+'T00:00:00Z'))+' · '+b.slot;
   detail.textContent=b.service+' · '+b.mode;ref.textContent=b.id;desc.append(title,detail,ref);
   const btn=document.createElement('button');btn.type='button';btn.className='cancel-booking';btn.textContent='Cancelar';
   btn.setAttribute('aria-label','Cancelar reserva '+b.date+' '+b.slot);
   btn.addEventListener('click',async()=>{
    btn.disabled=true;try{await api('/api/bookings/cancel',{id:b.id});const ok=await refreshBookings();if(ok)$('reservation-status').textContent='Reserva cancelada. El horario vuelve a estar disponible.';}catch(e){const message=e.message;await refreshBookings();$('reservation-status').textContent=message;btn.disabled=!ready;}
   });row.append(desc,btn);$('reservations').append(row);
  }
  $('reservation-status').textContent=bookings.length?bookings.length+' de 6 reservas guardadas en el servidor.':'Aún no tienes reservas de prueba.';
  if(selectedDate&&booked.has(dateKey(selectedDate)+' '+selectedSlot)){selectedSlot=null;updateSelection();}
  renderSlots();syncSubmit();
 }
 async function refreshBookings(){
  const generation=++refreshGeneration;
  ready=false;refreshing=true;syncSubmit();renderSlots();
  $('refresh-bookings').disabled=true;
  $('reservations').querySelectorAll('button').forEach(b=>b.disabled=true);
  $('reservation-status').textContent='Consultando el servidor…';
  try{
   let data;
   try{data=await api('/api/bookings');}
   catch(e){if(e.status!==401)throw e;await api('/api/session',{});data=await api('/api/bookings');}
   if(generation!==refreshGeneration)return false;
   if(!Array.isArray(data.bookings))throw new Error('Respuesta de reservas inválida.');
   bookings=data.bookings;ready=true;drawBookings();return true;
  }catch(e){
   if(generation!==refreshGeneration)return false;
   ready=false;
   $('reservation-status').textContent='No se pudo consultar el servidor. '+e.message;
   $('reservations').replaceChildren();bookings=[];booked.clear();renderSlots();syncSubmit();return false;
  }finally{if(generation===refreshGeneration){refreshing=false;$('refresh-bookings').disabled=false;}}
 }
 $('refresh-bookings').addEventListener('click',refreshBookings);
 const form=$('lead-form'), nav=$('navigation'), menu=document.querySelector('.menu');
 menu.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));});
 nav.addEventListener('click',e=>{if(e.target.closest('a')){nav.classList.remove('open');menu.setAttribute('aria-expanded','false');}});
 function updateSelection(){
  $('selection').textContent=[ $('service').value, selectedDate?formatDate.format(selectedDate):'',selectedSlot?selectedSlot+' (Chile)':''].filter(Boolean).join(' · ')||'Selecciona el área, día y horario.';
  syncSubmit();
 }
 function renderCalendar(){
  $('month-title').textContent=formatMonth.format(month);
  const grid=$('calendar-days');grid.replaceChildren();
  const start=(month.getUTCDay()+6)%7;
  for(let i=0;i<start;i++) grid.append(document.createElement('span'));
  const count=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,0)).getUTCDate();
  for(let day=1;day<=count;day++){
   const date=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth(),day));
   const b=document.createElement('button');b.type='button';b.textContent=String(day);b.setAttribute('aria-label',formatDate.format(date));
   b.disabled=!validDay(date);
   b.setAttribute('aria-pressed',String(selectedDate!==null&&dateKey(selectedDate)===dateKey(date)));
   b.addEventListener('click',()=>{selectedDate=date;selectedSlot=null;renderCalendar();renderSlots();updateSelection();});
   grid.append(b);
  }
  const first=new Date(Date.UTC(today.getUTCFullYear(),today.getUTCMonth(),1));
  const last=new Date(Date.UTC(lastDay.getUTCFullYear(),lastDay.getUTCMonth(),1));
  $('prev-month').disabled=month<=first;$('next-month').disabled=month>=last;
 }
 function renderSlots(){
  $('slots').replaceChildren();
  if(!selectedDate){$('date-heading').textContent='Selecciona una fecha';$('slot-status').textContent='Elige primero un día en el calendario.';return;}
  $('date-heading').textContent=formatDate.format(selectedDate);
  let free=0;
  for(const time of slots){
   const b=document.createElement('button');b.type='button';b.textContent=time;
   b.disabled=!ready||booked.has(dateKey(selectedDate)+' '+time);
   if(!b.disabled)free++;
   b.setAttribute('aria-label',time+(b.disabled?' no disponible':' disponible'));
   b.setAttribute('aria-pressed',String(time===selectedSlot));
   b.addEventListener('click',()=>{selectedSlot=time;renderSlots();updateSelection();});$('slots').append(b);
  }
  $('slot-status').textContent=!ready?(refreshing?'Consultando disponibilidad…':'Disponibilidad no confirmada. Actualiza las reservas.'):free?free+' horarios disponibles en tu espacio.':'No hay horarios disponibles para este día.';
 }
 $('prev-month').addEventListener('click',()=>{month=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()-1,1));renderCalendar();});
 $('next-month').addEventListener('click',()=>{month=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,1));renderCalendar();});
 $('service').addEventListener('change',updateSelection);
 form.addEventListener('change',syncSubmit);
 function reset(){
  receipt=null;selectedDate=null;selectedSlot=null;form.reset();$('service').value='';$('form-error').textContent='';$('summary').replaceChildren();$('confirmation').hidden=true;form.hidden=false;renderCalendar();renderSlots();updateSelection();
 }
 document.querySelectorAll('[data-service]').forEach(b=>b.addEventListener('click',()=>{if(form.hidden)reset();if(services.has(b.dataset.service))$('service').value=b.dataset.service;updateSelection();$('agenda').scrollIntoView({behavior:'instant'});$('service').focus({preventScroll:true});}));
 $('sample').addEventListener('click',()=>{if(!$('service').value)$('service').value='Civil';form.querySelector('[name=consent]').checked=true;if(ready&&!selectedSlot){for(let d=new Date(today.getTime()+86400000);d<=lastDay;d.setUTCDate(d.getUTCDate()+1)){if(!validDay(d))continue;const free=slots.find(t=>!booked.has(dateKey(d)+' '+t));if(free){selectedDate=new Date(d);selectedSlot=free;month=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1));break;}}}renderCalendar();renderSlots();updateSelection();});
 form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(submitting||refreshing||!ready)return;
  const data=new FormData(form),mode=String(data.get('mode')||''),service=$('service').value;
  $('form-error').textContent='';
  if(!services.has(service)||!selectedDate||!validDay(selectedDate)||!slots.includes(selectedSlot)||booked.has(dateKey(selectedDate)+' '+selectedSlot)){
   $('form-error').textContent='Selecciona un área, una fecha y un horario disponible.';return;
  }
  if(!['Videollamada','Presencial'].includes(mode)||data.get('consent')!=='on'){$('form-error').textContent='Confirma el consentimiento de prueba.';return;}
  submitting=true;syncSubmit();
  try{
   const result=await api('/api/bookings',{date:dateKey(selectedDate),slot:selectedSlot,service,mode,consent:true});
   const b=result.booking;
   receipt={'Referencia':b.id,'Área':b.service,'Fecha':b.date,'Hora de Santiago':b.slot,'Modalidad':b.mode};
   $('summary').replaceChildren();
   for(const [key,value] of Object.entries(receipt)){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=key;dd.textContent=value;$('summary').append(dt,dd);}
   form.hidden=true;$('confirmation').hidden=false;$('confirmation').focus();
   await refreshBookings();
  }catch(err){$('form-error').textContent=err.message;await refreshBookings();}
  finally{submitting=false;syncSubmit();}
 });
 $('download').addEventListener('click',()=>{if(!receipt)return;const url=URL.createObjectURL(new Blob(['LEXANDES — RESERVA DE PRUEBA\nNo es una cita real.\n\n'+Object.entries(receipt).map(([k,v])=>k+': '+v).join('\n')],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=receipt.Referencia+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 $('reset').addEventListener('click',()=>{reset();$('service').focus();});
 const dialog=$('wa-dialog');document.querySelectorAll('[data-whatsapp]').forEach(b=>b.addEventListener('click',()=>{if(!dialog.open)dialog.showModal();}));
 $('close-dialog').addEventListener('click',()=>dialog.close());
 $('copy-message').addEventListener('click',async()=>{try{await navigator.clipboard.writeText('Hola, me gustaría consultar por un servicio jurídico. Este es un mensaje de demostración.');$('copy-status').textContent='Mensaje copiado.';}catch{$('copy-status').textContent='No se pudo copiar automáticamente. Selecciona y copia el mensaje visible.';}});
 $('load-map').addEventListener('click',()=>{$('map-frame').src='https://maps.google.com/maps?q=Plaza%20de%20Armas%20Santiago%20Chile&t=&z=15&ie=UTF8&iwloc=&output=embed';$('map-frame').hidden=false;$('map-placeholder').hidden=true;});
 renderCalendar();renderSlots();updateSelection();refreshBookings();
})();
