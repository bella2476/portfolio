/*
 * dc-lite: a small runtime for the pages designed in the Portfolio Directions canvas.
 *
 * Each page is a template (plain HTML with {{holes}}, <sc-if> and <sc-for>) plus a
 * `class Component extends DCLogic` that owns state and returns values from renderVals().
 * On every setState the template is rendered again and patched into the live DOM.
 * Patching only touches nodes and attributes the template created, so things that
 * page code adds or changes by hand (iframe srcdoc, <details open>, overlays,
 * waving-hand spans, playing videos) are left alone.
 */
(function () {
  'use strict';

  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var ONLY_HOLE = /^\{\{\s*([^}]+?)\s*\}\}$/;

  function lookup(expr, scopes) {
    expr = expr.trim();
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    if (expr === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);
    var parts = expr.split('.');
    for (var i = scopes.length - 1; i >= 0; i--) {
      var s = scopes[i];
      if (s && Object.prototype.hasOwnProperty.call(s, parts[0])) {
        var v = s[parts[0]];
        for (var j = 1; j < parts.length; j++) v = v == null ? undefined : v[parts[j]];
        return v;
      }
    }
    return undefined;
  }

  function interpolate(str, scopes) {
    return str.replace(HOLE, function (_, e) {
      var v = lookup(e, scopes);
      return v == null || v === false ? '' : String(v);
    });
  }

  // Build fresh nodes for one template node. Returns an array (sc-if / sc-for flatten).
  function build(node, scopes) {
    if (node.nodeType === 3) {
      var t = node.nodeValue;
      return [document.createTextNode(t.indexOf('{{') < 0 ? t : interpolate(t, scopes))];
    }
    if (node.nodeType !== 1) return [];
    var tag = node.localName;
    if (tag === 'sc-if') {
      var cond = node.getAttribute('value') || '';
      var m = cond.match(ONLY_HOLE);
      var ok = m ? lookup(m[1], scopes) : cond;
      if (Array.isArray(ok)) ok = ok.length > 0;
      return ok ? buildChildren(node, scopes) : [];
    }
    if (tag === 'sc-for') {
      var lm = (node.getAttribute('list') || '').match(ONLY_HOLE);
      var list = lm ? lookup(lm[1], scopes) : null;
      var as = node.getAttribute('as') || 'item';
      var out = [];
      if (list && list.length) {
        for (var i = 0; i < list.length; i++) {
          var frame = {}; frame[as] = list[i];
          out = out.concat(buildChildren(node, scopes.concat([frame])));
        }
      }
      return out;
    }
    var el = node.namespaceURI === 'http://www.w3.org/2000/svg'
      ? document.createElementNS(node.namespaceURI, tag)
      : document.createElement(tag);
    el.__dcA = {};
    el.__dcH = {};
    for (var a = 0; a < node.attributes.length; a++) {
      var at = node.attributes[a], name = at.name, val = at.value;
      if (name.indexOf('hint-') === 0) continue;
      var only = val.match(ONLY_HOLE);
      if (only) {
        var v = lookup(only[1], scopes);
        if (name.length > 2 && name.slice(0, 2) === 'on') {
          if (typeof v === 'function') el.__dcH[name.slice(2).toLowerCase()] = v;
          continue;
        }
        if (v == null || v === false) continue;
        if (v === true) v = (name.indexOf('aria-') === 0 || name.indexOf('data-') === 0) ? 'true' : '';
        el.__dcA[name] = String(v);
      } else {
        el.__dcA[name] = val.indexOf('{{') < 0 ? val : interpolate(val, scopes);
      }
    }
    for (var k in el.__dcA) el.setAttribute(k, el.__dcA[k]);
    var kids = buildChildren(node.content || node, scopes);
    for (var c = 0; c < kids.length; c++) el.appendChild(kids[c]);
    return [el];
  }

  function buildChildren(node, scopes) {
    var out = [];
    for (var n = node.firstChild; n; n = n.nextSibling) out = out.concat(build(n, scopes));
    return out;
  }

  function bindEvents(el, handlers) {
    el.__dcH = handlers;
    el.__dcL = el.__dcL || {};
    for (var type in handlers) {
      if (el.__dcL[type]) continue;
      el.__dcL[type] = true;
      (function (t) {
        var bubbles = t !== 'mouseenter' && t !== 'mouseleave';
        el.addEventListener(t, function (e) { var h = el.__dcH && el.__dcH[t]; if (h) h(e); }, !bubbles ? undefined : false);
      })(type);
    }
  }

  function mark(n) {
    n.__dc = true;
    if (n.nodeType === 1) {
      bindEvents(n, n.__dcH || {});
      for (var c = n.firstChild; c; c = c.nextSibling) mark(c);
    }
    return n;
  }

  function same(a, b) {
    return a.nodeType === b.nodeType && (a.nodeType !== 1 || a.localName === b.localName);
  }

  function update(el, ne) {
    if (el.nodeType === 3) { if (el.nodeValue !== ne.nodeValue) el.nodeValue = ne.nodeValue; return; }
    var oldA = el.__dcA || {}, newA = ne.__dcA || {};
    for (var k in newA) if (el.getAttribute(k) !== newA[k]) el.setAttribute(k, newA[k]);
    for (var o in oldA) if (!(o in newA)) el.removeAttribute(o);
    el.__dcA = newA;
    bindEvents(el, ne.__dcH || {});
    patch(el, Array.prototype.slice.call(ne.childNodes));
  }

  function patch(parent, next) {
    var live = [];
    for (var c = parent.firstChild; c; c = c.nextSibling) if (c.__dc) live.push(c);
    var i = 0, prev = null;
    for (; i < next.length; i++) {
      var cur = live[i], ne = next[i];
      if (cur && same(cur, ne)) { update(cur, ne); prev = cur; continue; }
      var node = mark(ne);
      if (cur) parent.insertBefore(node, cur);
      else if (prev) parent.insertBefore(node, prev.nextSibling);
      else parent.appendChild(node);
      if (cur) { live.splice(i, 0, node); }
      prev = node;
    }
    for (; i < live.length; i++) if (live[i].parentNode === parent) parent.removeChild(live[i]);
  }

  function DCLogic(props) { this.props = props || {}; this.state = {}; }
  DCLogic.prototype.setState = function (patchArg, cb) {
    var next = typeof patchArg === 'function' ? patchArg(this.state, this.props) : patchArg;
    if (cb) (this.__cbs || (this.__cbs = [])).push(cb);
    if (!next) { this.__schedule(); return; }
    if (!this.__prev) this.__prev = this.state;
    var merged = {};
    for (var k in this.state) merged[k] = this.state[k];
    for (var j in next) merged[j] = next[j];
    this.state = merged;
    this.__schedule();
  };
  DCLogic.prototype.forceUpdate = function (cb) { this.setState(null, cb); };
  DCLogic.prototype.__schedule = function () {
    if (this.__queued || !this.__mounted) return;
    this.__queued = true;
    var self = this;
    Promise.resolve().then(function () { self.__queued = false; self.__render(true); });
  };
  DCLogic.prototype.__render = function (isUpdate) {
    var vals = this.renderVals ? this.renderVals() : {};
    patch(this.__root, buildChildren(this.__tpl, [vals]));
    if (isUpdate) {
      var prev = this.__prev || this.state; this.__prev = null;
      if (this.componentDidUpdate) this.componentDidUpdate(this.props, prev);
      var cbs = this.__cbs || []; this.__cbs = [];
      cbs.forEach(function (f) { f(); });
    }
  };

  // Build time: render the first frame (constructor state + overrides) with no lifecycle,
  // so the page HTML already contains the content for search engines and link previews.
  function renderStatic(Component, tplEl, rootEl, props, stateOverrides) {
    var inst = new Component(props || {});
    if (stateOverrides) for (var k in stateOverrides) inst.state[k] = stateOverrides[k];
    inst.__tpl = tplEl.content;
    inst.__root = rootEl;
    inst.__render(false);
    return inst;
  }

  function mount(Component, tplEl, rootEl, props) {
    // Drop the pre-rendered copy; the live render below replaces it in the same task, before paint.
    if (rootEl.hasAttribute('data-prerendered')) { rootEl.textContent = ''; rootEl.removeAttribute('data-prerendered'); }
    var inst = new Component(props || {});
    inst.__tpl = tplEl.content;
    inst.__root = rootEl;
    inst.__render(false);
    inst.__mounted = true;
    if (inst.componentDidMount) inst.componentDidMount();
    if (inst.__cbs && inst.__cbs.length) inst.__schedule();
    window.addEventListener('pagehide', function () { if (inst.componentWillUnmount) inst.componentWillUnmount(); });
    return inst;
  }

  window.DCLogic = DCLogic;
  window.dcLite = { mount: mount, renderStatic: renderStatic };
})();
