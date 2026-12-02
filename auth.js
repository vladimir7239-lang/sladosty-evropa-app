(function () {
  "use strict";

  var AUTH_SESSION_KEY = "ipad_kassa_auth_session_v1";
  var STORAGE_CLOUD_KEY = "ipad_kassa_cloud_v1";
  var DEFAULT_LOGIN_DOMAIN = "@sladosty.kz";

  var DEFAULT_CLOUD = {
    url: "https://gedsyywzqbfuhsppxwkt.supabase.co",
    key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdlZHN5eXd6cWJmdWhzcHB4d2t0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU1NDg3OTgsImV4cCI6MjExMTEyNDc5OH0.ormZpTy2xAJh6eXxRGIDTGGBEcx1dKiI5Q41Rn7ZLNA"
  };

  var currentSession = loadStoredSession();
  var refreshPromise = null;
  var authListeners = [];
  var isUnlocked = false;

  function getCloudConfig() {
    try {
      var raw = localStorage.getItem(STORAGE_CLOUD_KEY);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && p.url && p.key) return { url: p.url.replace(/\/+$/, ""), key: p.key };
      }
    } catch (e) {}
    return { url: DEFAULT_CLOUD.url, key: DEFAULT_CLOUD.key };
  }

  function normalizeEmail(rawLogin) {
    var trimmed = String(rawLogin || "").trim().toLowerCase();
    if (!trimmed) return "";
    if (trimmed.indexOf("@") === -1) {
      return trimmed + DEFAULT_LOGIN_DOMAIN;
    }
    return trimmed;
  }

  function formatUserDisplay(email) {
    var em = String(email || "");
    if (em.slice(-DEFAULT_LOGIN_DOMAIN.length) === DEFAULT_LOGIN_DOMAIN) {
      return em.slice(0, -DEFAULT_LOGIN_DOMAIN.length);
    }
    return em;
  }

  function loadStoredSession() {
    try {
      var raw = localStorage.getItem(AUTH_SESSION_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && parsed.access_token && parsed.refresh_token) {
        return parsed;
      }
    } catch (e) {}
    return null;
  }

  function saveSession(data) {
    if (!data || !data.access_token) {
      currentSession = null;
      localStorage.removeItem(AUTH_SESSION_KEY);
      return;
    }
    var nowSec = Math.floor(Date.now() / 1000);
    var expiresAt = data.expires_at
      ? Number(data.expires_at)
      : nowSec + (Number(data.expires_in) || 3600);

    currentSession = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: expiresAt,
      user: data.user || (currentSession && currentSession.user) || null
    };
    localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(currentSession));
  }

  function signInWithPassword(loginOrEmail, password) {
    var cfg = getCloudConfig();
    var email = normalizeEmail(loginOrEmail);
    return fetch(cfg.url + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: {
        apikey: cfg.key,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        email: email,
        password: String(password || "")
      })
    }).then(function (res) {
      return res.json().then(function (body) {
        if (!res.ok) {
          var msg = (body && (body.error_description || body.msg || body.message)) || "Неверный логин или пароль";
          if (msg.toLowerCase().indexOf("invalid login") !== -1) {
            msg = "Неверный логин или пароль";
          }
          throw new Error(msg);
        }
        saveSession(body);
        return currentSession;
      });
    });
  }

  function refreshSession() {
    if (!currentSession || !currentSession.refresh_token) {
      return Promise.reject(new Error("no-refresh-token"));
    }
    if (refreshPromise) return refreshPromise;

    var cfg = getCloudConfig();
    refreshPromise = fetch(cfg.url + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: {
        apikey: cfg.key,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        refresh_token: currentSession.refresh_token
      })
    })
      .then(function (res) {
        if (res.status === 400 || res.status === 401 || res.status === 403) {
          saveSession(null);
          lockApp();
          throw new Error("Сессия истекла, войдите снова");
        }
        if (!res.ok) {
          throw new Error("Ошибка продления сессии");
        }
        return res.json();
      })
      .then(function (body) {
        saveSession(body);
        refreshPromise = null;
        return currentSession.access_token;
      })
      .catch(function (err) {
        refreshPromise = null;
        throw err;
      });

    return refreshPromise;
  }

  function ensureValidToken() {
    if (!currentSession || !currentSession.access_token) {
      return Promise.reject(new Error("Требуется вход в систему"));
    }
    var nowSec = Math.floor(Date.now() / 1000);
    if (currentSession.expires_at && nowSec >= currentSession.expires_at - 120) {
      return refreshSession().catch(function () {
        // Если временно нет интернета, используем текущий токен, если он ещё не истёк полностью
        if (currentSession && currentSession.access_token && nowSec < currentSession.expires_at) {
          return currentSession.access_token;
        }
        throw new Error("Нет активной сессии");
      });
    }
    return Promise.resolve(currentSession.access_token);
  }

  function updatePassword(newPassword) {
    var pwd = String(newPassword || "");
    if (pwd.length < 6) {
      return Promise.reject(new Error("Пароль должен быть не короче 6 символов."));
    }
    var cfg = getCloudConfig();
    return ensureValidToken().then(function (token) {
      return fetch(cfg.url + "/auth/v1/user", {
        method: "PUT",
        headers: {
          apikey: cfg.key,
          Authorization: "Bearer " + token,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ password: pwd })
      }).then(function (res) {
        return res.json().then(function (body) {
          if (!res.ok) {
            throw new Error((body && (body.msg || body.message)) || "Не удалось обновить пароль");
          }
          return body;
        });
      });
    });
  }

  function signOut() {
    var cfg = getCloudConfig();
    var token = currentSession && currentSession.access_token;
    saveSession(null);
    if (token) {
      fetch(cfg.url + "/auth/v1/logout", {
        method: "POST",
        headers: {
          apikey: cfg.key,
          Authorization: "Bearer " + token
        }
      }).catch(function () {});
    }
    window.location.reload();
  }

  function notifyUnlocked() {
    isUnlocked = true;
    for (var i = 0; i < authListeners.length; i++) {
      try {
        authListeners[i]();
      } catch (e) {}
    }
  }

  function unlockAppUI() {
    var gate = document.getElementById("authGate");
    var shell = document.querySelector(".app-shell");
    var userLabel = document.getElementById("authCurrentUserText");
    if (gate) gate.classList.add("hidden");
    if (shell) shell.classList.remove("is-locked");
    if (userLabel && currentSession && currentSession.user) {
      userLabel.textContent = "Вход выполнен: " + formatUserDisplay(currentSession.user.email);
    }
    notifyUnlocked();
  }

  function lockApp() {
    isUnlocked = false;
    var gate = document.getElementById("authGate");
    var shell = document.querySelector(".app-shell");
    var errEl = document.getElementById("authErrorText");
    var passInp = document.getElementById("authPasswordInput");
    if (shell) shell.classList.add("is-locked");
    if (gate) gate.classList.remove("hidden");
    if (errEl) {
      errEl.textContent = "";
      errEl.classList.add("hidden");
    }
    if (passInp) passInp.value = "";
  }

  function initAuthGate() {
    var form = document.getElementById("authLoginForm");
    var loginInp = document.getElementById("authLoginInput");
    var passInp = document.getElementById("authPasswordInput");
    var togglePassBtn = document.getElementById("authTogglePassBtn");
    var submitBtn = document.getElementById("authSubmitBtn");
    var errEl = document.getElementById("authErrorText");
    var logoutBtn = document.getElementById("logoutBtn");
    var changePassBtn = document.getElementById("changeAuthPasswordBtn");
    var newPassInp = document.getElementById("newAuthPasswordInput");
    var passStatusText = document.getElementById("authPasswordStatusText");

    if (togglePassBtn && passInp) {
      togglePassBtn.addEventListener("click", function () {
        var isPwd = passInp.type === "password";
        passInp.type = isPwd ? "text" : "password";
        togglePassBtn.textContent = isPwd ? "Скрыть" : "Показать";
      });
    }

    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var loginVal = loginInp ? loginInp.value.trim() : "";
        var passVal = passInp ? passInp.value : "";
        if (!loginVal || !passVal) {
          if (errEl) {
            errEl.textContent = "Введите логин и пароль.";
            errEl.classList.remove("hidden");
          }
          return;
        }
        if (errEl) errEl.classList.add("hidden");
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Вход...";
        }
        signInWithPassword(loginVal, passVal)
          .then(function () {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = "Войти в систему";
            }
            unlockAppUI();
          })
          .catch(function (err) {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = "Войти в систему";
            }
            if (errEl) {
              errEl.textContent = err.message || "Ошибка входа";
              errEl.classList.remove("hidden");
            }
          });
      });
    }

    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        if (!confirm("Выйти из учётной записи на этом устройстве?")) return;
        signOut();
      });
    }

    if (changePassBtn && newPassInp) {
      changePassBtn.addEventListener("click", function () {
        var nextPwd = newPassInp.value.trim();
        if (nextPwd.length < 6) {
          alert("Новый пароль должен содержать минимум 6 символов.");
          newPassInp.focus();
          return;
        }
        changePassBtn.disabled = true;
        if (passStatusText) passStatusText.textContent = "Сохранение нового пароля...";
        updatePassword(nextPwd)
          .then(function () {
            changePassBtn.disabled = false;
            newPassInp.value = "";
            if (passStatusText) passStatusText.textContent = "Пароль успешно обновлён ✓";
          })
          .catch(function (err) {
            changePassBtn.disabled = false;
            if (passStatusText) passStatusText.textContent = "Ошибка: " + err.message;
          });
      });
    }

    // Проверка сохранённой сессии при открытии
    if (currentSession && currentSession.access_token) {
      ensureValidToken()
        .then(function () {
          unlockAppUI();
        })
        .catch(function () {
          lockApp();
        });
    } else {
      lockApp();
    }

    // Фоновое продление сессии каждые 20 минут
    setInterval(function () {
      if (currentSession && currentSession.refresh_token) {
        ensureValidToken().catch(function () {});
      }
    }, 20 * 60 * 1000);
  }

  window.KASSA_AUTH = {
    ensureValidToken: ensureValidToken,
    refreshSession: refreshSession,
    signOut: signOut,
    whenAuthenticated: function (cb) {
      authListeners.push(cb);
      if (isUnlocked) {
        cb();
      }
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initAuthGate);
  } else {
    initAuthGate();
  }
})();
