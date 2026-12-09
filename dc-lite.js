/* dc-lite.js – kleiner Renderer für die Kuhnert-Kulinarik-Vorlagen.
   Versteht {{platzhalter}}, <sc-if value>, <sc-for list as>, onClick/onChange
   und die Komponenten-Klasse (class Component extends DCLogic). */
(function () {
  'use strict';

  function DCLogic(props) {
    this.props = props || {};
    this.state = {};
  }
  DCLogic.prototype.setState = function (upd) {
    var neu = typeof upd === 'function' ? upd(this.state) : upd;
    this.state = Object.assign({}, this.state, neu);
    if (this.__dcPlane) this.__dcPlane();
  };
  window.DCLogic = DCLogic;

  var LOCH = /\{\{\s*([^}]*?)\s*\}\}/g;
  var BOOL = { checked: 1, disabled: 1, selected: 1, hidden: 1, readonly: 1, required: 1, open: 1, multiple: 1 };

  function nachschlagen(scope, pfad) {
    if (pfad === 'true') return true;
    if (pfad === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(pfad)) return Number(pfad);
    var teile = pfad.split('.');
    var v = scope;
    for (var i = 0; i < teile.length; i++) {
      if (v == null) return undefined;
      v = v[teile[i]];
    }
    return v;
  }
  function einzelLoch(text) {
    var m = /^\s*\{\{\s*([^}]*?)\s*\}\}\s*$/.exec(text || '');
    return m ? m[1] : null;
  }
  function einsetzen(text, scope) {
    return text.replace(LOCH, function (_, p) {
      var v = nachschlagen(scope, p);
      return v == null ? '' : String(v);
    });
  }
  function wahr(v) {
    return !(v === false || v == null || v === 0 || v === '' || v === 'false' || (Array.isArray(v) && v.length === 0));
  }

  function kinder(quelle, scope, ziel, pfad, karte) {
    var n = quelle.childNodes;
    for (var i = 0; i < n.length; i++) knoten(n[i], scope, ziel, pfad + '.' + i, karte);
  }

  function knoten(n, scope, ziel, pfad, karte) {
    if (n.nodeType === 3) {
      ziel.appendChild(document.createTextNode(einsetzen(n.nodeValue, scope)));
      return;
    }
    if (n.nodeType !== 1) return;
    var tag = n.localName;
    if (tag === 'sc-if') {
      if (wahr(nachschlagen(scope, einzelLoch(n.getAttribute('value')) || 'false'))) kinder(n, scope, ziel, pfad, karte);
      return;
    }
    if (tag === 'sc-for') {
      var liste = nachschlagen(scope, einzelLoch(n.getAttribute('list')) || '') || [];
      var als = n.getAttribute('as') || 'item';
      for (var j = 0; j < liste.length; j++) {
        var s = Object.create(scope);
        s[als] = liste[j];
        kinder(n, s, ziel, pfad + '[' + j + ']', karte);
      }
      return;
    }
    var el = n.namespaceURI && n.namespaceURI !== 'http://www.w3.org/1999/xhtml'
      ? document.createElementNS(n.namespaceURI, n.tagName)
      : document.createElement(tag);
    var wert = null;
    for (var a = 0; a < n.attributes.length; a++) {
      var name = n.attributes[a].name, roh = n.attributes[a].value;
      if (name.indexOf('hint-') === 0) continue;
      var loch = einzelLoch(roh);
      if (/^on[a-z]+$/.test(name)) {
        var fn = loch ? nachschlagen(scope, loch) : null;
        if (typeof fn === 'function') {
          var ev = name.slice(2);
          var typ = (n.getAttribute('type') || '').toLowerCase();
          if (ev === 'change' && (tag === 'textarea' || (tag === 'input' && typ !== 'checkbox' && typ !== 'radio'))) ev = 'input';
          el.addEventListener(ev, fn);
        }
        continue;
      }
      if (BOOL[name]) {
        var b = loch ? nachschlagen(scope, loch) : true;
        if (b === true || b === 'true') el.setAttribute(name, '');
        if (name === 'checked') el.checked = (b === true || b === 'true');
        continue;
      }
      if (name === 'value' && (tag === 'input' || tag === 'textarea' || tag === 'select')) {
        wert = einsetzen(roh, scope);
        if (tag === 'input') el.setAttribute('value', wert);
        continue;
      }
      el.setAttribute(name, einsetzen(roh, scope));
    }
    if (tag !== 'textarea') kinder(n, scope, el, pfad, karte);
    if (wert != null) el.value = wert;
    el.__dcSchluessel = pfad;
    karte[pfad] = el;
    ziel.appendChild(el);
  }

  /* Rendert eine Vorlage einmal und gibt das Fragment zurück (für die Druckseiten). */
  window.dcEinmal = function (vorlage, Component, props) {
    var k = new Component(props || {});
    var frag = document.createDocumentFragment();
    kinder(vorlage.content, k.renderVals(), frag, 'w', {});
    return frag;
  };

  /* Hängt eine Komponente dauerhaft ein und rendert bei jedem setState neu. */
  window.dcEinhaengen = function (vorlage, ziel, Component, props, vorbereiten) {
    var k = new Component(props || {});
    if (vorbereiten) vorbereiten(k);
    var geplant = false;
    function zeichnen() {
      geplant = false;
      var aktiv = document.activeElement, schluessel = null, sel = null;
      if (aktiv && ziel.contains(aktiv) && aktiv.__dcSchluessel) {
        schluessel = aktiv.__dcSchluessel;
        try { sel = [aktiv.selectionStart, aktiv.selectionEnd]; } catch (e) { sel = null; }
      }
      var karte = {};
      var frag = document.createDocumentFragment();
      kinder(vorlage.content, k.renderVals(), frag, 'w', karte);
      ziel.replaceChildren(frag);
      if (schluessel && karte[schluessel] && karte[schluessel].focus) {
        var el = karte[schluessel];
        el.focus({ preventScroll: true });
        if (sel && sel[0] != null) { try { el.setSelectionRange(sel[0], sel[1]); } catch (e) {} }
      }
    }
    k.__dcPlane = function () {
      if (geplant) return;
      geplant = true;
      Promise.resolve().then(zeichnen);
    };
    zeichnen();
    return k;
  };
})();
