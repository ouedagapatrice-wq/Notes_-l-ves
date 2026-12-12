'use strict';
const CLASSES=['CP1','CP2','CE1','CE2','CM1','CM2'];
const m=(s,x=10)=>s.split(',').map(n=>[n,x]);
const CP=m('Lecture,Écriture,Dictée,Langage,Exercices sensoriels,Orthographe,Anglais,ECP,Récitation/Chant,Dessin');
const CE=m('Lecture,Dictée,Expression écrite,Vocabulaire,Grammaire,Conjugaison,Orthographe,SVT,Histoire/Géographie,Opérations,Problème,Dessin,Récitation/Chant,Anglais,ECP');
const CM=[...m('Lecture,Rédaction,Dictée,Présentation'),['Étude de texte',20],['Anglais',10],...m('Opérations,Problème,SVT,Histoire/Géographie',20),...m('ECP,Dessin,Récitation/Chant,Sports')];
const SUBJ={CP1:CP,CP2:CP,CE1:CE,CE2:CE,CM1:CM,CM2:CM};
const TABS=[['eleves','Élèves'],['notes','Notes'],['res','Résultats'],['annuel','Annuel'],['cartes','Cartes'],['reglages','Réglages']];
const blank=()=>({school:{nom:'École de Lô-Moulinia « B »',ceb:'CEB de Tiébélé',annee:'2026-2027',directeur:''},classes:Object.fromEntries(CLASSES.map(c=>[c,[]]))});
let S=blank(),cls='CP1',tab='eleves',tri=1,edit=null,cur=0,view='classement';

/* stockage */
let db;
const openDB=()=>new Promise((ok,ko)=>{const r=indexedDB.open('notes-ecole',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
const load=()=>new Promise((ok,ko)=>{const r=db.transaction('k').objectStore('k').get('s');r.onsuccess=()=>ok(r.result);r.onerror=()=>ko(r.error)});
function save(){
 if(!db)return;
 const t=db.transaction('k','readwrite');t.objectStore('k').put(S,'s');
 t.onabort=t.onerror=()=>alert("ATTENTION : l'enregistrement a échoué. Vérifiez la mémoire du téléphone et faites une sauvegarde.");
}

/* outils */
const $=s=>document.querySelector(s);
const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>v==null?'':(Math.round(v*100)/100).toFixed(2).replace('.',',');
const num=v=>v==null?'':String(v).replace('.',',');
const date=v=>v?v.split('-').reverse().join('/'):'';
const list=()=>S.classes[cls].slice().sort((a,b)=>(a.nom+' '+a.prenoms).localeCompare(b.nom+' '+b.prenoms,'fr'));
const full=p=>p.nom+' '+p.prenoms;

/* calculs : moyenne sur 10 = total / somme des coefficients (/10 = coef 1, /20 = coef 2) */
const coef=c=>SUBJ[c].reduce((s,x)=>s+x[1]/10,0);
function result(p,t){
 const n=(p.notes&&p.notes[t])||{};
 if(!SUBJ[cls].some(([k])=>n[k]!=null))return null;
 const total=SUBJ[cls].reduce((s,[k])=>s+(n[k]||0),0);
 return {total,moy:Math.round(total/coef(cls)*100)/100,n};
}
function rank(rows){
 rows.sort((a,b)=>b.moy-a.moy||full(a.p).localeCompare(full(b.p),'fr'));
 rows.forEach((r,i)=>{
  r.r=i&&rows[i-1].moy===r.moy?rows[i-1].r:i+1;
 });
 rows.forEach(r=>{const ex=rows.filter(x=>x.r===r.r).length>1;r.rang=(r.r===1?(r.p.sexe==='F'?'1re':'1er'):r.r+'e')+(ex?' ex':'')});
 return rows;
}
const ranked=t=>rank(list().map(p=>({p,...result(p,t)})).filter(r=>r.moy!=null));
function annual(){
 return rank(list().map(p=>{
  const t=[1,2,3].map(i=>result(p,i)?.moy??null),v=t.filter(x=>x!=null);
  return v.length?{p,t,nb:v.length,moy:Math.round(v.reduce((a,b)=>a+b,0)/v.length*100)/100}:null;
 }).filter(Boolean));
}

/* écrans */
function render(){
 $('#cls').value=cls;
 $('#nav').innerHTML=TABS.map(([k,l])=>`<button data-tab="${k}" class="${k===tab?'on':''}">${l}</button>`).join('');
 $('#app').innerHTML=screens[tab]();
}
const triSel=()=>`<div class="row">${[1,2,3].map(t=>`<button data-tri="${t}" class="${t===tri?'p':''}">Trimestre ${t}</button>`).join('')}</div>`;
const field=(n,l,v,type='text')=>`<label for="f_${n}">${l}</label><input id="f_${n}" name="${n}" type="${type}" value="${e(v)}">`;
const screens={
 eleves(){
  if(edit){
   const p=edit;
   return `<form id="form" class="card"><h3>${p.nom?'Modifier':'Nouvel'} élève — ${cls}</h3>
   ${field('nom','Nom',p.nom)}${field('prenoms','Prénoms',p.prenoms)}
   <label for="f_sexe">Sexe</label><select id="f_sexe" name="sexe">${['G','F'].map(s=>`<option value="${s}" ${p.sexe===s?'selected':''}>${s==='G'?'Garçon':'Fille'}</option>`).join('')}</select>
   ${field('naiss','Date de naissance',p.naiss,'date')}${field('lieu','Lieu de naissance',p.lieu)}${field('matricule','Matricule',p.matricule)}
   ${field('contact','Personne à prévenir en cas de besoin',p.contact)}${field('lien','Lien (père, mère, tuteur…)',p.lien)}${field('tel','Téléphone',p.tel,'tel')}
   <label for="photo">Photo (facultative)</label><input id="photo" type="file" accept="image/*">
   <div id="prev">${p.photo?`<img src="${e(p.photo)}" alt="photo" width="90"> <button type="button" data-act="nophoto">Retirer la photo</button>`:''}</div>
   <p class="row"><button class="p">Enregistrer</button><button type="button" data-act="cancel">Annuler</button>${p.nom?'<button type="button" class="d" data-act="del">Supprimer</button>':''}</p></form>`;
  }
  const l=list(),g=l.filter(p=>p.sexe==='G').length;
  return `<p>Effectif ${cls} : <b>${l.length}</b> (garçons ${g}, filles ${l.length-g})</p>
  <p class="row"><button class="p" data-act="new">+ Ajouter un élève</button></p>
  <details class="card"><summary>Ajouter toute une liste d'un coup</summary>
  <p class="muted">Un élève par ligne : NOM ; Prénoms ; G ou F ; date de naissance (jj/mm/aaaa) ; lieu. Vous pouvez aussi coller des colonnes copiées depuis Excel.</p>
  <textarea id="bulk" rows="6" placeholder="OUEDRAOGO ; Awa ; F ; 12/03/2019 ; Tiébélé"></textarea>
  <p><button data-act="bulk">Ajouter la liste</button></p></details>
  ${l.map((p,i)=>`<div class="card row"><div class="g">${i+1}. <b>${e(p.nom)}</b> ${e(p.prenoms)} <span class="muted">(${p.sexe})</span></div><button data-edit="${e(p.id)}">Modifier</button></div>`).join('')}`;
 },
 notes(){
  const l=list();
  if(!l.length)return `<p>Ajoutez d'abord les élèves de ${cls} dans l'onglet « Élèves ».</p>`;
  cur=Math.min(cur,l.length-1);
  const p=l[cur],n=p.notes?.[tri]||{};
  return `${triSel()}<p class="row"><button data-act="prev">◀</button><select id="who" class="g" style="width:auto" aria-label="Élève">${l.map((x,i)=>`<option value="${i}" ${i===cur?'selected':''}>${i+1}. ${e(full(x))}</option>`).join('')}</select><button data-act="next">▶</button></p>
  <div class="card notes">${SUBJ[cls].map(([k,x],i)=>`<label for="n${i}">${k} <span class="muted">/${x}</span></label><input id="n${i}" data-note="${k}" data-max="${x}" inputmode="decimal" value="${num(n[k])}">`).join('')}</div>
  <p id="sum" class="card">${summary(p)}</p>
  <p class="muted">Enregistrement automatique. Une case vide compte 0 ; un élève sans aucune note est considéré comme n'ayant pas composé.</p>`;
 },
 res(){
  const v=[['classement','Classement'],['notes','Relevé des notes'],['stat','Statistique'],['syn','Synoptique'],['recap','Récapitulatif']];
  return `${triSel()}<p><select id="view" aria-label="Tableau">${v.map(([k,l])=>`<option value="${k}" ${k===view?'selected':''}>${l}</option>`).join('')}</select></p>
  <p class="row"><button class="p" data-act="pdf">Enregistrer en PDF / Imprimer</button></p><div class="scroll">${report(view)}</div>`;
 },
 annuel(){return `<p class="row"><button class="p" data-act="pdfa">Enregistrer en PDF / Imprimer</button></p><p class="muted">* : élève n'ayant pas composé aux 3 trimestres ; la moyenne porte sur les trimestres composés.</p><div class="scroll">${report('annuel')}</div>`},
 cartes(){
  const l=list();
  if(!l.length)return `<p>Aucun élève en ${cls}.</p>`;
  return `<p class="muted">8 cartes par page A4. Sans photo, un cadre vide est prévu pour la coller.</p>
  <p class="row"><button class="p" data-act="cards">PDF de toute la classe (${l.length})</button></p>
  ${l.map(p=>`<div class="card row"><div class="g">${e(full(p))}</div><button data-card="${e(p.id)}">PDF</button></div>`).join('')}`;
 },
 reglages(){const s=S.school;
  return `<form id="school" class="card">${field('nom',"Nom de l'école",s.nom)}${field('ceb','CEB',s.ceb)}${field('annee','Année scolaire',s.annee)}${field('directeur','Nom du directeur / de la directrice',s.directeur)}<p><button class="p">Enregistrer</button></p></form>
  <div class="card"><h3>Sauvegarde</h3><p class="muted">Faites une sauvegarde après chaque saisie importante et gardez-la hors du téléphone (WhatsApp, clé USB, e-mail).</p>
  <p><button class="p" data-act="export">Télécharger la sauvegarde</button></p>
  <label for="imp">Restaurer une sauvegarde (remplace les données actuelles)</label><input id="imp" type="file" accept=".json,application/json"></div>`;
 }
};
function summary(p){
 const r=result(p,tri);
 if(!r)return 'Aucune note saisie.';
 const x=ranked(tri).find(a=>a.p.id===p.id);
 return `Total : <b>${fmt(r.total)}</b> / ${coef(cls)*10} — Moyenne : <b>${fmt(r.moy)}</b> / 10 — Rang : <b>${x.rang}</b>`;
}

/* tableaux */
const title=(t,period=`Trimestre ${tri}`)=>`<div class="head"><div>${e(S.school.ceb)} — <b>${e(S.school.nom)}</b></div><h2>${t} — ${cls}</h2><div>${period} — Année scolaire ${e(S.school.annee)}</div></div>`;
const table=(head,body)=>`<table><thead>${head}</thead><tbody>${body}</tbody></table>`;
const tr=c=>`<tr>${c.map(x=>`<td>${x}</td>`).join('')}</tr>`;
const gft=a=>[a.filter(r=>r.p.sexe==='G').length,a.filter(r=>r.p.sexe==='F').length,a.length];
const pct=(a,b)=>b.map((n,i)=>n?fmt(a[i]/n*100)+' %':'—');
function report(v){
 if(v==='annuel'){
  return table('<tr><th>Rang</th><th>Nom et prénoms</th><th>Sexe</th><th>Moy. T1</th><th>Moy. T2</th><th>Moy. T3</th><th>Moy. annuelle</th><th>Décision</th></tr>',
   annual().map(r=>`<tr><td>${r.rang}</td><td class="n">${e(full(r.p))}${r.nb<3?' *':''}</td><td>${r.p.sexe}</td>${r.t.map(x=>`<td>${fmt(x)}</td>`).join('')}<td><b>${fmt(r.moy)}</b></td><td></td></tr>`).join(''));
 }
 const R=ranked(tri),E=gft(R),ok=R.filter(r=>r.moy>=5);
 if(v==='classement')return table('<tr><th>Rang</th><th>Nom et prénoms</th><th>Sexe</th><th>Né(e) le</th><th>à</th><th>Total</th><th>Moyenne /10</th></tr>',
  R.map(r=>`<tr><td>${r.rang}</td><td class="n">${e(full(r.p))}</td><td>${r.p.sexe}</td><td>${date(r.p.naiss)}</td><td>${e(r.p.lieu)}</td><td>${fmt(r.total)}</td><td><b>${fmt(r.moy)}</b></td></tr>`).join(''));
 if(v==='notes'){
  const by=new Map(R.map(r=>[r.p.id,r]));
  return table(`<tr><th>N°</th><th>Nom et prénoms</th>${SUBJ[cls].map(([k,x])=>`<th>${k}<br>/${x}</th>`).join('')}<th>Total</th><th>Moy.</th><th>Rang</th></tr>`,
   list().map((p,i)=>{const r=by.get(p.id);return `<tr><td>${i+1}</td><td class="n">${e(full(p))}</td>${SUBJ[cls].map(([k])=>`<td>${num(r?.n[k])}</td>`).join('')}<td>${r?fmt(r.total):''}</td><td>${r?fmt(r.moy):''}</td><td>${r?r.rang:''}</td></tr>`}).join(''));
 }
 const per=([k,x])=>({k,x,ok:gft(R.filter(r=>(r.n[k]||0)>=x/2))});
 const three='<th>G</th><th>F</th><th>T</th>';
 if(v==='stat'){
  return `<p>Effectif ayant composé — Garçons : ${E[0]}, Filles : ${E[1]}, Total : ${E[2]}</p>`+
   table(`<tr><th rowspan="2">Matière</th><th colspan="3">Sous la moyenne</th><th colspan="3">Moyenne et plus</th></tr><tr>${three+three}</tr>`,
   SUBJ[cls].map(per).map(s=>tr([`${s.k} (/${s.x})`,...E.map((n,i)=>n-s.ok[i]),...s.ok])).join(''));
 }
 if(v==='syn')return table(`<tr><th rowspan="2">Matière</th><th colspan="3">Effectif</th><th colspan="3">Ayant obtenu la moyenne</th><th colspan="3">Pourcentage</th></tr><tr>${three+three+three}</tr>`,
  SUBJ[cls].map(per).map(s=>tr([s.k,...E,...s.ok,...pct(s.ok,E)])).join(''));
 const O=gft(ok);
 return table(`<tr><th>Indicateur</th>${three}</tr>`,
  tr(['Élèves inscrits',...gft(list().map(p=>({p})))])+tr(['Élèves ayant composé',...E])+tr(['Ayant obtenu la moyenne',...O])+tr(['Pourcentage de réussite',...pct(O,E)]))+
  `<p>Plus forte moyenne : <b>${R.length?fmt(R[0].moy):'—'}</b><br>Plus faible moyenne : <b>${R.length?fmt(R[R.length-1].moy):'—'}</b><br>Moyenne de la classe : <b>${R.length?fmt(R.reduce((a,r)=>a+r.moy,0)/R.length):'—'}</b></p>`;
}
const sign=()=>`<div class="sign"><span>L'enseignant(e)</span><span>Le Directeur / La Directrice<br>${e(S.school.directeur)}</span></div>`;
const card=p=>`<div class="id"><div class="t"><div>${e(S.school.ceb)} — ${e(S.school.nom)}</div><b>CARTE D'IDENTITÉ SCOLAIRE ${e(S.school.annee)}</b></div>
<div class="b"><div class="ph">${p.photo?`<img src="${e(p.photo)}" alt="">`:'Photo'}</div><div class="i">
<div>Nom : <b>${e(p.nom)}</b></div><div>Prénoms : <b>${e(p.prenoms)}</b></div><div>Sexe : ${p.sexe==='F'?'F':'M'} — Classe : ${cls}</div>
<div>Né(e) le : ${date(p.naiss)}</div><div>à : ${e(p.lieu)}</div><div>Matricule : ${e(p.matricule)}</div>
<div><b>En cas de besoin, prévenir :</b></div><div>${e(p.contact)}${p.lien?' ('+e(p.lien)+')':''}</div><div>Tél. : ${e(p.tel)}</div></div></div>
<div class="f"><span></span><span>Le Directeur / La Directrice</span></div></div>`;
function printDoc(html,orient){
 let st=$('#page');if(!st){st=document.createElement('style');st.id='page';document.head.append(st)}
 st.textContent=`@page{size:A4 ${orient};margin:8mm}`;
 $('#print').innerHTML=html;
 const imgs=[...$('#print').querySelectorAll('img')];
 Promise.all(imgs.map(i=>i.decode().catch(()=>{}))).then(()=>window.print());
}

/* actions */
function shrink(file){
 return new Promise((ok,ko)=>{const u=URL.createObjectURL(file),i=new Image();
  i.onload=()=>{const c=document.createElement('canvas');c.width=264;c.height=336;
   const k=Math.max(264/i.width,336/i.height),w=i.width*k,h=i.height*k;
   c.getContext('2d').drawImage(i,(264-w)/2,(336-h)/2,w,h);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',.8))};
  i.onerror=ko;i.src=u});
}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function parseDate(s){
 const a=/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(s||'');
 return a?`${a[3]}-${a[2].padStart(2,'0')}-${a[1].padStart(2,'0')}`:'';
}
function formToEdit(){const f=$('#form');if(f)for(const el of f.elements)if(el.name)edit[el.name]=el.value.trim()}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b)return;
 const d=b.dataset;
 if(d.tab){tab=d.tab;edit=null}
 else if(d.tri)tri=+d.tri;
 else if(d.edit)edit={...S.classes[cls].find(p=>p.id===d.edit)};
 else if(d.card)return printDoc(`<div class="cards">${card(S.classes[cls].find(p=>p.id===d.card))}</div>`,'portrait');
 else if(d.act){
  const a=d.act;
  if(a==='new')edit={id:uid(),nom:'',prenoms:'',sexe:'G',notes:{}};
  else if(a==='cancel')edit=null;
  else if(a==='nophoto'){formToEdit();delete edit.photo}
  else if(a==='del'){if(!confirm('Supprimer cet élève et toutes ses notes ?'))return;S.classes[cls]=S.classes[cls].filter(p=>p.id!==edit.id);edit=null;save()}
  else if(a==='prev')cur=Math.max(0,cur-1);
  else if(a==='next')cur=Math.min(list().length-1,cur+1);
  else if(a==='bulk'){
   let n=0;const bad=[];
   for(const line of $('#bulk').value.split('\n').filter(x=>x.trim())){
    const [nom,prenoms,sx,dn,lieu]=line.split(/[;\t]/).map(x=>x.trim());
    const s=(sx||'').toUpperCase()[0];
    if(!nom||!prenoms||!'GMF'.includes(s||'?')){bad.push(line);continue}
    S.classes[cls].push({id:uid(),nom,prenoms,sexe:s==='F'?'F':'G',naiss:parseDate(dn),lieu:lieu||'',notes:{}});n++;
   }
   save();render();
   alert(n+' élève(s) ajouté(s).'+(bad.length?'\nLignes non comprises :\n'+bad.join('\n'):''));return;
  }
  else if(a==='pdf')return printDoc(title({classement:'CLASSEMENT',notes:'RELEVÉ DES NOTES',stat:'TABLEAU STATISTIQUE',syn:'TABLEAU SYNOPTIQUE',recap:'TABLEAU RÉCAPITULATIF'}[view])+report(view)+sign(),view==='notes'?'landscape':'portrait');
  else if(a==='pdfa')return printDoc(title('RÉCAPITULATIF ANNUEL','Les 3 trimestres')+report('annuel')+sign(),'portrait');
  else if(a==='cards')return printDoc(`<div class="cards">${list().map(card).join('')}</div>`,'portrait');
  else if(a==='export'){
   const u=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'})),l=document.createElement('a');
   l.href=u;l.download=`sauvegarde-notes-${new Date().toISOString().slice(0,10)}.json`;l.click();setTimeout(()=>URL.revokeObjectURL(u),5000);return;
  }
 }
 render();
});
document.addEventListener('submit',async ev=>{
 ev.preventDefault();
 if(ev.target.id==='school'){for(const el of ev.target.elements)if(el.name)S.school[el.name]=el.value.trim();save();alert('Enregistré.');return}
 formToEdit();
 if(!edit.nom||!edit.prenoms)return alert('Le nom et les prénoms sont obligatoires.');
 const a=S.classes[cls],i=a.findIndex(p=>p.id===edit.id);
 i<0?a.push(edit):a[i]=edit;edit=null;save();render();
});
document.addEventListener('input',ev=>{
 const el=ev.target;if(!el.dataset.note)return;
 const t=el.value.trim().replace(',','.'),v=Number(t);
 const bad=t!==''&&(!/^\d+(\.\d*)?$/.test(t)||v>+el.dataset.max);
 el.classList.toggle('bad',bad);
 const p=list()[cur];p.notes??={};p.notes[tri]??={};
 if(bad||t==='')delete p.notes[tri][el.dataset.note];else p.notes[tri][el.dataset.note]=v;
 save();$('#sum').innerHTML=summary(p)+(bad?'<br><b style="color:#c00">Note incorrecte : elle n\'est pas enregistrée.</b>':'');
});
document.addEventListener('change',async ev=>{
 const el=ev.target;
 if(el.id==='cls'){cls=el.value;edit=null;cur=0;render()}
 else if(el.id==='who'){cur=+el.value;render()}
 else if(el.id==='view'){view=el.value;render()}
 else if(el.id==='photo'&&el.files[0]){
  try{const u=await shrink(el.files[0]);formToEdit();edit.photo=u;render()}catch{alert('Image illisible.')}
 }
 else if(el.id==='imp'&&el.files[0]){
  try{
   const d=JSON.parse(await el.files[0].text());
   if(!d.school||!CLASSES.every(c=>Array.isArray(d.classes?.[c])))throw 0;
   if(confirm('Remplacer toutes les données actuelles par cette sauvegarde ?')){S=d;save();render();alert('Sauvegarde restaurée.')}
  }catch{alert("Ce fichier n'est pas une sauvegarde valide.")}
 }
});

(async()=>{
 $('#cls').innerHTML=CLASSES.map(c=>`<option>${c}</option>`).join('');
 try{db=await openDB();S=(await load())||S;navigator.storage?.persist?.()}
 catch{alert("Impossible d'accéder à la mémoire du téléphone : les données ne seront pas enregistrées. Ouvrez l'application dans Chrome, hors navigation privée.")}
 render();
 if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js');
})();
