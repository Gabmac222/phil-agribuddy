"use strict";
(() => {
  const roles = new Set(window.FarmbookData.roles);
  const prices = window.FarmbookPrices;
  const priceRows = () => prices.snapshot()?.observations || [];
  const $ = selector => document.querySelector(selector);
  const views = {market:["Market","Palengke","market"],post:["Post","Benta/Hanap","post"],chat:["Chat","Tawaran","chat"],advisory:["Advisory","DA/Gov","shield"],community:["Community","Updates","sprout"],guides:["Tutorials","How to","info"]};
  const categoryIcons = {All:"grid",Crops:"sprout",Logistics:"truck",Equipment:"tractor",Livestock:"pig",Capital:"coins",Inputs:"bag"};
  const paths = {
    search:'<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',
    market:'<path d="M3 9 5 4h14l2 5v2a3 3 0 0 1-4.5 2.5A3.1 3.1 0 0 1 12 13a3.1 3.1 0 0 1-4.5.5A3 3 0 0 1 3 11V9ZM5 14v6h14v-6M9 20v-4h4v4M3 9h18"/>',
    post:'<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8m-4-4h8"/>',
    chat:'<path d="M20.7 11.6a8.6 8.6 0 0 1-8.8 8.2c-1.5 0-2.9-.3-4.1-.9l-5 1.6 1.5-4.3A8.2 8.2 0 0 1 3 11.6a8.9 8.9 0 0 1 17.7 0Z"/><path d="M8 11.5h.1m3.9 0h.1m3.9 0h.1" stroke-width="2.6"/>',
    shield:'<path d="M12 2.8c2 2.1 5.8 3.2 8 3.9v5.2c0 4.5-4 7.8-8 10-4-2.2-8-5.5-8-10V6.7c2.2-.7 6-1.8 8-3.9Z"/><path d="m8.4 11.7 2.6 2.6 4.8-5"/>',
    chevron:'<path d="m7 9 5 5 5-5"/>',next:'<path d="m9 6 6 6-6 6"/>',
    sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    plus:'<path d="M12 5v14M5 12h14"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',
    grid:'<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.4"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.4"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.4"/><rect x="14" y="14" width="6.5" height="6.5" rx="1.4"/>',
    sprout:'<path d="M12 21v-8M12 16C5 16 3 12 3 7c6 0 9 3 9 9Zm0-3c0-7 4-10 10-10 0 7-4 10-10 10Z"/>',
    tractor:'<circle cx="7" cy="16" r="4.5"/><circle cx="18.5" cy="18" r="2.8"/><path d="M5.5 11V5h6l2.5 8h4l2 2m-9 3h4M4 5h9m4 8V8"/>',
    pig:'<path d="m7 7-1-4 5 3c4-.9 8 .7 9 4l2 1v4l-2 1-1 4h-3l-.7-2h-5L9 20H6l-1-4C2 13 3 9 7 7Z"/><path d="M4 11q-3-1-2-4m14.5 3h.1"/>',
    coins:'<ellipse cx="9" cy="7" rx="6.5" ry="3"/><path d="M2.5 7v4c0 2.3 5.6 3.7 9 2.4m-9-2.4v4c0 2 4.8 3.4 8 2.8m4.8-11v2"/><ellipse cx="16.5" cy="13" rx="5" ry="2.7"/><path d="M11.5 13v4.8c0 3.6 10 3.6 10 0V13"/>',
    bag:'<path d="m8 7-2-4h12l-2 4 4 9c1 3-1 5-4 5H8c-3 0-5-2-4-5l4-9Z"/><path d="M8 7h8m-6 7 2 2 3-4"/>',
    truck:'<path d="M2 5h13v12H2zm13 4h4l3 4v4h-7"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
    filter:'<path d="M3 7h7m4 0h7M3 17h12m4 0h2"/><circle cx="12" cy="7" r="2"/><circle cx="17" cy="17" r="2"/>',
    bookmark:'<path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5v16L12 17l-6 3.5Z"/>',
    pin:'<path d="M19.5 10c0 5.5-7.5 11-7.5 11S4.5 15.5 4.5 10a7.5 7.5 0 0 1 15 0Z"/><circle cx="12" cy="10" r="2.3"/>',
    user:'<circle cx="12" cy="8" r="3.7"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
    wheat:'<path d="M4 21 18 7m-8 8C6 15 5 12 5 9c4 .3 6 2 5 6Zm4-4c-3-1.5-3.5-4.7-2.8-7.5 3 1.2 4 3.5 2.8 7.5Zm-4 4c2-3 5-3.3 8-2.7-1 3.4-4.4 5.1-8 2.7Zm8-8c-1-3 1-4.7 3-5 .4 2.5-.7 4.4-3 5Z"/>',
    tomato:'<path d="M12 8c-4.8-3-9-.1-9 5.1 0 5.2 4.3 8 9 8s9-2.8 9-8c0-5.2-4.2-8.1-9-5.1Z"/><path d="m7.8 5 4.2 3 4-3m-5.5 6 1.5-3 2.4 2.5M12 8c0-3 .5-4.5 2-6"/>',
    eggplant:'<path d="M16 7c3.8 1.7 4.7 5.4 2.2 8.7C15 20.5 8 21.5 4.6 21.2c-2-.1-2.4-1.6-.7-2.7 4.5-3 5.2-6.3 7.3-9.1 1.7-2.3 3-3.1 4.8-2.4Z"/><path d="m13 6 2 2.5-.8 3.2 3-1.8 3.1 1.4-1.2-3.8M16 7c0-2 1-3.5 3.6-4.5"/>',
    chart:'<path d="M4 4v16h17M8 15v-4m5 4V7m5 8v-6"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.1"/>',
    tag:'<path d="M3.5 4h8l9 9-7 7-10-9Z"/><circle cx="8" cy="8" r=".8"/>', deal:'<path d="M3 6h3l2 9h10l2-6H7m3 10h.1m7 0h.1"/>',
    leaf:'<path d="M4 19C0 9 10 3 21 3c0 11-7 20-17 16Zm0 0L15 9"/>',
    cloud:'<path d="M7 17H6a4 4 0 1 1 1-7.9 5.5 5.5 0 0 1 10.4-.1A4 4 0 1 1 18 17h-1m-7 1-1 3m5-3-1 3"/>',
    trend:'<path d="m3 16 7-7 4 4 7-8m-6 0h6v6"/>',down:'<path d="m5 6 11 11m-8 0h8V9"/>',
    stock:'<path d="m3.5 7 8.5-4 8.5 4v10L12 21l-8.5-4V7Zm0 0 8.5 4 8.5-4M12 11v10"/>',
    photo:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.3"/><path d="m4 17 5-5 4 4 3-3 5 5"/>'
  };
  function icon(name,size=20) {
    return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(paths[name] || paths.leaf)+'</svg>';
  }
  const h = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const money = n => "₱" + Number(n).toLocaleString("en-PH",{maximumFractionDigits:2});
  const load = (key, fallback) => { try { return JSON.parse(localStorage.getItem("farmbook."+key)) ?? fallback; } catch { return fallback; } };
  const save = (key,value) => {try { localStorage.setItem("farmbook."+key,JSON.stringify(value)); } catch {toast("Storage is unavailable. Changes last for this visit.");}};
  const previousRole = load("role", null);
  let role = previousRole || "Farmer";
  if (!roles.has(role)) role = "Farmer";
  let custom = load("listings",[]), saved = [], view = "market";
  if (!Array.isArray(custom)) custom = [];
  if (!Array.isArray(saved)) saved = [];
  const backend = window.FarmbookBackend;
  const photoCache = new Map(), photoReads = new Map();
  const connection = backend?.connection() || "device";
  const isShared = () => connection !== "device";
  let session = {mode:isShared() ? "connecting" : "local"};
  let sharedListings = [], sharedThreads = [];
  const registered = () => Boolean(session.account && !session.account.isAnonymous);
  const sharedProfileReady = () => registered() && Boolean(session.account.profile);
  const localScope = () => isShared() ? connection+"."+(session.uid || "pending") : "";
  const scopedKey = key => localScope() ? key+"."+localScope() : key;
  let loadedUid = "", pendingRole = null;
  let personal = isShared() ? {} : load("profile", {});
  if (!isShared()) saved = load("saved",[]);
  if (!Array.isArray(saved)) saved=[];
  function restoreMemberState() {
    if (!session.uid) return;
    if (loadedUid!==session.uid) {
      const legacyKey="preAccountsOwner."+connection;
      const legacyOwner=load(legacyKey,null);
      const ownsLegacy=session.account?.isAnonymous && (!legacyOwner || legacyOwner===session.uid);
      if (ownsLegacy && !legacyOwner) {
        for (const memberRole of roles) {
          for (const type of ["draft","chats"]) {
            const oldKey="flows."+type+"."+memberRole;
            const legacy=load(oldKey,null);
            if (legacy!==null && load(scopedKey(oldKey),null)===null) save(scopedKey(oldKey),legacy);
          }
        }
        save(legacyKey,session.uid);
      }
      saved=load(scopedKey("saved"),ownsLegacy ? load("saved",[]) : []);
      if (!Array.isArray(saved)) saved=[];
      personal=load(scopedKey("profile"),ownsLegacy ? load("profile",{}) : {});
      role=pendingRole || load(scopedKey("role"),ownsLegacy ? previousRole : null) || "Farmer";
      if (!roles.has(role)) role="Farmer";
      if (!personal || typeof personal!=="object") personal={};
      loadedUid=session.uid;
      save(scopedKey("role"),role);
      pendingRole=null;
    }
    if (registered() && session.account.profile) {
      const accountProfile=session.account.profile;
      personal={name:accountProfile.name,place:accountProfile.place};
      if (roles.has(accountProfile.role)) role=accountProfile.role;
    }
  }
  if (!personal || typeof personal !== "object") personal = {};
  function profile() {
    const name = personal.name || "Guest";
    return {name, place:personal.place || "", short:name.split(" ")[0],
      initials:name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join("").toUpperCase()};
  }
  async function updateProfile(name,place) {
    if (registered()) await backend.saveProfile({name,place,role});
    else if (isShared() && !session.uid) throw new Error("Wait for the market to connect.");
    personal = {name,place}; save(scopedKey("profile"),personal);
    header(); if(inMarket()) market();
  }
  function changeConnection(value) {
    try {
      localStorage.setItem("farmbook.connection",value);
      location.reload();
    } catch { toast("Enable device storage to change markets."); }
  }
  // A practice photo shares one storage write with its listing. Keep the bytes out of chats and feed records.
  const listings = () => isShared() ? sharedListings : custom.map(({localPhoto, ...record}) => record);
  function storePracticeListings(rows, requireStorage) {
    try {
      localStorage.setItem("farmbook.listings", JSON.stringify(rows));
    } catch {
      if (requireStorage) {
        throw Object.assign(new Error("This photo does not fit on this device."), {code:"storage-full"});
      }
      toast("Storage is unavailable. Changes last for this visit.");
    }
    custom = rows;
  }
  const stateLabel = () => ({local:"This device", connecting:"Connecting…", online:connection==="cloud"?"Shared market":"Local test market", error:"Connection unavailable"})[session.mode] || "Connecting…";
  function refreshNetwork() {
    const feedback=$("#connection-feedback");
    feedback.hidden=session.mode!=="error";
    feedback.querySelector("span").textContent="The shared market is unavailable. Your drafts are saved on this device.";
    const label = $("#market-connection"); if (label) label.textContent = stateLabel();
    if (view==="chat" && !observer()) Flows.renderChat($("#main"));
  }
  const emptyFilters = () => ({category:"All",kind:"All",place:"All",saved:false,mine:false,opportunities:false,query:""});
  let filters = emptyFilters();
  let marketSpace = "market";
  const inMarket = () => view==="market" || view==="retail";
  function enterMarketSpace(next) {
    if (next===marketSpace) return;
    marketSpace=next;
    filters=emptyFilters();
    $("#search").value="";
  }
  const workspaces = {
    Farmer:{title:"Ang iyong",accent:"Palengke.",description:"Sell your harvest, find buyers, or ask for farm support.", primary:"Sell my harvest",intent:"cropSale",browse:"Find crop buyers",match:i=>i.kind==="Buying" && i.category==="Crops"},
    Transporter:{title:"Farm",accent:"logistics.",description:"Offer hauling on your route, find pickup requests, or buy harvests directly from farmers.",primary:"Offer hauling",intent:"hauling",browse:"Find hauling requests",match:i=>i.category==="Logistics" && i.kind==="Looking for"},
    Buyer:{title:"Buyer",accent:"market.",description:"Set your buying price and find growers who can supply your order.",primary:"Post buying request",intent:"cropBuy",browse:"Find crop sellers",match:i=>i.kind==="Selling" && i.category==="Crops"},
    Seller:{title:"Supply &",accent:"rentals.",description:"Offer farm inputs or machinery and find growers who need them.",primary:"Post farm supplies",intent:"inputs",browse:"Find supply requests",match:i=>i.kind==="Looking for" && ["Inputs","Equipment"].includes(i.category)},
    Observer:{title:"Observer /",accent:"Student mode.",description:"Explore farm listings, compare official prices, and learn how trading works.",match:()=>false},
    Investor:{title:"Farm",accent:"funding.",description:"Find growers seeking capital and discuss amounts and terms directly.",primary:"Post funding offer",intent:"lend",browse:"Find funding requests",match:i=>i.kind==="Looking for" && i.category==="Capital"}
  };
  const dialogFilterLabels = () => [
    filters.kind !== "All" && filters.kind,
    filters.place !== "All" && filters.place,
    filters.saved && "Saved only",
    filters.mine && "My listings"
  ].filter(Boolean);
  let timer;
  function toast(message) {
    clearTimeout(timer);
    $("#toast").textContent = message;
    $("#toast").classList.add("show");
    timer = setTimeout(() => $("#toast").classList.remove("show"),2700);
  }
  function header() {
    const p = profile();
    const accountButton=$("#account-pill");
    accountButton.textContent=registered() ? p.initials : "Sign in";
    accountButton.setAttribute("aria-label",registered() ? "Open my account" : "Sign in or register");
    accountButton.classList.toggle("member",registered());
    $("#role-pill").innerHTML = icon(({Farmer:"sprout",Transporter:"truck",Buyer:"market",Seller:"tractor",Investor:"coins"})[role],19)+'<span>'+(role==="Observer"?"Observer":role==="Transporter"?"Logistics":role)+'</span>'+icon("chevron",15);
    $("#role-pill").setAttribute("aria-label","Choose your role. Current role "+role);
    const nav = $("#navigation");
    const isObserver = observer();
    $("#basket-pill").hidden=isObserver;
    nav.innerHTML = Object.entries(views).filter(([key])=>!isObserver || (key!=="post" && key!=="chat"))
      .map(([key,[name,sub,glyph]]) => '<a href="#'+key+'" '+((view===key || (key==="market" && view==="retail"))?'aria-current="page"':'')+'>'+icon(glyph,22)+'<span>'+name+'<small>'+sub+'</small></span></a>').join("");
  }
  const observer = () => role === "Observer";
  function showPost() {
    if (observer()) { $("#main").innerHTML = '<section class="empty"><h1>Observer / Student mode</h1><p>Browse the market, read community updates, or follow the tutorials.</p><a href="#guides">Open tutorials</a></section>'; return; }
    if (isShared() && !session.uid) {
      const title=session.mode==="error" ? "Market connection unavailable" : "Connecting to your market…";
      $("#main").innerHTML='<section class="empty"><h1>'+title+'</h1><p>Your post composer will open when your account is ready. For offline practice, choose This device only.</p><button class="outline" data-act="settings">Market connection</button></section>';
      return;
    }
    if (isShared() && !sharedProfileReady()) {
      $("#main").innerHTML='<section class="empty"><h1>Complete your account to post</h1><p>Enter your name and municipality so buyers and sellers know who they are dealing with.</p><button class="outline" data-act="account">Open account</button></section>';
      return;
    }
    if (["Buyer","Transporter","Investor"].includes(role)) window.FarmbookCrops.refresh();
    Flows.renderPost($("#main"));
  }
  function show(viewName,focus=false) {
    AgriBuddy.stopFeed();
    view = viewName==="retail" || Object.hasOwn(views,viewName) ? viewName : "market";
    if (inMarket()) enterMarketSpace(view);
    header();
    document.title = "Agri Buddy · "+(view==="retail" ? "Retail Place" : views[view][1]);
    if (inMarket()) market();
    else if (view==="community") AgriBuddy.community();
    else if (view==="guides") AgriBuddy.guides();
    else if (view==="post") showPost();
    else if (view==="chat" && observer()) { $("#main").innerHTML = '<section class="empty"><h1>Observer / Student mode</h1><p>Switch roles to send or read private messages.</p></section>'; }
    else ({chat:Flows.renderChat,advisory:Flows.renderAdvisory})[view]($("#main"));
    if (focus) { $("#main").focus({preventScroll:true}); window.scrollTo(0,0); }
  }
  function go(next) {
    if (location.hash==="#"+next) show(next,true);
    else location.hash=next;
  }
  async function setRole(next) {
    if (!roles.has(next)) return;
    if (registered()) {
      const {name,place}=profile();
      try { await backend.saveProfile({name,place,role:next}); }
      catch { toast("Could not save your role. Please try again."); return; }
    }
    role = next;
    if (isShared() && !session.uid) pendingRole=next;
    else save(scopedKey("role"),role);
    filters=emptyFilters(); $("#search").value="";
    if (inMarket() && location.hash!=="#welcome") show(view); else go("market");
  }
  async function addListing(item, photoDataUrl, videoFile) {
    if (observer()) throw new Error("Switch roles to post a listing.");
    if (isShared()) {
      if (session.mode !== "online") throw new Error("Connection unavailable. Check the market connection and try again.");
      if (!sharedProfileReady()) throw new Error("Complete your account before posting.");
      await backend.createListing(item, photoDataUrl, videoFile);
    } else {
      if (photoDataUrl && !FarmbookListingPhotos.isValid(photoDataUrl)) throw new Error("Choose a new listing photo.");
      const record = photoDataUrl ? {...item, hasPhoto:true, localPhoto:photoDataUrl} : item;
      storePracticeListings([record, ...custom.filter(row=>row.id!==item.id)], Boolean(photoDataUrl));
    }
    filters=emptyFilters(); $("#search").value="";
  }
  function market() {
    const identity=profile(), work=workspaces[role];
    const retail=view==="retail";
    const filterCount=dialogFilterLabels().length;
    const filterButton='<button class="outline filter-button" data-act="filter">'+icon("filter",18)+' Filters'+(filterCount?' ('+filterCount+')':'')+'</button>';
    const switcher='<nav class="market-spaces" aria-label="Market sections"><a href="#market" '+(!retail?'aria-current="page"':'')+'>'+icon("sprout",17)+' Farm market</a><a href="#retail" '+(retail?'aria-current="page"':'')+'>'+icon("market",17)+' Retail Place</a><button type="button" class="prices-entry" data-act="prices" aria-haspopup="dialog">'+icon("chart",17)+' Prices</button></nav>';
    if (retail) {
      const post=(role==="Farmer" || role==="Seller") ? '<div class="workspace-actions"><button class="hero-action" data-act="retail-post">'+icon("plus",18)+' Post retail item</button></div>' : '';
      $("#main").innerHTML=switcher+'<section class="hero retail-hero"><div class="hero-content"><h1>Retail <em>Place.</em></h1><p class="hero-sub">Bili ng tingi. Shop farm goods by the kilo, jar or bundle for local pickup.</p>'+post+'</div></section><section class="feed retail-feed" aria-labelledby="feed-title"><div class="section-heading"><div class="feed-title"><h2 id="feed-title">Shop local</h2><span id="feed-count" aria-live="polite"></span></div>'+filterButton+'</div><div id="active-filters" class="active-filters" hidden></div><div id="cards"></div><button class="market-connection" data-act="settings">Market connection · <span id="market-connection">'+stateLabel()+'</span></button></section>';
      results();
      return;
    }
    const roleAction = role==="Farmer" ? '<button class="hero-secondary" data-act="request-hauling">Request hauling</button>' :
      role==="Transporter" ? '<a class="hero-secondary" href="#chat">Track deliveries</a>' : '';
    const actions = observer() ? '<a class="hero-action" href="#guides">Open tutorials</a>' :
      '<div class="workspace-actions"><button class="hero-action" data-act="role-post">'+icon("plus",19)+' '+work.primary+'</button><button class="hero-secondary" data-act="opportunities">'+work.browse+'</button>'+roleAction+'</div>';
    $("#main").innerHTML=switcher+'<section class="hero"><div class="hero-content"><p class="greeting">'+icon("sun",18)+' MAGANDANG ARAW, '+h(identity.short.toLocaleUpperCase())+'</p><h1>'+work.title+' <em>'+work.accent+'</em></h1><p class="hero-sub">'+work.description+'</p>'+actions+'</div>'+(identity.place?'<span class="hero-location">'+icon("pin",16)+h(identity.place)+', PH</span>':'')+'</section>'+
    '<div class="market-layout"><section class="feed" aria-labelledby="feed-title"><div class="section-heading"><div class="feed-title"><h2 id="feed-title">Market feed</h2><span id="feed-count" aria-live="polite"></span></div>'+filterButton+'</div><div class="chips" aria-label="Listing category">'+Object.entries(categoryIcons).map(([name,glyph])=>'<button data-cat="'+name+'" aria-pressed="'+(filters.category===name)+'">'+icon(glyph,17)+(name==="All"?"All listings":name)+'</button>').join("")+'</div>'+(filters.opportunities?'<button class="match-summary" data-act="reset">'+work.browse+' · Show all listings</button>':'')+'<div id="active-filters" class="active-filters" hidden></div><div id="cards"></div><button class="market-connection" data-act="settings">Market connection · <span id="market-connection">'+stateLabel()+'</span></button></section>'+sidebar()+'</div>';
    results();
    refreshMarketPrices();
  }
  function watchContent() {
    const seen=new Set();
    const scope=profile().place;
    const ranked=priceRows().filter(r=>r.priceType==="farmgate").sort((a,b)=>
      Number(prices.isStale(a))-Number(prices.isStale(b)) ||
      prices.areaRank(scope,b)-prices.areaRank(scope,a) || b.periodEnd.localeCompare(a.periodEnd));
    const rates=ranked.filter(r=>{
      if (seen.has(r.commodity)) return false;
      seen.add(r.commodity); return true;
    }).slice(0,3);
    return '<div class="panel-heading"><span class="panel-glyph">'+icon("chart",23)+'</span><h2>Farmgate watch</h2></div>'+
      (rates.length ? '<div class="rate-list">'+rates.map(r=>'<div class="rate"><div><strong>'+h(r.label)+'</strong><small>'+h(r.area)+' · '+h(prices.periodLabel(r))+'</small><small>'+h(r.agency)+(prices.isStale(r)?' · Older report':'')+'</small></div><b>'+money(r.price)+'<small>/kg</small></b></div>').join("")+'</div>' : '<p class="panel-sub">No official farmgate report is available yet.</p>')+
      '<button class="panel-footer" data-act="prices" aria-haspopup="dialog">View all prices and sources '+icon("next",16)+'</button>';
  }
  function sidebar() {
    return '<aside class="side"><section class="panel watch">'+watchContent()+'</section>'+
    '<section class="panel notice"><div class="notice-label">'+icon("shield",17)+' GOVERNMENT ADVISORY</div><h2>El Niño outlook</h2><p>Check the PAGASA outlook before planning your next planting.</p><button data-act="weather">Read advisory '+icon("next",16)+'</button></section>'+
    '<button type="button" class="panel feature-film-link" data-act="film" aria-haspopup="dialog"><img src="assets/guide-media/agribuddy-portrait.webp" alt="" width="55" height="62" loading="lazy"><span><strong>Make a deal on Agri Buddy</strong><small>Watch the app demo · 30 sec</small></span><span class="film-play" aria-hidden="true">▶</span></button></aside>';
  }
  function score(item) {
    const real=Boolean(item.ownerUid || custom.some(x=>x.id===item.id));
    if (isMine(item)) return -3;
    return (real ? -2 : 0) - Number(workspaces[role].match(item))*0.5;
  }
  function isMine(item) {
    return item.ownerUid ? item.ownerUid===session.uid : custom.some(row=>row.id===item.id);
  }
  function myListings() {
    enterMarketSpace("market");
    filters={...emptyFilters(),mine:true}; $("#search").value="";
    go("market");
    requestAnimationFrame(()=>$(".feed")?.scrollIntoView({block:"start"}));
  }
  async function toggleAvailability(btn) {
    const item=listings().find(row=>String(row.id)===btn.dataset.availability);
    if (!item || !isMine(item)) return;
    btn.disabled=true;
    const available=Boolean(item.closed);
    try {
      if (item.ownerUid) await backend.setAvailability(item,available);
      else storePracticeListings(custom.map(row=>row.id===item.id ? {...row,closed:!available} : row), false);
      if (inMarket()) results();
      toast(available?"Listing is available again":"Listing marked unavailable");
    } catch { btn.disabled=false; toast("Could not update availability. Try again."); }
  }
  function matches(item) {
    if (view==="retail" ? !item.retail : item.retail && !filters.mine && !filters.saved) return false;
    return (!filters.opportunities || workspaces[role].match(item))
      && (filters.mine ? isMine(item) : !item.closed)
      && (filters.category==="All" || item.category===filters.category)
      && (filters.kind==="All" || item.kind===filters.kind)
      && (filters.place==="All" || item.place===filters.place)
      && (!filters.saved || saved.includes(item.id))
      && [item.title,item.place,item.person,item.category,item.kind,item.role==="Transporter" ? item.role : "",item.detail,item.destination,item.retail?.shop,item.retail?.pickup].join(" ").toLowerCase().includes(filters.query.trim().toLowerCase());
  }
  function results() {
    const list=listings().filter(matches).sort((a,b)=>score(a)-score(b));
    $("#feed-count").textContent=list.length+" listing"+(list.length===1?"":"s");
    const labels = [
      filters.category !== "All" && filters.category,
      ...dialogFilterLabels(),
      filters.query.trim() && '“' + filters.query.trim() + '”'
    ].filter(Boolean);
    const summary = $("#active-filters");
    summary.hidden = !labels.length;
    summary.innerHTML = labels.length
      ? '<span>Filtered by '+h(labels.join(" · "))+'</span><button class="outline" data-act="reset">Clear filters</button>'
      : '';
    const hasListings = listings().some(item => view==="retail" ? item.retail && !item.closed : !item.retail && !item.closed);
    if (!hasListings && !labels.length && !filters.query && !filters.mine && !filters.saved) {
      $("#cards").innerHTML='<div class="empty"><h3>No listings yet</h3><p>New member listings will appear here.</p></div>';
      return;
    }
    $("#cards").innerHTML=list.length?list.map(card).join(""):'<div class="empty">'+icon("search",31)+'<h3>No matching listings</h3><p>Try changing your search or filters.</p>'+(labels.length?'':'<button class="outline" data-act="reset">Clear filters</button>')+'</div>';
  }
  function comparison(item, result) {
    if (result.status==="inapplicable") return '<span class="neutral-meta">'+icon("stock",14)+h(item.quantity)+'</span>';
    let label="No matching farmgate price", tone="unmatched", glyph="info";
    if (result.status==="stale") label="Older farmgate report";
    if (result.status==="unit") label="No price for this unit";
    if (result.status==="match") {
      const delta=Math.round((item.price-result.row.price)*100)/100;
      tone=delta<0?"below":"above";
      glyph=delta<0?"down":"trend";
      label=delta===0?"At farmgate price":money(Math.abs(delta))+" "+(delta<0?"below":"above")+" farmgate";
    }
    const context=result.row ? '<small>'+h(result.row.area)+' · '+h(prices.periodLabel(result.row))+'</small>' : '';
    return '<div class="price-comparison"><button type="button" class="comparison '+tone+'" data-price-item="'+h(item.id)+'" aria-haspopup="dialog">'+icon(glyph,14)+h(label)+'</button>'+context+'</div>';
  }
  function card(item) {
    const isSaved=saved.includes(item.id);
    const reference=prices.match(item,priceRows());
    const kindIcon=({"Selling":"tag","Buying":"deal","Looking for":"search","Funding":"coins","For rent":"tractor"})[item.kind] || "tag";
    const imagePath=String(item.image||"");
    const manage=isMine(item) ? '<div class="owner-actions"><span>'+ (item.closed?'Unavailable':'Your listing')+'</span><button type="button" data-availability="'+h(item.id)+'">'+(item.closed?'Make available':'Mark unavailable')+'</button></div>':'';
    const detailLabel=item.category==="Capital" ? "Funding details" : "Listing details";
    const description=item.detail ? '<details class="listing-details"><summary>'+detailLabel+'</summary><p>'+h(item.detail)+'</p></details>' : '';
    const detail='<div class="listing-tools">'+description+'<button type="button" class="deal-guide-link" aria-haspopup="dialog" data-guide="'+h(item.id)+'">'+icon("chat",15)+' Tulong sa deal</button></div>';
    const artwork='<span class="photo-art">'+icon(categoryIcons[item.category],68)+'</span>';
    const photo=item.hasPhoto === true
      ? (photoCache.has(item.id) ? '<img src="'+photoCache.get(item.id)+'" alt="">' : '')+
        '<button type="button" class="view-photo" data-view-photo="'+h(item.id)+'" aria-haspopup="dialog" aria-label="View photo of '+h(item.title)+'">'+icon("photo",18)+' View photo</button>'
      : /^assets\/[a-z0-9_-]+\.webp$/i.test(imagePath) ? '<img src="'+h(imagePath)+'" loading="lazy" alt="">' : artwork;
    const routeInfo=item.destination ? '<div class="retail-pickup"><strong>'+h(item.place)+' → '+h(item.destination)+'</strong></div>' : '';
    const retailInfo=item.retail ? '<div class="retail-pickup"><strong>'+h(item.retail.shop)+'</strong><span>'+icon("pin",14)+' Pickup · '+h(item.retail.pickup)+'</span></div>' : '';
    const kindLabel=item.retail ? "Tingi · Retail" : item.role==="Transporter" && item.kind==="Buying" ? "Buying · Transporter" : item.kind;
    const buddyTools = '<div class="buddy-actions">' +
      ((item.ownerUid || item.role==="Farmer") ? '<button class="buddy-link" data-buddy-review="'+h(item.id)+'">★ Rank &amp; ratings</button>' : '') +
      (item.retail && item.ownerUid && !item.closed && !isMine(item) && !observer() ? '<button class="outline" data-buddy-add="'+h(item.id)+'">Add to basket</button>' : '') +
      '</div>' + BuddyMedia.listing(item);
    return '<article class="listing'+(item.retail?' retail-card':'')+'"><div class="listing-photo '+h(item.category.toLowerCase())+'">'+photo+'<span class="kind '+(item.kind==="Selling" || item.kind==="For rent"?"offer":"request")+'">'+icon(kindIcon,14)+h(kindLabel)+'</span><button class="save" data-save="'+h(item.id)+'" aria-label="'+(isSaved?'Unsave ':'Save ')+h(item.title)+'" aria-pressed="'+isSaved+'">'+icon("bookmark",18)+'</button></div><div class="listing-body"><div class="item-meta">'+icon("pin",14)+h(item.place)+'<span>·</span>'+h(item.person)+(reference.status!=="inapplicable"?'<span>·</span><b>'+h(item.quantity)+'</b>':'')+'</div><div class="item-heading"><h3>'+h(item.title)+'</h3><strong>'+(item.kind==="Buying"?'<span class="budget-label">Budget </span>':'')+money(item.price)+'<small> / '+h(item.unit)+'</small></strong></div>'+retailInfo+routeInfo+detail+buddyTools+'<div class="item-bottom">'+(item.retail?'<span class="neutral-meta">'+icon("stock",14)+h(item.quantity)+(item.closed?' listed':' in stock')+'</span>':comparison(item,reference))+(!item.ownerUid || observer()?'':'<button class="chat-btn" data-chat="'+h(item.id)+'">'+icon("chat",16)+(item.ownerUid && item.ownerUid===session.uid?" View chats":" Chat / Tawad")+'</button>')+'</div>'+(observer()?'':manage)+'</div></article>';
  }
  const dialog=$("#market-dialog");
  function modal(title,body) {
    AgriBuddy.stopDialog();
    $("#dialog-content").innerHTML='<div class="dialog-heading"><h2 id="dialog-title">'+title+'</h2><button class="icon-button" data-close aria-label="Close">'+icon("x")+'</button></div>'+body;
    if (!dialog.open) dialog.showModal();
  }
  function readPhoto(id) {
    if (photoCache.has(id)) return Promise.resolve(photoCache.get(id));
    if (photoReads.has(id)) return photoReads.get(id);
    const scope=localScope();
    const source = isShared() ? backend.readListingPhoto(id) : Promise.resolve(custom.find(row=>row.id===id)?.localPhoto);
    const pending=source.then(data=>{
      if (scope!==localScope() || !FarmbookListingPhotos.isValid(data)) throw new Error("Photo unavailable");
      if (photoCache.size >= 16) photoCache.delete(photoCache.keys().next().value);
      photoCache.set(id,data);
      return data;
    }).finally(()=>{ if (photoReads.get(id)===pending) photoReads.delete(id); });
    photoReads.set(id,pending);
    return pending;
  }
  async function viewPhoto(id) {
    const item=listings().find(row=>row.id===id && row.hasPhoto===true);
    if (!item) return;
    modal("Listing photo",'<p>'+h(item.title)+' · '+h(item.place)+'</p><div class="photo-viewer" role="status">Loading photo…</div>');
    const viewer=dialog.querySelector(".photo-viewer");
    try {
      const data=await readPhoto(id);
      if (!dialog.open || !viewer.isConnected) return;
      const img=new Image();
      img.alt="Listing photo for "+item.title;
      img.src=data;
      await img.decode();
      if (!dialog.open || !viewer.isConnected) return;
      viewer.replaceChildren(img);
      const button=Array.from(document.querySelectorAll(".listing-photo .view-photo")).find(btn=>btn.dataset.viewPhoto===id);
      if (button && !button.parentElement.querySelector("img")) {
        const thumbnail=img.cloneNode();
        thumbnail.alt="";
        button.before(thumbnail);
      }
    } catch {
      if (dialog.open && viewer.isConnected) {
        photoCache.delete(id);
        viewer.innerHTML='<p>The photo couldn’t be loaded. Check your connection and try again.</p><button type="button" class="outline" data-view-photo="'+h(id)+'">Try again</button>';
      }
    }
  }
  const feedTime = new Intl.DateTimeFormat("en-PH",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Manila"});
  let refreshInProgress;
  function refreshMarketPrices(force=false) {
    if (refreshInProgress) return;
    refreshInProgress=prices.refresh(force).then(changed=>{
      if (changed && view==="market" && $(".watch")) {
        $(".watch").innerHTML=watchContent();
        results();
      }
      if (dialog.open && $("#official-prices")) renderPriceInfo();
    }).finally(()=>{ refreshInProgress=null; });
    if (dialog.open && $("#official-prices")) updatePriceStatus();
  }
  function updatePriceStatus() {
    const report=prices.snapshot(), state=prices.state();
    const status=$("#price-update-status"), button=$("#refresh-prices");
    if (!status || !button) return;
    button.disabled=state==="checking";
    button.textContent=state==="checking" ? "Checking…" : "Refresh";
    const notes=[];
    if (report) {
      notes.push("Latest source check · "+feedTime.format(new Date(report.checkedAt))+" PHT.");
      for (const [agency,source] of Object.entries(report.sources)) {
        if (source.status==="unavailable") notes.push(agency.toUpperCase()+" could not be updated."+
          (source.lastSuccessAt ? " Last successful check "+feedTime.format(new Date(source.lastSuccessAt))+" PHT." : ""));
      }
    } else notes.push("No official prices have been saved on this device.");
    if (state==="offline") notes.push("Update unavailable. Showing saved reports where available.");
    status.textContent=notes.join(" ");
  }
  function priceRecord(row) {
    const grade=row.grade && !row.label.toLowerCase().includes(row.grade.toLowerCase()) ? '<span>'+h(row.grade)+'</span>' : '';
    return '<div class="source-row official-price"><div><strong>'+h(row.label)+'</strong><b>'+money(row.price)+'/kg</b></div>'+grade+
      '<span>'+h(prices.types[row.priceType])+' · '+h(row.area)+' ('+h(prices.scopes[row.level])+')</span>'+
      '<span>'+h(prices.periodLabel(row))+(prices.isStale(row)?' · Older report':'')+(row.statistic?' · '+h(row.statistic):'')+'</span>'+
      '<a href="'+h(row.sourceUrl)+'" target="_blank" rel="noopener">Read '+h(row.agency)+' source</a></div>';
  }
  function renderPriceInfo() {
    const container=$("#official-prices");
    if (!container) return;
    updatePriceStatus();
    const item=container.dataset.item ? listings().find(row=>String(row.id)===container.dataset.item) : null;
    if (container.dataset.item) {
      const result=item ? prices.match(item,priceRows()) : {status:"missing"};
      const reason={unit:"Official reports here use pesos per kilogram. This listing uses a different unit.",
        missing:"No official farmgate report matches this product, grade, unit and location.",
        ambiguous:"Official reports give different prices for the same period and area. Open the reports to compare their terms.",
        stale:"The last matching report is too old for a price comparison."};
      const details=$("#listing-price-details");
      if (result.status==="match") {
        const difference=Math.round((item.price-result.row.price)*100)/100;
        details.innerHTML='<p>'+h(item.title)+' is listed at <b>'+money(item.price)+'/kg</b>. That is '+
          (difference===0?'the same as':money(Math.abs(difference))+'/kg '+(difference<0?'below':'above'))+' the published price.</p>'+priceRecord(result.row);
      } else details.innerHTML='<p>'+h(reason[result.status] || "This listing has no comparable farmgate report.")+'</p>'+(result.row?priceRecord(result.row):'');
      return;
    }
    const type=$("#price-type").value, query=$("#price-query").value.trim().toLowerCase();
    const rows=priceRows().filter(row=>(!type || row.priceType===type) && prices.search(row,query))
      .sort((a,b)=>b.periodEnd.localeCompare(a.periodEnd) || a.label.localeCompare(b.label) || a.area.localeCompare(b.area));
    const limit=Number(container.dataset.limit);
    $("#price-count").textContent=rows.length+" price report"+(rows.length===1?"":"s");
    $("#price-records").innerHTML=rows.length ? rows.slice(0,limit).map(priceRecord).join("") : '<p>No matching official prices.</p>';
    $("#more-prices").hidden=rows.length<=limit;
  }
  function priceInfo(itemId="") {
    const tools='<div class="price-update"><p class="small-print" id="price-update-status" role="status"></p><button type="button" class="outline" id="refresh-prices">Refresh</button></div>';
    const filters='<div class="price-search"><label>Price type<select id="price-type"><option value="">All price types</option>'+Object.entries(prices.types).map(([key,name])=>'<option value="'+key+'">'+name+'</option>').join("")+'</select></label>'+
      '<label>Product, place or agency<input type="search" id="price-query" placeholder="e.g. kamatis"></label></div>'+
      '<p class="small-print" id="price-count" role="status"></p><div id="price-records"></div><button type="button" class="outline" id="more-prices">Show more reports</button>';
    modal(itemId?"Farmgate comparison":"Official prices",'<div id="official-prices" data-item="'+h(itemId)+'" data-limit="10">'+
      (itemId?'<div id="listing-price-details"></div><button type="button" class="outline" data-act="prices">Browse all prices</button>':'<p>Farmgate prices are paid to producers. Retail prices are paid by shoppers.</p>'+tools+filters)+(itemId?tools:'')+'</div>');
    if (!itemId) {
      $("#price-type").onchange=$("#price-query").oninput=()=>{ $("#official-prices").dataset.limit="10"; renderPriceInfo(); };
      $("#more-prices").onclick=()=>{ const el=$("#official-prices"); el.dataset.limit=String(Number(el.dataset.limit)+10); renderPriceInfo(); };
    }
    $("#refresh-prices").onclick=()=>refreshMarketPrices(true);
    renderPriceInfo();
    refreshMarketPrices();
  }
  function filterDialog() {
    const options=(values,current)=>values.map(x=>'<option '+(current===x?'selected':'')+' value="'+h(x)+'">'+h(x)+'</option>').join("");
    const retail=view==="retail";
    const places=listings().filter(x=>retail ? x.retail : !x.retail || filters.mine || filters.saved).map(x=>x.place);
    const kindField=retail ? '' : '<label>Listing type<select name="kind">'+options(["All","Selling","Buying","Looking for","For rent","Funding"],filters.kind)+'</select></label>';
    modal(retail?"Filter retail items":"Filter listings",'<form id="filter-form">'+kindField+'<label>Municipality or city<select name="place">'+options(["All",...new Set(places)],filters.place)+'</select></label><label class="check"><input type="checkbox" name="saved" '+(filters.saved?'checked':'')+'> Show saved listings only</label><label class="check"><input type="checkbox" name="mine" '+(filters.mine?'checked':'')+'> My listings, including unavailable</label><div class="filter-actions"><button class="outline" type="button" data-act="reset">Reset all</button><button class="primary" type="submit">Show listings</button></div></form>');
  }
  function reset() { filters=emptyFilters();$("#search").value="";if(dialog.open)dialog.close(); market();$(".filter-button").focus(); }
  document.addEventListener("submit", e=>{
    if (e.target.id!=="filter-form") return;
    e.preventDefault(); const data=new FormData(e.target);
    filters.kind=data.get("kind") || "All";filters.place=data.get("place");filters.saved=data.has("saved");filters.mine=data.has("mine");
    dialog.close();market();$(".filter-button").focus();
  });
  document.addEventListener("click", e=>{
    const btn=e.target.closest("button");
    if (!btn) return;
    if (btn.hasAttribute("data-close")) dialog.close();
    if (btn.hasAttribute("data-price-item")) priceInfo(btn.dataset.priceItem);
    if (btn.hasAttribute("data-view-photo")) viewPhoto(btn.dataset.viewPhoto);
    if (btn.dataset.availability) toggleAvailability(btn);
    if (btn.dataset.cat) { filters.category=btn.dataset.cat; document.querySelectorAll("[data-cat]").forEach(x=>x.setAttribute("aria-pressed",String(x===btn))); results(); }
    if (btn.hasAttribute("data-save")) {
      if (isShared() && !session.uid) { toast("Connect to the market to save this listing."); return; }
      const item=listings().find(x=>String(x.id)===btn.dataset.save);
      if (!item) return;
      const present=saved.includes(item.id);
      saved=present?saved.filter(id=>id!==item.id):[...saved,item.id];save(scopedKey("saved"),saved);
      btn.setAttribute("aria-pressed",String(!present));btn.setAttribute("aria-label",(present?"Save ":"Unsave ")+item.title);
      if (filters.saved) results();
      toast(present?"Removed from saved listings":"Listing saved");
    }
    if (btn.hasAttribute("data-guide")) {
      const item=listings().find(x=>String(x.id)===btn.dataset.guide);
      if (item) Flows.openTradeGuide(item,isMine(item));
    }
    if (btn.hasAttribute("data-buddy-review") || btn.hasAttribute("data-buddy-add")) {
      const item=listings().find(row=>String(row.id)===(btn.dataset.buddyReview || btn.dataset.buddyAdd));
      if (item && btn.hasAttribute("data-buddy-review")) AgriBuddy.reviews(item);
      else if (item?.retail && !item.closed && !isMine(item)) AgriBuddy.addToBasket(item);
    }
    if (btn.hasAttribute("data-chat") && !observer()) {
      const item=listings().find(x=>String(x.id)===btn.dataset.chat);
      if (isShared() && !session.uid) { toast("Connect to the market to open a chat."); return; }
      if(item) Flows.openChat(item);
    }
    const action=btn.dataset.act;
    if (!observer() && (action==="retail-post" || action==="role-post")) {
      if (isShared() && !sharedProfileReady()) { go("post"); return; }
      Flows.startPost(action==="retail-post" ? "retailSale" : workspaces[role].intent);
    }
    if (action==="request-hauling" && role==="Farmer") {
      if (isShared() && !sharedProfileReady()) { go("post"); return; }
      Flows.startPost("needHauling");
    }
    if (action==="opportunities") {
      filters={...emptyFilters(),opportunities:true}; $("#search").value=""; market();
      $(".feed").scrollIntoView({block:"start"});
    }
    if (action==="film") Flows.openFeatureFilm(true);
    if (action==="prices") priceInfo();
    if (action==="filter") filterDialog();
    if (action==="reset") reset();
    if (action==="account") openAccount(registered() ? "account" : "signin");
    if (action==="settings") Flows.openSettings();
    if (action==="weather") Flows.openAdvisory("weather");
  });
  dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
  $("#search").addEventListener("input",e=>{
    filters.query=e.target.value;
    if (!inMarket()) { history.pushState(null,"","#"+marketSpace); show(marketSpace); } else results();
    if (filters.query.trim()) {
      const feed=$(".feed");
      if (feed && feed.getBoundingClientRect().top>innerHeight*0.7) feed.scrollIntoView({block:"start"});
    }
  });
  const openAccount = mode => {
    Flows.closeDialog();
    FarmbookAccounts.open(mode);
  };
  $("#account-pill").addEventListener("click",()=>openAccount());
  $("#role-pill").addEventListener("click",()=>Flows.openRoles());
  document.querySelectorAll("[data-icon]").forEach(node=>node.innerHTML=icon(node.dataset.icon,18));
  FarmbookPro.init({backend, session:()=>session, role:()=>role, isShared, modal, escape:h});
  FarmbookAccounts.init({backend,session:()=>session,profile,role:()=>role,
    hasGuestWork:()=>sharedThreads.length>0 || sharedListings.some(x=>x.ownerUid===session.uid),
    openSettings:()=>Flows.openSettings(),openFarmPro:FarmbookPro.open,toast});
  Flows.init({openAccount,localScope,role:()=>role,setRole,profile,updateProfile,connection,changeConnection,stateLabel,
    isShared,observer,registered,backend,myListings,sharedThreads:()=>sharedThreads,session:()=>session,listings,addListing,go,icon,toast});
  AgriBuddy.init({escape:h, money, profile, observer, shared:isShared, session:()=>session, backend,
    load:(key,fallback)=>load(scopedKey(key),fallback),
    save:(key,value)=>localStorage.setItem("farmbook."+scopedKey(key),JSON.stringify(value)),
    listings, threads:()=>sharedThreads, isMine, modal, chat:Flows.openChat, toast});
  function route(focus) {
    if (location.hash==="#prices") {
      history.replaceState(null,"","#market");
      show("market",focus);
      priceInfo();
      return;
    }
    if (location.hash==="#film" || location.hash==="#about") {
      const about = location.hash==="#about";
      history.replaceState(null,"","#market");
      show("market",focus);
      if (about) Flows.openAbout(); else Flows.openFeatureFilm(false);
      return;
    }
    show(location.hash.slice(1),focus);
    const firstMarketVisit = !focus && view==="market" && !previousRole &&
      !load("welcomeSeen", false) && !personal.name && !custom.length && !saved.length;
    if (location.hash==="#welcome" || firstMarketVisit) {
      save("welcomeSeen",true);
      Flows.openRoles();
    }
  }
  function refreshVisiblePrices() {
    if (!document.hidden && (view==="market" || (dialog.open && $("#official-prices")))) refreshMarketPrices();
  }
  window.addEventListener("online",refreshVisiblePrices);
  document.addEventListener("visibilitychange",refreshVisiblePrices);
  setInterval(refreshVisiblePrices,6*3600000);
  window.addEventListener("hashchange",()=>route(true));
  route(false);
  if (backend) backend.start({
    onIdentityChange() {
      photoCache.clear(); photoReads.clear();
      session={mode:"connecting",uid:"",account:null}; sharedThreads=[]; sharedListings=[];
      AgriBuddy.stopFeed(); AgriBuddy.stopDialog();
      saved=[]; personal={}; role="Farmer"; loadedUid=""; filters=emptyFilters();
      if (dialog.open) dialog.close();
      Flows.closeDialog(); FarmbookAccounts.sync();
      show("market"); $("#search").value="";
    },
    onState(next) {
      const previousSession=session, oldRole=role, oldName=personal.name, oldPlace=personal.place;
      session=next; restoreMemberState(); header(); refreshNetwork(); FarmbookAccounts.sync();
      if (oldRole!==role && observer()) {
        if (dialog.open) dialog.close();
        Flows.closeDialog();
        if (view==="chat") show(view);
      }
      AgriBuddy.updateBasket();
      if (view==="community" && previousSession.mode!==session.mode) AgriBuddy.community();
      if (view==="post" && (oldRole!==role || oldName!==personal.name || oldPlace!==personal.place || previousSession.account?.isAnonymous!==session.account?.isAnonymous || Boolean(previousSession.account?.profile)!==Boolean(session.account?.profile) || previousSession.uid!==session.uid || (!session.uid && previousSession.mode!==session.mode))) showPost();
      if (previousSession.uid!==session.uid || oldRole!==role || oldName!==personal.name || oldPlace!==personal.place) {
        if (inMarket()) market();

      }
    },
    onListings(rows) {
      sharedListings=rows;
      if (inMarket() && $("#cards")) results();
    },
    onThreads(rows) {
      sharedThreads=rows;
      if (view==="chat" && !observer()) Flows.renderChat($("#main"));
    }
  }).catch(()=>{ session={mode:"error"}; refreshNetwork(); FarmbookAccounts.sync(); if (view==="post") showPost(); });
})();
