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
 const booked = new Set(); // Exclusivamente en memoria; nunca transmite datos.
 const form=$('lead-form'), nav=$('navigation'), menu=document.querySelector('.menu');
 menu.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));});
 nav.addEventListener('click',e=>{if(e.target.closest('a')){nav.classList.remove('open');menu.setAttribute('aria-expanded','false');}});
 function updateSelection(){
  $('selection').textContent=[ $('service').value, selectedDate?formatDate.format(selectedDate):'',selectedSlot?selectedSlot+' (Chile)':''].filter(Boolean).join(' · ')||'Selecciona el área, día y horario.';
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
   b.disabled=booked.has(dateKey(selectedDate)+' '+time);
   if(!b.disabled)free++;
   b.setAttribute('aria-label',time+(b.disabled?' reservado en esta sesión':' disponible'));
   b.setAttribute('aria-pressed',String(time===selectedSlot));
   b.addEventListener('click',()=>{selectedSlot=time;renderSlots();updateSelection();});$('slots').append(b);
  }
  $('slot-status').textContent=free?free+' horarios disponibles en esta sesión.':'No hay horarios disponibles para este día.';
 }
 $('prev-month').addEventListener('click',()=>{month=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()-1,1));renderCalendar();});
 $('next-month').addEventListener('click',()=>{month=new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,1));renderCalendar();});
 $('service').addEventListener('change',updateSelection);
 function reset(){
  receipt=null;selectedDate=null;selectedSlot=null;form.reset();$('service').value='';$('form-error').textContent='';$('summary').replaceChildren();$('confirmation').hidden=true;form.hidden=false;renderCalendar();renderSlots();updateSelection();
 }
 document.querySelectorAll('[data-service]').forEach(b=>b.addEventListener('click',()=>{if(form.hidden)reset();if(services.has(b.dataset.service))$('service').value=b.dataset.service;updateSelection();$('agenda').scrollIntoView({behavior:'instant'});$('service').focus({preventScroll:true});}));
 $('sample').addEventListener('click',()=>{$('name').value='Ana Demo';$('email').value='ana@example.com';if(!$('service').value)$('service').value='Civil';updateSelection();});
 form.addEventListener('submit',e=>{
  e.preventDefault();const data=new FormData(form);
  const name=String(data.get('name')||'').trim(),email=String(data.get('email')||'').trim(),mode=String(data.get('mode')||''),service=$('service').value;
  if(!services.has(service)||!selectedDate||!validDay(selectedDate)||!slots.includes(selectedSlot)||booked.has(dateKey(selectedDate)+' '+selectedSlot)){
    $('form-error').textContent='Selecciona un área, una fecha y un horario disponible.';return;
  }
  if(!name||name.length>80||email.length>120||! /^[^\s@]+@example\.(com|org|net)$/i.test(email)||!['Videollamada','Presencial'].includes(mode)||data.get('consent')!=='on'){
    $('form-error').textContent='Usa datos ficticios y un correo example.com, example.org o example.net.';return;
  }
  const reference='DEMO-'+crypto.getRandomValues(new Uint32Array(1))[0].toString(16).toUpperCase().padStart(8,'0');
  receipt={'Referencia':reference,'Área':service,'Fecha':dateKey(selectedDate),'Hora de Santiago':selectedSlot,'Nombre ficticio':name,'Correo ficticio':email,'Modalidad':mode};
  booked.add(dateKey(selectedDate)+' '+selectedSlot);renderSlots();
  $('summary').replaceChildren();
  for(const [key,value] of Object.entries(receipt)){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=key;dd.textContent=value;$('summary').append(dt,dd);}
  form.hidden=true;$('confirmation').hidden=false;$('confirmation').focus();
 });
 $('download').addEventListener('click',()=>{if(!receipt)return;const url=URL.createObjectURL(new Blob(['LEXANDES — RESERVA DE PRUEBA\nNo es una cita real.\n\n'+Object.entries(receipt).map(([k,v])=>k+': '+v).join('\n')],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=receipt.Referencia+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
 $('reset').addEventListener('click',()=>{reset();$('service').focus();});
 const dialog=$('wa-dialog');document.querySelectorAll('[data-whatsapp]').forEach(b=>b.addEventListener('click',()=>{if(!dialog.open)dialog.showModal();}));
 $('close-dialog').addEventListener('click',()=>dialog.close());
 $('copy-message').addEventListener('click',async()=>{try{await navigator.clipboard.writeText('Hola, me gustaría consultar por un servicio jurídico. Este es un mensaje de demostración.');$('copy-status').textContent='Mensaje copiado.';}catch{$('copy-status').textContent='No se pudo copiar automáticamente. Selecciona y copia el mensaje visible.';}});
 $('load-map').addEventListener('click',()=>{$('map-frame').src='https://maps.google.com/maps?q=Plaza%20de%20Armas%20Santiago%20Chile&t=&z=15&ie=UTF8&iwloc=&output=embed';$('map-frame').hidden=false;$('map-placeholder').hidden=true;});
 renderCalendar();renderSlots();updateSelection();
})();
