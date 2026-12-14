(() => {
  // src/polyfills.js
  function installPolyfills() {
    var g = window;
    installChromium63(g);
    if (typeof g.structuredClone !== "function") {
      g.structuredClone = function(value) {
        return value === void 0 ? void 0 : JSON.parse(JSON.stringify(value));
      };
    }
    var I = g.Intl;
    if (I && typeof I.ListFormat !== "function") {
      var ListFormat = function(locale, options) {
        this.options = options || {};
        this.locale = locale;
      };
      ListFormat.prototype.format = function(list) {
        var items = Array.prototype.slice.call(list || []).map(String);
        if (items.length < 2) return items.join("");
        var word = this.options.type === "disjunction" ? " or " : this.options.type === "unit" ? ", " : " and ";
        return items.slice(0, -1).join(", ") + (items.length > 2 && word !== ", " ? "," : "") + word + items[items.length - 1];
      };
      ListFormat.prototype.formatToParts = function(list) {
        return [{ type: "literal", value: this.format(list) }];
      };
      ListFormat.prototype.resolvedOptions = function() {
        return { locale: this.locale || "en", type: this.options.type || "conjunction", style: this.options.style || "long" };
      };
      ListFormat.supportedLocalesOf = function() {
        return ["en"];
      };
      I.ListFormat = ListFormat;
    }
  }
  function define(target, name, value) {
    if (typeof target[name] !== "function") Object.defineProperty(target, name, { configurable: true, writable: true, value });
  }
  function installChromium63(g) {
    if (typeof g.globalThis === "undefined") g.globalThis = g;
    if (typeof g.queueMicrotask !== "function") g.queueMicrotask = function(fn) {
      Promise.resolve().then(fn);
    };
    define(Array.prototype, "flat", function flat(depth) {
      var max = depth === void 0 ? 1 : Number(depth);
      var out = [];
      (function walk(list, level) {
        for (var i = 0; i < list.length; i++) {
          if (!(i in list)) continue;
          if (level < max && Array.isArray(list[i])) walk(list[i], level + 1);
          else out.push(list[i]);
        }
      })(this, 0);
      return out;
    });
    define(Array.prototype, "flatMap", function(fn, self) {
      return Array.prototype.map.call(this, fn, self).flat();
    });
    define(Array.prototype, "at", function(n) {
      var i = Math.trunc(n) || 0;
      return this[i < 0 ? this.length + i : i];
    });
    define(Object, "fromEntries", function(entries) {
      var out = {};
      Array.from(entries).forEach(function(e) {
        out[e[0]] = e[1];
      });
      return out;
    });
    define(String.prototype, "replaceAll", function(search, value) {
      if (search instanceof RegExp) return this.replace(search, value);
      var escaped = String(search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return this.replace(new RegExp(escaped, "g"), value);
    });
    if (typeof g.WeakRef !== "function") {
      g.WeakRef = function(target) {
        this.deref = function() {
          return target;
        };
      };
    }
    if (typeof g.AbortController !== "function") {
      g.AbortController = function() {
        var listeners = [];
        var signal = {
          aborted: false,
          onabort: null,
          addEventListener: function(type, fn) {
            if (type === "abort") listeners.push(fn);
          },
          removeEventListener: function(type, fn) {
            listeners = listeners.filter(function(l) {
              return l !== fn;
            });
          }
        };
        this.signal = signal;
        this.abort = function() {
          if (signal.aborted) return;
          signal.aborted = true;
          var event = { type: "abort", target: signal };
          if (signal.onabort) signal.onabort(event);
          listeners.forEach(function(fn) {
            fn(event);
          });
        };
      };
    }
    if (typeof g.ResizeObserver !== "function") {
      g.ResizeObserver = function(callback) {
        var self = this;
        var targets = [];
        function report(list) {
          if (list.length) callback(list.map(function(el) {
            return { target: el, contentRect: el.getBoundingClientRect() };
          }), self);
        }
        function onResize() {
          report(targets);
        }
        this.observe = function(el) {
          if (targets.indexOf(el) !== -1) return;
          if (!targets.length) g.addEventListener("resize", onResize);
          targets.push(el);
          setTimeout(function() {
            if (targets.indexOf(el) !== -1) report([el]);
          }, 0);
        };
        this.unobserve = function(el) {
          targets = targets.filter(function(t) {
            return t !== el;
          });
        };
        this.disconnect = function() {
          targets = [];
          g.removeEventListener("resize", onResize);
        };
      };
    }
  }

  // src/tv-shims.js
  var BACK = 10009;
  var PLAY_PAUSE = 10252;
  function synthetic(type, key, keyCode) {
    var ev = new KeyboardEvent(type, { key, code: key, bubbles: true, cancelable: true });
    Object.defineProperty(ev, "keyCode", { get: function() {
      return keyCode;
    } });
    Object.defineProperty(ev, "which", { get: function() {
      return keyCode;
    } });
    return ev;
  }
  function videoPlaying() {
    var v = document.querySelector && document.querySelector("video");
    return !!(v && !v.paused && !v.ended);
  }
  function installBackShim() {
    if (typeof document === "undefined" || typeof window === "undefined" || !window.addEventListener) return;
    if (window.__tzKeyShim) return;
    window.__tzKeyShim = true;
    var busy = false;
    function onKey(e) {
      if (busy) return;
      if (e.keyCode !== BACK && e.keyCode !== PLAY_PAUSE) return;
      if (window.tizen && window.tizen.tvinputdevice) return;
      var out;
      if (e.keyCode === BACK) out = synthetic(e.type, "Escape", 27);
      else if (e.type === "keydown") out = videoPlaying() ? synthetic("keydown", "PauseTV", 19) : synthetic("keydown", "PlayTV", 415);
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
      busy = true;
      try {
        (document.activeElement || document).dispatchEvent(out);
      } finally {
        busy = false;
      }
    }
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("keyup", onKey, true);
  }

  // src/adblock.js
  function startAdblock() {
    (function() {
      "use strict";
      if (window.__twitchSinAnuncios) return;
      window.__twitchSinAnuncios = "1.0.3";
      var PREFIJO = "[Twitch sin anuncios]";
      var CLIENTE_TV = "ue6666qo983tsx6so1t0vnawi233wa";
      var HASH_TOKEN = "ed230aa1e33e07eebb8928504583da78a5173989fadfb1ac94be06a04f3cdbe9";
      var RESERVAS = [
        { tipo: "site", plataforma: "web" },
        { tipo: "site", plataforma: "ios" },
        { tipo: "popout", plataforma: "web" },
        { tipo: "mobile_web", plataforma: "web" },
        { tipo: "embed", plataforma: "web" },
        { tipo: "autoplay", plataforma: "android", baja: true }
      ];
      RESERVAS.forEach(function(r) {
        r.id = r.tipo + "/" + r.plataforma;
      });
      var BAJA = RESERVAS[RESERVAS.length - 1];
      var SENALES = ["stitched-ad", "twitch-stitched", "EXT-X-CUE-OUT", "twitch-maf-ad"];
      var CADUCA_FALLO_MS = 2e4;
      var CADUCA_MAESTRA_MS = 8 * 60 * 1e3;
      var PLAZO_MS = 5e3;
      var fetchReal = window.fetch.bind(window);
      var DISPOSITIVO = hexAleatorio(16);
      var CONSULTA_COPIABLE = [
        "supported_codecs",
        "allow_source",
        "allow_audio_only",
        "playlist_include_framerate",
        "fast_bread",
        "reassignments_supported",
        "cdm",
        "transcode_mode",
        "player_backend"
      ];
      function hexAleatorio(bytes) {
        var b = [];
        var c = window.crypto;
        if (c && c.getRandomValues && typeof Uint8Array !== "undefined") {
          var u = new Uint8Array(bytes);
          c.getRandomValues(u);
          for (var i = 0; i < bytes; i++) b.push(u[i]);
        } else {
          for (var j = 0; j < bytes; j++) b.push(Math.floor(Math.random() * 256));
        }
        return b.map(function(n) {
          return ("0" + n.toString(16)).slice(-2);
        }).join("");
      }
      var XHRReal = window.XMLHttpRequest;
      var cabecerasGql = {};
      var variantes = {};
      var canales = {};
      var registro = [];
      window.__twitchSinAnunciosRegistro = registro;
      window.__twitchSinAnunciosCanales = canales;
      function prueba(clave2) {
        var p = window.__twitchSinAnunciosPrueba;
        return !!(p && p[clave2] && Date.now() < p[clave2]);
      }
      function log() {
        var partes = [PREFIJO];
        for (var i = 0; i < arguments.length; i++) partes.push(arguments[i]);
        try {
          console.log.apply(console, partes);
        } catch (e) {
        }
        registro.push({ t: Date.now(), m: partes.slice(1).join(" ") });
        if (registro.length > 300) registro.shift();
      }
      function clave(url) {
        return String(url).split("?")[0];
      }
      function atributos(linea) {
        var res = {};
        var re = /([A-Z0-9-]+)=("[^"]*"|[^,]*)/g;
        var m;
        while (m = re.exec(linea)) res[m[1]] = m[2].charAt(0) === '"' ? m[2].slice(1, -1) : m[2];
        return res;
      }
      function tieneAnuncios(texto) {
        for (var i = 0; i < SENALES.length; i++) if (texto.indexOf(SENALES[i]) !== -1) return true;
        var lineas = texto.split("\n");
        for (var j = 0; j < lineas.length; j++) {
          if (lineas[j].indexOf("#EXTINF") === 0 && esAnuncio(lineas[j])) return true;
        }
        return false;
      }
      function esAnuncio(extinf) {
        var coma = extinf.indexOf(",");
        var titulo = coma === -1 ? "" : extinf.slice(coma + 1).trim();
        return titulo !== "" && titulo !== "live";
      }
      function sirve(canal, texto) {
        if (!tieneAnuncios(texto)) return true;
        if (!canal.ultimaFecha) return false;
        var lista = trocear(texto);
        var hayEmision = false;
        for (var i = 0; i < lista.trozos.length; i++) {
          var t = lista.trozos[i];
          if (t.anuncio && (!t.fecha || t.fecha > canal.ultimaFecha)) return false;
          if (!t.anuncio) hayEmision = true;
        }
        return hayEmision && !/EXT-X-CUE-OUT|twitch-maf-ad/.test(texto);
      }
      function trocear(texto) {
        var lineas = texto.replace(/\r/g, "").split("\n");
        var cabecera = [];
        var trozos = [];
        var secuencia = 0;
        var pendientes = [];
        var fecha = null;
        var anuncio = false;
        for (var i = 0; i < lineas.length; i++) {
          var l = lineas[i];
          if (!l) continue;
          if (l.indexOf("#EXT-X-MEDIA-SEQUENCE:") === 0) {
            secuencia = parseInt(l.split(":")[1], 10) || 0;
            continue;
          }
          if (l.indexOf("#EXT-X-DISCONTINUITY-SEQUENCE") === 0 || l === "#EXT-X-DISCONTINUITY") continue;
          if (l.indexOf("#EXT-X-PROGRAM-DATE-TIME:") === 0) {
            fecha = Date.parse(l.slice(25));
            pendientes.push(l);
            continue;
          }
          if (l.indexOf("#EXT-X-DATERANGE") === 0) {
            if (/twitch-stitched|stitched-ad|twitch-ad-quartile|twitch-trigger|twitch-maf-ad|X-TV-TWITCH-AD/.test(l)) continue;
            if (l.indexOf("twitch-stream-source") !== -1 && l.indexOf('STREAM-SOURCE="live"') === -1) continue;
            if (trozos.length || pendientes.length) pendientes.push(l);
            else cabecera.push(l);
            continue;
          }
          if (l.indexOf("#EXTINF") === 0) {
            anuncio = esAnuncio(l);
            pendientes.push(l);
            continue;
          }
          if (l.charAt(0) !== "#") {
            trozos.push({ sn: secuencia + trozos.length, fecha, lineas: pendientes.concat([l]), anuncio, dur: 0 });
            pendientes = [];
            fecha = null;
            anuncio = false;
            continue;
          }
          if (l.indexOf("#EXT-X-TWITCH-PREFETCH") === 0) continue;
          if (trozos.length || pendientes.length) pendientes.push(l);
          else cabecera.push(l);
        }
        for (var k = 0; k < trozos.length; k++) {
          var inf = trozos[k].lineas.filter(function(x) {
            return x.indexOf("#EXTINF") === 0;
          })[0] || "#EXTINF:2";
          trozos[k].dur = parseFloat(inf.slice(8)) || 2;
        }
        return { cabecera, trozos, final: pendientes };
      }
      function componer(canal, fuente, lista) {
        var trozos = lista.trozos.filter(function(t) {
          return !t.anuncio;
        });
        if (!trozos.length) return null;
        var desfase = desfasePorFecha(canal, trozos);
        if (desfase === null) desfase = canal.ultimoSn < 0 ? 0 : desfaseCercano(canal, trozos);
        if (canal.ultimaFuente !== null && canal.ultimaFuente !== fuente) {
          for (var i = 0; i < trozos.length; i++) {
            var sn = trozos[i].sn + desfase;
            if (sn > canal.ultimoSn) {
              if (canal.costuras.indexOf(sn) === -1) canal.costuras.push(sn);
              log("cambio de fuente", canal.ultimaFuente, "\u2192", fuente, "en el trozo", sn);
              break;
            }
          }
        }
        canal.ultimaFuente = fuente;
        var primero = trozos[0].sn + desfase;
        var viejas = canal.costuras.filter(function(c) {
          return c <= primero - 200;
        });
        canal.costurasViejas += viejas.length;
        canal.costuras = canal.costuras.filter(function(c) {
          return c > primero - 200;
        });
        var anteriores = canal.costuras.filter(function(c) {
          return c <= primero;
        }).length + canal.costurasViejas;
        var salida = ["#EXTM3U"];
        lista.cabecera.forEach(function(l) {
          if (l !== "#EXTM3U") salida.push(l);
        });
        salida.push("#EXT-X-MEDIA-SEQUENCE:" + primero);
        if (anteriores) salida.push("#EXT-X-DISCONTINUITY-SEQUENCE:" + anteriores);
        trozos.forEach(function(t) {
          var sn2 = t.sn + desfase;
          if (sn2 > primero && canal.costuras.indexOf(sn2) !== -1) salida.push("#EXT-X-DISCONTINUITY");
          t.lineas.forEach(function(l) {
            salida.push(l);
          });
          if (t.fecha) apuntarFecha(canal, t.fecha, sn2);
          if (sn2 > canal.ultimoSn) {
            canal.ultimoSn = sn2;
            canal.ultimaFecha = t.fecha;
            canal.ultimaDur = t.dur;
          }
        });
        lista.final.forEach(function(l) {
          salida.push(l);
        });
        return salida.join("\n") + "\n";
      }
      function apuntarFecha(canal, fecha, sn) {
        for (var i = canal.mapa.length - 1; i >= 0 && i >= canal.mapa.length - 8; i--) {
          if (canal.mapa[i].sn === sn) return;
        }
        canal.mapa.push({ fecha, sn });
        if (canal.mapa.length > 150) canal.mapa.splice(0, canal.mapa.length - 150);
      }
      function desfasePorFecha(canal, trozos) {
        for (var i = trozos.length - 1; i >= 0; i--) {
          var t = trozos[i];
          if (!t.fecha) continue;
          for (var j = canal.mapa.length - 1; j >= 0; j--) {
            if (Math.abs(canal.mapa[j].fecha - t.fecha) < 300) return canal.mapa[j].sn - t.sn;
          }
        }
        return null;
      }
      function desfaseCercano(canal, trozos) {
        var mejor = trozos[0];
        var dif = Infinity;
        trozos.forEach(function(t) {
          if (!t.fecha || !canal.ultimaFecha) return;
          var d = Math.abs(t.fecha - canal.ultimaFecha);
          if (d < dif) {
            dif = d;
            mejor = t;
          }
        });
        var paso = canal.ultimaDur || mejor.dur || 2;
        var pasos = mejor.fecha && canal.ultimaFecha ? Math.round((mejor.fecha - canal.ultimaFecha) / (paso * 1e3)) : 1;
        return canal.ultimoSn + pasos - mejor.sn;
      }
      function canalNuevo(nombre) {
        return {
          nombre,
          consulta: "",
          fuente: null,
          maestras: {},
          pendientes: {},
          fallos: {},
          mapa: [],
          costuras: [],
          costurasViejas: 0,
          ultimaFuente: null,
          ultimoSn: -1,
          ultimaFecha: null,
          ultimaDur: 2,
          enAnuncio: false
        };
      }
      function conPlazo(promesa) {
        return new Promise(function(bien, mal) {
          var reloj = setTimeout(function() {
            mal(new Error("sin respuesta"));
          }, PLAZO_MS);
          promesa.then(function(v) {
            clearTimeout(reloj);
            bien(v);
          }, function(e) {
            clearTimeout(reloj);
            mal(e);
          });
        });
      }
      function textoDe(url) {
        return conPlazo(fetchReal(url, { credentials: "omit" }).then(function(r) {
          return r.text().then(function(t) {
            return { status: r.status, texto: t, url: r.url || url };
          });
        }));
      }
      function token(canal, reserva) {
        var cab = { "Client-Id": cabecerasGql["client-id"] || CLIENTE_TV, "Content-Type": "text/plain;charset=UTF-8", "X-Device-Id": DISPOSITIVO };
        var cuerpo = {
          operationName: "PlaybackAccessToken",
          variables: { isLive: true, login: canal, isVod: false, vodID: "", playerType: reserva.tipo, platform: reserva.plataforma },
          extensions: { persistedQuery: { version: 1, sha256Hash: HASH_TOKEN } }
        };
        return conPlazo(fetchReal("https://gql.twitch.tv/gql", { method: "POST", headers: cab, body: JSON.stringify(cuerpo) }).then(function(r) {
          return r.json();
        }).then(function(d) {
          var t = d && d.data && d.data.streamPlaybackAccessToken || d && d.streamPlaybackAccessToken;
          if (!t) throw new Error("sin token (" + JSON.stringify(d && d.errors || d).slice(0, 120) + ")");
          return t;
        }));
      }
      function consultaReserva(canal, reserva, t) {
        var app = new URLSearchParams(canal.consulta);
        var params = new URLSearchParams();
        params.set("allow_source", "true");
        params.set("allow_audio_only", "true");
        params.set("playlist_include_framerate", "true");
        params.set("fast_bread", "true");
        params.set("reassignments_supported", "true");
        CONSULTA_COPIABLE.forEach(function(k) {
          if (app.has(k)) params.set(k, app.get(k));
        });
        params.set("sig", t.signature);
        params.set("token", t.value);
        params.set("player_type", reserva.tipo);
        params.set("platform", reserva.plataforma);
        params.set("play_session_id", hexAleatorio(16));
        params.set("p", String(Math.floor(Math.random() * 1e7)));
        return params.toString();
      }
      function maestraDeReserva(canal, reserva) {
        var guardada = canal.maestras[reserva.id];
        if (guardada && Date.now() - guardada.cuando < CADUCA_MAESTRA_MS) return Promise.resolve(guardada.texto);
        if (canal.pendientes[reserva.id]) return canal.pendientes[reserva.id];
        var pendiente = token(canal.nombre, reserva).then(function(t) {
          return textoDe("https://usher.ttvnw.net/api/channel/hls/" + canal.nombre + ".m3u8?" + consultaReserva(canal, reserva, t));
        }).then(function(r) {
          delete canal.pendientes[reserva.id];
          if (r.status !== 200) throw new Error("usher " + r.status);
          canal.maestras[reserva.id] = { texto: r.texto, cuando: Date.now() };
          return r.texto;
        }, function(e) {
          delete canal.pendientes[reserva.id];
          throw e;
        });
        canal.pendientes[reserva.id] = pendiente;
        return pendiente;
      }
      function variante(maestra, info) {
        var lineas = maestra.replace(/\r/g, "").split("\n");
        var exacta = null;
        var cercana = null;
        var dif = Infinity;
        var objetivo = info.resolucion.split("x");
        var area = +objetivo[0] * +objetivo[1];
        for (var i = 0; i < lineas.length - 1; i++) {
          if (lineas[i].indexOf("#EXT-X-STREAM-INF") !== 0) continue;
          var url = lineas[i + 1];
          if (!url || url.charAt(0) === "#") continue;
          var a = atributos(lineas[i]);
          if (!a.RESOLUTION) continue;
          if (a.RESOLUTION === info.resolucion && (!exacta || a["FRAME-RATE"] === info.fps)) exacta = url;
          var r = a.RESOLUTION.split("x");
          var d = Math.abs(+r[0] * +r[1] - area);
          if (d < dif) {
            dif = d;
            cercana = url;
          }
        }
        return exacta || cercana;
      }
      function listaDeReserva(canal, reserva, info) {
        return maestraDeReserva(canal, reserva).then(function(maestra) {
          var url = variante(maestra, info);
          if (!url) throw new Error("sin calidades");
          return textoDe(url).then(function(r) {
            if (r.status !== 200) {
              delete canal.maestras[reserva.id];
              throw new Error("lista " + r.status);
            }
            return r.texto;
          });
        });
      }
      function maestraVista(url, r) {
        var m = /\/channel\/hls\/([^\/?]+)\.m3u8/.exec(url);
        if (!m || r.status !== 200) return r;
        var nombre = decodeURIComponent(m[1]).toLowerCase();
        var canal = canales[nombre];
        if (!canal || !canal.consulta) canal = canales[nombre] = canalNuevo(nombre);
        var consulta = url.indexOf("?") === -1 ? "" : url.slice(url.indexOf("?") + 1);
        if (canal.consulta && canal.consulta !== consulta) {
          canal = canales[nombre] = canalNuevo(nombre);
        }
        canal.consulta = consulta;
        var lineas = r.texto.replace(/\r/g, "").split("\n");
        for (var i = 0; i < lineas.length - 1; i++) {
          if (lineas[i].indexOf("#EXT-X-STREAM-INF") !== 0) continue;
          var a = atributos(lineas[i]);
          if (lineas[i + 1] && lineas[i + 1].charAt(0) !== "#") {
            variantes[clave(lineas[i + 1])] = { canal: nombre, resolucion: a.RESOLUTION || "1280x720", fps: a["FRAME-RATE"] };
          }
        }
        log("canal", nombre, "\xB7", Object.keys(variantes).length, "listas conocidas");
        [RESERVAS[0], BAJA].forEach(function(reserva) {
          maestraDeReserva(canal, reserva).catch(function(e) {
            log("precarga", reserva.id, "no vale:", e && e.message);
          });
        });
        return r;
      }
      function fuentesEnOrden(canal) {
        var lista = RESERVAS.slice();
        if (canal.fijada) {
          lista.sort(function(a, b) {
            return (b.id === canal.fijada) - (a.id === canal.fijada);
          });
        }
        return lista.filter(function(r) {
          var f = canal.fallos[r.id];
          return !f || Date.now() - f > CADUCA_FALLO_MS;
        });
      }
      function mediaVista(url, info) {
        var canal = canales[info.canal] || (canales[info.canal] = canalNuevo(info.canal));
        function principal() {
          return textoDe(url).then(function(r) {
            if (r.status !== 200) return { r };
            canal.vistas = (canal.vistas || 0) + 1;
            return { r, limpia: !prueba("normalConAnunciosHasta") && sirve(canal, r.texto) };
          });
        }
        function probarReservas(salvo) {
          var cola = fuentesEnOrden(canal).filter(function(r) {
            return r.id !== salvo;
          });
          var intentos = cola.map(function(reserva) {
            return listaDeReserva(canal, reserva, info).then(function(texto) {
              if (!sirve(canal, texto) || prueba("soloBajaHasta") && !reserva.baja) {
                canal.fallos[reserva.id] = Date.now();
                return null;
              }
              return { tipo: reserva.id, texto };
            }, function(e) {
              canal.fallos[reserva.id] = Date.now();
              log("reserva", reserva.id, "no vale:", e.message);
              return null;
            });
          });
          function siguiente(i) {
            if (i >= intentos.length) return Promise.resolve(null);
            return intentos[i].then(function(otra) {
              if (!otra) return siguiente(i + 1);
              canal.fijada = otra.tipo;
              return otra;
            });
          }
          return siguiente(0);
        }
        function entregar(fuente, texto, status) {
          var salida = componer(canal, fuente, trocear(texto));
          if (salida === null) {
            salida = canal.ultimaSalida || componerVacia(texto);
          }
          canal.ultimaSalida = salida;
          canal.servidas = (canal.servidas || 0) + 1;
          canal.porFuente = canal.porFuente || {};
          canal.porFuente[fuente] = (canal.porFuente[fuente] || 0) + 1;
          return { status: status || 200, texto: salida };
        }
        function anuncioEmpieza(fuente) {
          if (!canal.enAnuncio) {
            canal.enAnuncio = true;
            log("anuncio en", fuente);
          }
        }
        function anuncioAcaba() {
          if (canal.enAnuncio) {
            canal.enAnuncio = false;
            log("fin del anuncio");
          }
        }
        if (canal.fuente) {
          var reservaActual = RESERVAS.filter(function(r) {
            return r.id === canal.fuente;
          })[0];
          if (reservaActual.baja) {
            return principal().then(function(p) {
              if (p.limpia) {
                log("vuelve a la emisi\xF3n normal");
                canal.fuente = null;
                anuncioAcaba();
                return entregar("principal", p.r.texto);
              }
              return listaDeReserva(canal, reservaActual, info).then(function(texto) {
                return entregar(canal.fuente, texto);
              }, function() {
                canal.fuente = null;
                return entregar("principal", p.r ? p.r.texto : "");
              });
            });
          }
          return listaDeReserva(canal, reservaActual, info).then(function(texto) {
            if (sirve(canal, texto) && !(prueba("soloBajaHasta") && !reservaActual.baja)) {
              anuncioAcaba();
              return entregar(canal.fuente, texto);
            }
            anuncioEmpieza(canal.fuente);
            canal.fallos[canal.fuente] = Date.now();
            return principal().then(function(p) {
              if (p.limpia) {
                log("vuelve a la emisi\xF3n normal");
                canal.fuente = null;
                anuncioAcaba();
                return entregar("principal", p.r.texto);
              }
              return probarReservas(canal.fuente).then(function(otra) {
                if (otra) {
                  canal.fuente = otra.tipo;
                  return entregar(otra.tipo, otra.texto);
                }
                log("sin fuente limpia: se quitan los trozos de anuncio");
                return entregar(canal.fuente, texto);
              });
            });
          }, function(e) {
            log("la reserva", canal.fuente, "falla:", e.message);
            canal.fallos[canal.fuente] = Date.now();
            canal.fuente = null;
            return mediaVista(url, info);
          });
        }
        return principal().then(function(p) {
          if (!p.limpia) {
            if (!p.r || p.r.status !== 200) return p.r;
            anuncioEmpieza("principal");
            return probarReservas(null).then(function(otra) {
              if (otra) {
                log("se ve por", otra.tipo, "mientras haya anuncios");
                canal.fuente = otra.tipo;
                return entregar(otra.tipo, otra.texto);
              }
              log("sin fuente limpia: se quitan los trozos de anuncio");
              return entregar("principal", p.r.texto);
            });
          }
          anuncioAcaba();
          return entregar("principal", p.r.texto);
        });
      }
      function componerVacia(texto) {
        var lista = trocear(texto);
        var salida = ["#EXTM3U"];
        lista.cabecera.forEach(function(l) {
          if (l !== "#EXTM3U") salida.push(l);
        });
        salida.push("#EXT-X-MEDIA-SEQUENCE:0");
        return salida.join("\n") + "\n";
      }
      function otraLista(r) {
        if (r.status !== 200 || !tieneAnuncios(r.texto)) return r;
        if (r.texto.indexOf("#EXT-X-PLAYLIST-TYPE:VOD") === -1 && r.texto.indexOf("#EXT-X-ENDLIST") === -1) return r;
        var lista = trocear(r.texto);
        var salida = ["#EXTM3U"];
        lista.cabecera.forEach(function(l) {
          if (l !== "#EXTM3U") salida.push(l);
        });
        var quitados = 0;
        var previoAnuncio = false;
        lista.trozos.forEach(function(t, i) {
          if (t.anuncio) {
            quitados++;
            previoAnuncio = true;
            return;
          }
          if (previoAnuncio && i > 0) salida.push("#EXT-X-DISCONTINUITY");
          previoAnuncio = false;
          t.lineas.forEach(function(l) {
            salida.push(l);
          });
        });
        lista.final.forEach(function(l) {
          salida.push(l);
        });
        log("v\xEDdeo: fuera", quitados, "trozos de anuncio");
        return { status: 200, texto: salida.join("\n") + "\n", url: r.url };
      }
      function atender(url) {
        try {
          url = String(url);
          if (/^https:\/\/usher\.ttvnw\.net\/api\/(v2\/)?channel\/hls\//.test(url)) {
            return textoDe(url).then(function(r) {
              return maestraVista(url, r);
            });
          }
          var info = variantes[clave(url)];
          if (info) return mediaVista(url, info);
          if (/\.m3u8(\?|$)/.test(url) && /(ttvnw\.net|cloudfront\.net|twitch\.tv)\//.test(url) && url.indexOf("usher.ttvnw.net") === -1) {
            return textoDe(url).then(otraLista);
          }
        } catch (e) {
          log("error", e && e.message);
        }
        return null;
      }
      function anotarCabeceras(cabeceras) {
        if (!cabeceras) return;
        try {
          if (typeof Headers !== "undefined" && cabeceras instanceof Headers) {
            cabeceras.forEach(function(v, k) {
              anotar(k, v);
            });
          } else if (Array.isArray(cabeceras)) {
            cabeceras.forEach(function(par) {
              anotar(par[0], par[1]);
            });
          } else {
            Object.keys(cabeceras).forEach(function(k) {
              anotar(k, cabeceras[k]);
            });
          }
        } catch (e) {
        }
        function anotar(k, v) {
          k = String(k).toLowerCase();
          if (["client-id", "authorization", "x-device-id", "client-integrity", "client-version", "client-session-id"].indexOf(k) !== -1 && v) {
            cabecerasGql[k] = String(v);
          }
        }
      }
      window.fetch = function(entrada, opciones) {
        var url = typeof entrada === "string" ? entrada : entrada && entrada.url || String(entrada);
        var metodo = opciones && opciones.method || entrada && entrada.method || "GET";
        if (url.indexOf("https://gql.twitch.tv/") === 0) {
          anotarCabeceras(entrada && entrada.headers);
          anotarCabeceras(opciones && opciones.headers);
        }
        if (String(metodo).toUpperCase() === "GET") {
          var nuestra = atender(url);
          if (nuestra) {
            return nuestra.then(function(r) {
              if (!r || !r.status) throw new TypeError("Failed to fetch");
              return new Response(r.texto, { status: r.status, headers: { "Content-Type": "application/vnd.apple.mpegurl" } });
            });
          }
        }
        return fetchReal(entrada, opciones);
      };
      function XHR() {
        var x = new XHRReal();
        var abrir = x.open;
        var enviar = x.send;
        var abortar = x.abort;
        var datos = null;
        x.open = function(metodo, url) {
          datos = { metodo: String(metodo).toUpperCase(), url: String(url), cancelada: false };
          return abrir.apply(x, arguments);
        };
        x.abort = function() {
          if (datos) datos.cancelada = true;
          return abortar.apply(x, arguments);
        };
        x.send = function() {
          var nuestra = datos && datos.metodo === "GET" ? atender(datos.url) : null;
          if (!nuestra) return enviar.apply(x, arguments);
          var d = datos;
          nuestra.then(
            function(r) {
              if (!d.cancelada) responder(x, d.url, r.status, r.texto);
            },
            function(e) {
              log("fallo", e && e.message);
              if (!d.cancelada) responder(x, d.url, 0, "");
            }
          );
        };
        return x;
      }
      XHR.prototype = XHRReal.prototype;
      ["UNSENT", "OPENED", "HEADERS_RECEIVED", "LOADING", "DONE"].forEach(function(k, i) {
        XHR[k] = i;
      });
      function responder(x, url, status, texto) {
        function fijar(nombre, valor) {
          Object.defineProperty(x, nombre, { value: valor, configurable: true, writable: true });
        }
        fijar("readyState", 4);
        fijar("status", status);
        fijar("statusText", status === 200 ? "OK" : "");
        fijar("responseURL", url);
        fijar("responseText", texto);
        fijar("response", x.responseType === "arraybuffer" ? new TextEncoder().encode(texto).buffer : texto);
        var total = texto.length;
        try {
          if (typeof x.onprogress === "function") x.onprogress({ loaded: total, total, lengthComputable: true });
        } catch (e) {
          log("onprogress", e.message);
        }
        try {
          if (typeof x.onreadystatechange === "function") x.onreadystatechange(new Event("readystatechange"));
        } catch (e) {
          log("onreadystatechange", e.message);
        }
        try {
          x.dispatchEvent(new Event("readystatechange"));
        } catch (e) {
        }
        var fin = status ? "load" : "error";
        try {
          if (typeof x["on" + fin] === "function") x["on" + fin](new ProgressEvent(fin, { loaded: total, total }));
        } catch (e) {
          log("on" + fin, e.message);
        }
        try {
          x.dispatchEvent(new ProgressEvent(fin, { loaded: total, total }));
        } catch (e) {
        }
        try {
          if (typeof x.onloadend === "function") x.onloadend(new ProgressEvent("loadend"));
          x.dispatchEvent(new ProgressEvent("loadend"));
        } catch (e) {
        }
      }
      window.XMLHttpRequest = XHR;
      log("listo", window.__twitchSinAnuncios);
    })();
  }

  // src/tv-app.js
  var TOP = 20;
  var ASKED = 30;
  var LANGUAGES = ["ES", "EN"];
  var CHAT_KEY = "starshot-display-chat";
  var TICK_MS = 500;
  var GIVE_UP_MS = 6e4;
  var HIDE_CHAT = ["\uCC44\uD305\uCC3D \uC228\uAE30\uAE30", "\u1EA8n cu\u1ED9c tr\xF2 chuy\u1EC7n", "Ascunde chat", "Chat ausblenden", "Chat elrejt\xE9se", "Chat verbergen", "D\xF6lj chatt", "Hide chat", "Masquer le chat", "Nascondi chat", "Ocultar chat", "Piilota chat", "Skjul chat", "Skr\xFDt chat", "Skry\u0165 chat", "Sohbeti gizle", "Ukryj czat", "\u0391\u03C0\u03CC\u03BA\u03C1\u03C5\u03C8\u03B7 \u03C3\u03C5\u03BD\u03BF\u03BC\u03B9\u03BB\u03AF\u03B1\u03C2", "\u0421\u043A\u0440\u0438\u0432\u0430\u043D\u0435 \u043D\u0430 \u0447\u0430\u0442\u0430", "\u0421\u043A\u0440\u044B\u0442\u044C \u0447\u0430\u0442", "\u0E0B\u0E48\u0E2D\u0E19\u0E41\u0E0A\u0E17", "\u30C1\u30E3\u30C3\u30C8\u3092\u975E\u8868\u793A", "\u9690\u85CF\u804A\u5929", "\u96B1\u85CF\u804A\u5929"];
  var SHOW_CHAT = ["\uCC44\uD305\uCC3D \uD45C\uC2DC\uD558\uAE30", "Afficher le chat", "Afi\u0219are chat", "Chat anzeigen", "Chat megjelen\xEDt\xE9se", "Chat tonen", "Exibir chat", "Hi\u1EC7n tr\xF2 chuy\u1EC7n", "Mostra chat", "Mostrar chat", "N\xE4yt\xE4 chat", "Poka\u017C czat", "Show chat", "Sohbeti g\xF6ster", "Vis chat", "Visa chatt", "Zobrazit chat", "Zobrazi\u0165 chat", "\u0395\u03BC\u03C6\u03AC\u03BD\u03B9\u03C3\u03B7 \u03C3\u03C5\u03BD\u03BF\u03BC\u03B9\u03BB\u03AF\u03B1\u03C2", "\u041E\u0442\u043E\u0431\u0440\u0430\u0437\u0438\u0442\u044C \u0447\u0430\u0442", "\u041F\u043E\u043A\u0430\u0437\u0432\u0430\u043D\u0435 \u043D\u0430 \u0447\u0430\u0442\u0430", "\u0E41\u0E2A\u0E14\u0E07\u0E41\u0E0A\u0E17", "\u30C1\u30E3\u30C3\u30C8\u3092\u8868\u793A", "\u663E\u793A\u804A\u5929", "\u986F\u793A\u804A\u5929"];
  var NOT_CHANNELS = ["directory", "search", "settings", "login", "videos"];
  function copy(a, b) {
    return Object.assign({}, a, b);
  }
  function withBody(init, body) {
    return copy(init, { body: JSON.stringify(body) });
  }
  function rewriteQuery(send, url, init) {
    var body;
    try {
      body = JSON.parse(init.body);
    } catch (e) {
      return null;
    }
    if (!body || typeof body.query !== "string" || !body.variables) return null;
    var vars = body.variables;
    if (body.query.indexOf("games(first: $first") !== -1) {
      var sorted = copy(vars, { options: copy(vars.options, { sort: "VIEWER_COUNT" }) });
      return send(url, withBody(init, copy(body, { variables: sorted })));
    }
    if (!vars.gameAlias || vars.cursor || body.query.indexOf("streams(") === -1) return null;
    var requests = LANGUAGES.map(function(language) {
      var options = copy(vars.options, { sort: "VIEWER_COUNT", broadcasterLanguages: [language] });
      var next = copy(body, { variables: copy(vars, { first: ASKED, options }) });
      return send(url, withBody(init, next)).then(function(r) {
        return r.json();
      });
    });
    return Promise.all(requests).then(function(answers) {
      var merged = answers[0];
      var edges = [];
      answers.forEach(function(a) {
        edges = edges.concat(a.data.game.streams.edges.slice(0, TOP));
      });
      merged.data.game.streams = copy(merged.data.game.streams, { edges, pageInfo: { endCursor: null, hasNextPage: false } });
      return new Response(JSON.stringify(merged), { status: 200, headers: { "Content-Type": "application/json" } });
    }).catch(function() {
      return send(url, init);
    });
  }
  function installQueries() {
    var send = window.fetch.bind(window);
    window.fetch = function(input, init) {
      if (input === "https://gql.twitch.tv/gql" && init && typeof init.body === "string") {
        var changed = rewriteQuery(send, input, init);
        if (changed) return changed;
      }
      return send(input, init);
    };
  }
  function isChannel(path) {
    var match = /^\/([a-zA-Z0-9_]+)\/?$/.exec(path);
    return !!match && NOT_CHANNELS.indexOf(match[1]) === -1;
  }
  function hideChat() {
    var buttons = document.querySelectorAll("button[aria-label]");
    for (var i = 0; i < buttons.length; i++) {
      var label = buttons[i].getAttribute("aria-label");
      if (SHOW_CHAT.indexOf(label) !== -1) return true;
      if (HIDE_CHAT.indexOf(label) !== -1) {
        buttons[i].click();
        return true;
      }
    }
    return false;
  }
  function findPlayer(video) {
    var key = Object.keys(video).filter(function(k) {
      return k.indexOf("__reactFiber") === 0 || k.indexOf("__reactInternalInstance") === 0;
    })[0];
    for (var node = key && video[key]; node; node = node.return) {
      var value = node.memoizedProps && node.memoizedProps.value;
      if (value && typeof value.getQualities === "function" && typeof value.setQuality === "function") return value;
    }
    return null;
  }
  function bestQuality(video) {
    var player = findPlayer(video);
    var list = player ? player.getQualities().filter(function(q) {
      return q.height > 0;
    }) : [];
    if (!list.length) return false;
    list.sort(function(a, b) {
      return b.height - a.height || (b.framerate || 0) - (a.framerate || 0) || (b.bitrate || 0) - (a.bitrate || 0);
    });
    player.setQuality(list[0]);
    return true;
  }
  function watchChannels() {
    var path = null;
    var since = 0;
    var chatDone = false;
    var qualityDone = false;
    setInterval(function() {
      try {
        var now = window.location.pathname;
        if (now !== path) {
          path = now;
          since = Date.now();
          chatDone = false;
          qualityDone = false;
        }
        if (!isChannel(now)) return;
        var waiting = Date.now() - since < GIVE_UP_MS;
        if (!chatDone && waiting) chatDone = hideChat();
        var video = document.querySelector("video");
        if (!qualityDone && video) qualityDone = bestQuality(video);
      } catch (e) {
        console.log("[tv-app]", e && e.message);
      }
    }, TICK_MS);
  }
  function installTvApp() {
    try {
      window.localStorage.setItem(CHAT_KEY, "false");
    } catch (e) {
    }
    installQueries();
    watchChannels();
  }

  // src/main.js
  if (window.top === window && window.location && window.location.hostname === "samsung.tv.twitch.tv" && !window.__tzTwitch) {
    window.__tzTwitch = "1.1.0";
    installPolyfills();
    installBackShim();
    startAdblock();
    installTvApp();
  }
})();
/*! @license MIT
 * Vendored from Riscooo/twitch-sin-anuncios, dist/userScript.js at commit
 * 54d4ee75682e9aa2421e68df68476525d3566f93 (https://github.com/Riscooo/twitch-sin-anuncios).
 * Copyright (c) 2026 Risco. MIT License, see LICENSE. The idea of requesting another player type comes
 * from TwitchAdSolutions (pixeltris, and ryanbr's fork; MIT). Changed here (twitch-tizenbrew 1.0.1): wrapped in
 * startAdblock(); backup tokens are requested signed out (no Authorization or Client-Integrity, own random
 * X-Device-Id) with a fresh usher query, as ryanbr's vaft BackupTokensSignedOut; backups keyed by type/platform,
 * reordered (site/web, site/ios, popout, mobile_web, embed, autoplay), prewarmed and fetched in parallel.
 * 1.0.3: every request of the blocker gives up after 5 s, so a hung one cannot freeze the picture.
 */
