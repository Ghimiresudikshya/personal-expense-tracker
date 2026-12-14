const STORAGE_KEY = "spendwise_transactions_v1";
const categories = {
  expense: ["Food & Dining","Transport","Shopping","Bills & Utilities","Education","Health","Entertainment","Personal Care","Other"],
  income: ["Salary","Business","Freelance","Gift","Investment","Other"]
};
const palette = ["#478b6d","#d5a16e","#8b9dbe","#c58b9d","#83a7a0","#a18cc2","#d18b72","#92a66b"];
let transactions = loadTransactions();
let editingId = null;

const $ = id => document.getElementById(id);
const money = value => "NPR " + Number(value || 0).toLocaleString("en-NP",{minimumFractionDigits:2,maximumFractionDigits:2});
const todayISO = () => new Date().toISOString().slice(0,10);
const monthKey = date => date.slice(0,7);
const prettyDate = date => new Date(date+"T00:00:00").toLocaleDateString("en",{day:"numeric",month:"short",year:"numeric"});

function loadTransactions(){
  try { const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); return Array.isArray(data) ? data : []; }
  catch { return []; }
}
function save(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions)); }
function total(type, list=transactions){ return list.filter(t=>t.type===type).reduce((sum,t)=>sum+Number(t.amount),0); }
function currentMonth(){ return todayISO().slice(0,7); }

function render(){
  const income = total("income"), expenses = total("expense");
  $("balance").textContent = money(income-expenses);
  $("income").textContent = money(income);
  $("expenses").textContent = money(expenses);
  $("monthSpend").textContent = money(total("expense",transactions.filter(t=>monthKey(t.date)===currentMonth())));
  renderFilters(); renderTransactions(); renderCategories(); renderChart();
}
function renderFilters(){
  const months = [...new Set(transactions.map(t=>monthKey(t.date)))].sort().reverse();
  const select = $("monthFilter"), old = select.value;
  select.innerHTML = '<option value="all">All months</option>'+months.map(m=>`<option value="${m}">${new Date(m+"-02").toLocaleDateString("en",{month:"long",year:"numeric"})}</option>`).join("");
  if(months.includes(old)) select.value=old;
}
function renderTransactions(){
  const type = $("typeFilter").value, month = $("monthFilter").value;
  const list = transactions.filter(t=>(type==="all"||t.type===type)&&(month==="all"||monthKey(t.date)===month)).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt-a.createdAt);
  $("transactionRows").innerHTML = list.map(t=>`<tr>
    <td>${escapeHTML(t.description)}</td><td>${escapeHTML(t.category)}</td><td>${prettyDate(t.date)}</td>
    <td><span class="type-pill ${t.type}">${t.type==="income"?"Income":"Expense"}</span></td>
    <td class="right ${t.type==="income"?"positive":"negative"}">${t.type==="income"?"+":"−"} ${money(t.amount)}</td>
    <td><button class="delete-btn" data-delete="${t.id}" title="Delete transaction" aria-label="Delete transaction">×</button></td></tr>`).join("");
  $("noTransactions").style.display = list.length ? "none" : "block";
}
function renderCategories(){
  const list=transactions.filter(t=>t.type==="expense"&&monthKey(t.date)===currentMonth());
  const sums={}; list.forEach(t=>sums[t.category]=(sums[t.category]||0)+Number(t.amount));
  const entries=Object.entries(sums).sort((a,b)=>b[1]-a[1]), totalSpend=entries.reduce((s,e)=>s+e[1],0);
  $("categoryBreakdown").innerHTML=entries.length?entries.map(([name,value],i)=>`<div class="category-line"><div class="category-meta"><span>${escapeHTML(name)}</span><span>${money(value)} · ${Math.round(value/totalSpend*100)}%</span></div><div class="bar-track"><div class="bar-fill" style="width:${value/totalSpend*100}%;background:${palette[i%palette.length]}"></div></div></div>`).join(""):'<div class="empty-state">Add an expense this month to see your category breakdown.</div>';
}
function renderChart(){
  const canvas=$("monthlyChart"), ctx=canvas.getContext("2d"), year=Number($("chartYear").value);
  const rect=canvas.getBoundingClientRect(), dpr=window.devicePixelRatio||1;
  canvas.width=Math.max(1,rect.width*dpr);canvas.height=Math.max(1,rect.height*dpr);ctx.scale(dpr,dpr);
  const w=rect.width,h=rect.height,pad={top:14,right:8,bottom:8,left:38},cw=w-pad.left-pad.right,ch=h-pad.top-pad.bottom;
  const income=Array(12).fill(0),expense=Array(12).fill(0);
  transactions.forEach(t=>{const d=new Date(t.date+"T00:00:00");if(d.getFullYear()===year){(t.type==="income"?income:expense)[d.getMonth()]+=Number(t.amount);}});
  const max=Math.max(100,...income,...expense)*1.15;
  ctx.font="10px DM Sans";ctx.textAlign="right";ctx.textBaseline="middle";
  for(let i=0;i<=4;i++){const y=pad.top+ch*i/4;ctx.strokeStyle="#edf1ee";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(pad.left,y);ctx.lineTo(w-pad.right,y);ctx.stroke();ctx.fillStyle="#9aa59e";ctx.fillText(shortMoney(max*(1-i/4)),pad.left-8,y);}
  const group=cw/12,bw=Math.min(10,group*.27);
  for(let i=0;i<12;i++){const x=pad.left+group*i+group/2;const ih=income[i]/max*ch,eh=expense[i]/max*ch;ctx.fillStyle="#478b6d";roundRect(ctx,x-bw-1,pad.top+ch-ih,bw,ih,4);ctx.fill();ctx.fillStyle="#e3a08f";roundRect(ctx,x+1,pad.top+ch-eh,bw,eh,4);ctx.fill();}
  $("monthLabels").innerHTML=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"].map(m=>`<span>${m}</span>`).join("");
}
function shortMoney(n){return n>=100000?(n/100000).toFixed(1)+"L":n>=1000?(n/1000).toFixed(0)+"k":Math.round(n).toString();}
function roundRect(ctx,x,y,w,h,r){if(h<=0)return;ctx.beginPath();ctx.roundRect(x,y,w,Math.max(h,3),[Math.min(r,w/2),Math.min(r,w/2),0,0]);}
function escapeHTML(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function updateCategories(selected){
  const type=$("type").value;
  $("category").innerHTML=categories[type].map(c=>`<option ${c===selected?"selected":""}>${c}</option>`).join("");
}
function openDialog(transaction=null){
  editingId=transaction?.id??null;
  $("dialogTitle").textContent=transaction?"Edit transaction":"Add transaction";
  $("description").value=transaction?.description??"";
  $("amount").value=transaction?.amount??"";
  $("date").value=transaction?.date??todayISO();
  $("type").value=transaction?.type??"expense";
  updateCategories(transaction?.category);
  $("transactionDialog").showModal();
  $("description").focus();
}
function closeDialog(){$("transactionDialog").close();editingId=null;}
$("openAdd").addEventListener("click",()=>openDialog());
$("closeDialog").addEventListener("click",closeDialog);
$("cancelDialog").addEventListener("click",closeDialog);
$("type").addEventListener("change",()=>updateCategories());
$("typeFilter").addEventListener("change",renderTransactions);
$("monthFilter").addEventListener("change",renderTransactions);
$("chartYear").addEventListener("change",renderChart);
$("transactionRows").addEventListener("click",e=>{
  const button=e.target.closest("[data-delete]");if(!button)return;
  if(confirm("Delete this transaction?")){transactions=transactions.filter(t=>t.id!==button.dataset.delete);save();render();}
});
$("transactionForm").addEventListener("submit",e=>{
  e.preventDefault();
  const amount=Number($("amount").value);
  if(!Number.isFinite(amount)||amount<=0){alert("Please enter an amount greater than zero.");return;}
  const item={id:editingId||String(Date.now())+Math.random().toString(16).slice(2),description:$("description").value.trim(),amount,date:$("date").value,type:$("type").value,category:$("category").value,createdAt:Date.now()};
  if(!item.description||!item.date)return;
  if(editingId)transactions=transactions.map(t=>t.id===editingId?item:t);else transactions.push(item);
  save();closeDialog();render();
});
$("transactionRows").addEventListener("dblclick",e=>{
  const row=e.target.closest("tr");if(!row)return;
  const desc=row.cells[0].textContent, item=transactions.find(t=>t.description===desc);
  if(item)openDialog(item);
});
function init(){
  $("todayLabel").textContent=new Date().toLocaleDateString("en",{weekday:"short",day:"numeric",month:"short",year:"numeric"});
  const years=[...new Set([new Date().getFullYear(),...transactions.map(t=>new Date(t.date+"T00:00:00").getFullYear())])].sort((a,b)=>b-a);
  $("chartYear").innerHTML=years.map(y=>`<option value="${y}">${y}</option>`).join("");
  updateCategories();render();
}
window.addEventListener("resize",()=>renderChart());
init();
