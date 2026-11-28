var VERSION = '1.0.2';
var STORE_KEY = 'wb_rechat_cfg_v1';
var PANEL_ID = 'wb-rechat-panel';

var DEFAULTS = {
  // yesterday | yesterdayAndBefore | all
  timeScope: 'yesterday',
  previewInclude: '',
  previewExclude: '',
  messages: '',
  rotate: true,
  maxSend: 50,
  minDelay: 3500,
  maxDelay: 7000,
  autoScroll: true,
  previewOnly: false,
  listSelector: '',
  inputSelector: '',
  sendSelector: ''
};

function loadCfg() {
  var cfg = {};
  var k;
  for (k in DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) cfg[k] = DEFAULTS[k];
  }
  try {
    var raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      var saved = JSON.parse(raw);
      for (k in saved) {
        if (Object.prototype.hasOwnProperty.call(cfg, k)) cfg[k] = saved[k];
      }
    }
  } catch (e) {}
  return cfg;
}

function saveCfg(cfg) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(cfg));
  } catch (e) {}
}
