(function () {
  'use strict';

  if (window.ZerobyteWorks) return;

  var pending = new Map();
  var listeners = new Set();
  var saveListeners = new Set();
  var state = null;
  var currentWorkId = null;
  var counter = 0;
  var readyResolve;
  var readyReject;
  var ready = new Promise(function (resolve, reject) {
    readyResolve = resolve;
    readyReject = reject;
  });
  var readyTimer = window.setTimeout(function () {
    readyReject(new Error('作品接口仅在站点的作品预览中可用，且作品需已通过审核'));
  }, 8000);

  function post(type, payload) {
    if (window.parent === window) return;
    window.parent.postMessage(
      Object.assign({ type: type, source: 'zerobyte-works-sdk' }, payload || {}),
      '*',
    );
  }

  function emit() {
    listeners.forEach(function (callback) {
      try {
        callback(state);
      } catch (error) {
        console.error(error);
      }
    });
  }

  window.addEventListener('message', function (event) {
    var data = event.data;
    if (!data || typeof data !== 'object' || data.source !== 'zerobyte:works:host') return;
    if (data.type === 'zerobyte:works:ready') {
      if (data.data) state = data.data;
      if (data.workId) currentWorkId = data.workId;
      window.clearTimeout(readyTimer);
      readyResolve(state);
      emit();
      return;
    }
    if (data.type === 'zerobyte:works:event' && data.event === 'state') {
      state = data.data || state;
      emit();
      return;
    }
    if (data.type === 'zerobyte:works:event' && data.event === 'save') {
      var targetWorkId = data.workId || currentWorkId;
      saveListeners.forEach(function (entry) {
        var wanted = entry.workId || currentWorkId;
        if (wanted !== targetWorkId) return;
        try {
          entry.callback(data.data);
        } catch (error) {
          console.error(error);
        }
      });
      return;
    }
    if (data.type === 'zerobyte:works:response' && pending.has(data.id)) {
      var entry = pending.get(data.id);
      pending.delete(data.id);
      if (data.ok) {
        entry.resolve(data.result);
      } else {
        var error = new Error((data.error && data.error.message) || '作品接口调用失败');
        error.code = data.error && data.error.code;
        entry.reject(error);
      }
    }
  });

  function request(method, params) {
    if (window.parent === window) {
      return Promise.reject(new Error('作品接口只能在站点的作品预览中使用'));
    }
    return ready.then(function () {
      return new Promise(function (resolve, reject) {
        var id = 'zbw-' + ++counter + '-' + Date.now().toString(36);
        pending.set(id, { resolve: resolve, reject: reject });
        post('zerobyte:works:request', { id: id, method: method, params: params || {} });
      });
    });
  }

  var api = {
    get ready() {
      return ready;
    },
    getState: function () {
      return request('state.get');
    },
    getAccount: function () {
      return request('account.get');
    },
    getPoints: function () {
      return request('points.get');
    },
    changePoints: function (delta, reason) {
      return request('points.change', { delta: delta, reason: reason });
    },
    getSave: function (workId) {
      return request('save.get', { workId: workId || undefined });
    },
    setSave: function (data, workId) {
      return request('save.set', { data: data, workId: workId || undefined });
    },
    onSaveChange: function (callback, workId) {
      if (typeof callback !== 'function') return function () {};
      var entry = { callback: callback, workId: workId || null };
      saveListeners.add(entry);
      return function () {
        saveListeners.delete(entry);
      };
    },
    openLogin: function () {
      return request('login.open');
    },
    getLeaderboard: function (workId, limit) {
      return request('leaderboard.get', {
        workId: workId || undefined,
        limit: typeof limit === 'number' ? limit : undefined,
      });
    },
    submitScore: function (score, workId) {
      return request('leaderboard.submit', { score: score, workId: workId || undefined });
    },
    onChange: function (callback) {
      if (typeof callback !== 'function') return function () {};
      listeners.add(callback);
      if (state) {
        try {
          callback(state);
        } catch (error) {
          console.error(error);
        }
      }
      return function () {
        listeners.delete(callback);
      };
    },
  };

  Object.defineProperty(window, 'ZerobyteWorks', {
    value: api,
    writable: false,
    configurable: false,
    enumerable: true,
  });

  post('zerobyte:works:hello', {});
})();
