// Public browser configuration. These values are intended for client-side use.
// Database security is enforced by Supabase Row Level Security policies.
const SUPABASE_URL = "https://fvlbleczdoelqupyetoc.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_wf820cwtjtXzntQLGmnpOg_KhIN7MrW";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const $ = (id) => document.getElementById(id);
const fields = ["name","race","character_class","gender","age","height","image_url","appearance","personality","biography","relationships","notes"];
let characters = [];
let rouletteIds = [];
let wheelRotation = 0;
let wheelBusy = false;

const statusEl = $("connection-status");
const grid = $("male-character-grid");
const femaleGrid = $("female-character-grid");
const otherGrid = $("other-character-grid");
const search = $("search");
const dialog = $("character-dialog");
const detailDialog = $("detail-dialog");
const unsavedDialog = $("unsaved-dialog");
const rouletteView = $("roulette-view");
let originalFormData = null;

function getFormData() {
  return fields.map(id => {
    const element = $(id === "character_class" ? "character-class" : id === "image_url" ? "image-url" : id);
    return element.value;
  });
}
function hasUnsavedChanges() {
  return !!originalFormData && JSON.stringify(getFormData()) !== JSON.stringify(originalFormData);
}
function requestCloseEditor() {
  if (hasUnsavedChanges()) unsavedDialog.showModal();
  else { originalFormData = null; dialog.close(); }
}
function value(id){ return $(id).value.trim(); }
function safeText(s){ return String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function validImage(url){ try { const u=new URL(url); return ["http:","https:"].includes(u.protocol); } catch { return false; } }
function showNotice(message, error=false){ $("notice").textContent=message; $("notice").classList.toggle("error",error); }

async function loadCharacters(){
  statusEl.textContent = "Загрузка каталога…";
  const {data,error} = await db.from("characters").select("*").order("name",{ascending:true});
  if(error){
    statusEl.textContent = "Не удалось подключиться к базе";
    showNotice("Ошибка загрузки: "+error.message,true);
    return;
  }
  characters = data || [];
  statusEl.textContent = "Общая база подключена";
  showNotice("");
  render();
  if (document.body.classList.contains("roulette-mode")) renderRouletteLibrary();
}
function render(){
  const q=search.value.trim().toLocaleLowerCase("ru");
  const filtered=characters.filter(c=>fields.some(k=>String(c[k]??"").toLocaleLowerCase("ru").includes(q)));
  [grid,femaleGrid,otherGrid].forEach(host=>host.innerHTML="");
  for(const c of filtered){
    const card=document.createElement("article"); card.className="character-card";
    const img=validImage(c.image_url)?`<img src="${safeText(c.image_url)}" alt="${safeText(c.name)}" loading="lazy" referrerpolicy="no-referrer">`:`<span class="image-placeholder">✦</span>`;
    const meta=[c.race,c.character_class].filter(Boolean).map(safeText).join(" · ");
    const state=["Жив","Мёртв","Предатель"].includes(c.height)?c.height:"Состояние не задано";
    card.innerHTML=`<div class="card-image">${img}</div><div class="card-body"><h3>${safeText(c.name)}</h3><div class="card-meta">${meta||"Персонаж"} · ${safeText(state)}</div><div class="card-actions"><button class="secondary edit">Изменить</button></div></div>`;
    card.addEventListener("click",e=>{if(e.target.closest(".edit")){e.stopPropagation();openForm(c);}else openDetails(c);});
    const gender=String(c.gender||"").toLowerCase();
    (gender.includes("муж")?grid:gender.includes("жен")?femaleGrid:otherGrid).appendChild(card);
  }
  $("empty-state").hidden=filtered.length!==0;
}

function openForm(c=null){
  $("character-form").reset();
  $("character-id").value=c?.id||"";
  $("form-title").textContent=c?"Редактировать персонажа":"Новый персонаж";
  $("form-eyebrow").textContent=c?"ИЗМЕНЕНИЕ ЗАПИСИ":"НОВАЯ ЗАПИСЬ";
  $("form-error").textContent="";
  const map={"name":"name","race":"race","character-class":"character_class","gender":"gender","age":"age","height":"height","image-url":"image_url","appearance":"appearance","personality":"personality","biography":"biography","relationships":"relationships","notes":"notes"};
  for(const [id,key] of Object.entries(map)) $(id).value=c?.[key]??"";
  originalFormData = getFormData();
  dialog.showModal();
}
function openDetails(c){
  const image=validImage(c.image_url)?`<img src="${safeText(c.image_url)}" alt="${safeText(c.name)}" referrerpolicy="no-referrer">`:`<div class="card-image"><span class="image-placeholder">✦</span></div>`;
  const facts=[c.race&&`Раса: ${safeText(c.race)}`,c.character_class&&`Роль: ${safeText(c.character_class)}`,c.gender&&`Пол: ${safeText(c.gender)}`,c.age&&`Возраст: ${safeText(c.age)}`,c.height&&`Состояние: ${safeText(["Жив","Мёртв","Предатель"].includes(c.height)?c.height:"Не задано")}`].filter(Boolean).join("<br>");
  const sections=[["Внешность",c.appearance],["Характер",c.personality],["Биография",c.biography],["Отношения",c.relationships],["Особые заметки",c.notes]].filter(x=>x[1]);
  $("detail-content").innerHTML=`<div class="detail-hero">${image}<div><p class="eyebrow">ПЕРСОНАЖ</p><h2>${safeText(c.name)}</h2><div class="detail-facts">${facts}</div><div class="card-actions"><button class="primary" id="detail-edit">Редактировать</button></div></div></div>${sections.map(([h,t])=>`<section class="detail-section"><h3>${h}</h3><p>${safeText(t)}</p></section>`).join("")}`;
  $("detail-edit").addEventListener("click",()=>{detailDialog.close();openForm(c);});
  detailDialog.showModal();
}

// Основной каталог и окна
$("add-character").addEventListener("click",()=>openForm());
$("close-dialog").addEventListener("click",requestCloseEditor);
$("cancel-dialog").addEventListener("click",requestCloseEditor);
$("close-detail").addEventListener("click",()=>detailDialog.close());
detailDialog.addEventListener("click",e=>{ if(e.target===detailDialog) detailDialog.close(); });
dialog.addEventListener("click",e=>{ if(e.target===dialog) requestCloseEditor(); });
dialog.addEventListener("cancel",e=>{ e.preventDefault(); requestCloseEditor(); });
$("continue-editing").addEventListener("click",()=>unsavedDialog.close());
$("discard-changes").addEventListener("click",()=>{unsavedDialog.close();originalFormData=null;dialog.close();});
search.addEventListener("input",render);

$("character-form").addEventListener("submit",async e=>{
  e.preventDefault();
  const id=$("character-id").value;
  const record={
    name:value("name"),race:value("race"),character_class:value("character-class"),
    gender:value("gender"),age:value("age"),height:value("height"),image_url:value("image-url"),
    appearance:value("appearance"),personality:value("personality"),biography:value("biography"),
    relationships:value("relationships"),notes:value("notes")
  };
  if(record.image_url&&!validImage(record.image_url)){ $("form-error").textContent="Укажи корректную ссылку, начинающуюся с http:// или https://.";return; }
  $("save-character").disabled=true;
  $("save-character").textContent="Сохранение…";
  $("form-error").textContent="";
  const result=id ? await db.from("characters").update(record).eq("id",id) : await db.from("characters").insert(record);
  $("save-character").disabled=false;
  $("save-character").textContent="Сохранить";
  if(result.error){ $("form-error").textContent="Не удалось сохранить: "+result.error.message;return; }
  originalFormData=null;
  dialog.close();
  showNotice(id?"Изменения сохранены.":"Персонаж добавлен.");
  await loadCharacters();
});

// Режим рулетки: выбранные участники хранятся только в браузере и не меняют Supabase.
function rouletteParticipants(){ return rouletteIds.map(id=>characters.find(c=>String(c.id)===String(id))).filter(Boolean); }
function setRouletteIds(ids){
  if(wheelBusy) return;
  rouletteIds=[...new Set(ids.map(String))].filter(id=>characters.some(c=>String(c.id)===id));
  renderRouletteLibrary();
  renderRouletteSelected();
  drawWheel();
}
function renderRouletteLibrary(){
  const groups={male:$("roulette-male-list"),female:$("roulette-female-list"),other:$("roulette-other-list")};
  Object.values(groups).forEach(host=>host.innerHTML="");
  for(const c of characters){
    const included=rouletteIds.includes(String(c.id));
    const card=document.createElement("article"); card.className="roulette-card"+(included?" is-included":"")+(wheelBusy?" roulette-locked":""); card.draggable=!wheelBusy; card.dataset.id=c.id;
    const image=validImage(c.image_url)?`<img src="${safeText(c.image_url)}" alt="">`:`<span class="roulette-placeholder">✦</span>`;
    card.innerHTML=`${image}<div class="roulette-card-name">${safeText(c.name)}<span class="roulette-card-state">${included?"В рулетке":"Добавить"}</span></div>`;
    card.addEventListener("dragstart",e=>{if(wheelBusy){e.preventDefault();return;}e.dataTransfer.setData("text/plain",String(c.id));e.dataTransfer.effectAllowed="copy";});
    card.addEventListener("click",()=>{if(!wheelBusy)toggleRouletteCharacter(c.id);});
    const g=String(c.gender||"").toLowerCase(); (g.includes("муж")?groups.male:g.includes("жен")?groups.female:groups.other).appendChild(card);
  }
}

function renderRouletteSelected(){
  const host=$("roulette-selected");
  host.innerHTML="";
  const participants=rouletteParticipants();
  $("roulette-count").textContent=`${participants.length} участников`;
  $("roulette-empty").hidden=participants.length>0;
  for(const c of participants){
    const chip=document.createElement("span");
    chip.className="roulette-chip";
    chip.innerHTML=`${safeText(c.name)} <button type="button" aria-label="Исключить ${safeText(c.name)}">×</button>`;
    chip.querySelector("button").addEventListener("click",()=>toggleRouletteCharacter(c.id));
    host.appendChild(chip);
  }
}
function toggleRouletteCharacter(id){
  if(wheelBusy) return;
  const key=String(id);
  setRouletteIds(rouletteIds.includes(key)?rouletteIds.filter(x=>x!==key):[...rouletteIds,key]);
}
function drawWheel(){
  const canvas=$("roulette-wheel");
  if(!canvas) return;
  const ctx=canvas.getContext("2d");
  const list=rouletteParticipants();
  const size=canvas.width, center=size/2, radius=size/2-8;
  ctx.clearRect(0,0,size,size);
  if(!list.length){
    ctx.beginPath();ctx.arc(center,center,radius,0,Math.PI*2);ctx.fillStyle="#211d23";ctx.fill();
    ctx.fillStyle="#a69b9c";ctx.font="24px DM Sans";ctx.textAlign="center";ctx.fillText("Добавьте персонажей",center,center+92);
    return;
  }
  const step=Math.PI*2/list.length;
  const colors=["#6e4a43","#8b6254","#493a45","#765b6b","#5b4b3b","#8a7458","#554b5d","#765047"];
  list.forEach((c,i)=>{
    const start=-Math.PI/2+i*step, end=start+step;
    ctx.beginPath();ctx.moveTo(center,center);ctx.arc(center,center,radius,start,end);ctx.closePath();
    ctx.fillStyle=colors[i%colors.length];ctx.fill();
    ctx.strokeStyle="#d0a18a";ctx.lineWidth=2;ctx.stroke();
    ctx.save();ctx.translate(center,center);ctx.rotate(start+step/2);
    ctx.textAlign="right";ctx.fillStyle="#fff4ec";ctx.font=`${Math.max(11,Math.min(18,180/list.length))}px DM Sans`;
    const name=c.name.length>20?c.name.slice(0,18)+"…":c.name;
    ctx.fillText(name,radius-22,5);ctx.restore();
  });
  ctx.beginPath();ctx.arc(center,center,48,0,Math.PI*2);ctx.fillStyle="#19171d";ctx.fill();ctx.strokeStyle="#d0a18a";ctx.lineWidth=4;ctx.stroke();

}
function spinWheel(){
  const list=rouletteParticipants();
  if(wheelBusy) return;
  if(list.length<2){$("roulette-result").textContent=list.length===1?"Добавь хотя бы ещё одного персонажа.":"Сначала добавь персонажей в рулетку.";return;}
  wheelBusy=true;
  $("roulette-spin").disabled=true;
  $("roulette-winner").classList.remove("show");
  renderRouletteLibrary();renderRouletteSelected();
  const duration=Number($("roulette-duration").value)||5;
  const winnerIndex=window.crypto?.getRandomValues ? window.crypto.getRandomValues(new Uint32Array(1))[0] % list.length : Math.floor(Math.random()*list.length);
  const step=360/list.length;
  const desired=(360-(winnerIndex*step+step/2))%360;
  const current=((wheelRotation%360)+360)%360;
  const delta=(desired-current+360)%360;
  const extraTurns=5+Math.floor(Math.random()*8);
  wheelRotation+=360*extraTurns+delta;
  const canvas=$("roulette-wheel");
  canvas.style.transition=`transform ${duration}s cubic-bezier(.12,.72,.12,1)`;
  canvas.style.transform=`rotate(${wheelRotation}deg)`;
  window.setTimeout(()=>{
    const winner=list[winnerIndex];
    $("roulette-result").textContent=`Выпал персонаж: ${winner.name}`;
    const winnerPopup=$("roulette-winner"); winnerPopup.textContent=`✦ ${winner.name} ✦`; winnerPopup.classList.add("show");
    const winnerCard=[...document.querySelectorAll(".roulette-card")].find(el=>el.dataset.id===String(winner.id)); if(winnerCard){winnerCard.classList.remove("winner-pulse");void winnerCard.offsetWidth;winnerCard.classList.add("winner-pulse");}
    if($("roulette-mode").value==="elimination"){
      rouletteIds=rouletteIds.filter(id=>id!==String(winner.id));
      renderRouletteLibrary();renderRouletteSelected();drawWheel();
      if(rouletteIds.length===1){
        const last=rouletteParticipants()[0];
        $("roulette-result").textContent=`Последний оставшийся персонаж: ${last.name}`;
      } else if(rouletteIds.length===0){
        $("roulette-result").textContent=`Победитель: ${winner.name}`;
      }
    }
    wheelBusy=false;$("roulette-spin").disabled=false;renderRouletteLibrary();renderRouletteSelected();
  },duration*1000+80);
}
function enterRoulette(){
  document.body.classList.add("roulette-mode");
  rouletteView.hidden=false;
  renderRouletteLibrary();renderRouletteSelected();drawWheel();
  $("roulette-result").textContent="Выбери участников и запусти рулетку.";
}
function leaveRoulette(){
  document.body.classList.remove("roulette-mode");
  rouletteView.hidden=true;
}
$("open-roulette").addEventListener("click",enterRoulette);
$("back-to-catalog").addEventListener("click",leaveRoulette);
$("add-all-roulette").addEventListener("click",()=>{if(!wheelBusy)setRouletteIds(characters.map(c=>c.id));});
$("roulette-clear").addEventListener("click",()=>{if(wheelBusy)return;setRouletteIds([]);$("roulette-result").textContent="Список участников очищен.";});
$("roulette-spin").addEventListener("click",spinWheel);
const dropzone=$("roulette-dropzone");
dropzone.addEventListener("dragover",e=>{e.preventDefault();dropzone.classList.add("drag-over");});
dropzone.addEventListener("dragleave",e=>{if(!dropzone.contains(e.relatedTarget))dropzone.classList.remove("drag-over");});
dropzone.addEventListener("drop",e=>{
  e.preventDefault();dropzone.classList.remove("drag-over");
  if(wheelBusy) return;
  const id=e.dataTransfer.getData("text/plain");
  if(id && !rouletteIds.includes(id)) setRouletteIds([...rouletteIds,id]);
});

// Первоначальная загрузка и синхронизация Supabase Realtime.
loadCharacters();
db.channel("characters-live")
  .on("postgres_changes",{event:"*",schema:"public",table:"characters"},()=>loadCharacters())
  .subscribe(status=>console.log("Realtime status:",status));

// Сигнал присутствия посетителя — отдельно от Realtime-подписки.
async function sendPresence(){
  const {error}=await db.functions.invoke("track-visitor",{body:{}});
  if(error) console.warn("Ошибка отслеживания:",error.message);
}
sendPresence();
setInterval(sendPresence,30000);

// Блокируем прокрутку страницы под модальными окнами.
function updatePageScroll(){
  document.body.style.overflow=(dialog.open||detailDialog.open||unsavedDialog.open)?"hidden":"";
}
[dialog,detailDialog,unsavedDialog].forEach(el=>el.addEventListener("close",updatePageScroll));
const nativeShowModal=HTMLDialogElement.prototype.showModal;
HTMLDialogElement.prototype.showModal=function(){
  nativeShowModal.call(this);
  updatePageScroll();
};
