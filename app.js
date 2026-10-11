document.querySelectorAll('[data-rbm="phone"]').forEach(a=>{a.href=window.RBM.phoneHref;a.textContent=window.RBM.phoneDisplay;});
document.querySelectorAll('[data-rbm="whatsapp"]').forEach(a=>{a.href=window.RBM.whatsapp;});
document.querySelectorAll('[data-rbm="facebook"]').forEach(a=>{a.href=window.RBM.facebook;});
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');io.unobserve(e.target);}}),{threshold:.12});
document.querySelectorAll('.reveal').forEach(el=>io.observe(el));
const tI=document.getElementById('tab-ind'),tA=document.getElementById('tab-abo'),pI=document.getElementById('panel-ind'),pA=document.getElementById('panel-abo');
if(tI&&tA){const on='#6B8A7D';tI.onclick=()=>{pI.classList.remove('hidden');pA.classList.add('hidden');tI.style.background=on;tI.style.color='#fff';tA.style.background='';tA.style.color='';};tA.onclick=()=>{pA.classList.remove('hidden');pI.classList.add('hidden');tA.style.background=on;tA.style.color='#fff';tI.style.background='';tI.style.color='';};}
document.querySelectorAll('[data-lightbox]').forEach(img=>{img.addEventListener('click',()=>{const o=document.createElement('div');o.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;z-index:99;padding:1rem';o.innerHTML='<img src="'+img.src+'" style="max-height:90vh;max-width:92vw;border-radius:1rem">';o.onclick=()=>o.remove();document.body.appendChild(o);});});
