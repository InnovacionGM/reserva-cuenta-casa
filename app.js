'use strict';
const form=document.querySelector('#reservation'), $=id=>document.getElementById(id);
const fields=form.elements;let currentFile=null,currentUrl=null;
function fmt(s){return s?s.split('-').reverse().join(' / '):''}
function today(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function nightsBetween(a,b){return Math.round((Date.parse(b)-Date.parse(a))/86400000)}
function setStatus(text,error=false){$('status').textContent=text;$('status').hidden=false;$('status').classList.toggle('error',error)}
function dates(){
  const a=fields.arrival.value,b=fields.departure.value;
  fields.departure.setCustomValidity('');
  $('stay').hidden=true;
  if(a&&b){
    if(b<=a){fields.departure.setCustomValidity('La salida debe ser posterior a la entrada.');return false}
    const n=nightsBetween(a,b);
    $('stay').textContent='Estancia: '+n+' '+(n===1?'noche':'noches');$('stay').hidden=false;
  }
  return true;
}
function invalidate(){currentFile=null;if(currentUrl){URL.revokeObjectURL(currentUrl);currentUrl=null}$('pdfActions').hidden=true;$('sharePdf').hidden=true;$('status').hidden=true}
function syncAges(){
  const raw=fields.children.value, n=Number(raw);
  const count=raw!==''&&Number.isInteger(n)&&n>=0&&n<=999?n:0;
  const grid=$('ageGrid');
  while(grid.children.length>count)grid.lastElementChild.remove();
  while(grid.children.length<count){
    const i=grid.children.length+1, pair=document.createElement('div');
    pair.className='age-pair';
    const ageLabel=document.createElement('label'), unitLabel=document.createElement('label');
    ageLabel.textContent='Menor '+i+' · Edad';
    unitLabel.textContent='Unidad';
    const age=document.createElement('input');
    age.type='number';age.min='0';age.max='17';age.step='1';age.inputMode='numeric';age.placeholder='Edad';age.required=true;
    age.setAttribute('aria-label','Edad del menor '+i);age.dataset.childAge='true';
    const unit=document.createElement('select');
    unit.setAttribute('aria-label','Unidad de edad del menor '+i);unit.dataset.childUnit='true';
    unit.add(new Option('Años','years'));unit.add(new Option('Meses','months'));
    unit.addEventListener('change',()=>{age.max=unit.value==='months'?'23':'17'});
    ageLabel.append(age);unitLabel.append(unit);pair.append(ageLabel,unitLabel);grid.append(pair);
  }
  $('ageFields').hidden=count===0;
}
function clearForm(){form.reset();fields.requestDate.value=today();$('ageGrid').replaceChildren();syncAges();$('counter').textContent='0 / 700';dates()}
function defaultValues(){clearForm();invalidate()}
defaultValues();
form.addEventListener('input',e=>{if(e.target===fields.children)syncAges();dates();$('counter').textContent=fields.notes.value.length+' / 700';invalidate()});
form.addEventListener('change',e=>{if(e.target===fields.children)syncAges();if(e.target.dataset.childUnit){const age=e.target.closest('.age-pair').querySelector('[data-child-age]');age.max=e.target.value==='months'?'23':'17'}dates()});
$('resetForm').addEventListener('click',()=>{if(confirm('¿Limpiar todos los datos del formulario?')){form.reset();defaultValues();window.scrollTo({top:0,behavior:'smooth'})}});
function collect(){let d=Object.fromEntries(new FormData(form));Object.keys(d).forEach(k=>d[k]=d[k].trim());d.nights=nightsBetween(d.arrival,d.departure);for(const k of ['requestDate','arrival','departure'])d[k]=fmt(d[k]);
  d.childAges=Array.from($('ageGrid').children).map((pair,i)=>{
    const value=Number(pair.querySelector('[data-child-age]').value),unit=pair.querySelector('[data-child-unit]').value;
    return 'Menor '+(i+1)+': '+value+' '+(unit==='months'?(value===1?'mes':'meses'):(value===1?'año':'años'));
  });return d}
function filename(guest){let s=guest.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9 _-]/g,'').trim().replace(/ +/g,'_').slice(0,65);return 'Reserva_Cuenta_Casa'+(s?'_'+s:'')+'.pdf'}
form.addEventListener('submit',e=>{
  e.preventDefault();
  syncAges();
  if(!dates()||!form.reportValidity())return;
  for(const k of ['hotel','guest','requester']){if(!fields[k].value.trim()){fields[k].setCustomValidity('Completa este campo.');fields[k].reportValidity();fields[k].setCustomValidity('');return}}
  try{
    const d=collect(), blob=makeGrumasaPDF(d),name=filename(d.guest);
    currentFile=new File([blob],name,{type:'application/pdf'});
    if(currentUrl)URL.revokeObjectURL(currentUrl);
    currentUrl=URL.createObjectURL(blob);
    downloadCurrent();
    clearForm();
    $('pdfActions').hidden=false;
    $('sharePdf').hidden=!(navigator.canShare&&navigator.canShare({files:[currentFile]}));
    setStatus('PDF generado. El formulario está listo para una nueva solicitud. Guarda o comparte el documento; no se ha archivado ningún dato.');
  }catch(err){console.error(err);setStatus('No se pudo generar el PDF. Intenta de nuevo.',true)}
});
function downloadCurrent(){if(!currentUrl||!currentFile)return;const a=document.createElement('a');a.href=currentUrl;a.download=currentFile.name;document.body.append(a);a.click();a.remove()}
$('saveAgain').addEventListener('click',downloadCurrent);
$('dismissPdf').addEventListener('click',invalidate);
$('sharePdf').addEventListener('click',async()=>{if(!currentFile)return;try{await navigator.share({files:[currentFile],title:'Reserva Cuenta Casa'})}catch(e){if(e.name!=='AbortError')setStatus('No fue posible compartir. Usa el PDF descargado.',true)}});
$('shareLink').addEventListener('click',async()=>{
  const url=location.origin+location.pathname;
  try{
    if(navigator.share){await navigator.share({title:'Reserva Cuenta Casa · Grupo Martinón',url});return}
    await navigator.clipboard.writeText(url);$('shareLink').textContent='Enlace copiado';setTimeout(()=>$('shareLink').textContent='Compartir formulario',2500);
  }catch(e){if(e.name!=='AbortError')prompt('Copia este enlace para compartir el formulario:',url)}
});

window.addEventListener('pageshow',e=>{if(e.persisted)defaultValues()});
