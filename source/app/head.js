/* Runs before anything is drawn: colour mode, and what this device's app shell offers. */
(function(){
  const N=window.EGAndroid||null,W=typeof window.egOpen==="function";
  const kind=N?"android":W?"windows":"web";
  const read=()=>{try{const m=localStorage.getItem("eg-theme");return m==="light"||m==="dark"?m:"system"}catch(e){return"system"}};
  const mq=window.matchMedia?matchMedia("(prefers-color-scheme: dark)"):null;
  let sysDark=N?N.systemDark():null;
  const App=window.EG_APP={kind,
    theme:read(),
    dark(){return App.theme==="dark"||(App.theme==="system"&&(sysDark===null?!!(mq&&mq.matches):sysDark))},
    paint(){
      const d=App.dark();document.documentElement.setAttribute("data-theme",d?"dark":"light");
      const t=document.querySelector('meta[name="theme-color"]');if(t)t.content=d?"#18131f":"#f9f1e8";
      try{if(N)N.setDark(d);if(W)window.egDark(d)}catch(e){}
      if(App.onpaint)App.onpaint();
    },
    practised(d){try{if(N&&N.practised)N.practised(d)}catch(e){}}, // so the daily reminder stays quiet on days with practice
    setTheme(m){App.theme=m;try{localStorage.setItem("eg-theme",m)}catch(e){}App.paint()},
    systemDark(d){sysDark=!!d;App.paint()}, // Android reports changes itself
    open(url){if(N)N.open(url);else if(W)window.egOpen(url);else window.open(url,"_blank","noopener")},
    redirect:N?"englishgym://auth/callback":W?"http://127.0.0.1:47831/auth/callback":location.origin+location.pathname
  };
  App.paint();
  if(mq)mq.addEventListener("change",()=>App.paint());
  // Links leave the app in the normal browser.
  if(kind!=="web")document.addEventListener("click",e=>{const a=e.target.closest&&e.target.closest("a[href]");if(a&&/^https?:/.test(a.href)&&new URL(a.href).origin!==location.origin){e.preventDefault();App.open(a.href)}});
})();
