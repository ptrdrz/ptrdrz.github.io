/* Portfolio Pietro D'Orazi — mini runtime + logica del sito.
   Il template è in index.html (<template id="tpl">), la logica (Component) è in fondo a questo file. */
(function () {
  "use strict";
  var SVGNS = "http://www.w3.org/2000/svg", XHTML = "http://www.w3.org/1999/xhtml";
  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g, WHOLE = /^\{\{\s*([^}]+?)\s*\}\}$/;
  var root = document.getElementById("app"), tpl = document.getElementById("tpl").content;
  var comp, vals = {}, queued = false, lastKey = null;

  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (p) {
    var s = typeof p === "function" ? p(this.state, this.props) : p;
    this.state = Object.assign({}, this.state, s);
    schedule();
  };
  DCLogic.prototype.forceUpdate = function () { schedule(); };

  function schedule() {
    if (queued) return;
    queued = true;
    Promise.resolve().then(function () { queued = false; render(); });
  }

  function lookup(path, scope) {
    if (path === "true") return true;
    if (path === "false") return false;
    if (path === "null") return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return +path;
    var parts = path.split("."), k = parts[0], o = k in scope ? scope[k] : vals[k];
    for (var i = 1; i < parts.length; i++) { if (o == null) return undefined; o = o[parts[i]]; }
    return o;
  }
  function interp(str, scope) {
    return str.replace(HOLE, function (m, p) { var v = lookup(p, scope); return v == null || v === false ? "" : String(v); });
  }
  function attrVal(node, name, scope) {
    var raw = node.getAttribute(name), m = raw && WHOLE.exec(raw);
    return m ? lookup(m[1], scope) : raw;
  }

  function build(node, scope, out, svg) {
    if (node.nodeType === 3) { out.push({ t: "#t", s: interp(node.nodeValue, scope) }); return; }
    if (node.nodeType !== 1) return;
    var tag = node.localName, i;
    if (tag === "sc-if") { if (attrVal(node, "value", scope)) kids(node, scope, out, svg); return; }
    if (tag === "sc-for") {
      var list = attrVal(node, "list", scope) || [], as = node.getAttribute("as");
      for (i = 0; i < list.length; i++) {
        var sc = Object.create(scope); sc[as] = list[i]; sc.$index = i; kids(node, sc, out, svg);
      }
      return;
    }
    if (tag === "helmet") return;
    var isSvg = svg || tag === "svg", v = { t: tag, ns: isSvg ? SVGNS : null, a: {}, ev: {}, c: [] };
    for (i = 0; i < node.attributes.length; i++) {
      var n = node.attributes[i].name, raw = node.attributes[i].value, m = WHOLE.exec(raw), val;
      if (n.indexOf("hint-") === 0) continue;
      if (n.indexOf("on") === 0 && m) { val = lookup(m[1], scope); if (typeof val === "function") v.ev[n.slice(2)] = val; continue; }
      val = m ? lookup(m[1], scope) : interp(raw, scope);
      if (val == null || val === false) continue;
      v.a[n] = val === true ? "" : String(val);
    }
    kids(node, scope, v.c, isSvg && tag !== "foreignObject");
    out.push(v);
  }
  function kids(node, scope, out, svg) {
    for (var c = node.firstChild; c; c = c.nextSibling) build(c, scope, out, svg);
  }

  function updateEl(el, v) {
    var i, a = v.a;
    for (var k in a) if (el.getAttribute(k) !== a[k]) el.setAttribute(k, a[k]);
    for (i = el.attributes.length - 1; i >= 0; i--) { var nm = el.attributes[i].name; if (!(nm in a)) el.removeAttribute(nm); }
    el.__ev = v.ev; el.__l = el.__l || {};
    Object.keys(v.ev).forEach(function (t) {
      if (!el.__l[t]) { el.__l[t] = 1; el.addEventListener(t, function (e) { var f = el.__ev && el.__ev[t]; if (f) f(e); }); }
    });
  }
  function patch(parent, vk) {
    var dom = parent.childNodes, i, d, v;
    for (i = 0; i < vk.length; i++) {
      v = vk[i]; d = dom[i];
      if (v.t === "#t") {
        if (d && d.nodeType === 3) { if (d.nodeValue !== v.s) d.nodeValue = v.s; }
        else { var tn = document.createTextNode(v.s); d ? parent.replaceChild(tn, d) : parent.appendChild(tn); }
      } else {
        if (!(d && d.nodeType === 1 && d.localName === v.t && d.namespaceURI === (v.ns || XHTML))) {
          var el = v.ns ? document.createElementNS(v.ns, v.t) : document.createElement(v.t);
          d ? parent.replaceChild(el, d) : parent.appendChild(el); d = el;
        }
        updateEl(d, v); patch(d, v.c);
      }
    }
    while (dom.length > vk.length) parent.removeChild(parent.lastChild);
  }

  function render() {
    vals = comp.renderVals();
    var vk = []; kids(tpl, {}, vk, false);
    var key = comp.state.view + "|" + (comp.state.sec || "");
    if (key !== lastKey) { root.textContent = ""; lastKey = key; }
    patch(root, vk);
    document.documentElement.lang = comp.state.lang === "en" ? "en" : "it";
  }


class Component extends DCLogic {
  constructor(p){ super(p); this.state = { lang: "it", view: "home", sec: null, from: null, lb: null }; }
  componentDidMount(){
    try {
      const sync = () => {
        const m = (window.location.hash || "").match(/^#\/p\/([a-z0-9]+)$/);
        if (m && this.ids().indexOf(m[1]) >= 0) this.setState({ view: m[1], lb: null });
        else if ((window.location.hash || "").match(/^#\/s\/(prodotto|ux|social|about|contatti)$/)) this.setState({ view: "home", sec: RegExp.$1, lb: null });
        else if (!window.location.hash || window.location.hash === "#") this.setState({ view: "home", sec: null, lb: null });
      };
      sync();
      window.addEventListener("popstate", sync);
    } catch (e) {}
  }
  ids(){ return this.getData().proj.map((x) => x.id); }
  getData(){
    return {
      imgs: {"mf": [{"s": "img/ce788c2001d41d9bc911071bc0ae2313.jpg", "a": "Workshop di co-design con i bambini"}, {"s": "img/6c3bc3f3d840b33a3e0f1726aae6ae2f.jpg", "a": "Bambini che testano i prototipi"}, {"s": "img/d95c1f11bda7ddc3edff19f7b1bd23a0.jpg", "a": "School Shell rosso"}, {"s": "img/b0ad02978bcb2dedf1d189ff035a94c9.jpg", "a": "School Shell viola"}, {"s": "img/03b4944186a26d7a22253463fb9b02c4.jpg", "a": "School Shell azzurro"}, {"s": "img/063c247ba32d4e292c20b93d7d30bda0.jpg", "a": "Scala del modulo rispetto a un bambino"}, {"s": "img/f6394024ce89cb567fdb9c1c3ff89e4a.jpg", "a": "Moduli e combinazioni"}], "ar": [{"s": "img/2a64c987f25237a9cd3dad49daac65a0.jpg", "a": "La famiglia di sedute Artisan: poltrona, sgabello, divano e sedia"}, {"s": "img/6d00e2d10b8874661da18f4381ff6a1f.jpg", "a": "Divano e poltrona in un salotto"}, {"s": "img/582cbfb4bf5c0eea95a757e1898247fb.jpg", "a": "Sgabelli al bancone di un bar"}, {"s": "img/11cca7bec8c3fb1732c784b365b9d8d2.jpg", "a": "Poltrona in ambiente"}, {"s": "img/cecd44206a70246c7f6b1ddc8dd746ee.jpg", "a": "La sedia in quattro rivestimenti"}, {"s": "img/2976c2c89ae339fe9bd73b7fea11b65f.jpg", "a": "Lo sgabello in quattro versioni"}, {"s": "img/4d4162d4dc2ead6f9e1b121c8d2ad062.jpg", "a": "Sedia con tasca laterale"}, {"s": "img/8aa27d0b280f57d5d51eb7b7f6e7938b.jpg", "a": "Dettaglio della tasca"}, {"s": "img/8840e46516e702496e36d1c9cbe15a3b.jpg", "a": "Tavola tecnica della sedia"}, {"s": "img/2da7ad0d671877edd5f3bd4a81532417.jpg", "a": "Tavola tecnica della poltrona"}, {"s": "img/4ce9a4ff071226c38893c473988bf864.jpg", "a": "Tavola tecnica del divano"}, {"s": "img/c29434259155fc3dba1b93cffd6928cf.jpg", "a": "Tavola tecnica dello sgabello"}], "gio": [{"s": "img/abc5e02147801165b2f787d570010f2f.jpg", "a": "Lampada in marmo tra pietre scure"}, {"s": "img/49c87c7638ab55cf582027c9d0c841b0.jpg", "a": "Lampada a muro in ambiente"}, {"s": "img/c1389b052d3171f6dc0e7ea763e0e2a3.jpg", "a": "Dettaglio della lampada"}, {"s": "img/4de32db68236e9e87ec1ee445fde9671.jpg", "a": "Lampada tonda, vista frontale"}], "eb": [{"s": "img/378da6e62be8a1479d718bf0028c5be0.jpg", "a": "Token Wall: griglia di tasselli cinetici su sfondo scuro"}, {"s": "img/76bff6f2f1f95ce453ac076c61be7640.jpg", "a": "Una persona alza la mano davanti alla Token Wall"}, {"s": "img/d5176137337f67b07a5cebc7da883403.jpg", "a": "Moduli della Token Wall in diverse composizioni"}, {"s": "img/2d7e6f185d4070f66e3946bebc3dc62a.jpg", "a": "Vista esplosa della Token Wall"}, {"s": "img/96092e2bf8257696b7d7cbaeca70233b.jpg", "a": "Token Wall in un salotto"}, {"s": "img/f42703f2f61ae92c73ed274627b02f83.jpg", "a": "Token Wall in un ambiente living"}, {"s": "img/66fbc5675b3f33e4eb37b119952b5fad.jpg", "a": "Sketch dei tasselli: lato specchiante e lato opaco"}, {"s": "img/e6ccccfa950c40d0f023bc68b9be4c42.jpg", "a": "Token Wall: un sistema infinito di combinazioni"}], "gz": [{"s": "img/7d96746f50b3e7db54f69b1c33fd80c9.jpg", "a": "Grafica di riapertura Gezin"}, {"s": "img/163cf06bc1dc44605f703ef174e6d8dd.jpg", "a": "Gezin: Spritz a 3 euro"}, {"s": "img/acb4f9d1d34e5623e938585079d1b34d.jpg", "a": "Gezin: pinse e focacce"}, {"s": "img/ae8256124d6ac1f69bd59269ac9c765f.jpg", "a": "Gezin: birre alla spina"}, {"s": "img/820ac8a081bb107a9d84f9d1445e6d25.jpg", "a": "Gezin: orari"}, {"s": "img/7f33b0fd53cf41b361c28e763ad287e6.jpg", "a": "Gezin: beerpong"}, {"s": "img/dc9046e0f74965eb03c06081022fa91b.jpg", "a": "Felpa nera Gezin, stampa sul retro"}, {"s": "img/cf4b1e37459754b7092521601b9a17f8.jpg", "a": "Maglia nera Gezin"}, {"s": "img/f45d04936a39295062a4b7352560d750.jpg", "a": "Dettaglio della maglia bianca"}, {"s": "img/6541a7dabc5a55a8f0fd0f9f6d7e4966.jpg", "a": "Felpa verde Gezin"}, {"s": "img/e1c35329507472b749cffb6e356b17aa.jpg", "a": "Zaino e maglia bianca"}, {"s": "img/ad01f380607c93316c22599a2e91620a.jpg", "a": "Felpa verde contro una saracinesca"}, {"s": "img/b7788bd592acb882bfc9a423fcae0086.jpg", "a": "Gruppo con il merch Gezin"}, {"s": "img/82b3675c8e4ed5429520330149a4b6a4.jpg", "a": "Ritratto di gruppo con il merch Gezin"}], "iter": [{"s": "img/006220f1e6a3c7ce36d2cd9545fcf525.jpg", "a": "Iter Visio, 1"}, {"s": "img/1feec7d2700a1616cf31bc219d7e86ee.jpg", "a": "Iter Visio, 2"}, {"s": "img/32b76d89eeddd2685388db7401e67e4c.jpg", "a": "Iter Visio, 3"}, {"s": "img/ef3c9dfa9f31a35114a297b4079a0e90.jpg", "a": "Iter Visio, 4"}, {"s": "img/4405f4db4ccf99ffa13c055a72f9dbe0.jpg", "a": "Iter Visio, 5"}, {"s": "img/43a1510cc2f68c6b1ac4132120b54f49.jpg", "a": "Iter Visio, 6"}], "cbm": [{"s": "img/3e537d324d5ceeb73f7637bdd073b558.jpg", "a": "Caffè Bistrot Marconi, 1"}, {"s": "img/ca10c8dd4d3f6367399c89a1291231d9.jpg", "a": "Caffè Bistrot Marconi, 2"}, {"s": "img/4d1998f76392ce7fd7aed29977136104.jpg", "a": "Caffè Bistrot Marconi, 3"}], "picc": [{"s": "img/be5399662b70b47f04f9c06afd4e8d9d.jpg", "a": "Piccadilly, 1"}, {"s": "img/3004338294a476917127104b42954421.jpg", "a": "Piccadilly, 2"}, {"s": "img/91bac93406f915fb6ed7b4030b3ff073.jpg", "a": "Piccadilly, 3"}, {"s": "img/98f492b60000bf4e3a435318ae57997c.jpg", "a": "Piccadilly, 4"}, {"s": "img/ab9329521337f84ebcf0beccdeec71d1.jpg", "a": "Piccadilly, 5"}, {"s": "img/ea46e66bf701affe5788a745abd679fb.jpg", "a": "Piccadilly, 6"}, {"s": "img/4d327c381bf3c374679ecf69725a0861.jpg", "a": "Piccadilly, 7"}], "boutique": [{"s": "img/42b636113ce42a6b6c23d56b72e1c642.jpg", "a": "2910 Boutique, 1"}, {"s": "img/a4bb420ca5fe3fb01e73013c3c321c73.jpg", "a": "2910 Boutique, 3"}, {"s": "img/4d71d519a874a3b0bfff5caae4dcc705.jpg", "a": "2910 Boutique, 4"}, {"s": "img/834eaf0423908970af25d407317b65e5.jpg", "a": "2910 Boutique, 5"}], "auto": [{"s": "img/28fe9abf413e35f32a5306e0e17e89ea.jpg", "a": "Autosport, 1"}, {"s": "img/01f9530ea4f83efd57003a81ef9619f9.jpg", "a": "Autosport, 2"}, {"s": "img/0dd3d4169e407d9ef0401a30f9d6567f.jpg", "a": "Autosport, 3"}, {"s": "img/78058132f69b05c9a7316bdf8530f152.jpg", "a": "Autosport, 4"}], "bounce": [{"s": "img/2435ee5ec450f9867353e653b23ac347.jpg", "a": "The Bounce, 1"}, {"s": "img/e6ae45b6ef2b7a9dfd7cad5ddae25da0.jpg", "a": "The Bounce, 2"}, {"s": "img/5a3637f606ad0eb62b0d3eaf878ced6d.jpg", "a": "The Bounce, 3"}], "impero": [{"s": "img/69526a5a5b5e7d2e14a0c0731d688562.jpg", "a": "Ultimo Impero, 1"}, {"s": "img/edf17a498f7d6a5fda904caa072e4f1f.jpg", "a": "Ultimo Impero, 2"}, {"s": "img/5079d987013a0979041864bb7ef6da90.jpg", "a": "Ultimo Impero, 3"}, {"s": "img/c2f6ed644051edcfec403c93dc48999e.jpg", "a": "Ultimo Impero, 4"}, {"s": "img/3f98cb3307f85f000b3238acb037178c.jpg", "a": "Ultimo Impero, 5"}, {"s": "img/7e6613963c7ac3db6aef4303752db777.jpg", "a": "Ultimo Impero, 6"}], "medison": [{"s": "img/0c28a62274595fdcfabf3966d3eef50d.jpg", "a": "Medison, 1"}, {"s": "img/27a4230f9337ac0b1da1d7fbc058425c.jpg", "a": "Medison, 2"}, {"s": "img/c0323c97748b41cf2dafc006647bf279.jpg", "a": "Medison, 3"}, {"s": "img/93b1aa0f7dc04ddb80db3693eb0bcfba.jpg", "a": "Medison, 4"}, {"s": "img/f5b6e04dacbf77fb054a063462475e0a.jpg", "a": "Medison, 5"}], "padella": [{"s": "img/bf2003a8fcdf9f0dbb7cfb1d6a9db3ac.jpg", "a": "La Padella di Pierino, 1"}, {"s": "img/37006a5439efb8ab7c18d4cccf298066.jpg", "a": "La Padella di Pierino, 3"}, {"s": "img/8ae54c949ef02635199ba63aeaccf3ee.jpg", "a": "La Padella di Pierino, 4"}, {"s": "img/1df18674a47e0f6e5c7d97c19c345518.jpg", "a": "La Padella di Pierino, 5"}], "app": [{"s": "img/d09bdc11c171d17b5084deb20b3925ad.jpg", "a": "App EBITTS: la mia centrale"}, {"s": "img/1755ab81a25e5f7173b5409ab316af79.jpg", "a": "App EBITTS: community"}, {"s": "img/75c7cf92c0745476f2630d645fb3fee2.jpg", "a": "Widget EBITTS"}], "gzsite": [{"s": "img/80392d49de1134340dbfaab7f273292b.jpg", "a": "Sito Gezin Pub: home con il bancone del locale"}, {"s": "img/80120d802778b852cd6dc108f4e9dffe.jpg", "a": "Sito Gezin Pub: pagina Fidelity"}], "elp": [{"s": "img/46bcaea84b11bfe1c79eb1e708daba30.jpg", "a": "Sito ELP Studio: home"}, {"s": "img/11b8b2a7c9c7a0efa20d7f2c87791a63.jpg", "a": "Sito ELP Studio: mappa del corpo interattiva"}, {"s": "img/b2486881f3f5fcd7204e0ac04cbb062a.jpg", "a": "Sito ELP Studio: pagina trattamenti"}, {"s": "img/4e3441f31b1e3344c46120546acf8759.jpg", "a": "Sito ELP Studio: ambiti di intervento"}, {"s": "img/a235366b1750f07c86a82ae5d60a6dd6.jpg", "a": "Sito ELP Studio: i due osteopati"}], "vit": [{"s": "img/84023316a83b2db0654c536c1fdf1119.jpg", "a": "Gran Appasso Susumaniello, bottiglia con etichetta nera e oro"}, {"s": "img/7a8bf718285cf2ec934ea3c11cd43097.jpg", "a": "Gran Appasso Rosso, etichetta bianca"}, {"s": "img/8150968afe61d0751e7a65d05f3907e4.jpg", "a": "Gran Appasso Pinot Grigio, etichetta bianca e oro"}, {"s": "img/6fad978ee7ef70ff9e58d931901dbb45.jpg", "a": "Edizione Hostaria Vermentino"}, {"s": "img/9120bfc9ba0c54b6441ab6ef342f9038.jpg", "a": "Epicuro Vermentino Puglia IGP"}, {"s": "img/257cc44027508f4bd5209bd9cbf46474.jpg", "a": "Minto Riesling, Masca del Tacco"}, {"s": "img/bf21a6cf445022b75111d9aa867bdf77.jpg", "a": "Baglio Onuri Nerello Mascalese"}, {"s": "img/b4757a541955e576c1d972623f85b6b8.jpg", "a": "Etichetta Gran Appasso Susumaniello"}, {"s": "img/24e6a88226e228d3e3927a76354817ae.jpg", "a": "Brochure I Viticoltori: copertina"}, {"s": "img/2cf2c8c0740e8b6a3b5e8523b06c5dcd.jpg", "a": "Brochure: mappa delle tenute"}, {"s": "img/92a7848208e0611f3a90ca9492465bfa.jpg", "a": "Brochure: linea Roma DOC"}, {"s": "img/97215b0705fdf7165eba1eb55b8dff0c.jpg", "a": "Brochure: scheda vino People"}, {"s": "img/35a5cac555252393971b6ff8a0554384.jpg", "a": "Brochure: copertina Masca del Tacco"}, {"s": "img/af2cc6f93155749d03d1f4b0be9ec70e.jpg", "a": "Brochure: scheda Lu Rappaio"}]},
      covers: {"app": "img/f1a3709d8bb985fe6054efab27dca392.jpg", "elp": "img/ca9b72916cffc5f556adfaf677b5ee55.jpg"},
      proj: [
        { id:"mf", sec:"prodotto", name:"Maker Faire × CNR", g:"grpFeat", meta:"mfMeta", text:"mfText" },
        { id:"ar", sec:"prodotto", name:"Artisan", g:"grpFeat", meta:"arMeta", text:"arText" },
        { id:"gio", sec:"prodotto", name:"Giovannozzi", g:"grpFeat", meta:"gioMeta", text:"gioText" },
        { id:"eb", sec:"prodotto", name:"Token Wall", g:"grpFeat", meta:"ebMeta", metaB:"ebPartner", text:"ebText" },
        { id:"vit", sec:"prodotto", name:"I Viticoltori", g:"grpFeat", meta:"vitMeta", text:"vitText" },
        { id:"app", sec:"ux", name:"Enel X Conio App", g:"grpUx", meta:"appMeta", metaB:"ebPartner", text:"appText" },
        { id:"gzsite", sec:"ux", name:"Gezin — Sito web", g:"grpUx", meta:"gzsMeta", text:"gzsText" },
        { id:"elp", sec:"ux", name:"ELP Studio", g:"grpUx", meta:"elpMeta", text:"elpText" },
        { id:"gz", sec:"social", name:"Gezin", g:"grpSocial", meta:"gzMeta", text:"gzText" },
        { id:"iter", sec:"social", name:"Iter Visio", g:"grpClient" },
        { id:"cbm", sec:"social", name:"Caffè Bistrot Marconi", g:"grpClient" },
        { id:"picc", sec:"social", name:"Piccadilly", g:"grpClient" },
        { id:"boutique", sec:"social", name:"2910 Boutique", g:"grpClient" },
        { id:"auto", sec:"social", name:"Autosport", g:"grpClient" },
        { id:"bounce", sec:"social", name:"The Bounce", g:"grpClient" },
        { id:"impero", sec:"social", name:"Ultimo Impero", g:"grpClient" },
        { id:"medison", sec:"social", name:"Medison", g:"grpClient" },
        { id:"padella", sec:"social", name:"La Padella di Pierino", g:"grpClient" }
      ]
    };
  }
  scrollTop(){ setTimeout(() => { try { window.scrollTo(0, 0); } catch (e) {} }, 30); }
  go(id){
    return () => {
      const fr = this.state.view === "home" ? (this.state.sec ? "sec" : "home") : this.state.from;
      this.setState({ view: id, from: fr, lb: null });
      this.scrollTop();
      try { history.pushState(null, "", "#/p/" + id); } catch (e) {}
    };
  }
  goHome(anchor, landing){
    return () => {
      const pr = anchor && !landing ? this.getData().proj.find((x) => x.id === anchor) : null;
      const st = { view: "home", lb: null };
      st.sec = pr ? pr.sec : null;
      this.setState(st);
      setTimeout(() => {
        try {
          const el = anchor ? document.getElementById((landing ? "h-" : "p-") + anchor) : null;
          if (el) el.scrollIntoView(); else window.scrollTo(0, 0);
        } catch (e) {}
      }, 80);
      try { history.pushState(null, "", "#"); } catch (e) {}
    };
  }
  navTo(sec){
    return () => {
      this.setState({ view: "home", sec: sec, lb: null });
      setTimeout(() => {
        try { window.scrollTo(0, 0); } catch (e) {}
      }, 80);
      try { history.pushState(null, "", "#/s/" + sec); } catch (e) {}
    };
  }
  renderVals() {
    const T = {
      it: {
        navWork:"Prodotto", navUx:"UX/UI", navSocial:"Social", navAbout:"About", navContact:"Contatti",
        heroRole:"Product & Brand Designer", heroCity:"Roma, Italia", heroCta:"Vedi i lavori", heroAvail:"Disponibile da subito",
        heroLead:"Progetto prodotti, identità e comunicazione digitale: dall’oggetto fisico al feed.",
        heroMeta:"Laureato con lode in Product Design, IED Roma. Prodotto, brand e contenuti sociali.",
        secFeatured:"Prodotto", homeWork:"Progetti", crumbHome:"Home", homeAll:"Vedi tutti →", homeClients:"Altri clienti · Social & Brand Design", vitMeta:"Etichette, packaging e brochure", vitText:"Etichette, bottiglie e brochure per i vini de I Viticoltori: dalla linea Gran Appasso ai cataloghi di Poggio Le Volpi e Masca del Tacco.", vitBro:"Brochure", secUxSub:"Interfacce e app", secDigitalSub:"Brand, social e contenuti",
        mfMeta:"Design di prodotto · IED × CNR · Maker Faire 2025",
        mfText:"School Shell: un banco scolastico modulare antisismico. Nato in un workshop di co-design di sei ore in cui i bambini hanno colorato, testato i prototipi e imparato cos’è un terremoto. Esposto al Maker Faire 2025.",
        arMeta:"Design di prodotto · Con Artisan.ba",
        arText:"Una famiglia di sedute (sgabello, sedia, poltrona, divano) sviluppata con Artisan.ba, azienda bosniaca di arredo. Il concept nasce dall’abbraccio.",
        gioMeta:"Design di prodotto",
        gioText:"Lampade a muro ricavate da scarti di marmo, con illuminazione LED integrata. Materiale povero, risultato scultoreo.",
        ebMeta:"La mia tesi ·",
        ebPartner:"in partnership con Enel X e Conio",
        ebText:"L'energia è invisibile. Token Wall la porta sul muro di casa: tasselli che ruotano tra specchio e colore, zero schermi. Ho progettato il prodotto, fisico e digitale: la parete, il configuratore, l'app e la community.",
        gzsMeta:"UX/UI · Sito web", gzsText:"Il sito del pub: home, chi siamo, fidelity ed eventi. La Fidelity invita i clienti a entrare a far parte della famiglia: punti a ogni visita, classifica e premi.",
        elpMeta:"UX/UI · Sito web · Osteopatia, Roma", elpText:"Il sito di ELP Studio: una home che parte dal dolore, la mappa del corpo per capire dove nasce, i trattamenti, i due osteopati e la prenotazione via WhatsApp in pochi secondi.",
        ebAppLabel:"App e community", appMeta:"UX/UI · La mia tesi ·", appText:"L’app che accompagna la Token Wall: la mia centrale, la community, i widget e il configuratore di colori e finiture. Ho progettato l’esperienza e l’interfaccia.",
        gzMeta:"Brand identity · Social · Eventi",
        gzText:"L’ecosistema di marca a 360° di un pub: logo, merchandising, tre canali social, promozione eventi, volantini, menu, fidelity card e sito.",
        clText:"Identità visive, piani editoriali e contenuti per brand e attività locali: dall’illustrazione alla fotografia, dal reel alla vetrofania.",
        aboutHead:"Disegno prodotti, interfacce e identità: dall’oggetto fisico allo schermo.",
        aboutText:"Mi occupo di quattro cose: prodotto fisico, prodotto digitale (siti, app e newsletter), identità di marca e contenuti social. Lavoro dal concept al render, dal wireframe al sito, dal logo al calendario editoriale, e monto anche i video. Laureato con lode in Product Design all’IED di Roma.",
        aboutTools:"Illustrator · Photoshop · InDesign · Figma · Rhino · Blender · Premiere Pro · After Effects",
        techLabel:"Tavole tecniche", phHero:"Immagine principale", phStool:"Sgabello", phChair:"Sedia", phArmchair:"Poltrona", phSofa:"Divano",
        phMore:"Altro materiale",
        gzScroll:"Scorri →",
        viewProject:"Vedi il progetto →", back:"← Tutti i lavori", nextProject:"Prossimo progetto", openImg:"Apri immagine", lbClose:"Chiudi", lbPrev:"Immagine precedente", lbNext:"Immagine successiva", grpFeat:"Prodotto", grpUx:"UX/UI", grpSocial:"Social", grpClient:"Social & Brand Design", phCover:"Copertina progetto", toTop:"Torna su"
      },
      en: {
        navWork:"Product", navUx:"UX/UI", navSocial:"Social", navAbout:"About", navContact:"Contact",
        heroRole:"Product & Brand Designer", heroCity:"Rome, Italy", heroCta:"View my work", heroAvail:"Available now",
        heroLead:"I design products, identities and digital communication: from the physical object to the feed.",
        heroMeta:"Graduated with highest honors in Product Design, IED Rome. Product, brand and social content.",
        secFeatured:"Product", homeWork:"Projects", crumbHome:"Home", homeAll:"See all →", homeClients:"More clients · Social & Brand Design", vitMeta:"Labels, packaging and brochure", vitText:"Labels, bottles and brochures for the wines of I Viticoltori: from the Gran Appasso line to the Poggio Le Volpi and Masca del Tacco catalogues.", vitBro:"Brochure", secUxSub:"Interfaces and apps", secDigitalSub:"Brand, social and content",
        mfMeta:"Product design · IED × CNR · Maker Faire 2025",
        mfText:"School Shell: an anti-seismic modular school desk. Born in a six-hour co-design workshop where children coloured, tested prototypes and learned about earthquakes. Exhibited at Maker Faire 2025.",
        arMeta:"Product design · With Artisan.ba",
        arText:"A seating family (stool, chair, armchair, sofa) developed with Artisan.ba, a Bosnian furniture company. The concept starts from the embrace.",
        gioMeta:"Product design",
        gioText:"Wall lights made from marble offcuts, with integrated LED lighting. Humble material, sculptural result.",
        ebMeta:"My thesis ·",
        ebPartner:"in partnership with Enel X and Conio",
        ebText:"Energy is invisible. Token Wall puts it on your living-room wall: tiles that turn between mirror and colour, no screens. I designed the product, physical and digital: the wall, the configurator, the app and the community.",
        gzsMeta:"UX/UI · Website", gzsText:"The pub’s website: home, about, loyalty and events. The loyalty programme invites customers to join the family: points at every visit, a leaderboard and prizes.",
        elpMeta:"UX/UI · Website · Osteopathy, Rome", elpText:"The ELP Studio website: a home that starts from the pain, a body map to see where it comes from, treatments, the two osteopaths and WhatsApp booking in seconds.",
        ebAppLabel:"App and community", appMeta:"UX/UI · My thesis ·", appText:"The app that goes with Token Wall: my hub, the community, widgets and the colour and finish configurator. I designed the experience and the interface.",
        gzMeta:"Brand identity · Social · Events",
        gzText:"The 360° brand ecosystem of a pub: logo, merchandise, three social channels, event promotion, flyers, menu, loyalty card and website.",
        clText:"Visual identities, editorial plans and content for brands and local businesses: from illustration to photography, from reels to window graphics.",
        aboutHead:"I design products, interfaces and identities: from the physical object to the screen.",
        aboutText:"I work across four things: physical product, digital product (websites, apps and newsletters), brand identity and social content. From concept to render, from wireframe to website, from logo to editorial calendar, and I edit video too. Graduated with highest honors in Product Design at IED Rome.",
        aboutTools:"Illustrator · Photoshop · InDesign · Figma · Rhino · Blender · Premiere Pro · After Effects",
        techLabel:"Technical drawings", phHero:"Main image", phStool:"Stool", phChair:"Chair", phArmchair:"Armchair", phSofa:"Sofa",
        phMore:"More material",
        gzScroll:"Scroll →",
        viewProject:"View project →", back:"← All work", nextProject:"Next project", openImg:"Open image", lbClose:"Close", lbPrev:"Previous image", lbNext:"Next image", grpFeat:"Product", grpUx:"UX/UI", grpSocial:"Social", grpClient:"Social & Brand Design", phCover:"Project cover", toTop:"Back to top"
      }
    };
    const lang = this.state.lang;
    const on = "background:#141412;color:#F1EEE7;";
    const names = ["Iter Visio","Caffè Bistrot Marconi","Piccadilly","2910 Boutique","Autosport","The Bounce","Ultimo Impero","Medison","La Padella di Pierino"];
    const D = this.getData();
    const view = this.state.view;
    const isHome = view === "home";
    const isProject = !isHome;
    const T0 = T[lang];
    const idx = Math.max(0, D.proj.findIndex((x) => x.id === view));
    const cur = D.proj[idx];
    const nxt = D.proj[(idx + 1) % D.proj.length];
    const list = D.imgs[cur.id] || [];
    const SEC = this.state.sec;
    const secs = ["prodotto", "ux", "social", "about", "contatti"];
    const sec = {}; const nav = {};
    secs.forEach((k) => {
      sec[k] = SEC === k && isHome;
      nav[k] = this.navTo(k);
      nav["s" + k.charAt(0).toUpperCase() + k.slice(1)] = SEC === k && isHome ? "color:#E5431D" : "";
    });
    const go = {}; const o = {};
    D.proj.forEach((x) => {
      go[x.id] = this.go(x.id);
      (D.imgs[x.id] || []).forEach((im, i) => { o[x.id + "_" + i] = () => this.setState({ lb: { pid: x.id, i: i } }); });
    });
    const p = {
      name: cur.name,
      num: String(idx + 1).padStart(2, "0"),
      total: String(D.proj.length).padStart(2, "0"),
      group: T0[cur.g],
      metaA: cur.meta ? T0[cur.meta] : "Social & Brand Design",
      metaB: cur.metaB ? T0[cur.metaB] : "",
      hasText: !!cur.text,
      text: cur.text ? T0[cur.text] : "",
      gallery: list.map((im, i) => ({ src: im.s, alt: im.a, open: () => this.setState({ lb: { pid: cur.id, i: i } }) })),
      back: this.state.from === "home" ? this.goHome(cur.id, true) : this.goHome(cur.id),
      nextName: nxt.name,
      goNext: this.go(nxt.id)
    };
    const mk = (arr) => arr.map((x, n) => ({
      hid: "h-" + x.id, num: String(n + 1).padStart(2, "0"), name: x.name,
      src: (D.covers[x.id] || (D.imgs[x.id] || [{ s: "" }])[0].s), alt: x.name, go: this.go(x.id)
    }));
    const pick = (sc) => D.proj.filter((x) => x.sec === sc && x.g !== "grpClient");
    const soc = mk(D.proj.filter((x) => x.sec === "social"));
    const home = { prodotto: mk(pick("prodotto")), ux: mk(pick("ux")), social: soc };
    const L = this.state.lb;
    let lb = { open: false, src: "", alt: "", counter: "", multi: false, close: () => {}, prev: () => {}, next: () => {} };
    if (L && D.imgs[L.pid]) {
      const arr = D.imgs[L.pid]; const n = arr.length; const cim = arr[L.i];
      lb = {
        open: true, src: cim.s, alt: cim.a, counter: String(L.i + 1) + " / " + String(n), multi: n > 1,
        close: () => this.setState({ lb: null }),
        prev: () => this.setState({ lb: { pid: L.pid, i: (L.i - 1 + n) % n } }),
        next: () => this.setState({ lb: { pid: L.pid, i: (L.i + 1) % n } })
      };
    }
    return {
      t: T[lang],
      isHome, isProject, p, o, go, lb, sec, nav, home,
      showCrumb: isProject || !!SEC,
      crumb: (() => {
        const sk = isProject ? cur.sec : SEC;
        const lab = { prodotto: T0.navWork, ux: T0.navUx, social: T0.navSocial, about: T0.navAbout, contatti: T0.navContact }[sk] || "";
        return { isSec: !isProject, isProj: isProject, sec: lab, proj: cur.name, goSec: this.navTo(sk || "prodotto") };
      })(),
      isLanding: isHome && !SEC, isSection: isHome && !!SEC,
      logo: this.goHome(null),
      scrollProj: () => { try { const el = document.getElementById("progetti"); if (el) el.scrollIntoView({ behavior: "smooth" }); } catch (e) {} },
      goHome: this.goHome(this.state.view === "home" ? null : this.state.view),
      setIt: () => this.setState({ lang: "it" }),
      setEn: () => this.setState({ lang: "en" }),
      isIt: lang === "it", isEn: lang === "en",
      itStyle: lang === "it" ? on : "", enStyle: lang === "en" ? on : ""
    };
  }
}


  comp = new Component({});
  if (comp.componentDidMount) comp.componentDidMount();
  render();
})();
