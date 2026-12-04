// 点选 / 框选控制器；由 build-overlay.py 与入口打包为一个无依赖脚本。
window.__flowerCreatePrototypeSelection = function (box, isOverlay, describe) {
  var selectedElements = [], selectedBoxes = [];
  var gesture = 'idle', dragStart = null, marqueeRect = null;
  var marquee = document.createElement('div');
  marquee.setAttribute('data-flower-proto', '1');
  Object.assign(marquee.style, {
    position: 'fixed', pointerEvents: 'none', zIndex: '2147483647',
    border: '1px dashed #d97757', background: 'rgba(217,119,87,0.08)',
    borderRadius: '2px', display: 'none', boxSizing: 'border-box',
  });
  if (document.documentElement) document.documentElement.appendChild(marquee);

  function makeSelectedBox() {
    var element = document.createElement('div');
    element.setAttribute('data-flower-proto', '1');
    Object.assign(element.style, {
      position: 'fixed', pointerEvents: 'none', zIndex: '2147483646',
      border: '2px solid #d97757', background: 'rgba(217,119,87,0.10)',
      borderRadius: '4px', display: 'none', boxSizing: 'border-box',
    });
    if (document.documentElement) document.documentElement.appendChild(element);
    return element;
  }
  function position() {
    while (selectedBoxes.length < selectedElements.length) selectedBoxes.push(makeSelectedBox());
    while (selectedBoxes.length > selectedElements.length) selectedBoxes.pop().remove();
    selectedElements.forEach(function (element, index) {
      var selectedBox = selectedBoxes[index];
      if (!element || !element.isConnected) { selectedBox.style.display = 'none'; return; }
      var rect = element.getBoundingClientRect();
      Object.assign(selectedBox.style, {
        display: 'block', left: rect.left + 'px', top: rect.top + 'px',
        width: rect.width + 'px', height: rect.height + 'px',
      });
    });
  }
  function clear() { selectedElements = []; position(); }
  function hideMarquee() { marquee.style.display = 'none'; marqueeRect = null; }
  function resetDrag() { dragStart = null; gesture = 'idle'; hideMarquee(); }
  function updateMarquee(x, y) {
    var left = Math.min(dragStart.x, x), top = Math.min(dragStart.y, y);
    var width = Math.abs(x - dragStart.x), height = Math.abs(y - dragStart.y);
    marqueeRect = {left: left, top: top, right: left + width, bottom: top + height, width: width, height: height};
    Object.assign(marquee.style, {
      display: 'block', left: left + 'px', top: top + 'px', width: width + 'px', height: height + 'px',
    });
  }
  // 仅选择完整落在框内的最外层可见节点，并限制单次选择数量。
  function elementsInMarquee(rect) {
    if (!document.body) return [];
    var skip = {SCRIPT: 1, STYLE: 1, META: 1, LINK: 1, HEAD: 1, NOSCRIPT: 1, BR: 1};
    var hits = Array.prototype.filter.call(document.body.querySelectorAll('*'), function (element) {
      if (isOverlay(element) || skip[element.tagName]) return false;
      var bounds = element.getBoundingClientRect();
      return bounds.width >= 1 && bounds.height >= 1
        && bounds.left >= rect.left - 1 && bounds.top >= rect.top - 1
        && bounds.right <= rect.right + 1 && bounds.bottom <= rect.bottom + 1;
    });
    return hits.filter(function (element) {
      var parent = element.parentElement;
      while (parent) { if (hits.indexOf(parent) >= 0) return false; parent = parent.parentElement; }
      return true;
    }).slice(0, 80);
  }
  function postSelections() {
    var list = selectedElements.map(describe);
    var primary = list.length ? list[list.length - 1] : {
      selector: '', tag: '', text: '', className: '',
      rect: {x: 0, y: 0, width: 0, height: 0}, computedStyle: {},
    };
    try { window.parent.postMessage(Object.assign({type: 'flw-select', selections: list}, primary), '*'); }
    catch (error) { /* 跨源投递失败时不影响点选。 */ }
  }
  function finalizeMarquee(additive) {
    if (!marqueeRect || marqueeRect.width < 3 || marqueeRect.height < 3) return;
    var found = elementsInMarquee(marqueeRect);
    if (!found.length) return;
    if (additive) {
      found.forEach(function (element) {
        if (selectedElements.indexOf(element) < 0) selectedElements.push(element);
      });
    } else selectedElements = found;
    position();
    postSelections();
  }
  return {
    position: position,
    clear: clear,
    resetDrag: resetDrag,
    sync: function (selectors) {
      selectedElements = selectedElements.filter(function (element) {
        return selectors.indexOf(describe(element).selector) >= 0;
      });
      position();
    },
    // 返回 true 表示手势已消费此次移动，不应再刷新 hover 高亮。
    move: function (event, active) {
      if (!active || gesture === 'idle' || !dragStart) return false;
      if (gesture === 'pending'
        && Math.abs(event.clientX - dragStart.x) + Math.abs(event.clientY - dragStart.y) >= 5) {
        gesture = 'marquee';
        box.style.display = 'none';
      }
      if (gesture === 'marquee') updateMarquee(event.clientX, event.clientY);
      return true;
    },
    start: function (event) {
      if (event.type !== 'mousedown' || (event.button != null && event.button !== 0)) return;
      dragStart = {x: event.clientX, y: event.clientY};
      gesture = 'pending';
      hideMarquee();
    },
    finish: function (event, element) {
      if (gesture === 'marquee') finalizeMarquee(!!(event.metaKey || event.ctrlKey));
      else if (gesture === 'pending' && element && !isOverlay(element)) {
        if (event.metaKey || event.ctrlKey) {
          var index = selectedElements.indexOf(element);
          if (index >= 0) selectedElements.splice(index, 1);
          else selectedElements.push(element);
        } else selectedElements = [element];
        position();
        postSelections();
      }
      resetDrag();
    },
  };
};

// 评论锚点、pin 与截图控制器；仅操作克隆 DOM，不改变业务页面样式。
window.__flowerCreatePrototypeComments = function (selectorFor) {
  var comments = [], pinById = {}, pinTheme = 'light', activeCommentId = null;
  var captureSequence = 0;

  function captureRegionForComment(element) {
    var selector, attemptNumber = 0, maximumAttempts = 3;
    var captureId = ++captureSequence, startedAt = performance.now();
    function report(reason, details, error) {
      // 不输出 DOM、CSS 全文或 data URL，避免控制台包含大字段和页面敏感内容。
      console.warn('[prototype-comment-capture] ' + reason, Object.assign({
        captureId: captureId, selector: selector, tag: element && element.tagName,
        attempt: attemptNumber, maximumAttempts: maximumAttempts,
        elapsedMilliseconds: Math.round(performance.now() - startedAt),
        errorName: error && error.name, errorMessage: error && error.message,
        errorStack: error && error.stack,
      }, details));
    }
    try { selector = selectorFor(element); }
    catch (error) { report('selector_failed', {}, error); return; }

    // CSS 移入 SVG 后相对地址不能再依赖原样式表位置。
    function resolveStyleUrls(text, baseUrl) {
      return text.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi,
        function (match, doubleQuoted, singleQuoted, unquoted) {
          var value = (doubleQuoted != null ? doubleQuoted : singleQuoted != null ? singleQuoted : unquoted).trim();
          if (!value || /^(?:[a-z][a-z\d+.-]*:|#|\/\/)/i.test(value)) return match;
          try { return 'url(' + JSON.stringify(new URL(value, baseUrl).href) + ')'; }
          catch (error) { report('stylesheet_url_failed', {stylesheetUrl: baseUrl}, error); return match; }
        });
    }
    function serializeSheet(sheet, ancestors) {
      if (ancestors.indexOf(sheet) >= 0) return '';
      var baseUrl = sheet.href || document.baseURI;
      return Array.prototype.map.call(sheet.cssRules, function (rule) {
        if (rule.type === CSSRule.IMPORT_RULE) {
          // 递归内联 @import；保留条件和级联层，不能让 SVG 再去请求外部样式。
          try {
            var imported = serializeSheet(rule.styleSheet, ancestors.concat(sheet));
            if (rule.media.mediaText) imported = '@media ' + rule.media.mediaText + '{' + imported + '}';
            if (rule.supportsText) imported = '@supports (' + rule.supportsText + '){' + imported + '}';
            if (rule.layerName != null) imported = '@layer ' + rule.layerName + '{' + imported + '}';
            return imported;
          } catch (error) {
            report('stylesheet_import_failed', {stylesheetUrl: rule.href}, error);
            return '';
          }
        }
        return resolveStyleUrls(rule.cssText, baseUrl);
      }).join('\n');
    }
    function inlineStyles(clone) {
      var originals = document.querySelectorAll('style, link[rel~="stylesheet"]');
      var copies = clone.querySelectorAll('style, link[rel~="stylesheet"]');
      var statistics = {inlinedStylesheets: 0, failedStylesheets: 0};
      Array.prototype.forEach.call(originals, function (original, index) {
        var copy = copies[index], sheet = original.sheet;
        if (!copy || original.hasAttribute('data-flower-proto')) return;
        if (!sheet || sheet.disabled) {
          if (sheet && sheet.disabled) copy.remove();
          else if (original.tagName === 'LINK') {
            statistics.failedStylesheets++;
            report('stylesheet_not_loaded', {stylesheetUrl: original.href});
          }
          return;
        }
        try {
          var style = document.createElement('style');
          style.textContent = serializeSheet(sheet, []);
          if (sheet.media.mediaText) style.media = sheet.media.mediaText;
          copy.replaceWith(style);
          statistics.inlinedStylesheets++;
        } catch (error) {
          statistics.failedStylesheets++;
          report('stylesheet_read_failed', {stylesheetUrl: sheet.href || 'inline'}, error);
          // 不可读样式表不影响其它样式；已有内联 style 保留为降级。
        }
      });
      // Constructable stylesheets 没有 DOM owner，按浏览器级联顺序追加在普通样式之后。
      Array.prototype.forEach.call(document.adoptedStyleSheets || [], function (sheet) {
        if (sheet.disabled) return;
        try {
          var style = document.createElement('style');
          style.textContent = serializeSheet(sheet, []);
          if (sheet.media.mediaText) style.media = sheet.media.mediaText;
          (clone.querySelector('head') || clone).appendChild(style);
          statistics.inlinedStylesheets++;
        } catch (error) {
          statistics.failedStylesheets++;
          report('adopted_stylesheet_read_failed', {}, error);
        }
      });
      return statistics;
    }
    function attempt(onFail) {
      var stage = 'measure', details = {};
      try {
        var rect = element.getBoundingClientRect();
        var viewportWidth = document.documentElement.clientWidth || window.innerWidth || 0;
        var viewportHeight = document.documentElement.clientHeight || window.innerHeight || 0;
        details.rect = {left: rect.left, top: rect.top, width: rect.width, height: rect.height};
        details.viewport = {width: viewportWidth, height: viewportHeight};
        details.connected = element.isConnected;
        if (viewportWidth < 1 || viewportHeight < 1 || rect.width < 1 || rect.height < 1) {
          onFail('layout_not_ready', details); return;
        }
        var left = Math.max(0, Math.floor(rect.left - 20)), top = Math.max(0, Math.floor(rect.top - 20));
        var right = Math.min(viewportWidth, Math.ceil(rect.right + 20));
        var bottom = Math.min(viewportHeight, Math.ceil(rect.bottom + 20));
        if (right <= left || bottom <= top) { onFail('outside_viewport', details); return; }
        var width = right - left, height = bottom - top, scale = Math.min(1, 480 / width);
        var thumbnailWidth = Math.max(1, Math.round(width * scale));
        var thumbnailHeight = Math.max(1, Math.round(height * scale));
        var pixelRatio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
        var pixelWidth = Math.max(1, Math.round(thumbnailWidth * pixelRatio));
        var pixelHeight = Math.max(1, Math.round(thumbnailHeight * pixelRatio));
        details.crop = {left: left, top: top, width: width, height: height, pixelWidth: pixelWidth, pixelHeight: pixelHeight};
        stage = 'clone_and_inline_styles';
        var clone = document.documentElement.cloneNode(true);
        // 克隆体在 SVG 里从 0 滚动位置开始排版：先按原节点顺序配对记下各滚动容器的偏移，样式内联会增删节点、
        // 之后就对不上了。窗口滚动由下面 foreignObject 的偏移承担，其余容器（内部滚动区 / body 滚动）逐个补偿。
        var scrollingRoot = document.scrollingElement || document.documentElement;
        var scrolledCopies = [];
        (function () {
          var originalNodes = document.documentElement.querySelectorAll('*');
          var copiedNodes = clone.querySelectorAll('*');
          for (var nodeIndex = 0; nodeIndex < originalNodes.length; nodeIndex++) {
            var scrolled = originalNodes[nodeIndex];
            if (scrolled === scrollingRoot || (!scrolled.scrollTop && !scrolled.scrollLeft)) {
              continue;
            }
            if (copiedNodes[nodeIndex]) {
              scrolledCopies.push({copy: copiedNodes[nodeIndex], x: scrolled.scrollLeft, y: scrolled.scrollTop});
            }
          }
        })();
        details.stylesheets = inlineStyles(clone);
        Array.prototype.forEach.call(clone.querySelectorAll('[data-flower-proto]'), function (node) { node.remove(); });
        // 用独立的 translate 属性把子元素整体反向平移，等价于滚动，且不覆盖子元素已有的 transform / 定位。
        scrolledCopies.forEach(function (item) {
          Array.prototype.forEach.call(item.copy.children, function (child) {
            child.style.translate = (-item.x) + 'px ' + (-item.y) + 'px';
          });
        });
        details.scrolledContainers = scrolledCopies.length;
        var scrollX = window.pageXOffset || 0;
        var scrollY = window.pageYOffset || 0;
        var documentHeight = Math.max(viewportHeight, document.documentElement.scrollHeight || 0);
        details.scroll = {x: scrollX, y: scrollY, documentHeight: documentHeight};
        stage = 'serialize_svg';
        var xhtml = new XMLSerializer().serializeToString(clone);
        // rect 是视口坐标，克隆体按文档坐标排版：foreignObject 偏移要把窗口滚动量一并算进去，
        // 否则页面滚动过后截到的是文档顶部那一块（空白或别处的内容），高度取整篇文档以免被裁掉。
        var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + pixelWidth + '" height="' + pixelHeight
          + '" viewBox="0 0 ' + width + ' ' + height + '"><foreignObject x="' + (-(left + scrollX))
          + '" y="' + (-(top + scrollY)) + '" width="' + viewportWidth + '" height="' + documentHeight + '">'
          + xhtml + '</foreignObject></svg>';
        details.svgLength = svg.length;
        var image = new Image();
        image.onload = function () {
          try {
            stage = 'create_canvas';
            var canvas = document.createElement('canvas');
            canvas.width = pixelWidth; canvas.height = pixelHeight;
            var context = canvas.getContext('2d');
            if (!context) { onFail('canvas_context_unavailable', details); return; }
            stage = 'draw_image';
            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, pixelWidth, pixelHeight);
            context.drawImage(image, 0, 0, pixelWidth, pixelHeight);
            stage = 'read_pixels';
            var pixels = context.getImageData(0, 0, pixelWidth, pixelHeight).data;
            var nonWhite = 0, total = 0;
            for (var index = 0; index < pixels.length; index += 256) {
              total++;
              if (pixels[index] < 245 || pixels[index + 1] < 245 || pixels[index + 2] < 245) nonWhite++;
            }
            details.nonWhiteRatio = total ? nonWhite / total : 0;
            if (details.nonWhiteRatio < 0.01) { onFail('blank_image', details); return; }
            stage = 'export_jpeg';
            var dataUrl = canvas.toDataURL('image/jpeg', 0.85);
            stage = 'post_message';
            window.parent.postMessage({
              type: 'flw-region-image', selector: selector, dataUrl: dataUrl,
              width: thumbnailWidth, height: thumbnailHeight,
            }, '*');
          } catch (error) { onFail(stage + '_failed', details, error); }
        };
        image.onerror = function () { onFail('svg_image_load_failed', details); };
        stage = 'load_svg_image';
        image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      } catch (error) { onFail(stage + '_failed', details, error); }
    }
    // 失败仍允许评论继续提交；每次失败记录原因，最后一次明确标识放弃。
    (function run() {
      attemptNumber++;
      attempt(function (reason, details, error) {
        report(reason, Object.assign({willRetry: attemptNumber < maximumAttempts}, details), error);
        if (attemptNumber >= maximumAttempts) {
          report('capture_abandoned', {lastFailure: reason}); return;
        }
        if (window.requestAnimationFrame) requestAnimationFrame(function () { setTimeout(run, 60); });
        else setTimeout(run, 80);
      });
    })();
  }

  function pageMetrics() {
    var root = document.documentElement;
    return {
      width: Math.max(root ? root.scrollWidth : 0, window.innerWidth || 0) || 1,
      height: Math.max(root ? root.scrollHeight : 0, window.innerHeight || 0) || 1,
    };
  }
  function clamp01(value) {
    var number = Number(value);
    return !isFinite(number) ? 0 : Math.max(0, Math.min(1, number));
  }
  function anchorPoint(comment, scrollTop) {
    var metrics = pageMetrics();
    var top = typeof scrollTop === 'number' ? scrollTop : (window.pageYOffset || 0);
    return {
      x: clamp01(comment.xRatio) * metrics.width - (window.pageXOffset || 0),
      y: clamp01(comment.yRatio) * metrics.height - top,
    };
  }
  function visibleComments() { return comments.filter(function (comment) { return !comment.resolved; }); }
  function pinFrameColor(comment) {
    if (activeCommentId != null && String(comment.id) === String(activeCommentId)) return '#3b82f6';
    return pinTheme === 'dark' ? '#1a1918' : '#ffffff';
  }
  function restyleAllPins() {
    visibleComments().forEach(function (comment) {
      var pin = pinById[String(comment.id)];
      if (pin) pin.style.background = pinFrameColor(comment);
    });
  }
  function positionPin(pin, comment) {
    var point = anchorPoint(comment);
    Object.assign(pin.style, {display: 'block', left: point.x + 'px', top: point.y + 'px'});
  }
  function makePin(comment) {
    var pin = document.createElement('div');
    pin.setAttribute('data-flower-proto', '1');
    pin.setAttribute('data-flower-proto-pin', String(comment.id));
    Object.assign(pin.style, {
      position: 'fixed', width: '34px', height: '34px', marginLeft: '0px', marginTop: '-34px',
      borderRadius: '17px 17px 17px 3px', border: '2px solid #ffffff',
      boxShadow: '0 4px 20px rgba(10,10,10,0.28)', cursor: 'pointer', zIndex: '2147483646',
      display: 'none', transition: 'transform 120ms ease', transformOrigin: 'left bottom',
      pointerEvents: 'auto', boxSizing: 'border-box', padding: '3px', background: pinFrameColor(comment),
    });
    var avatar = document.createElement('div');
    Object.assign(avatar.style, {
      width: '100%', height: '100%', borderRadius: '9999px', overflow: 'hidden',
      background: '#d97757', color: '#ffffff', display: 'flex', alignItems: 'center',
      justifyContent: 'center', fontSize: '12px', fontWeight: '600', lineHeight: '1',
      fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
    });
    var label = ((comment.authorName || comment.authorUsername || '') + '').trim();
    avatar.textContent = label ? label.charAt(0).toUpperCase() : '?';
    if (comment.authorUsername) {
      var image = document.createElement('img');
      Object.assign(image.style, {width: '100%', height: '100%', objectFit: 'cover', display: 'block'});
      image.alt = '';
      image.onload = function () { avatar.textContent = ''; avatar.appendChild(image); };
      image.onerror = function () { /* 保留首字母兜底。 */ };
      image.src = 'https://eefe.baidu-int.com/avatars/' + encodeURIComponent(comment.authorUsername);
    }
    pin.appendChild(avatar);
    if (document.documentElement) document.documentElement.appendChild(pin);
    return pin;
  }
  function reposition() {
    visibleComments().forEach(function (comment) {
      var pin = pinById[String(comment.id)];
      if (pin) positionPin(pin, comment);
    });
  }
  function render() {
    var visible = visibleComments();
    Object.keys(pinById).forEach(function (id) {
      if (!visible.some(function (comment) { return String(comment.id) === id; })) {
        pinById[id].remove(); delete pinById[id];
      }
    });
    visible.forEach(function (comment) {
      var key = String(comment.id);
      var pin = pinById[key] || (pinById[key] = makePin(comment));
      positionPin(pin, comment);
      pin.style.background = pinFrameColor(comment);
    });
  }
  function focus(id) {
    var pin = pinById[String(id)];
    if (!pin) return;
    var comment = comments.find(function (item) { return String(item.id) === String(id); });
    if (comment) {
      var metrics = pageMetrics();
      var targetY = Math.max(0, clamp01(comment.yRatio) * metrics.height - (window.innerHeight || 0) / 2);
      try { window.scrollTo({top: targetY, behavior: 'smooth'}); }
      catch (error) { window.scrollTo(0, targetY); }
      try {
        window.parent.postMessage({type: 'flw-comment-open', commentId: Number(id), point: anchorPoint(comment, targetY)}, '*');
      } catch (error) { /* 跨源投递失败时仍高亮 pin。 */ }
    }
    reposition();
    pin.style.transform = 'scale(1.6)';
    setTimeout(function () { pin.style.transform = 'scale(1)'; }, 900);
  }
  return {
    capture: captureRegionForComment,
    reposition: reposition,
    focus: focus,
    findPinAncestor: function (element) {
      while (element && element.nodeType === 1) {
        if (element.getAttribute('data-flower-proto-pin') != null) return element;
        element = element.parentElement;
      }
      return null;
    },
    postAnchor: function (element, x, y) {
      var metrics = pageMetrics();
      try {
        window.parent.postMessage({
          type: 'flw-comment-anchor', selector: selectorFor(element), tag: element.tagName.toLowerCase(),
          xRatio: (x + (window.pageXOffset || 0)) / metrics.width,
          yRatio: (y + (window.pageYOffset || 0)) / metrics.height,
          rect: {x: x, y: y, width: 0, height: 0},
        }, '*');
      } catch (error) { /* 跨源投递失败时不阻断页面。 */ }
    },
    setTheme: function (theme) { pinTheme = theme === 'dark' ? 'dark' : 'light'; restyleAllPins(); },
    setActive: function (id) {
      activeCommentId = id === null || typeof id === 'undefined' ? null : id;
      restyleAllPins();
    },
    setComments: function (items) {
      comments = Array.isArray(items) ? items.filter(function (item) {
        return item && typeof item.id !== 'undefined' && typeof item.selector === 'string';
      }).map(function (item) {
        return {
          id: item.id, selector: item.selector, xRatio: Number(item.xRatio) || 0, yRatio: Number(item.yRatio) || 0,
          resolved: !!item.resolved,
          authorUsername: typeof item.authorUsername === 'string' ? item.authorUsername : '',
          authorName: typeof item.authorName === 'string' ? item.authorName : '',
        };
      }) : [];
      render();
    },
  };
};

// Flower 原型 overlay 入口。用 scripts/build-overlay.py 打包后再注入；
// 与 overlay-selection.js / overlay-comments.js 共同提供单文件、无依赖的客户端。
// flw-* 消息字段是与 web 端 overlayProtocol 的硬契约，不能随意修改。
(() => {
  if (window.__flowerProtoOverlay) return;
  if (!window.__flowerCreatePrototypeSelection || !window.__flowerCreatePrototypeComments) {
    console.error('[prototype-overlay] Missing controllers; inject the output of scripts/build-overlay.py.');
    return;
  }
  window.__flowerProtoOverlay = true;
  var mode = 'none', selecting = true, edits = [];
  var commentCursor = 'url("data:image/svg+xml,'
    + '%3Csvg%20xmlns=%27http://www.w3.org/2000/svg%27%20width=%2718%27%20height=%2718%27'
    + '%20viewBox=%270%200%2024%2024%27%20fill=%27%23ffffff%27%20stroke=%27%23141413%27'
    + '%20stroke-width=%271.6%27%20stroke-linecap=%27round%27%20stroke-linejoin=%27round%27%3E'
    + '%3Cpath%20d=%27M7.9%2020A9%209%200%201%200%204%2016.1L2%2022Z%27/%3E'
    + '%3C/svg%3E") 2 17, auto';
  var box = document.createElement('div');
  box.setAttribute('data-flower-proto', '1');
  Object.assign(box.style, {
    position: 'fixed', pointerEvents: 'none', zIndex: '2147483647',
    border: '1px solid #d97757', background: 'rgba(217,119,87,0.12)',
    borderRadius: '4px', transition: 'all 60ms linear', display: 'none',
  });
  if (document.documentElement) document.documentElement.appendChild(box);
  var selection = window.__flowerCreatePrototypeSelection(box, isOverlay, selectionPayload);
  var comments = window.__flowerCreatePrototypeComments(selectorFor);
  delete window.__flowerCreatePrototypeSelection;
  delete window.__flowerCreatePrototypeComments;

  var cursorStyle = document.createElement('style');
  cursorStyle.setAttribute('data-flower-proto', '1');
  cursorStyle.textContent =
    'html[data-flower-proto-cursor="comment"], html[data-flower-proto-cursor="comment"] * { cursor: '
    + commentCursor + ' !important; }';
  function mountCursorStyle() {
    var head = document.head || document.documentElement;
    if (head && !cursorStyle.isConnected) head.appendChild(cursorStyle);
  }
  mountCursorStyle();

  function selectorFor(element) {
    if (!element || element.nodeType !== 1) return '';
    if (element.id) return '#' + CSS.escape(element.id);
    var parts = [], node = element;
    while (node && node.nodeType === 1 && node !== document.body && parts.length < 6) {
      var part = node.tagName.toLowerCase(), parent = node.parentElement;
      if (parent) {
        var same = Array.prototype.filter.call(parent.children, function (child) {
          return child.tagName === node.tagName;
        });
        if (same.length > 1) part += ':nth-of-type(' + (same.indexOf(node) + 1) + ')';
      }
      parts.unshift(part);
      node = node.parentElement;
    }
    return parts.join(' > ');
  }
  function pickStyle(element) {
    var computed = getComputedStyle(element), output = {};
    ['color', 'backgroundColor', 'fontSize', 'fontWeight', 'padding', 'borderRadius', 'display', 'margin', 'border']
      .forEach(function (key) { output[key] = computed[key]; });
    return output;
  }
  function selectionPayload(element) {
    var rect = element.getBoundingClientRect();
    return {
      selector: selectorFor(element), tag: element.tagName.toLowerCase(),
      text: (element.textContent || '').trim().slice(0, 120), className: String(element.className || ''),
      rect: {x: rect.left, y: rect.top, width: rect.width, height: rect.height},
      computedStyle: pickStyle(element),
    };
  }
  function isOverlay(element) {
    return element && element.getAttribute && element.getAttribute('data-flower-proto') === '1';
  }
  function highlightActive() { return (mode === 'select' && selecting) || mode === 'text' || mode === 'comment'; }
  function highlight(element) {
    if (!element) { box.style.display = 'none'; return; }
    var rect = element.getBoundingClientRect();
    Object.assign(box.style, {
      display: 'block', left: rect.left + 'px', top: rect.top + 'px',
      width: rect.width + 'px', height: rect.height + 'px',
    });
  }
  function findEdit(element) {
    for (var index = 0; index < edits.length; index++) {
      if (edits[index].element === element) return edits[index];
    }
    return null;
  }
  function findEditableAncestor(element) {
    while (element && element.nodeType === 1) {
      if (findEdit(element)) return element;
      element = element.parentElement;
    }
    return null;
  }
  function postTextChange(record) {
    try {
      window.parent.postMessage({
        type: 'flw-text-change', selector: record.selector, tag: record.tag,
        originalText: record.originalText, newText: record.element.textContent || '',
      }, '*');
    } catch (error) { /* 跨源投递失败时保留本地编辑。 */ }
  }
  function makeEditable(element) {
    if (!element || element.nodeType !== 1 || isOverlay(element) || !(element.textContent || '').trim()) return;
    var record = findEdit(element);
    if (!record) {
      record = {
        element: element, selector: selectorFor(element),
        tag: element.tagName.toLowerCase(), originalText: element.textContent || '',
      };
      edits.push(record);
    }
    element.setAttribute('contenteditable', 'true');
    element.focus();
  }
  // selectors 缺省 = 还原全部；传数组则只还原这些元素（对应父窗口移除单个文字修改 chip）。
  function restoreTextEdits(selectors) {
    const only = Array.isArray(selectors) ? selectors : null;
    edits = edits.filter(function (record) {
      if (only && only.indexOf(record.selector) < 0) {
        return true;
      }
      try {
        record.element.textContent = record.originalText;
        record.element.removeAttribute('contenteditable');
      } catch (error) { /* 元素可能已从 DOM 移除。 */ }
      return false;
    });
  }
  function updateCursor() {
    if (!document.body) return;
    var root = document.documentElement;
    if (mode === 'comment') {
      mountCursorStyle();
      if (root) root.setAttribute('data-flower-proto-cursor', 'comment');
      document.body.style.cursor = '';
      return;
    }
    if (root) root.removeAttribute('data-flower-proto-cursor');
    document.body.style.cursor = mode === 'text' ? 'text' : (mode === 'select' && selecting ? 'crosshair' : '');
  }
  function applyMode(next) {
    if (['none', 'select', 'text', 'comment'].indexOf(next) < 0) return;
    mode = next;
    edits.forEach(function (record) {
      try {
        if (mode === 'text') record.element.setAttribute('contenteditable', 'true');
        else record.element.removeAttribute('contenteditable');
      } catch (error) { /* 已删除元素无需恢复编辑态。 */ }
    });
    box.style.display = 'none';
    box.style.borderStyle = mode === 'text' ? 'dashed' : 'solid';
    // 点选与改文字可混排：切到改文字时保留已点选的元素（选框继续显示），切到其余模式才清掉。
    if (mode !== 'select' && mode !== 'text') {
      selection.clear();
    } else {
      selection.position();
    }
    selection.resetDrag();
    updateCursor();
  }
  function targetAt(event) {
    return document.elementFromPoint(event.clientX, event.clientY)
      || (event.target && event.target.nodeType === 1 ? event.target : null);
  }
  function suppress(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  function onPointerCapture(event) {
    var element = targetAt(event), pin = element && comments.findPinAncestor(element);
    // 任意模式下点击评论 pin 都只打开详情，不触发业务页面交互。
    if (pin) {
      suppress(event);
      if (event.type === 'click') {
        try {
          window.parent.postMessage({
            type: 'flw-comment-open', commentId: Number(pin.getAttribute('data-flower-proto-pin')),
            point: {x: parseFloat(pin.style.left) || 0, y: parseFloat(pin.style.top) || 0},
          }, '*');
        } catch (error) { /* 跨源投递失败时不放行业务点击。 */ }
      }
      return;
    }
    if (mode === 'none' || !highlightActive()) return;
    if (mode === 'select' && selecting && event.type === 'mouseup') {
      suppress(event);
      selection.finish(event, element);
      return;
    }
    if (!element || isOverlay(element)) { suppress(event); return; }
    if (mode === 'text' && findEditableAncestor(element)) {
      event.stopImmediatePropagation();
      return;
    }
    suppress(event);
    if (mode === 'select' && selecting) { selection.start(event); return; }
    if (event.type !== 'click') return;
    if (mode === 'comment') {
      comments.postAnchor(element, event.clientX, event.clientY);
      comments.capture(element);
      return;
    }
    if (mode === 'text') makeEditable(element);
  }
  document.addEventListener('mousemove', function (event) {
    if (selection.move(event, mode === 'select' && selecting)) return;
    if (highlightActive() && !isOverlay(event.target)) highlight(event.target);
  }, true);
  // window 捕获阶段接管整组鼠标事件，早于业务的 mousedown 等 handler。
  ['mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu'].forEach(function (type) {
    window.addEventListener(type, onPointerCapture, true);
  });
  document.addEventListener('mouseleave', function () { box.style.display = 'none'; }, true);
  document.addEventListener('input', function (event) {
    if (mode !== 'text') return;
    var record = findEdit(event.target);
    if (record) { event.stopImmediatePropagation(); postTextChange(record); }
  }, true);
  document.addEventListener('blur', function (event) {
    var record = findEdit(event.target);
    if (record) { event.stopImmediatePropagation(); postTextChange(record); }
  }, true);
  function repositionOverlays() { comments.reposition(); selection.position(); }
  window.addEventListener('scroll', repositionOverlays, true);
  window.addEventListener('resize', repositionOverlays, true);
  window.addEventListener('message', function (event) {
    var data = event.data;
    if (!data || typeof data.type !== 'string') return;
    switch (data.type) {
      case 'flw-set-selecting':
        selecting = !!data.selecting;
        // 只收起 hover 框并终止手势，不清已点选的元素：改文字模式下 selecting 为 false，但选区要保留。
        if (!selecting) {
          box.style.display = 'none';
          selection.resetDrag();
        }
        updateCursor();
        break;
      case 'flw-set-mode': applyMode(data.mode); break;
      case 'flw-sync-selection': selection.sync(Array.isArray(data.selectors) ? data.selectors : []); break;
      case 'flw-restore-text-edits':
        restoreTextEdits(data.selectors);
        break;
      case 'flw-navigate-back':
        try { history.back(); } catch (error) { /* 无上一页时忽略。 */ }
        break;
      case 'flw-set-comments': comments.setComments(data.comments); break;
      case 'flw-focus-comment': comments.focus(data.commentId); break;
      case 'flw-set-theme': comments.setTheme(data.theme); break;
      case 'flw-set-active-comment': comments.setActive(data.commentId); break;
    }
  });

  // 首次加载和 SPA 导航都主动上报路径，父窗口无需跨源读取 iframe。
  var lastLocation = null;
  function postLocation() {
    var path;
    try { path = location.pathname + location.search + location.hash; }
    catch (error) { path = '/'; }
    if (path === lastLocation) return;
    lastLocation = path;
    try { window.parent.postMessage({type: 'flw-location', path: path}, '*'); }
    catch (error) { /* 跨源投递失败不影响导航。 */ }
  }
  try {
    var pushState = history.pushState, replaceState = history.replaceState;
    history.pushState = function () {
      var result = pushState.apply(this, arguments); postLocation(); return result;
    };
    history.replaceState = function () {
      var result = replaceState.apply(this, arguments); postLocation(); return result;
    };
  } catch (error) { /* history 不可写时仍监听原生导航。 */ }
  window.addEventListener('popstate', postLocation);
  window.addEventListener('hashchange', postLocation);
  postLocation();
  updateCursor();
})();
