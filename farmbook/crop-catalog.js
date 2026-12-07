'use strict';
(() => {
  // Also exported by the Pages build as a small, versioned, read-only JSON API.
  const catalog = {
    version: 1,
    crops: [
      {name:'Bigas', aliases:['bigas','milled rice','white rice','rice']},
      {name:'Malagkit', aliases:['malagkit','glutinous rice','sticky rice']},
      {name:'Palay', aliases:['palay','paddy rice','unhusked rice']},
      {name:'Kamatis', aliases:['kamatis','tomato','tomatoes']},
      {name:'Talong', aliases:['talong','eggplant','eggplants']},
      {name:'Ube', aliases:['ube','purple yam']},
      {name:'Ube Jam', aliases:['ube jam','ube halaya','halayang ube','purple yam jam']},
      {name:'Mais', aliases:['mais','corn','maize']},
      {name:'Sibuyas', aliases:['sibuyas','onion','onions']},
      {name:'Saging', aliases:['saging','banana','bananas']},
      {name:'Kamote', aliases:['kamote','sweet potato','sweet potatoes']},
      {name:'Kalabasa', aliases:['kalabasa','squash']},
      {name:'Sitaw', aliases:['sitaw','string beans','yardlong beans']}
    ]
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports=catalog; return; }
  const endpoint='https://gabmac222.github.io/phil-agribuddy/api/v1/crops.json';
  const norm = text => String(text).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  let crops=catalog.crops, requested=false;
  function match(text) {
    const words=' '+norm(text)+' ';
    const hits=[];
    for (const crop of crops) {
      for (const alias of crop.aliases) {
        const phrase=' '+norm(alias)+' ';
        let pos=words.indexOf(phrase);
        while (pos!==-1) {
          hits.push({name:crop.name,alias,from:pos,to:pos+phrase.length});
          pos=words.indexOf(phrase,pos+1);
        }
      }
    }
    // "Sticky rice" is a single commodity. "Rice and tomatoes" needs a human choice.
    const whole=hits.filter(h=>!hits.some(x=>x.from<=h.from && x.to>=h.to && x.to-x.from>h.to-h.from));
    if (!whole.length || new Set(whole.map(h=>h.name)).size!==1) return null;
    return {name:whole[0].name, alias:whole[0].alias};
  }
  function valid(data) {
    return data?.version===1 && Array.isArray(data.crops) && data.crops.length>0 && data.crops.length<=256 &&
      data.crops.every(c=>typeof c?.name==='string' && c.name.length>0 && c.name.length<=60 &&
        Array.isArray(c.aliases) && c.aliases.length>0 && c.aliases.length<=20 &&
        c.aliases.every(a=>typeof a==='string' && a.length<=60 && norm(a)));
  }
  async function refresh() {
    if (requested || !navigator.onLine) return;
    requested=true;
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),3000);
    try {
      const res=await fetch(endpoint,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
      if (!res.ok) return;
      const data=await res.json();
      if (valid(data)) crops=data.crops;
    } catch { /* The bundled catalog is always ready, including offline. */ }
    finally { clearTimeout(timeout); }
  }
  window.FarmbookCrops={match,refresh};
})();
