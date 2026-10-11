document.querySelectorAll('[data-rbm="phone"]').forEach(a=>{a.href=window.RBM.phoneHref;a.textContent=window.RBM.phoneDisplay;});
document.querySelectorAll('[data-rbm="whatsapp"]').forEach(a=>{a.href=window.RBM.whatsapp;});
document.querySelectorAll('[data-rbm="facebook"]').forEach(a=>{a.href=window.RBM.facebook;});
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');io.unobserve(e.target);}}),{threshold:.12});
document.querySelectorAll('.reveal').forEach(el=>io.observe(el));
